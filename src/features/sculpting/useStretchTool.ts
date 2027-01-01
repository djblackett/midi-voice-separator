import { useEffect, useMemo, useRef, useState } from "react";
import type { ExtractionCommandId } from "../../app/keyboard/keyboardCommands";
import { classifyControl } from "../../app/keyboard/focusPolicy";
import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
import type { NoteTiming } from "../../domain/midi/noteTransforms";
import { findOverlaps, snapStepTicks, type SnapSettings } from "../extraction/noteEditing";
import { loopAroundNotes } from "../extraction/passageLoop";
import type { MusicalGrid } from "../extraction/timeline";
import type { LoopRegion } from "../playback/scheduledNotes";
import {
  anchorAt,
  applyTimes,
  changedRange,
  changesInside,
  createPassage,
  currentTick,
  holdEnd,
  holdMoment,
  MAX_STARTING_WALLS,
  momentAt,
  moveMoment,
  releaseMoment,
  setLengths,
  unstretched,
  type LengthRule,
  type NoteTime,
  type Outcome,
  type Passage,
  type Problem,
  type Stretch,
} from "./pinnedStretch";
import {
  beginSession,
  isCurrent,
  proposalOf,
  settle,
  stepSession,
  type SculptSession,
} from "./sculptSession";

/** What the strip's controls and the keys act on: a moment, and the note it was reached by. */
export interface ActiveMoment {
  readonly source: number;
  readonly noteId: string | null;
}

/** What is heard and counted follows a drag this often; what is drawn follows every frame. */
const PREVIEW_INTERVAL_MS = 100;
/** Held longer than this, the original is heard only for as long as it is held. */
const TAP_MS = 400;
const NO_TIMES: ReadonlyMap<string, NoteTime> = new Map();
const plural = (count: number, noun: string) =>
  `${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"}`;

/** What the keyboard may still do while the tool is open, besides the tool's own keys. */
const ALLOWED: ReadonlySet<ExtractionCommandId> = new Set<ExtractionCommandId>([
  "toggleExtractionPlayback",
  "restartPassage",
  "playSlower",
  "playFaster",
  "auditionMix",
  "auditionSelectedOnly",
  "auditionExcludeSelected",
  "switchMonitor",
  "hearBothSources",
  "toggleWaveform",
  "toggleHarmonyLane",
  "zoomTimeIn",
  "zoomTimeOut",
  "zoomTimeFit",
  "previousTimelinePage",
  "nextTimelinePage",
  "revealPlayhead",
  "muteDestination",
  "soloDestination",
]);

export interface StretchResult {
  readonly times: readonly NoteTiming[];
  readonly label: string;
}

interface Open {
  readonly passage: Passage;
  readonly sculpt: SculptSession<Stretch>;
  /** Tempo or meter changes inside that were too many to hold. */
  readonly unheldChanges: number;
  readonly startedAt: number;
}

/**
 * The pinned stretch as the workspace uses it. It owns the proposal and what is heard of
 * it; the document changes only through `onApply`, and the musician's loop never does.
 */
