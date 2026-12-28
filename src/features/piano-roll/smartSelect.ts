import type { MidiNote } from "../../domain/midi/midiProject";
import { NoteTimeIndex } from "../../domain/midi/noteTimeIndex";

/**
 * Musical (tick/pitch-space) smart-selection helpers behind the
 * double-click chord gesture, the right-click context menu, and the magic
 * wand paint tool. Pure functions over note lists — no canvas or viewport
 * involved — kept separate from `PianoRoll.tsx` for the same
 * unit-testability reason as `selection.ts`/`paintBrush.ts`.
 */

/** How aggressive the wand's phrase flood-fill is, in semitones. */
export const MIN_WAND_REACH = 1;
export const MAX_WAND_REACH = 12;
export const DEFAULT_WAND_REACH = 5;

export function clampWandReach(reach: number): number {
  return Math.min(MAX_WAND_REACH, Math.max(MIN_WAND_REACH, Math.round(reach)));
}

/**
 * Slack allowed between two notes' boundaries before they stop counting
 * as "the same chord": a 32nd note. Quantized files align exactly; a
 * human-recorded take needs a little give.
 */
export function chordToleranceTicks(ppq: number): number {
  return Math.max(1, Math.round(ppq / 8));
}

/**
 * The three boundary-alignment families, in the order they narrow. Each
 * answers a different musical question, and — importantly — the answers
 * imply *opposite* actions, which is why they are separate gestures
 * rather than one tolerance slider:
 *
 * - `chord` (both boundaries): a true simultaneity. Nearly always wants
 *   splitting across voices, one note each.
 * - `onset` (start only): a stab over a held pedal, or a chord voiced
 *   with mixed note lengths. The long note is usually a *different*
 *   voice from the short ones.
 * - `release` (end only): the arpeggio tell. Notes rolled in one at a
 *   time that all release together are one harmonic gesture, and usually
 *   want to *stay* in one voice.
 *
 * `chord` is exactly the intersection of the other two.
 */
export type ClusterAlignment = "chord" | "onset" | "release";

function withinTolerance(a: number, b: number, toleranceTicks: number): boolean {
  return Math.abs(a - b) <= toleranceTicks;
}

/**
 * Every note whose boundaries align with `anchor`'s under `alignment`,
 * within `toleranceTicks`. Always includes the anchor itself, which is
 * trivially aligned with itself under all three.
 */
export function selectCluster(
  anchor: MidiNote,
  notes: readonly MidiNote[],
  toleranceTicks: number,
  alignment: ClusterAlignment,
): MidiNote[] {
  return notes.filter((note) => {
    const startsTogether = withinTolerance(note.startTick, anchor.startTick, toleranceTicks);
    const endsTogether = withinTolerance(note.endTick, anchor.endTick, toleranceTicks);
    switch (alignment) {
      case "chord":
        return startsTogether && endsTogether;
      case "onset":
        return startsTogether;
      case "release":
        return endsTogether;
    }
  });
}

/**
 * The vertically stacked chord around `anchor`: every note whose start
 * AND end land within `toleranceTicks` of the anchor's. Always includes
 * the anchor itself.
 */
export function selectChord(
  anchor: MidiNote,
  notes: readonly MidiNote[],
  toleranceTicks: number,
): MidiNote[] {
  return selectCluster(anchor, notes, toleranceTicks, "chord");
}

/**
 * Every note starting when `anchor` starts, whatever its length — the
 * chord `selectChord` refuses because the note lengths disagree.
 */
export function selectOnsetCluster(
  anchor: MidiNote,
  notes: readonly MidiNote[],
  toleranceTicks: number,
): MidiNote[] {
  return selectCluster(anchor, notes, toleranceTicks, "onset");
}

/**
 * Every note ending when `anchor` ends, whatever its start. A rolled or
 * arpeggiated chord enters one note at a time and releases together, so
 * this is the gesture that catches one as a single object.
 */
export function selectReleaseCluster(
  anchor: MidiNote,
  notes: readonly MidiNote[],
  toleranceTicks: number,
): MidiNote[] {
  return selectCluster(anchor, notes, toleranceTicks, "release");
}

/**
 * For every note that is the outermost sounding one at some moment: for how many ticks.
 * Unison ties all count, since dropping one arbitrarily would strand a note for no
 * audible reason. One pass over the note boundaries with a tally per pitch.
 */
export function outermostTicks(
  notes: readonly MidiNote[],
  side: "top" | "bottom",
): ReadonlyMap<string, number> {
  const starts = notes
    .filter((note) => note.endTick > note.startTick)
    .sort((a, b) => a.startTick - b.startTick);
  const ends = [...starts].sort((a, b) => a.endTick - b.endTick);
  const sounding = Array.from({ length: 128 }, () => new Set<MidiNote>());
  const ticks = new Map<string, number>();
  let started = 0;
  let ended = 0;
  while (ended < ends.length) {
    const nextStart = starts[started]?.startTick ?? Number.POSITIVE_INFINITY;
    const from = Math.min(nextStart, ends[ended].endTick);
    while (ended < ends.length && ends[ended].endTick === from) {
      sounding[ends[ended].pitch].delete(ends[ended]);
      ended += 1;
    }
    while (started < starts.length && starts[started].startTick === from) {
      sounding[starts[started].pitch].add(starts[started]);
      started += 1;
    }
    if (ended >= ends.length) break;
    const to = Math.min(
      starts[started]?.startTick ?? Number.POSITIVE_INFINITY,
      ends[ended].endTick,
    );
    for (let step = 0; step < 128; step += 1) {
      const row = sounding[side === "top" ? 127 - step : step];
      if (row.size === 0) continue;
      for (const note of row) ticks.set(note.id, (ticks.get(note.id) ?? 0) + to - from);
      break;
    }
  }
  return ticks;
}

