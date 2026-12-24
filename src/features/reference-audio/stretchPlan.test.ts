import { describe, expect, it } from "vitest";
import type { ReferenceMap } from "../../domain/audio/referenceAlignment";
import { FIRST_FRAME, FRAMES_AHEAD, stretchHop, TimeStretcher } from "./timeStretch";
import { StretchPlan } from "./stretchPlan";

const RATE = 48_000;
const HOP = stretchHop(RATE);
const PIN = (1.5 * HOP) / RATE;
const map = (scale = 1, offset = 0): ReferenceMap => ({
  knots: [{ score: offset, audio: 0 }],
  scales: [scale],
});

describe("StretchPlan", () => {
  // Sixteenths at 150 bpm, a flam and a long rest.
  const attacks = Float64Array.from([0.5, 0.6, 0.7, 0.8, 0.86, 1.2, 4]);

  it.each([
    [0.5, 1],
    [0.75, 1],
    [1.25, 1],
    [1, 1.03],
    [0.5, 0.5],
    [1.25, 2],
  ])("at speed %f and scale %f: exact at attacks, rising, and never far off", (rate, scale) => {
    const plan = new StretchPlan(map(scale, 0.2), attacks, rate, PIN);
    for (const attack of attacks) {
      expect(plan.at(0.2 + attack / scale)).toBeCloseTo(attack, 9);
    }
    let before = plan.at(-1);
    for (let score = -1; score < 6; score += 0.001 * rate) {
      const at = plan.at(score);
      expect(at).toBeGreaterThanOrEqual(before);
      expect(Math.abs(at - (score - 0.2) * scale)).toBeLessThanOrEqual(
        PIN * Math.max(1, Math.abs(rate * scale - 1)) + 1e-9,
      );
      before = at;
    }
  });

  it("follows the mapping where nothing is struck", () => {
    const plan = new StretchPlan(map(), new Float64Array(), 0.5, PIN);
    expect(plan.at(3.21)).toBeCloseTo(3.21);
  });

  it.each([0.5, 0.75, 1.25])("keeps attacks sharp and on time at speed %f", (rate) => {
    // Clicks at sixteenths of 120 bpm over a held tone.
    const struck = Array.from({ length: 24 }, (_, index) => 0.25 + index * 0.125);
    const input = Float32Array.from(
      { length: 4 * RATE },
      (_, index) => 0.05 * Math.sin((2 * Math.PI * 220 * index) / RATE),
    );
    for (const at of struck) {
      for (let index = 0; index < 48; index += 1) input[Math.round(at * RATE) + index] += 0.8;
    }
    const plan = new StretchPlan(map(), Float64Array.from(struck), rate, PIN);
    const hops = Math.floor((3 * RATE) / rate / HOP);
    const positions = Array.from(
      { length: hops + FRAMES_AHEAD - FIRST_FRAME },
      (_, index) => plan.at((((FIRST_FRAME + index) * HOP) / RATE) * rate) * RATE,
    );
    const [output] = new TimeStretcher(RATE).render(positions, { first: 0, channels: [input] });
    for (const at of struck.slice(0, 20)) {
      const centre = Math.round((at / rate) * RATE);
      const reach = Math.round(0.04 * RATE);
      let [top, where, energy, near] = [0, 0, 0, 0];
      for (let index = -reach; index < reach; index += 1) {
        const change = output[centre + index] - output[centre + index - 1];
        energy += change * change;
        if (index >= -96 && index < 144) near += change * change;
        if (Math.abs(change) > top) [top, where] = [Math.abs(change), index];
      }
      // The click's edges fall within a millisecond of their time, not smeared around it.
      expect(Math.abs(where)).toBeLessThanOrEqual(50);
      expect(near / energy).toBeGreaterThan(0.6);
    }
  });
});
