import type { MidiNote } from "../../domain/midi/midiProject";
import { timeIndexOf } from "../../domain/midi/noteTimeIndex";
import { notesAreConnected, type PhraseOptions } from "./smartSelect";

/**
 * The line-follow brush: a brush that follows melodic continuity instead of
 * screen proximity.
 *
 * The existing brush is *geometric* — every note inside a capsule of radius
 * r. Over a four-voice texture that is exactly wrong: a circle wide enough
 * to be quick catches all four voices, so the only safe brush is a small
 * slow one. Following the line instead means the brush can be swept fast
 * across a dense passage and still take only the one part under it.
 *
 * The continuity predicate is `smartSelect`'s, shared with the wand, so a
 * follow stroke and a wand click agree about what "connected" means. The
 * difference is what they do with it: the wand floods every connected note,
 * while this walks a single path, choosing one continuation at each step.
 * That choice is what makes it a line follower rather than a flood.
 */

/**
 * The best continuation of `from` among the notes that could come next: nearest in
 * pitch, then soonest. Ties break on note id so a stroke is reproducible.
 *
 * Deliberately greedy and local. A global best path (Viterbi over the whole
 * region) would be defensible, but a brush must answer while the pointer is
 * moving, and a stroke that re-plans its own past under the cursor would be
 * impossible to aim.
 */
function bestContinuation(from: MidiNote, candidates: readonly MidiNote[]): MidiNote | null {
  let best: MidiNote | null = null;
  let bestPitchDelta = Number.POSITIVE_INFINITY;
  let bestGap = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const pitchDelta = Math.abs(candidate.pitch - from.pitch);
    const gap = Math.abs(candidate.startTick - from.endTick);
    if (
      pitchDelta < bestPitchDelta ||
      (pitchDelta === bestPitchDelta &&
        (gap < bestGap ||
          (gap === bestGap && best !== null && candidate.id.localeCompare(best.id) < 0)))
    ) {
      best = candidate;
      bestPitchDelta = pitchDelta;
      bestGap = gap;
    }
  }
  return best;
}

const middle = (note: MidiNote) => (note.startTick + note.endTick) / 2;

/**
 * Leaves out notes that could only be reached by stepping over another one. In C-D-C the
 * second C is the nearest pitch to the first, but the line goes through the D. Half a
 * note's length decides, because transcribed notes often ring a little into the next.
 */
function withoutSteppingOver(candidates: readonly MidiNote[], direction: 1 | -1): MidiNote[] {
  if (direction === 1) {
    const limit = Math.min(...candidates.map(middle));
    return candidates.filter((note) => note.startTick < limit);
  }
  const latest = Math.max(...candidates.map(({ startTick }) => startTick));
  return candidates.filter((note) => middle(note) > latest);
}

export interface FollowWindow {
  readonly startTick: number;
  readonly endTick: number;
}

/**
 * The single connected line through `anchor`, walked outward in both
 * directions but never past `window`.
 *
 * The window is the span between where the stroke began and where the
 * pointer is now, which is what makes the gesture read as "drag along the
 * line": sweeping right extends forward, sweeping back past the anchor
 * extends behind it.
 */
export function followLineWithin(
  anchor: MidiNote,
  notes: readonly MidiNote[],
  window: FollowWindow,
  options: PhraseOptions,
): MidiNote[] {
  const startTick = Math.min(window.startTick, window.endTick);
  const endTick = Math.max(window.startTick, window.endTick);
  const index = timeIndexOf(notes);
  const taken = new Set<string>([anchor.id]);
  const line: MidiNote[] = [anchor];

  for (const direction of [1, -1] as const) {
    let head = anchor;
    for (;;) {
      // Strictly forward (or strictly back): two notes sharing an onset are a chord, not
      // a continuation, so a line must never step sideways into one. Allowing `>=` here
      // let a stroke fork onto both notes of a dyad and carry on down the wrong one.
      const near =
        direction === 1
          ? index.startingWithin(
              Math.max(startTick, head.startTick + 1),
              Math.min(endTick, head.endTick + options.maxGapTicks),
            )
          : index
              .touching(head.startTick - options.maxGapTicks, Math.min(endTick, head.startTick - 1))
              .filter((note) => note.startTick >= startTick);
      const next = bestContinuation(
        head,
        withoutSteppingOver(
          near.filter((note) => !taken.has(note.id) && notesAreConnected(head, note, options)),
          direction,
        ),
      );
      if (!next) {
        break;
      }
      taken.add(next.id);
      line.push(next);
      head = next;
    }
  }

  return line.sort((left, right) => left.startTick - right.startTick || left.pitch - right.pitch);
}

export interface FollowStroke {
  readonly anchorNoteId: string;
  readonly anchorTick: number;
}

/**
 * Notes a follow stroke covers once the pointer has reached `pointerTick`.
 * Returns an empty list when the stroke never found a note to start from —
 * a follow brush has nothing to follow off an empty patch of roll.
 */
export function followStrokeNotes(
  stroke: FollowStroke,
  notes: readonly MidiNote[],
  pointerTick: number,
  options: PhraseOptions,
): MidiNote[] {
  const anchor = notes.find((note) => note.id === stroke.anchorNoteId);
  if (!anchor) {
    return [];
  }
  return followLineWithin(
    anchor,
    notes,
    { startTick: stroke.anchorTick, endTick: pointerTick },
    options,
  );
}
