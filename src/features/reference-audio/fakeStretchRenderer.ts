import { stretchHop, type SampleSlice } from "./timeStretch";
import type { StretchRenderer, StretchStream } from "./stretchRenderer";

/**
 * Stands in for the stretcher in scheduling tests. Its output is not sound: every sample
 * holds the recording second it is taken from, so a test can read off what is played when.
 * Pieces are delivered only when the test says so.
 */
export class FakeStretchRenderer implements StretchRenderer {
  failed = false;
  onFailure: (() => void) | null = null;
  isHeld = false;
  openStreams = 0;
  private held: (() => void)[] = [];

  warm() {}
  dispose() {}

  fail() {
    this.failed = true;
    this.onFailure?.();
  }

  async release() {
    this.isHeld = false;
    // A delivered piece asks for the next one.
    for (let turn = 0; turn < 50; turn += 1) {
      for (const deliver of this.held.splice(0)) deliver();
      await Promise.resolve();
    }
  }

  open(sampleRate: number): StretchStream {
    const hop = stretchHop(sampleRate);
    let isFirst = true;
    this.openStreams += 1;
    return {
      render: (positions: Float64Array, slice: SampleSlice) => {
        // As with the real one, the first call brings the frame before hop 0 along, and
        // every call ends two frames after its last hop.
        const lead = isFirst ? 1 : -2;
        const hops = positions.length + (isFirst ? -3 : 0);
        isFirst = false;
        const output = new Float32Array(hops * hop);
        for (let index = 0; index < hops; index += 1) {
          // Only the places are known, not the ones before: extrapolate where needed.
          const at = Math.max(0, index + lead);
          const next = Math.min(positions.length - 1, at + 1);
          const step = positions[next] - positions[next - 1];
          const base = positions[at] + (index + lead - at) * step;
          for (let sample = 0; sample < hop; sample += 1) {
            output[index * hop + sample] = (base + (step * sample) / hop) / sampleRate;
          }
        }
        const result = slice.channels.map(() => output);
        return new Promise((resolve) => {
          if (this.isHeld) this.held.push(() => resolve(result));
          else resolve(result);
        });
      },
      close: () => {
        this.openStreams -= 1;
      },
    };
  }
}
