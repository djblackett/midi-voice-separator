/**
 * Changes how fast a recording goes by without changing its pitch: a phase vocoder with
 * peak locking, written as a pure function of the samples and of where each output frame
 * is taken from. It knows nothing of clocks, tempo or workers.
 *
 * Output is made in hops. Frame `k` is centred on output sample `k * hop` and is cut from
 * the recording around `positions[k]`. The place is always worked out from the score and
 * never from the frame before, so an error cannot accumulate however long it plays.
 *
 * Each frame is analysed twice, at its place and one hop before it. What the phase of a
 * partial does over exactly one hop is then measured rather than estimated, and carrying
 * it on from the last output frame is a multiplication by one unit vector per spectral
 * peak. Where the positions advance by exactly one hop that vector is constant, so at
 * normal speed the recording comes out unchanged.
 */

/** Frames overlap four times. */
const OVERLAP = 4;
/** Two squared Hann windows at this overlap sum to 1.5 everywhere. */
const WINDOW_SUM = 1.5;
/** A peak whose surroundings gained this much energy in one hop is a new sound. */
const ATTACK_RATIO = 3;
const PEAK_REACH = 1;

/** About 85 ms: long enough to tell the notes of a chord apart, short enough for its rhythm. */
export function stretchHop(sampleRate: number): number {
  return 2 ** Math.round(Math.log2(sampleRate * 0.0853)) / OVERLAP;
}

/** Output hop `n` is complete once frame `n + FRAMES_AHEAD` has been added. */
export const FRAMES_AHEAD = OVERLAP / 2;
/** The first frame that reaches into output hop 0. */
export const FIRST_FRAME = 1 - OVERLAP / 2;

/** In-place radix-2 transform of one size, with its tables. */
class Fft {
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly swap: Uint32Array;

  constructor(readonly size: number) {
    this.cos = new Float64Array(size / 2);
    this.sin = new Float64Array(size / 2);
    for (let index = 0; index < size / 2; index += 1) {
      this.cos[index] = Math.cos((2 * Math.PI * index) / size);
      this.sin[index] = Math.sin((2 * Math.PI * index) / size);
    }
    const bits = Math.log2(size);
    this.swap = new Uint32Array(size);
    for (let index = 0; index < size; index += 1) {
      let reversed = 0;
      for (let bit = 0; bit < bits; bit += 1) reversed |= ((index >> bit) & 1) << (bits - 1 - bit);
      this.swap[index] = reversed;
    }
  }

  forward(re: Float64Array, im: Float64Array): void {
    const { size, cos, sin, swap } = this;
    for (let index = 0; index < size; index += 1) {
      const other = swap[index];
      if (other > index) {
        [re[index], re[other]] = [re[other], re[index]];
        [im[index], im[other]] = [im[other], im[index]];
      }
    }
    for (let half = 1; half < size; half *= 2) {
      const step = size / (2 * half);
      for (let start = 0; start < size; start += 2 * half) {
        for (let offset = 0; offset < half; offset += 1) {
          const a = start + offset;
          const b = a + half;
          const c = cos[offset * step];
          const s = sin[offset * step];
          const real = re[b] * c + im[b] * s;
          const imaginary = im[b] * c - re[b] * s;
          re[b] = re[a] - real;
          im[b] = im[a] - imaginary;
          re[a] += real;
          im[a] += imaginary;
        }
      }
    }
  }

  /** Without the division by the size. */
  inverse(re: Float64Array, im: Float64Array): void {
    this.forward(im, re);
  }
}

/** Samples of the recording from `first` on; what lies outside it is silence. */
export interface SampleSlice {
  readonly first: number;
  /** One or two channels. */
  readonly channels: readonly Float32Array[];
}

/**
 * One uninterrupted stretch of output. Frames must be given in order, starting with
 * `FIRST_FRAME`; every call returns the hops they complete.
 */
export class TimeStretcher {
  readonly hop: number;
  private readonly size: number;
  private readonly fft: Fft;
  private readonly window: Float64Array;
  // Two real channels travel through one complex transform, left in the real part and
  // right in the imaginary one. Rotating bin b and bin -b in opposite directions turns
  // the phase of both channels alike, which keeps the stereo image where it was.
  private readonly nowRe: Float64Array;
  private readonly nowIm: Float64Array;
  private readonly beforeRe: Float64Array;
  private readonly beforeIm: Float64Array;
  private lastRe: Float64Array;
  private lastIm: Float64Array;
  private readonly energy: Float64Array;
  private readonly outRe: Float64Array;
  private readonly outIm: Float64Array;
  private readonly peaks: Int32Array;
  private frame = FIRST_FRAME;

  constructor(sampleRate: number) {
    this.hop = stretchHop(sampleRate);
    this.size = this.hop * OVERLAP;
    const { size } = this;
    this.fft = new Fft(size);
    this.window = Float64Array.from(
      { length: size },
      (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size),
    );
    const make = () => new Float64Array(size);
    [this.nowRe, this.nowIm, this.beforeRe, this.beforeIm] = [make(), make(), make(), make()];
    [this.lastRe, this.lastIm, this.outRe, this.outIm] = [make(), make(), make(), make()];
    this.energy = new Float64Array(size / 2 + 1);
    this.peaks = new Int32Array(size / 2 + 1);
  }

  /** The samples that `positions` need, as a half-open range. */
  static reach(positions: ArrayLike<number>, hop: number): { first: number; end: number } {
    let [lowest, highest] = [Infinity, -Infinity];
    for (let index = 0; index < positions.length; index += 1) {
      lowest = Math.min(lowest, positions[index]);
      highest = Math.max(highest, positions[index]);
    }
    const half = (hop * OVERLAP) / 2;
    return { first: Math.floor(lowest) - half - hop, end: Math.ceil(highest) + half + 1 };
  }

