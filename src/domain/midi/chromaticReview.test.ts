import { describe, expect, it } from "vitest";
import { buildChromaticReview, findOutsideNotes, stepReview } from "./chromaticReview";
import { applyHarmonyCommand, EMPTY_HARMONY, tonalSegments } from "./harmonyState";
import type { MidiNote } from "./midiProject";
import { namedTonality } from "./tonality";

function note(id: string, startTick: number, pitch: number, channel = 0): MidiNote {
  return {
    id,
    sourceTrackIndex: 0,
    channel,
    voiceId: "voice-1",
    pitch,
    startTick,
    endTick: startTick + 100,
    velocity: 90,
    durationTicks: 100,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

const NOTES = [
  note("c#5", 700, 73),
  note("c#4", 100, 61),
  note("d#", 200, 63),
  note("e", 300, 64),
  note("drum", 0, 37, 9),
  note("late", 1000, 61),
];
const owner = (id: string) => (id === "d#" ? null : "bass");
const declared = [
  { kind: "declareGlobal", tonality: namedTonality(4, "phrygian") } as const,
  {
    kind: "addRegion",
    startTick: 1000,
    endTick: 2000,
    tonality: namedTonality(9, "harmonicMinor"),
  } as const,
  { kind: "markIntentional", notes: [{ id: "c#4", pitch: 61 }] } as const,
].reduce((state, command) => applyHarmonyCommand(state, command, () => true), EMPTY_HARMONY);
const segments = tonalSegments(declared, 2000);

describe("chromatic review", () => {
  it("groups by declaration, part and pitch class, in time order", () => {
    const review = buildChromaticReview(NOTES, segments, declared, owner, [null, "bass"]);
    expect(
      review.sections.map(({ regionId, owner, groups }) => [
        regionId === null ? "global" : "region",
        owner,
        groups.map(({ pitchClass, open, intentional }) => [
          pitchClass,
          open.map(({ id }) => id),
          intentional.map(({ id }) => id),
        ]),
      ]),
    ).toEqual([
      ["global", null, [[3, ["d#"], []]]],
      ["global", "bass", [[1, ["c#5"], ["c#4"]]]],
      ["region", "bass", [[1, ["late"], []]]],
    ]);
    expect([review.openCount, review.intentionalCount]).toEqual([3, 1]);
  });

  it("marks the same notes on the roll, and never drums", () => {
    const { outside, intentional } = findOutsideNotes(NOTES, segments, declared);
    expect([...outside].sort()).toEqual(["c#4", "c#5", "d#", "late"]);
    expect([...intentional]).toEqual(["c#4"]);
  });

  it("finds nothing without a declaration", () => {
    const none = tonalSegments(EMPTY_HARMONY, 2000);
    expect(findOutsideNotes(NOTES, none, EMPTY_HARMONY).outside.size).toBe(0);
    expect(buildChromaticReview(NOTES, none, EMPTY_HARMONY, owner, []).sections).toEqual([]);
  });

  it("questions the declaration when a third of the notes under it do not fit", () => {
    const scale = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
    const melody = scale.map((pitch, index) => note(`m${index}`, index * 10, pitch));
    const under = (tonic: number) => {
      const state = { ...EMPTY_HARMONY, global: namedTonality(tonic, "major") };
      return buildChromaticReview(melody, tonalSegments(state, 200), state, owner, []).doubtful;
    };
    expect(under(0)).toEqual([]);
    // One accidental away: few notes outside, so the notes are the question.
    expect(under(7)).toEqual([]);
    expect(under(6)).toMatchObject([{ regionId: null, judged: 12 }]);
  });
});

describe("stepReview", () => {
  const notes = [note("a", 0, 61), note("b", 10, 61), note("b8", 10, 73), note("c", 20, 61)];
  const without = (...ids: string[]) => notes.filter(({ id }) => !ids.includes(id));

  it("walks both ways and wraps round", () => {
    expect(stepReview(notes, null, 1)?.id).toBe("a");
    expect(stepReview(notes, null, -1)?.id).toBe("c");
    expect(stepReview(notes, notes[1], 1)?.id).toBe("b8");
    expect(stepReview(notes, notes[3], 1)?.id).toBe("a");
    expect(stepReview(notes, notes[0], -1)?.id).toBe("c");
    expect(stepReview([], notes[0], 1)).toBeNull();
  });

  it("skips no note after the one shown has left the group", () => {
    expect(stepReview(without("a"), notes[0], 1)?.id).toBe("b");
    expect(stepReview(without("b"), notes[1], 1)?.id).toBe("b8");
    expect(stepReview(without("b8"), notes[2], -1)?.id).toBe("b");
    expect(stepReview(without("c"), notes[3], 1)?.id).toBe("a");
    expect(stepReview(without("a"), notes[0], -1)?.id).toBe("c");
  });
});
