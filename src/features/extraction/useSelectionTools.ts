import { useMemo, useRef, useState } from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import type { SelectionMemento } from "../../app/editorHistory";
import {
  applySelectionGesture,
  marqueeEffect,
  type RollContents,
  type SelectionGesture,
  type SelectionMode,
} from "./extractionView";
import {
  GAPS,
  MUSICAL_OBJECTS,
  relatedNotes,
  type MusicalObjectId,
  type ObjectContext,
} from "./musicalObjects";
import { growSelection, ladderIsCurrent, ladderLevelName, type LadderRung } from "./partLadder";
import {
  COMBINATIONS,
  DEFAULT_SELECTION_TOOL,
  SELECTION_TOOLS,
  stepReach,
  toolObject,
  type Combination,
  type SelectionToolId,
  type SelectionToolState,
} from "./selectionTool";
import type { SelectMenuRequest } from "./SelectMenu";
import type { MusicalGrid } from "./timeline";

const plural = (count: number) => `${count.toLocaleString()} note${count === 1 ? "" : "s"}`;
const idsOf = (notes: readonly MidiNote[]) => notes.map(({ id }) => id);

/** What a selecting tool did, for whoever wants to judge it afterwards. */
export interface SelectionRun {
  readonly tool: string;
  readonly parameters: Readonly<Record<string, string | number>>;
  readonly seedIds: readonly string[];
  readonly noteIds: readonly string[];
  readonly milliseconds: number;
}

/** The last object taken, so that changing a setting shows what the setting does. */
interface LiveObject {
  readonly object: MusicalObjectId;
  readonly seeds: readonly MidiNote[];
  readonly base: ReadonlySet<string>;
  readonly mode: SelectionMode;
  readonly result: ReadonlySet<string>;
  readonly found: number;
}

const sameIds = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a === b || (a.size === b.size && [...a].every((id) => b.has(id)));

interface Input {
  readonly initial: SelectionToolState | undefined;
  readonly contents: RollContents;
  readonly selectedNotes: readonly MidiNote[];
  readonly selectedNoteIds: ReadonlySet<string>;
  readonly grid: MusicalGrid;
  readonly ppq: number;
  readonly rapid: boolean;
  readonly ownerOf: (noteId: string) => string | null;
  readonly describeNote: (note: MidiNote) => string;
  /** "; 4 outside the view", or nothing. */
  readonly offscreen: (notes: readonly MidiNote[]) => string;
  readonly memento: () => SelectionMemento;
  /** Replaces the selection, ending any preview that belonged to the old one. */
  readonly select: (memento: SelectionMemento) => void;
  readonly setStatus: (message: string) => void;
  readonly onRun?: (run: SelectionRun) => void;
}

/** The parameters an object depends on, by the names the interface uses. */
export function objectParameters(
  object: MusicalObjectId,
  { settings }: ObjectContext,
): Readonly<Record<string, number>> {
  return object === "connected" || object === "line"
    ? { maxPitchJump: settings.maxPitchJump, maxGapQuarters: settings.maxGapQuarters }
    : object === "bar"
      ? {}
      : { toleranceDenominator: settings.toleranceDenominator };
}

/**
 * Choosing notes by music: the tool in hand, the Select menu, and growing a selection.
 * All of it is view state. Nothing here changes a note, a track or the undo history.
 */
