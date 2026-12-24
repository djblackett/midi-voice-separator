import { describe, expect, it } from "vitest";
import { FIRST_FRAME, FRAMES_AHEAD, stretchHop, TimeStretcher } from "./timeStretch";

const RATE = 48_000;
const HOP = stretchHop(RATE);

/** Stretches `input` so that it goes by at `speed`, in chunks of `chunk` hops. */
function stretch(input: Float32Array[], speed: number, hops: number, chunk = hops): Float32Array[] {
  const stretcher = new TimeStretcher(RATE);
  const output = input.map(() => new Float32Array(hops * HOP));
  let frame = FIRST_FRAME;
  let written = 0;
  while (written < hops) {
    const until = Math.min(hops, written + chunk);
    const positions: number[] = [];
    while (frame < until + FRAMES_AHEAD) positions.push(frame++ * HOP * speed);
    const part = stretcher.render(positions, { first: 0, channels: input });
    part.forEach((data, channel) => output[channel].set(data, written * HOP));
    written = until;
  }
  return output;
}

const tone = (seconds: number, frequencies: readonly number[]) =>
  Float32Array.from({ length: Math.round(seconds * RATE) }, (_, index) =>
    frequencies.reduce(
      (sum, hz, voice) => sum + 0.2 * Math.sin((2 * Math.PI * hz * index) / RATE + voice),
      0,
    ),
  );

/** Amplitude of one frequency in a stretch of samples, with a Hann window. */
function amplitude(data: Float32Array, hz: number, from: number, length: number): number {
  let [re, im] = [0, 0];
  for (let index = 0; index < length; index += 1) {
    const weight = 1 - Math.cos((2 * Math.PI * index) / length);
    const angle = (2 * Math.PI * hz * index) / RATE;
    re += data[from + index] * weight * Math.cos(angle);
    im += data[from + index] * weight * Math.sin(angle);
  }
  return (2 * Math.hypot(re, im)) / length;
}

/** The frequency near `hz` with the largest amplitude, to a twentieth of a cent. */
function pitchNear(data: Float32Array, hz: number, from: number, length: number): number {
  let [best, low, high] = [hz, hz * 2 ** (-60 / 1200), hz * 2 ** (60 / 1200)];
  for (let round = 0; round < 5; round += 1) {
    const step = (high - low) / 12;
    let top = -1;
    for (let candidate = low; candidate <= high + step / 2; candidate += step) {
      const level = amplitude(data, candidate, from, length);
      if (level > top) [top, best] = [level, candidate];
    }
    [low, high] = [best - step, best + step];
  }
  return best;
}
const cents = (a: number, b: number) => 1200 * Math.log2(a / b);

describe("TimeStretcher", () => {
  it("returns the recording itself at normal speed", () => {
    const input = [tone(1, [220, 277.2, 330]), tone(1, [110, 554.4])];
    const output = stretch(input, 1, 40);
    for (const channel of [0, 1]) {
      let worst = 0;
      for (let index = 0; index < 40 * HOP; index += 1) {
        // Before the recording there is silence, which the first frames also cover.
        worst = Math.max(worst, Math.abs(output[channel][index] - input[channel][index]));
      }
      expect(worst).toBeLessThan(1e-5);
    }
  });

  // Partials less than three bins apart (a third below middle C) share a window's main lobe
  // and waver a little; coarser peak picking once made a fifth in the bass vanish.
  it.each([
    [0.5, 3],
    [0.75, 3],
    [1.25, 3],
    [0.5, 0.6, [65.41, 98, 130.81]],
    [0.75, 0.6, [65.41, 98, 130.81]],
    [0.5, 0.1, [261.63, 329.63, 392, 523.25]],
  ])(
    "at speed %f keeps the pitch of a chord to a cent and its level to %f dB",
    (speed, decibels, chord = [130.81, 164.81, 196, 261.63, 659.26]) => {
      const [output] = stretch([tone(4, chord)], speed, Math.floor((3.6 * RATE) / speed / HOP));
      const from = 24_000;
      for (const hz of chord) {
        expect(Math.abs(cents(pitchNear(output, hz, from, 48_000), hz))).toBeLessThan(1);
        for (let index = 0; index < 8; index += 1) {
          const level = amplitude(output, hz, from + index * 9_000, 9_000) / 0.2;
          expect(Math.abs(20 * Math.log10(level))).toBeLessThan(decibels);
        }
      }
    },
  );

  it("keeps the left and right channels in their relation", () => {
    const mono = tone(2, [220, 440]);
    const [left, right] = stretch([mono, mono.map((value) => value * 0.5)], 0.5, 100);
    let worst = 0;
    for (let index = 0; index < left.length; index += 1) {
      worst = Math.max(worst, Math.abs(left[index] * 0.5 - right[index]));
    }
    expect(worst).toBeLessThan(1e-6);
  });

  it("does not depend on how the output is cut into chunks", () => {
    const input = [tone(2, [196, 311.1])];
    const whole = stretch(input, 0.75, 90)[0];
    const cut = stretch(input, 0.75, 90, 7)[0];
    expect(cut).toEqual(whole);
  });
});
