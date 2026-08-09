import type { TimeSignature } from "./midiProject";

/**
 * The bar grid: where each measure starts and ends, derived from the
 * project's time-signature map.
 *
 * Nothing else in the app needed bars until now — playback works in ticks
 * and seconds, and the piano roll's gridlines are drawn per beat — so this
 * is the first place the notion is made explicit.
 */

export interface Bar {
  readonly index: number;
  readonly startTick: number;
  /** Exclusive. */
  readonly endTick: number;
}

export interface BarGridInput {
  readonly ppq: number;
  readonly timeSignatures: readonly TimeSignature[];
  readonly durationTicks: number;
}

/** A file with no time-signature event is 4/4, as the SMF spec says. */
const DEFAULT_TIME_SIGNATURE: TimeSignature = { tick: 0, numerator: 4, denominator: 4 };

/**
 * Guards against a malformed file (a zero-length bar, or a duration in the
 * millions against a 1-tick bar) spinning the generator forever. A real
 * chiptune is a few hundred bars.
 */
const MAX_BARS = 20000;

export function barLengthTicks(signature: TimeSignature, ppq: number): number {
  const numerator = signature.numerator > 0 ? signature.numerator : 4;
  const denominator = signature.denominator > 0 ? signature.denominator : 4;
  return Math.max(1, Math.round(numerator * (4 / denominator) * ppq));
}

/**
 * Every bar from tick 0 through `durationTicks`. A time-signature change
 * restarts the count at its own tick, which is what a notation program
 * does — a change mid-bar begins a new bar there rather than retroactively
 * re-barring what came before.
 */
export function buildBarGrid(input: BarGridInput): Bar[] {
  const ppq = Math.max(1, input.ppq);
  const signatures = [...input.timeSignatures].sort((left, right) => left.tick - right.tick);
  if (signatures.length === 0 || signatures[0].tick > 0) {
    signatures.unshift(DEFAULT_TIME_SIGNATURE);
  }

  const bars: Bar[] = [];
  const end = Math.max(0, input.durationTicks);

  for (let index = 0; index < signatures.length; index += 1) {
    const signature = signatures[index];
    const segmentStart = Math.max(0, signature.tick);
    const nextSignatureTick = index + 1 < signatures.length ? signatures[index + 1].tick : null;
    const segmentEnd = nextSignatureTick ?? end;
    const length = barLengthTicks(signature, ppq);

    for (let tick = segmentStart; tick < segmentEnd; tick += length) {
      if (bars.length >= MAX_BARS) {
        return bars;
      }
      bars.push({
        index: bars.length,
        startTick: tick,
        // A bar is truncated by a meter change, never by the end of the
        // piece: the final bar stays a whole measure so a short project
        // still has one full bar to group against.
        endTick:
          nextSignatureTick === null ? tick + length : Math.min(tick + length, nextSignatureTick),
      });
    }
  }

  // A project shorter than one bar still has the bar it starts in, so a
  // one-note file is not silently ungrouped.
  if (bars.length === 0) {
    const length = barLengthTicks(signatures[0], ppq);
    bars.push({ index: 0, startTick: 0, endTick: length });
  }
  return bars;
}

/** The bar containing `tick`, or `null` when it falls past the grid. */
export function barIndexAtTick(bars: readonly Bar[], tick: number): number | null {
  for (const bar of bars) {
    if (tick >= bar.startTick && tick < bar.endTick) {
      return bar.index;
    }
  }
  return null;
}