/**
 * The highest or lowest *sounding* line: a held note stays outermost while others start
 * under it, unlike the outer note of each onset. `minShare` is how much of its own
 * length a note must be outermost to belong. At 0 any moment is enough, and a short gap
 * in the bass lets an inner note through, which real transcriptions are full of.
 */
export function soundingLine(
  notes: readonly MidiNote[],
  side: "top" | "bottom",
  minShare = 0,
): MidiNote[] {
  const ticks = outermostTicks(notes, side);
  return notes.filter((note) => {
    const outermost = ticks.get(note.id) ?? 0;
    return outermost > 0 && outermost >= minShare * (note.endTick - note.startTick);
  });
}

/**
 * The melodic skyline of `notes`: every note that is the highest-pitched
 * sounding note at some moment during its span. In a chiptune arrangement
 * this is usually the lead line.
 */
export function selectTopLine(notes: readonly MidiNote[]): MidiNote[] {
  return soundingLine(notes, "top");
}

/** Mirror of `selectTopLine` for the lowest sounding pitch — the bass line. */
export function selectBottomLine(notes: readonly MidiNote[]): MidiNote[] {
  return soundingLine(notes, "bottom");
}

/**
 * Every note sounding at any point inside the tick range, regardless of
 * pitch — the time-ruler drag selection. Boundary-touching notes (ending
 * exactly at the range start, or starting exactly at its end) are out.
 */
export function notesInTickRange(
  notes: readonly MidiNote[],
  startTick: number,
  endTick: number,
): MidiNote[] {
  const left = Math.min(startTick, endTick);
  const right = Math.max(startTick, endTick);
  return notes.filter((note) => note.startTick < right && note.endTick > left);
}

export interface PhraseOptions {
  /** Largest silence between two notes that still connects them, in ticks. */
  maxGapTicks: number;
  /** Largest pitch jump between two connected notes, in semitones. */
  maxPitchJumpSemitones: number;
}

/**
 * Time-adjacent and pitch-near: the one continuity predicate shared by the
 * wand's flood fill and the follow brush's walk, so the two can never
 * disagree about what counts as the same line.
 */
export function notesAreConnected(a: MidiNote, b: MidiNote, options: PhraseOptions): boolean {
  if (Math.abs(a.pitch - b.pitch) > options.maxPitchJumpSemitones) {
    return false;
  }
  // Time-adjacent: overlapping counts as gap zero, otherwise measure the
  // silence between the earlier end and the later start.
  const gap = Math.max(a.startTick, b.startTick) - Math.min(a.endTick, b.endTick);
  return gap <= options.maxGapTicks;
}

/**
 * The magic wand's flood fill: the connected melodic run containing
 * `anchor`, walking in both time directions across notes that are
 * adjacent in time (within `maxGapTicks`) and close in pitch (within
 * `maxPitchJumpSemitones`). Same continuity idea the assignment heuristic
 * scores, exposed as a one-click gesture.
 */
export function selectPhrase(
  anchor: MidiNote,
  notes: readonly MidiNote[],
  options: PhraseOptions,
): MidiNote[] {
  return selectConnected([anchor], notes, options);
}

const pitchRows = new WeakMap<readonly MidiNote[], readonly (NoteTimeIndex | null)[]>();

function pitchRowsOf(notes: readonly MidiNote[]): readonly (NoteTimeIndex | null)[] {
  let rows = pitchRows.get(notes);
  if (!rows) {
    const byPitch = Array.from({ length: 128 }, (): MidiNote[] => []);
    for (const note of notes) byPitch[note.pitch]?.push(note);
    rows = byPitch.map((row) => (row.length === 0 ? null : new NoteTimeIndex(row)));
    pitchRows.set(notes, rows);
  }
  return rows;
}

/**
 * The same from several notes at once: everything any of them is connected to. Notes are
 * looked up by pitch row and time, so a dense piece does not cost a pass per note.
 */
export function selectConnected(
  seeds: readonly MidiNote[],
  notes: readonly MidiNote[],
  options: PhraseOptions,
): MidiNote[] {
  const indexes = pitchRowsOf(notes);
  const reached = new Set(seeds.map((note) => note.id));
  const queue = [...seeds];
  while (queue.length > 0) {
    const current = queue.pop() as MidiNote;
    const low = Math.max(0, current.pitch - options.maxPitchJumpSemitones);
    const high = Math.min(127, current.pitch + options.maxPitchJumpSemitones);
    for (let pitch = low; pitch <= high; pitch += 1) {
      const near = indexes[pitch]?.touching(
        current.startTick - options.maxGapTicks,
        current.endTick + options.maxGapTicks,
      );
      for (const candidate of near ?? []) {
        if (!reached.has(candidate.id) && notesAreConnected(current, candidate, options)) {
          reached.add(candidate.id);
          queue.push(candidate);
        }
      }
    }
  }
  return notes.filter((note) => reached.has(note.id));
}
