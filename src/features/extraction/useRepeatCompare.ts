import { useEffect, useRef, useState } from "react";
import { hasTonalPitch } from "../../domain/midi/harmonyState";
import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
import {
  cancelMusicAnalysis,
  compareRepeats,
  type RepeatDifference,
} from "../../lib/tauri/commands";
import type { StructureScope } from "./useStructures";

export interface RepeatEntry extends Omit<RepeatDifference, "note"> {
  readonly note: MidiNote;
}

interface Answer {
  /** The project's notes at the time; other notes, no answer. */
  readonly from: readonly MidiNote[];
  readonly scope: string;
  readonly noteIds: ReadonlySet<string> | null;
  readonly entries: readonly RepeatEntry[];
  readonly milliseconds: number;
  readonly version: string;
}

/** Cells per quarter: how far apart two starts may be and still count as the same moment. */
export type RepeatTiming = "written" | "played";
const CELLS: Record<RepeatTiming, number> = { written: 12, played: 4 };

/** Experimental: notes that other statements of their passage have a semitone away. */
export function useRepeatCompare(
  project: MidiProject,
  onAnswer: (answer: Answer, timing: RepeatTiming) => void,
) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [timing, setTiming] = useState<RepeatTiming>("written");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  /** Judged as right by the musician: this note at this pitch is not listed again. */
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const request = useRef<{ readonly id: string } | null>(null);
  const live = useRef(project);
  live.current = project;

  async function run(scope: Pick<StructureScope, "id" | "name" | "notes">) {
    cancel();
    const mine = { id: globalThis.crypto.randomUUID() };
    request.current = mine;
    const from = project.notes;
    const pitched = scope.notes.filter(hasTonalPitch);
    setRunning(true);
    setError("");
    const started = performance.now();
    try {
      const { version, differences } = await compareRepeats({
        requestId: mine.id,
        ppq: project.ppq,
        notes: pitched.map(({ startTick, pitch }) => [startTick, pitch] as const),
        cells: CELLS[timing],
      });
      if (request.current !== mine) return;
      if (live.current.notes !== from) {
        setError("The notes changed meanwhile. Compare again");
        return;
      }
      const next: Answer = {
        from,
        scope: scope.name,
        noteIds: scope.id === "all" ? null : new Set(scope.notes.map(({ id }) => id)),
        entries: differences.map(({ note, ...rest }) => ({ ...rest, note: pitched[note] })),
        milliseconds: performance.now() - started,
        version,
      };
      setAnswer(next);
      onAnswer(next, timing);
    } catch (failure) {
      if (request.current === mine) {
        setError((failure as { message?: string })?.message ?? "The comparison failed");
      }
    } finally {
      if (request.current === mine) {
        request.current = null;
        setRunning(false);
      }
    }
  }

  function cancel() {
    if (request.current) void cancelMusicAnalysis(request.current.id);
    request.current = null;
    setRunning(false);
  }

  const current = answer?.from === project.notes ? answer : null;

  // A correction made from the list changes the notes, so the list is worked out again.
  const repeat = useRef<Answer | null>(null);
  useEffect(() => {
    const previous = repeat.current;
    if (previous === null || previous.from === project.notes) return;
    repeat.current = null;
    const { noteIds, scope } = previous;
    void run({
      id: noteIds === null ? "all" : "selection",
      name: scope,
      notes: noteIds === null ? project.notes : project.notes.filter(({ id }) => noteIds.has(id)),
    });
  });
  useEffect(() => () => cancel(), []);

  const keyOf = ({ note }: RepeatEntry) => `${note.id}:${note.pitch}`;
  return {
    run,
    cancel,
    running,
    error,
    timing,
    setTiming,
    answer: current,
    entries: current?.entries.filter((entry) => !kept.has(keyOf(entry))) ?? [],
    stale: answer !== null && current === null && !running,
    keep: (entry: RepeatEntry) => setKept((before) => new Set([...before, keyOf(entry)])),
    /** Call just before changing a note from the list. */
    againAfterChange() {
      repeat.current = current;
    },
  };
}

export type RepeatCompare = ReturnType<typeof useRepeatCompare>;