export function useSelectionTools(input: Input) {
  const { contents, selectedNotes, selectedNoteIds, grid, ppq, rapid, setStatus } = input;
  const [state, setState] = useState<SelectionToolState>(input.initial ?? DEFAULT_SELECTION_TOOL);
  const [menu, setMenu] = useState<SelectMenuRequest | null>(null);
  const [menuPreview, setMenuPreview] = useState<readonly MidiNote[] | null>(null);
  const [climbed, setClimbed] = useState<readonly LadderRung<SelectionMemento>[]>([]);
  const [lastObject, setLastObject] = useState<LiveObject | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const context = useMemo<ObjectContext>(
    () => ({ notes: contents.selectable, bars: grid.bars, ppq, settings: state.objects }),
    [contents.selectable, grid.bars, ppq, state.objects],
  );
  const onLadder = ladderIsCurrent(climbed, selectedNoteIds);
  const live = lastObject && sameIds(lastObject.result, selectedNoteIds) ? lastObject : null;

  function refuseInRapid(): boolean {
    if (rapid) setStatus("Leave rapid extraction to select notes");
    return rapid;
  }

  /** Joins notes with the selection. An empty answer never clears what was selected. */
  function take(
    notes: readonly MidiNote[],
    what: string,
    options: { readonly mode?: SelectionMode; readonly anchorId?: string | null } = {},
  ): ReadonlySet<string> | null {
    const mode = options.mode ?? state.combination;
    const next = applySelectionGesture(selectedNoteIds, { noteIds: idsOf(notes), mode });
    const change = Math.abs(next.size - selectedNoteIds.size);
    if (next.size === 0 && mode !== "remove") {
      setStatus(
        mode === "common" && notes.length > 0
          ? `None of the ${plural(notes.length)} ${what} are selected; the selection is unchanged`
          : `Nothing found ${what}; the selection is unchanged`,
      );
      return null;
    }
    const anchorId = options.anchorId ?? notes[0]?.id ?? null;
    input.select({
      noteIds: [...next],
      anchorId: anchorId !== null && next.has(anchorId) ? anchorId : null,
    });
    const found = `${plural(notes.length)} ${what}`;
    const outside = input.offscreen(notes);
    setStatus(
      mode === "replace"
        ? `Selected ${found}${outside}`
        : mode === "add"
          ? `Added ${plural(change)} ${what}${outside}; ${next.size.toLocaleString()} selected`
          : mode === "remove"
            ? `Removed ${plural(change)} ${what}; ${next.size.toLocaleString()} still selected`
            : `Kept ${plural(next.size)} ${what}`,
    );
    return next;
  }

  function takeObject(
    object: MusicalObjectId,
    seeds: readonly MidiNote[],
    mode: SelectionMode = state.combination,
    from: { readonly context: ObjectContext; readonly base: ReadonlySet<string> } = {
      context,
      base: selectedNoteIds,
    },
  ) {
    const started = performance.now();
    const { notes, remark } = relatedNotes(object, seeds, from.context);
    const milliseconds = performance.now() - started;
    const kind = MUSICAL_OBJECTS.find(({ id }) => id === object)!;
    // A changed setting starts again from what was selected before the object.
    const next = applySelectionGesture(from.base, { noteIds: idsOf(notes), mode });
    if (next.size === 0 && mode !== "remove") {
      setStatus(`None of the ${plural(notes.length)} ${kind.what} are selected`);
      return;
    }
    input.select({
      noteIds: [...next],
      anchorId: seeds.length === 1 && next.has(seeds[0].id) ? seeds[0].id : null,
    });
    setLastObject({ object, seeds, base: from.base, mode, result: next, found: notes.length });
    const alone = notes.length <= seeds.length && mode === "replace";
    const verb = { replace: "Selected", add: "Added", toggle: "Added" } as const;
    setStatus(
      (alone
        ? `No further notes ${kind.what}`
        : mode === "remove"
          ? `Removed ${plural(from.base.size - next.size)} ${kind.what}; ${next.size.toLocaleString()} still selected`
          : mode === "common"
            ? `Kept ${plural(next.size)} ${kind.what}`
            : `${verb[mode]} ${plural(mode === "replace" ? notes.length : next.size - from.base.size)} ${kind.what}`) +
        (remark ? ` (${remark})` : "") +
        input.offscreen(notes),
    );
    input.onRun?.({
      tool: `select:${object}`,
      parameters: objectParameters(object, from.context),
      seedIds: idsOf(seeds),
      noteIds: idsOf(notes),
      milliseconds,
    });
  }

  /** A setting changed: the last object is taken again, so its effect can be seen. */
  function change(next: SelectionToolState) {
    setState(next);
    if (!live || rapid || next.objects === state.objects) return;
    takeObject(live.object, live.seeds, live.mode, {
      context: { ...context, settings: next.objects },
      base: live.base,
    });
  }

  function chooseTool(tool: SelectionToolId) {
    setState((current) => ({ ...current, tool }));
    const kind = SELECTION_TOOLS.find(({ id }) => id === tool)!;
    setStatus(`${kind.label}: ${kind.hint.toLowerCase()}`);
  }

  function chooseCombination(combination: Combination) {
    setState((current) => ({ ...current, combination }));
  }

  function widen(direction: 1 | -1) {
    const next = stepReach(state, direction);
    change(next);
    // While an object is live its new result is the better message.
    if (state.tool === "brush") setStatus(`Brush size ${next.brushRadius}`);
    else if (!live) {
      const gap = GAPS.find(({ quarters }) => quarters === next.objects.maxGapQuarters);
      setStatus(
        `Connected notes and lines: steps up to ${next.objects.maxPitchJump} semitones, gaps up to ${gap?.label ?? next.objects.maxGapQuarters}`,
      );
    }
  }

  function grow() {
    if (refuseInRapid()) return;
    if (selectedNotes.length === 0) {
      setStatus("Select a note first, then grow the selection from it");
      return;
    }
    const step = growSelection(selectedNotes, { ...context, ownerOf: input.ownerOf });
    if (!step) {
      setStatus("Everything shown is selected");
      return;
    }
    const before = input.memento();
    setClimbed([...(onLadder ? climbed : []), { before, step }]);
    input.select({ noteIds: step.noteIds, anchorId: before.anchorId });
    const reached = new Set(step.noteIds);
    setStatus(
      `Grown to ${ladderLevelName(step.level)}: ${plural(step.noteIds.length)}` +
        input.offscreen(contents.selectable.filter(({ id }) => reached.has(id))),
    );
  }

  function stepBack() {
    if (refuseInRapid()) return;
    if (!onLadder) {
      setStatus("Nothing to step back to: the selection has not been grown");
      return;
    }
    const { before } = climbed[climbed.length - 1];
    setClimbed(climbed.slice(0, -1));
    input.select(before);
    const under = climbed[climbed.length - 2];
    setStatus(
      `Back to ${under ? ladderLevelName(under.step.level) : "where growing began"}: ${plural(before.noteIds.length)}`,
    );
  }

  const selectionTitle = `From the ${plural(selectedNotes.length)} selected`;

  function openMenu() {
    if (refuseInRapid()) return;
    setMenu({
      at: null,
      seeds: selectedNotes,
      title: selectedNotes.length > 0 ? selectionTitle : "Select a note to grow from it",
    });
  }

  function openMenuAt(at: { readonly x: number; readonly y: number }, note: MidiNote | null) {
    if (refuseInRapid()) return;
    const fromSelection = selectedNotes.length > 0 && (!note || selectedNoteIds.has(note.id));
    setMenu({
      at,
      seeds: fromSelection ? selectedNotes : note ? [note] : [],
      title: fromSelection
        ? selectionTitle
        : note
          ? `From ${input.describeNote(note)}`
          : "No note here",
    });
  }

  /** What a gesture on the roll meant, once the workspace has applied it. */
  function noteGesture(gesture: SelectionGesture, result: ReadonlySet<string>) {
    const object = gesture.tool ? toolObject(gesture.tool) : null;
    const seed = object && gesture.seedId ? contents.selectable.find(({ id }) => id === gesture.seedId) : null; // prettier-ignore
    setLastObject(
      object && seed
        ? {
            object,
            seeds: [seed],
            base: selectedNoteIds,
            mode: gesture.mode,
            result,
            found: gesture.noteIds.length,
          }
        : null,
    );
    reportGesture(gesture);
  }

  /** Tells whoever keeps a record what a stroke covered. A box leaves nothing to judge. */
  function reportGesture(gesture: SelectionGesture) {
    const object = gesture.tool ? toolObject(gesture.tool) : null;
    if (gesture.tool && gesture.tool !== "box") {
      input.onRun?.({
        tool: `select:${gesture.tool}`,
        parameters: object
          ? objectParameters(object, context)
          : gesture.tool === "brush"
            ? { brushRadius: state.brushRadius }
            : {},
        seedIds: gesture.seedId ? [gesture.seedId] : [],
        noteIds: gesture.noteIds,
        milliseconds: 0,
      });
    }
  }

  /** What the menu item under the pointer would do to the selection. */
  const pending = useMemo(
    () =>
      menuPreview && menuPreview.length > 0
        ? marqueeEffect(selectedNoteIds, idsOf(menuPreview), state.combination)
        : null,
    [menuPreview, selectedNoteIds, state.combination],
  );

  return {
    state,
    change,
    chooseTool,
    chooseCombination,
    widen,
    /** Back to the box and a new selection. False when that is what it was. */
    reset(): boolean {
      if (state.tool === "box" && state.combination === "replace") return false;
      setState((current) => ({ ...current, tool: "box", combination: "replace" }));
      setStatus("Box selection");
      return true;
    },
    context,
    take,
    takeObject: (object: MusicalObjectId, seeds: readonly MidiNote[] = selectedNotes) => {
      if (refuseInRapid()) return;
      if (seeds.length === 0) setStatus("Select a note first");
      else takeObject(object, seeds);
    },
    noteGesture,
    reportGesture,
    live: live && { label: MUSICAL_OBJECTS.find(({ id }) => id === live.object)!.label, ...live },
    ladder: {
      level: onLadder ? ladderLevelName(climbed[climbed.length - 1].step.level) : null,
      canStepBack: onLadder,
      grow,
      stepBack,
    },
    menu: {
      request: menu,
      buttonRef,
      open: openMenu,
      openAt: openMenuAt,
      close: () => {
        setMenu(null);
        setMenuPreview(null);
      },
      preview: setMenuPreview,
    },
    pending,
    combinationLabel: COMBINATIONS.find(({ id }) => id === state.combination)!.label,
  };
}

export type SelectionTools = ReturnType<typeof useSelectionTools>;