export function useStretchTool(input: {
  readonly project: MidiProject;
  readonly selectable: readonly MidiNote[];
  readonly grid: MusicalGrid;
  readonly snap: SnapSettings;
  readonly ownerOf: (noteId: string) => string | null;
  readonly formatTick: (tick: number) => string;
  readonly setStatus: (status: string) => void;
  readonly onApply: (result: StretchResult) => void;
  /** How the tool was left, for the musician's own record. */
  readonly onClosed: (use: StretchUse) => void;
}) {
  const { project, selectable, grid, snap, formatTick, setStatus } = input;
  const { ppq } = project;
  const [open, setOpen] = useState<Open | null>(null);
  const [live, setLive] = useState<Stretch | null>(null);
  const [active, setActive] = useState<ActiveMoment | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [original, setOriginal] = useState(false);
  const [looping, setLooping] = useState(false);
  /** Work left with Escape, which picking up the tool on the same notes brings back. */
  const left = useRef<Open | null>(null);

  const current = useMemo(
    () => (open && isCurrent(open.sculpt, project.notes, selectable) ? open : null),
    [open, project.notes, selectable],
  );
  useEffect(() => {
    if (!open || current) return;
    close();
    setStatus("Stretch time closed: its notes changed or are no longer shown. Nothing was applied");
  });

  const settled = current ? proposalOf(current.sculpt) : null;
  const shown = live ?? settled;
  const times = !current || original ? NO_TIMES : shown!.times;

  const loop = useMemo<LoopRegion | null>(() => {
    if (!current || !settled || !looping) return null;
    // Whole bars, so that the pulse carries over each time it comes round.
    const around = changedRange(current.passage, settled) ?? current.passage;
    return loopAroundNotes([around], "bars", grid, ppq);
  }, [current?.passage, settled, looping, grid, ppq]);

  /** Same-pitch overlaps in one part that were not there before. */
  const newOverlaps = useMemo(() => {
    const range = current && settled && changedRange(current.passage, settled);
    if (!range) return 0;
    const near = applyTimes(project.notes, settled.times).filter((note, index) => {
      const before = project.notes[index];
      return (
        Math.min(note.startTick, before.startTick) < range.endTick &&
        Math.max(note.endTick, before.endTick) > range.startTick
      );
    });
    const ids = new Set(near.map(({ id }) => id));
    const count = (notes: readonly MidiNote[]) => {
      const { trims, duplicates } = findOverlaps(notes, input.ownerOf);
      return trims.length + duplicates;
    };
    return Math.max(0, count(near) - count(project.notes.filter(({ id }) => ids.has(id))));
  }, [current?.passage, settled, project.notes]);

  // --- Listening to the original, for a moment or until switched back ---
  const pressedOriginal = useRef<{ readonly at: number; readonly before: boolean } | null>(null);
  function pressOriginal(holdable = true) {
    pressedOriginal.current = holdable ? { at: performance.now(), before: original } : null;
    setOriginal(!original);
  }
  function releaseOriginal(always = false) {
    const pressed = pressedOriginal.current;
    pressedOriginal.current = null;
    if (pressed && (always || performance.now() - pressed.at > TAP_MS)) {
      setOriginal(pressed.before);
    }
  }
  const release = useRef(releaseOriginal);
  release.current = releaseOriginal;
  const isOpen = current !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "o") return;
      if (classifyControl(event.target as Element | null) !== "text") release.current();
    };
    // The key-up never arrives once the window is left, so the hold ends there.
    const onLeave = () => release.current(true);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onLeave);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onLeave);
    };
  }, [isOpen]);

  // --- The preview of a drag, at a rate the whole workspace can follow ---
  const pending = useRef<{ timer: number; next: Outcome | null } | null>(null);
  function show(outcome: Outcome) {
    setLive(outcome.stretch);
    setProblem(outcome.problem);
  }
  function preview(outcome: Outcome) {
    if (pending.current) {
      pending.current.next = outcome;
      return;
    }
    show(outcome);
    const wait = () => {
      const next = pending.current?.next ?? null;
      pending.current = null;
      if (next) preview(next);
    };
    pending.current = { timer: window.setTimeout(wait, PREVIEW_INTERVAL_MS), next: null };
  }
  function endPreview() {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
    setLive(null);
  }
  useEffect(() => () => window.clearTimeout(pending.current?.timer), []);

  // --- Opening and closing ---
  function close() {
    endPreview();
    setOpen(null);
    setActive(null);
    setProblem(null);
    setOriginal(false);
    setLooping(false);
    pressedOriginal.current = null;
  }

  function start(notes: readonly MidiNote[]): boolean {
    const passage = createPassage(notes, ppq);
    if (!passage) {
      setStatus("Select the notes of a passage first; only those will stretch");
      return false;
    }
    const resumed = left.current;
    left.current = null;
    setActive(null);
    setProblem(null);
    if (
      resumed?.sculpt.snapshot === project.notes &&
      resumed.sculpt.noteIds.size === notes.length &&
      notes.every(({ id }) => resumed.sculpt.noteIds.has(id))
    ) {
      setOpen(resumed);
      setStatus("Stretch time: as you left it");
      return true;
    }
    const changes = changesInside(passage, project);
    const walls = changes.length <= MAX_STARTING_WALLS ? changes : [];
    setOpen({
      passage,
      sculpt: beginSession(
        project.notes,
        notes.map(({ id }) => id),
        unstretched(passage, walls),
      ),
      unheldChanges: changes.length - walls.length,
      startedAt: Date.now(),
    });
    setStatus(
      "Stretch time: drag a note and the others give way. Click a note's left half to hold its start, its right half to hold its end",
    );
    return true;
  }

  function useOf(applied: boolean): StretchUse {
    const { passage, sculpt, startedAt } = current!;
    const { anchors, heldEnds, lengths, times: changed } = proposalOf(sculpt);
    return {
      applied,
      seedIds: passage.notes.map(({ id }) => id),
      changedIds: [...changed.keys()],
      moved: anchors.filter(({ source, target }) => source !== target).length,
      held: anchors.filter(({ held }) => held).length,
      heldEnds: heldEnds.size,
      lengths,
      steps: sculpt.at,
      milliseconds: Date.now() - startedAt,
    };
  }

  function cancel() {
    if (!current || !settled) return;
    const worked = current.sculpt.steps.length > 1;
    left.current = worked ? current : null;
    if (worked) input.onClosed(useOf(false));
    close();
    setStatus(
      worked
        ? "Stretch left; every note is as it was. Shift+T on the same notes picks it up again"
        : "Stretch time closed",
    );
  }

  function apply() {
    if (!current || !settled) return;
    if (settled.times.size === 0) {
      left.current = null;
      close();
      setStatus("Nothing was stretched");
      return;
    }
    const label = `Stretch ${plural(settled.times.size, "note")} in time`;
    input.onClosed(useOf(true));
    left.current = null;
    close();
    input.onApply({
      times: [...settled.times].map(([id, time]) => ({ id, ...time })),
      label,
    });
  }

  // --- Changing the proposal ---
  function take(outcome: Outcome, mergeKey: string | null = null) {
    endPreview();
    setProblem(outcome.problem);
    setOpen((now) => now && { ...now, sculpt: settle(now.sculpt, outcome.stretch, mergeKey) });
  }
  /** Runs a change on the settled proposal. */
  function change(next: (passage: Passage, stretch: Stretch) => Outcome, mergeKey?: string) {
    if (current && settled) take(next(current.passage, settled), mergeKey);
  }

  function step(direction: -1 | 1): boolean {
    if (!current) return false;
    const next = stepSession(current.sculpt, direction);
    if (next === current.sculpt) {
      setStatus(
        direction < 0
          ? "Nothing more to step back in the stretch. Esc leaves it; then Ctrl+Z undoes edits"
          : "Nothing to step forward to in the stretch",
      );
    } else {
      endPreview();
      setProblem(null);
      setOpen({ ...current, sculpt: next });
      setStatus(direction < 0 ? "Stepped back in the stretch" : "Stepped forward in the stretch");
    }
    return true;
  }

  function moveActive(delta: number) {
    if (!settled || !active) {
      setStatus("Click a note or a handle first, then move it with the arrow keys");
      return;
    }
    const { source } = active;
    change(
      (passage, stretch) =>
        moveMoment(passage, stretch, source, currentTick(stretch, source) + delta),
      `move ${source}`,
    );
  }

  function stepActive(direction: -1 | 1) {
    if (!settled) return;
    const sources = settled.anchors.map(({ source }) => source);
    const from = active?.source ?? (direction > 0 ? -Infinity : Infinity);
    const next =
      direction > 0
        ? sources.find((source) => source > from)
        : sources.reverse().find((source) => source < from);
    if (next !== undefined) setActive({ source: next, noteId: null });
  }

  const holdsStart = (stretch: Stretch, note: MidiNote) =>
    anchorAt(stretch, momentAt(current!.passage, note.startTick))?.held ?? false;

  /** Holds or frees a note's start or its end: two separate facts about it. */
  function toggleNote(note: MidiNote, part: "start" | "end") {
    const source = momentAt(current!.passage, note.startTick);
    setActive({ source, noteId: note.id });
    change((passage, stretch) =>
      part === "end"
        ? holdEnd(passage, stretch, note.id, !stretch.heldEnds.has(note.id))
        : holdsStart(stretch, note)
          ? releaseMoment(passage, stretch, source)
          : holdMoment(passage, stretch, source),
    );
  }

  /** Both at once, or neither if it was already held whole. */
  function toggleWhole(note: MidiNote) {
    const source = momentAt(current!.passage, note.startTick);
    change((passage, stretch) => {
      const whole = holdsStart(stretch, note) && stretch.heldEnds.has(note.id);
      const first = (whole ? releaseMoment : holdMoment)(passage, stretch, source);
      if (first.problem) return first;
      const both = holdEnd(passage, first.stretch, note.id, !whole);
      // All of it or nothing: half a hold is not what was asked for.
      return both.problem ? { stretch, problem: both.problem } : both;
    });
  }

  function toggleMoment(source: number) {
    setActive({ source, noteId: null });
    change((passage, stretch) =>
      (anchorAt(stretch, source)?.held ? releaseMoment : holdMoment)(passage, stretch, source),
    );
  }

  function letGo() {
    if (!active) return;
    const { source } = active;
    change((passage, stretch) => releaseMoment(passage, stretch, source));
  }

  function toggleLoop() {
    setLooping(!looping);
    setStatus(
      looping
        ? "No longer looping around the stretch; your own loop is as you left it"
        : "Looping the bars around the stretch",
    );
  }

  /** True when the tool has dealt with the command, which then goes no further. */
  function run(command: ExtractionCommandId, fromKey: boolean): boolean {
    if (!current) return false;
    const snapStep = snapStepTicks(ppq, snap);
    switch (command) {
      case "stretchTime":
      case "leaveSelectionOrRapid":
        cancel();
        return true;
      case "applySculpting":
        apply();
        return true;
      case "hearOriginal":
        pressOriginal(fromKey);
        return true;
      case "toggleLoop":
      case "loopSelection":
        toggleLoop();
        return true;
      case "nudgeSelectionEarlier":
        moveActive(-snapStep);
        return true;
      case "nudgeSelectionLater":
        moveActive(snapStep);
        return true;
      case "shortenSelection":
        moveActive(-1);
        return true;
      case "lengthenSelection":
        moveActive(1);
        return true;
      case "transposeSelectionUp":
      case "stepNoteEarlier":
        stepActive(-1);
        return true;
      case "transposeSelectionDown":
      case "stepNoteLater":
        stepActive(1);
        return true;
      case "deleteSelectedNotes":
        letGo();
        return true;
      default:
        if (ALLOWED.has(command)) return false;
        setStatus("Finish the stretch first: Enter applies it, Esc leaves it");
        return true;
    }
  }

  return {
    /** Null while the tool is not in use. */
    session:
      current && settled && shown
        ? {
            passage: current.passage,
            unheldChanges: current.unheldChanges,
            noteIds: current.sculpt.noteIds,
            settled,
            shown,
            canStepBack: current.sculpt.at > 0,
          }
        : null,
    /** The notes that sound differently now: none while the original is heard. */
    times,
    loop,
    looping,
    original,
    active,
    newOverlaps,
    /** Why the last request stopped short or was refused, in a few words. */
    message: problem && shown ? describeProblem(problem, shown, formatTick) : "",
    /** The written time of what stood in the way, to point at it. */
    blockedBy: problem?.tick ?? null,
    start,
    cancel,
    apply,
    run,
    step,
    preview,
    take,
    endPreview,
    setActive,
    toggleNote,
    toggleWhole,
    toggleMoment,
    letGo,
    moveActive,
    toggleLoop,
    leaveLoop: () => setLooping(false),
    pressOriginal,
    releaseOriginal,
    setLengths: (lengths: LengthRule) =>
      change((passage, stretch) => setLengths(passage, stretch, lengths)),
    placeActive: (target: number) => {
      if (active) {
        change((passage, stretch) => moveMoment(passage, stretch, active.source, target));
      }
    },
  };
}

export type StretchTool = ReturnType<typeof useStretchTool>;
export type OpenStretch = NonNullable<StretchTool["session"]>;

export interface StretchUse {
  readonly applied: boolean;
  readonly seedIds: readonly string[];
  readonly changedIds: readonly string[];
  readonly moved: number;
  readonly held: number;
  readonly heldEnds: number;
  readonly lengths: LengthRule;
  readonly steps: number;
  readonly milliseconds: number;
}

function describeProblem(
  problem: Problem,
  stretch: Stretch,
  formatTick: (tick: number) => string,
): string {
  // Where it is on screen now; what is held is where it was written anyway.
  const place = formatTick(anchorAt(stretch, problem.tick)?.target ?? problem.tick);
  switch (problem.kind) {
    case "held":
      return `Held at ${place}. Click its pin to let it go`;
    case "pieceStart":
      return "The piece starts here";
    case "heldEnd":
      return `The end held at ${place} leaves no room`;
    case "neighbour":
    case "squeezed":
      return `No more room next to ${place}`;
  }
}