  private analyse(slice: SampleSlice, centre: number, re: Float64Array, im: Float64Array): void {
    const { size, window } = this;
    const left = slice.channels[0];
    const right = slice.channels[1];
    const start = centre - size / 2 - slice.first;
    for (let index = 0; index < size; index += 1) {
      const at = start + index;
      const inside = at >= 0 && at < left.length;
      re[index] = inside ? left[at] * window[index] : 0;
      im[index] = inside && right ? right[at] * window[index] : 0;
    }
    this.fft.forward(re, im);
  }

  /** Turns the phases of the current frame so that every partial goes on from the last one. */
  private lockPhases(): void {
    const { size, nowRe, nowIm, beforeRe, beforeIm, lastRe, lastIm, energy, peaks } = this;
    const mask = size - 1;
    const top = size / 2;
    for (let bin = 0; bin <= top; bin += 1) {
      const mirror = (size - bin) & mask;
      energy[bin] = nowRe[bin] ** 2 + nowIm[bin] ** 2 + nowRe[mirror] ** 2 + nowIm[mirror] ** 2;
    }
    let count = 0;
    for (let bin = 0; bin <= top; bin += 1) {
      let isPeak = energy[bin] > 0;
      for (let reach = 1; isPeak && reach <= PEAK_REACH; reach += 1) {
        if (bin >= reach && energy[bin - reach] > energy[bin]) isPeak = false;
        if (bin + reach <= top && energy[bin + reach] >= energy[bin]) isPeak = false;
      }
      if (isPeak) peaks[count++] = bin;
    }
    let from = 0;
    for (let index = 0; index < count; index += 1) {
      const peak = peaks[index];
      let to = top + 1;
      if (index + 1 < count) {
        // The quietest bin between two peaks parts them.
        to = peak + 1;
        for (let bin = peak + 1; bin < peaks[index + 1]; bin += 1) {
          if (energy[bin] < energy[to]) to = bin;
        }
      }
      let [gained, had] = [0, 0];
      for (let bin = from; bin < to; bin += 1) {
        const mirror = (size - bin) & mask;
        gained += energy[bin];
        had +=
          beforeRe[bin] ** 2 + beforeIm[bin] ** 2 + beforeRe[mirror] ** 2 + beforeIm[mirror] ** 2;
      }
      const mirror = (size - peak) & mask;
      // Last output times the conjugate of the frame one hop back, summed over channels.
      let real =
        lastRe[peak] * beforeRe[peak] +
        lastIm[peak] * beforeIm[peak] +
        lastRe[mirror] * beforeRe[mirror] +
        lastIm[mirror] * beforeIm[mirror];
      let imaginary =
        lastIm[peak] * beforeRe[peak] -
        lastRe[peak] * beforeIm[peak] -
        lastIm[mirror] * beforeRe[mirror] +
        lastRe[mirror] * beforeIm[mirror];
      const length = Math.hypot(real, imaginary);
      if (gained > ATTACK_RATIO * had || !(length > 1e-12)) {
        // A new sound has no phase to carry on; its own is what makes its attack sharp.
        [real, imaginary] = [1, 0];
      } else {
        real /= length;
        imaginary /= length;
      }
      for (let bin = from; bin < to; bin += 1) {
        const other = (size - bin) & mask;
        const [re, im] = [nowRe[bin], nowIm[bin]];
        if (other === bin) continue; // the constant and the topmost bin have no phase
        nowRe[bin] = re * real - im * imaginary;
        nowIm[bin] = re * imaginary + im * real;
        const [otherRe, otherIm] = [nowRe[other], nowIm[other]];
        nowRe[other] = otherRe * real + otherIm * imaginary;
        nowIm[other] = otherIm * real - otherRe * imaginary;
      }
      from = to;
    }
  }

  /** Adds one frame per position and returns the output they complete, one array per channel. */
  render(positions: ArrayLike<number>, slice: SampleSlice): Float32Array[] {
    const { size, hop, window, outRe, outIm } = this;
    const channels = slice.channels.length;
    const firstHop = Math.max(0, this.frame - FRAMES_AHEAD);
    const hops = Math.max(0, this.frame + positions.length - FRAMES_AHEAD - firstHop);
    const output = Array.from({ length: channels }, () => new Float32Array(hops * hop));
    const scale = 1 / (size * WINDOW_SUM);
    for (let index = 0; index < positions.length; index += 1) {
      const centre = Math.round(positions[index]);
      this.analyse(slice, centre, this.nowRe, this.nowIm);
      if (this.frame > FIRST_FRAME) {
        this.analyse(slice, centre - hop, this.beforeRe, this.beforeIm);
        this.lockPhases();
      }
      this.lastRe.set(this.nowRe);
      this.lastIm.set(this.nowIm);
      this.fft.inverse(this.nowRe, this.nowIm);
      for (let at = 0; at < size; at += 1) {
        const weight = window[at] * scale;
        outRe[at] += this.nowRe[at] * weight;
        outIm[at] += this.nowIm[at] * weight;
      }
      const done = this.frame - FRAMES_AHEAD - firstHop;
      if (done >= 0) {
        for (let at = 0; at < hop; at += 1) {
          output[0][done * hop + at] = outRe[at];
          if (channels > 1) output[1][done * hop + at] = outIm[at];
        }
      }
      outRe.copyWithin(0, hop);
      outIm.copyWithin(0, hop);
      outRe.fill(0, size - hop);
      outIm.fill(0, size - hop);
      this.frame += 1;
    }
    return output;
  }
}
