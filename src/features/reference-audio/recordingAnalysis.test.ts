import { describe, expect, it } from "vitest";
import { analyseRecording, AnalysisAbandoned, waveformColumns } from "./recordingAnalysis";

const RATE = 48_000;
function recording(length: number, fill: (index: number, channel: number) => number, channels = 2) {
  const data = Array.from({ length: channels }, (_, channel) =>
    Float32Array.from({ length }, (_value, index) => fill(index, channel)),
  );
  return {
    sampleRate: RATE,
    length,
    numberOfChannels: channels,
    getChannelData: (channel: number) => data[channel],
  };
}

describe("analyseRecording", () => {
  it("draws the same extremes at every zoom as the samples have", async () => {
    let seed = 1;
    const noise = recording(5_000_000, () => {
      seed = (seed * 48_271) % 2_147_483_647;
      return (seed / 2_147_483_647) * 2 - 1;
    });
    const analysis = await analyseRecording(noise);
    for (const seconds of [0.002, 0.4, 7, 100]) {
      const from = 1.2345;
      const edges = Array.from({ length: 11 }, (_, index) => from + (index * seconds) / 10);
      const columns = waveformColumns(noise, analysis, edges);
      for (let column = 0; column < 10; column += 1) {
        const [a, b] = [edges[column], edges[column + 1]].map((at) => Math.floor(at * RATE));
        let [low, high] = [Infinity, -Infinity];
        for (const channel of [0, 1]) {
          for (const value of noise.getChannelData(channel).subarray(a, b)) {
            low = Math.min(low, value);
            high = Math.max(high, value);
          }
        }
        // A bucket may reach a little beyond the column, never short of it.
        expect(columns[column * 2]).toBeLessThanOrEqual(low);
        expect(columns[column * 2 + 1]).toBeGreaterThanOrEqual(high);
        if (seconds < 0.01) expect(columns[column * 2]).toBe(low);
      }
    }
  });

  it("leaves columns outside the recording empty", async () => {
    const short = recording(RATE, () => 0.5, 1);
    const columns = waveformColumns(short, await analyseRecording(short), [-1, -0.5, 0.5, 1.5, 2]);
    expect(columns[0]).toBeNaN();
    expect(columns[3]).toBeCloseTo(0.5);
    expect(columns[5]).toBeCloseTo(0.5);
    expect(columns[7]).toBeNaN();
  });

  it("finds what is struck and the first sound", async () => {
    const at = [0.75, 1, 1.25, 1.5, 2.1];
    const music = recording(3 * RATE, (index) => {
      const seconds = index / RATE;
      const latest = at.filter((start) => start <= seconds).pop();
      return latest === undefined
        ? 0
        : 0.5 *
            Math.exp((latest - seconds) * 12) *
            Math.sin(2 * Math.PI * 330 * (seconds - latest));
    });
    const { attacks, firstSoundSeconds } = await analyseRecording(music);
    expect(attacks).toHaveLength(at.length);
    at.forEach((start, index) => expect(Math.abs(attacks[index] - start)).toBeLessThan(0.006));
    expect(firstSoundSeconds).toBeGreaterThanOrEqual(0.75);
    expect(firstSoundSeconds).toBeLessThan(0.752);
  });

  it("knows a silent file, and stops when no longer wanted", async () => {
    const silent = recording(5_000_000, () => 0, 1);
    expect((await analyseRecording(silent)).firstSoundSeconds).toBeNull();
    await expect(analyseRecording(silent, () => false)).rejects.toBeInstanceOf(AnalysisAbandoned);
  });
});
