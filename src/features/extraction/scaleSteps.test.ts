import { describe, expect, it } from "vitest";
import { tonalSegments } from "../../domain/midi/harmonyState";
import type { MidiNote } from "../../domain/midi/midiProject";
import { namedTonality } from "../../domain/midi/tonality";
import { planScaleSteps } from "./scaleSteps";

const note = (pitch: number, startTick = 0, channel = 0) =>
  ({ id: `${pitch}@${startTick}`, pitch, startTick, channel }) as MidiNote;
const cMajor = tonalSegments({ global: namedTonality(0, "major"), regions: [] }, 10_000);

/** Where each pitch lands, in the order given. */
function moved(pitches: readonly number[], steps: number, segments = cMajor) {
  const plan = planScaleSteps(pitches.map((pitch) => note(pitch)), segments, steps); // prettier-ignore
  if (!plan.ok) throw new Error(plan.reason);
  const delta = new Map([...plan.moves].flatMap(([by, ids]) => ids.map((id) => [id, by] as const)));
  return pitches.map((pitch) => pitch + delta.get(`${pitch}@0`)!);
}

describe("moving by scale steps", () => {
  it("keeps to the scale, so that thirds stay thirds of the key", () => {
    expect(moved([60, 64, 67], 1)).toEqual([62, 65, 69]);
    expect(moved([60, 64, 67], -1)).toEqual([59, 62, 65]);
    expect(moved([60, 64, 71], 7)).toEqual([72, 76, 83]);
  });

  it("comes back to where it began for every note of the scale", () => {
    const scale = [48, 50, 52, 53, 55, 57, 59, 60];
    for (const steps of [1, 2, 3, -2]) {
      expect(moved(moved(scale, steps), -steps)).toEqual(scale);
    }
  });

  it("keeps the alteration of a note outside the scale", () => {
    // C sharp is a raised C, and becomes a raised D.
    expect(moved([61], 1)).toEqual([63]);
    expect(planScaleSteps([note(61), note(60)], cMajor, 1)).toMatchObject({ ok: true, altered: 1 });
  });

  it("follows the key declared where each note starts", () => {
    const segments = tonalSegments(
      {
        global: namedTonality(0, "major"),
        regions: [{ id: "r", startTick: 960, endTick: 1920, tonality: namedTonality(4, "major") }],
      },
      10_000,
    );
    const plan = planScaleSteps([note(64, 0), note(64, 960)], segments, 1);
    expect(plan.ok && [...plan.moves]).toEqual([
      [1, ["64@0"]],
      [2, ["64@960"]],
    ]);
  });

  it("moves all of them or none", () => {
    const partly = tonalSegments(
      {
        global: null,
        regions: [{ id: "r", startTick: 0, endTick: 100, tonality: namedTonality(0, "major") }],
      },
      10_000,
    );
    expect(planScaleSteps([note(60), note(62, 500)], partly, 1)).toMatchObject({ ok: false });
    expect(planScaleSteps([note(60), note(127)], cMajor, 1)).toMatchObject({ ok: false });
    expect(planScaleSteps([note(0)], cMajor, -1)).toMatchObject({ ok: false });
    expect(planScaleSteps([note(60), note(38, 0, 9)], cMajor, 1)).toMatchObject({ ok: false });
  });
});
