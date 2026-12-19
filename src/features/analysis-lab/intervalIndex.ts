/**
 * Read-only index over time intervals, for drawing only what is on screen.
 *
 * Items are sorted by start; a running maximum of the end ticks lets a window
 * query skip, in O(log n), everything that ended before the window began. That
 * matters on a dense score: tens of thousands of chord spans and links exist,
 * but a frame touches a few hundred.
 */
export interface Interval {
  readonly start: number;
  readonly end: number;
}

export class IntervalIndex<T extends Interval> {
  private readonly sorted: readonly T[];
  private readonly runningEnd: readonly number[];

  constructor(items: readonly T[]) {
    this.sorted = items.slice().sort((a, b) => a.start - b.start || a.end - b.end);
    let maximum = -Infinity;
    this.runningEnd = this.sorted.map((item) => {
      maximum = Math.max(maximum, item.end);
      return maximum;
    });
  }

  get size(): number {
    return this.sorted.length;
  }

  get items(): readonly T[] {
    return this.sorted;
  }

  /** Items overlapping the half-open window [from, to), in start order. */
  overlapping(from: number, to: number, limit = Number.POSITIVE_INFINITY): T[] {
    const result: T[] = [];
    // First index whose running end passes the window start.
    let low = 0;
    let high = this.runningEnd.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (this.runningEnd[middle] > from) {
        high = middle;
      } else {
        low = middle + 1;
      }
    }
    for (let i = low; i < this.sorted.length && result.length < limit; i += 1) {
      const item = this.sorted[i];
      if (item.start >= to) {
        break;
      }
      if (item.end > from || (item.start === item.end && item.start >= from)) {
        result.push(item);
      }
    }
    return result;
  }

  /** The item covering `tick` with the latest start, if any. */
  at(tick: number): T | null {
    const found = this.overlapping(tick, tick + 1);
    return found.length > 0 ? found[found.length - 1] : null;
  }
}
