import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  invertSelection,
  keepInRange,
  keepOuterNotes,
  keepSamePitchOverlaps,
  onsetGroups,
} from "./refineSelection";

function note(
  id: string,
  pitch: number,
  startTick: number,
  endTick: number,
  velocity = 100,
): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity,
    startTick,
    endTick,
    durationTicks: endTick - startTick,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

const ids = (notes: readonly MidiNote[]) => notes.map((entry) => entry.id);

describe("onset groups", () => {
  it("groups onsets within the tolerance of the group's first onset", () => {
    const notes = [note("a", 60, 0, 100), note("b", 64, 10, 100), note("c", 67, 70, 100)];
    expect(onsetGroups(notes, 30).map(ids)).toEqual([["a", "b"], ["c"]]);
    expect(onsetGroups(notes, 80).map(ids)).toEqual([["a", "b", "c"]]);
  });

  it("keeps the top or bottom note of each chord, including ties", () => {
    const notes = [
      note("low", 48, 0, 480),
      note("mid", 55, 5, 480),
      note("high", 64, 8, 480),
      note("next", 60, 480, 960),
    ];
    expect(ids(keepOuterNotes(notes, "top", 30))).toEqual(["high", "next"]);
    expect(ids(keepOuterNotes(notes, "bottom", 30))).toEqual(["low", "next"]);
  });
});

describe("ranges, overlaps and inversion", () => {
  const notes = [
    note("a", 40, 0, 100, 30),
    note("b", 60, 50, 150, 90),
    note("c", 60, 120, 200, 110),
    note("d", 72, 300, 400, 64),
  ];

  it("keeps notes inside an inclusive range, whichever end is given first", () => {
    expect(ids(keepInRange(notes, "pitch", 60, 72))).toEqual(["b", "c", "d"]);
    expect(ids(keepInRange(notes, "velocity", 100, 50))).toEqual(["b", "d"]);
  });

  it("finds same-pitch overlaps", () => {
    expect(ids(keepSamePitchOverlaps(notes))).toEqual(["b", "c"]);
  });

  it("inverts against what can be selected", () => {
    expect(ids(invertSelection(notes, new Set(["a", "d"])))).toEqual(["b", "c"]);
  });
});
