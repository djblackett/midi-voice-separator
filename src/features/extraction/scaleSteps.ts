import { hasTonalPitch, segmentAt, type TonalSegment } from "../../domain/midi/harmonyState";
import type { MidiNote } from "../../domain/midi/midiProject";
import { isInTonality, type Tonality } from "../../domain/midi/tonality";

/**
 * Experimental: moving notes by steps of the declared scale, so that a third stays a third
 * of the key. A note outside the scale keeps its distance from the scale note it alters.
 * Each note follows the tonality declared where it starts.
 */
export type ScaleStepPlan =
  | {
      readonly ok: true;
      /** Note ids by the semitones they move. */
      readonly moves: ReadonlyMap<number, readonly string[]>;
      readonly altered: number;
    }
  | { readonly ok: false; readonly reason: string };

function stepped(pitch: number, tonality: Tonality, steps: number): number | null {
  // The scale note this one is, or alters: the one below it before the one above.
  const distance = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6].find((offset) =>
    isInTonality(tonality, pitch + offset + 12),
  );
  if (distance === undefined) return null;
  let at = pitch + distance;
  const direction = Math.sign(steps);
  for (let left = Math.abs(steps); left > 0; left -= 1) {
    do at += direction;
    while (!isInTonality(tonality, at + 24));
  }
  return at - distance;
}

export function planScaleSteps(
  notes: readonly MidiNote[],
  segments: readonly TonalSegment[],
  steps: number,
): ScaleStepPlan {
  const moves = new Map<number, string[]>();
  let altered = 0;
  let undeclared = 0;
  for (const note of notes) {
    if (!hasTonalPitch(note)) return { ok: false, reason: "Drum notes have no place in a scale" };
    const { tonality } = segmentAt(segments, note.startTick);
    const target = tonality && stepped(note.pitch, tonality, steps);
    if (!tonality || target === null) {
      undeclared += 1;
      continue;
    }
    if (target < 0 || target > 127) {
      return { ok: false, reason: "The selection is at the edge of the MIDI pitch range" };
    }
    if (!isInTonality(tonality, note.pitch)) altered += 1;
    const delta = target - note.pitch;
    const group = moves.get(delta);
    if (group) group.push(note.id);
    else moves.set(delta, [note.id]);
  }
  // All of them or none: moving only some would break the figure apart.
  if (undeclared > 0) {
    return {
      ok: false,
      reason: `Declare a key first (Y): ${undeclared.toLocaleString()} of these notes have none`,
    };
  }
  return { ok: true, moves, altered };
}
