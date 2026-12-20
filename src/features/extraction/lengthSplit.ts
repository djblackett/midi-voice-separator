import type { MidiNote } from "../../domain/midi/midiProject";

// A selection aid, not a separator heuristic: it narrows what the musician
// already selected to its long or short notes (e.g. sustained chord tones vs.
// short fills on the same channel). It never changes ownership or voices.

/** Distinct written durations in ticks, ascending. */
export function distinctDurations(notes: readonly MidiNote[]): number[] {
  return [...new Set(notes.map((note) => note.durationTicks))].sort((a, b) => a - b);
}

/**
 * The shortest "long" duration: the upper side of the widest ratio gap between
 * adjacent distinct durations. Ratios, not differences, so a 16th-vs-8th gap
 * weighs like a half-vs-whole gap. Ties go to the earliest gap. `null` when
 * the notes have fewer than two distinct lengths.
 */
export function suggestLengthThreshold(notes: readonly MidiNote[]): number | null {
  const durations = distinctDurations(notes);
  let best: number | null = null;
  let bestRatio = 0;
  for (let index = 1; index < durations.length; index += 1) {
    const ratio = durations[index] / Math.max(durations[index - 1], 1);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = durations[index];
    }
  }
  return best;
}

/** Notes at or above the threshold are long; the rest are short. Order is kept. */
export function splitByLength(
  notes: readonly MidiNote[],
  thresholdTicks: number,
): { long: MidiNote[]; short: MidiNote[] } {
  const long: MidiNote[] = [];
  const short: MidiNote[] = [];
  for (const note of notes) {
    (note.durationTicks >= thresholdTicks ? long : short).push(note);
  }
  return { long, short };
}
