import type { MidiNote } from "../../domain/midi/midiProject";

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

function sweepLine(notes: readonly MidiNote[], keep: "highest" | "lowest"): MidiNote[] {
  if (notes.length === 0) {
    return [];
  }

  const boundaries = [...new Set(notes.flatMap((note) => [note.startTick, note.endTick]))].sort(
    (a, b) => a - b,
  );

  const lineIds = new Set<string>();
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    // Sampling the segment midpoint sidesteps boundary ambiguity (a note
    // ending exactly where the next starts is sounding in neither's
    // neighbor segment).
    const t = (boundaries[i] + boundaries[i + 1]) / 2;
    const sounding = notes.filter((note) => note.startTick <= t && t < note.endTick);
    if (sounding.length === 0) {
      continue;
    }
    const extreme = sounding.reduce((best, note) => {
      if (keep === "highest") {
        return note.pitch > best.pitch ? note : best;
      }
      return note.pitch < best.pitch ? note : best;
    });
    // Unison ties all count as the line — dropping one arbitrarily would
    // leave a same-pitch note stranded for no audible reason.
    for (const note of sounding) {
      if (note.pitch === extreme.pitch) {
        lineIds.add(note.id);
      }
    }
  }

  return notes.filter((note) => lineIds.has(note.id));
}

/**
 * The melodic skyline of `notes`: every note that is the highest-pitched
 * sounding note at some moment during its span. In a chiptune arrangement
 * this is usually the lead line.
 */
export function selectTopLine(notes: readonly MidiNote[]): MidiNote[] {
  return sweepLine(notes, "highest");
}

/** Mirror of `selectTopLine` for the lowest sounding pitch — the bass line. */
export function selectBottomLine(notes: readonly MidiNote[]): MidiNote[] {
  return sweepLine(notes, "lowest");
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
  const inPhrase = new Set([anchor.id]);
  const queue = [anchor];

  while (queue.length > 0) {
    const current = queue.pop() as MidiNote;
    for (const candidate of notes) {
      if (!inPhrase.has(candidate.id) && notesAreConnected(current, candidate, options)) {
        inPhrase.add(candidate.id);
        queue.push(candidate);
      }
    }
  }

  return notes.filter((note) => inPhrase.has(note.id));
}
