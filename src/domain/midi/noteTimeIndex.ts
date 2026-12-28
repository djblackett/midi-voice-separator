import type { MidiNote } from "./midiProject";

/**
 * Notes in onset order with a running maximum of their ends, so that "which notes are
 * near this moment?" costs a binary search instead of a pass over the whole piece.
 */
export class NoteTimeIndex {
  readonly sorted: readonly MidiNote[];
  private readonly runningEnd: Float64Array;

  constructor(notes: readonly MidiNote[]) {
    this.sorted = [...notes].sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
    this.runningEnd = new Float64Array(this.sorted.length);
    let reach = Number.NEGATIVE_INFINITY;
    this.sorted.forEach((note, index) => {
      reach = Math.max(reach, note.endTick);
      this.runningEnd[index] = reach;
    });
  }

  /** Position of the first note starting at or after `tick`. */
  firstFrom(tick: number): number {
    let low = 0;
    let high = this.sorted.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (this.sorted[middle].startTick < tick) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Position from which on at least one note reaches `tick`. Nothing before it does. */
  firstReaching(tick: number): number {
    let low = 0;
    let high = this.runningEnd.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (this.runningEnd[middle] < tick) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Notes starting within [from, to], both included. */
  startingWithin(from: number, to: number): MidiNote[] {
    const found: MidiNote[] = [];
    for (let i = this.firstFrom(from); i < this.sorted.length; i += 1) {
      if (this.sorted[i].startTick > to) break;
      found.push(this.sorted[i]);
    }
    return found;
  }

  /** Notes that touch [from, to]: they start by `to` and end no earlier than `from`. */
  touching(from: number, to: number): MidiNote[] {
    const found: MidiNote[] = [];
    for (let i = this.firstReaching(from); i < this.sorted.length; i += 1) {
      const note = this.sorted[i];
      if (note.startTick > to) break;
      if (note.endTick >= from) found.push(note);
    }
    return found;
  }
}

const indexes = new WeakMap<readonly MidiNote[], NoteTimeIndex>();

/** The index of a note list. The lists here are immutable, so it is built once. */
export function timeIndexOf(notes: readonly MidiNote[]): NoteTimeIndex {
  let index = indexes.get(notes);
  if (!index) {
    index = new NoteTimeIndex(notes);
    indexes.set(notes, index);
  }
  return index;
}
