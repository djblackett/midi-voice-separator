/**
 * What is worked out once from a decoded recording: a pyramid of smallest and largest
 * sample values for drawing, the places where something is struck, and where the first
 * sound is. Scrolling and zooming only ever read this.
 */

const BUCKET = 256;
const LEVEL_FACTOR = 4;
/** Attack detection looks at blocks of about 2.7 ms. */
const BLOCK_SECONDS = 1 / 375;
/** A struck sound multiplies the energy of the last 40 ms at least this much. */
const ATTACK_GAIN = 4;
const ATTACK_MEMORY_BLOCKS = 15;
const ATTACK_SPACING_SECONDS = 0.05;
/** Per sample, on the difference signal: well under anything one would call a sound. */
const ENERGY_FLOOR = 1e-7;
/** Work done before letting the page breathe. */
const SLICE_SAMPLES = 2_000_000;

export interface DecodedRecording {
  readonly sampleRate: number;
  readonly length: number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}

interface PeakLevel {
  readonly bucket: number;
  /** Smallest and largest value of each bucket, alternating. */
  readonly values: Float32Array;
}

export interface RecordingAnalysis {
  readonly levels: readonly PeakLevel[];
  /** Seconds of the recording, rising. */
  readonly attacks: Float64Array;
  /** Where the silence before the music ends, or `null` for a silent file. */
  readonly firstSoundSeconds: number | null;
}

export class AnalysisAbandoned extends Error {}

const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function analyseRecording(
  recording: DecodedRecording,
  isWanted: () => boolean = () => true,
): Promise<RecordingAnalysis> {
  const { length, sampleRate } = recording;
  const channels = channelsOf(recording);
  const base = new Float32Array(Math.ceil(length / BUCKET) * 2);
  const block = Math.max(32, Math.round(sampleRate * BLOCK_SECONDS));
  const energies = new Float32Array(Math.ceil(length / block));
  const left = channels[0];
  const right = channels[1] ?? left;
  for (let from = 0; from < length; from += SLICE_SAMPLES) {
    if (from > 0) {
      await breathe();
      if (!isWanted()) throw new AnalysisAbandoned();
    }
    const to = Math.min(length, from + SLICE_SAMPLES);
    // Slices need not end where buckets and blocks do, so both are accumulated.
    for (let index = from; index < to; index += 1) {
      const [a, b] = [left[index], right[index]];
      const at = (index >> 8) * 2;
      const low = a < b ? a : b;
      const high = a > b ? a : b;
      if ((index & (BUCKET - 1)) === 0) {
        base[at] = low;
        base[at + 1] = high;
      } else {
        if (low < base[at]) base[at] = low;
        if (high > base[at + 1]) base[at + 1] = high;
      }
      const change = index === 0 ? a + b : a + b - left[index - 1] - right[index - 1];
      energies[(index / block) | 0] += change * change;
    }
  }
  const levels: PeakLevel[] = [{ bucket: BUCKET, values: base }];
  while (levels[levels.length - 1].values.length > 2 * 512) {
    const { bucket, values } = levels[levels.length - 1];
    const count = Math.ceil(values.length / 2 / LEVEL_FACTOR);
    const next = new Float32Array(count * 2);
    for (let index = 0; index < count; index += 1) {
      const start = index * LEVEL_FACTOR * 2;
      let [low, high] = [values[start], values[start + 1]];
      const end = Math.min(values.length, start + LEVEL_FACTOR * 2);
      for (let at = start + 2; at < end; at += 2) {
        if (values[at] < low) low = values[at];
        if (values[at + 1] > high) high = values[at + 1];
      }
      next[index * 2] = low;
      next[index * 2 + 1] = high;
    }
    levels.push({ bucket: bucket * LEVEL_FACTOR, values: next });
  }
  return {
    levels,
    attacks: findAttacks(energies, block, sampleRate),
    firstSoundSeconds: findFirstSound(channels, levels, sampleRate),
  };
}

export function channelsOf(recording: DecodedRecording): Float32Array[] {
  // More than two channels are rare in a mix; the front pair carries it.
  return Array.from({ length: Math.min(2, recording.numberOfChannels) }, (_, channel) =>
    recording.getChannelData(channel),
  );
}

function findAttacks(energies: Float32Array, block: number, sampleRate: number): Float64Array {
  const floor = ENERGY_FLOOR * block;
  const spacing = Math.ceil((ATTACK_SPACING_SECONDS * sampleRate) / block);
  const found: number[] = [];
  let memory = 0;
  let last = -Infinity;
  for (let index = 0; index < energies.length; index += 1) {
    const average = memory / ATTACK_MEMORY_BLOCKS;
    if (
      energies[index] > ATTACK_GAIN * (average + floor) &&
      index - last > spacing &&
      energies[index] > 10 * floor
    ) {
      found.push((index * block) / sampleRate);
      last = index;
    }
    memory += energies[index];
    if (index >= ATTACK_MEMORY_BLOCKS) memory -= energies[index - ATTACK_MEMORY_BLOCKS];
    if (memory < 0) memory = 0;
  }
  return Float64Array.from(found);
}

function findFirstSound(
  channels: readonly Float32Array[],
  levels: readonly PeakLevel[],
  sampleRate: number,
): number | null {
  let loudest = 0;
  for (const value of levels[levels.length - 1].values)
    loudest = Math.max(loudest, Math.abs(value));
  if (loudest < 1e-4) return null;
  const threshold = Math.max(loudest * 0.03, 1e-4);
  const { values } = levels[0];
  for (let index = 0; index < values.length; index += 2) {
    if (values[index] > -threshold && values[index + 1] < threshold) continue;
    const start = (index / 2) * BUCKET;
    const end = Math.min(channels[0].length, start + BUCKET);
    for (let at = start; at < end; at += 1) {
      if (channels.some((data) => Math.abs(data[at]) >= threshold)) return at / sampleRate;
    }
  }
  return null;
}

/**
 * Smallest and largest sample between neighbouring `edges` (recording seconds, rising),
 * alternating; both are `NaN` where there is no recording. The cost follows the number of
 * columns and not the length of the recording: a column reads a handful of buckets or,
 * close up, its own few samples.
 */
export function waveformColumns(
  recording: DecodedRecording,
  analysis: RecordingAnalysis,
  edges: ArrayLike<number>,
): Float32Array {
  const { sampleRate, length } = recording;
  const channels = channelsOf(recording);
  const columns = new Float32Array(Math.max(0, edges.length - 1) * 2).fill(NaN);
  for (let column = 0; column + 1 < edges.length; column += 1) {
    const from = Math.max(0, Math.floor(edges[column] * sampleRate));
    const to = Math.min(length, Math.max(from + 1, Math.floor(edges[column + 1] * sampleRate)));
    if (edges[column + 1] <= 0 || from >= length) continue;
    let [low, high] = [Infinity, -Infinity];
    let level: PeakLevel | null = null;
    for (const candidate of analysis.levels) {
      if (candidate.bucket * 2 <= to - from) level = candidate;
    }
    if (level) {
      const { bucket, values } = level;
      const end = Math.min(values.length / 2, Math.ceil(to / bucket));
      for (let index = Math.floor(from / bucket); index < end; index += 1) {
        if (values[index * 2] < low) low = values[index * 2];
        if (values[index * 2 + 1] > high) high = values[index * 2 + 1];
      }
    } else {
      for (const data of channels) {
        for (let index = from; index < to; index += 1) {
          if (data[index] < low) low = data[index];
          if (data[index] > high) high = data[index];
        }
      }
    }
    columns[column * 2] = low;
    columns[column * 2 + 1] = high;
  }
  return columns;
}
