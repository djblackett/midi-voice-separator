import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  invertSelection,
  keepInRange,
  keepOuterNotes,
  keepSamePitchOverlaps,
  notesOfPitch,
  onsetGroups,
  countPitchClasses,
  keepPitchClass,
  selectSamePitch,
  selectSamePitchClass,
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

describe("notes of the same pitch", () => {
  const notes = [
    note("bass-c", 48, 0, 100),
    note("bass-c-far", 48, 90_000, 90_100),
    note("bass-c-high", 60, 100, 200),
    note("lead-c", 48, 0, 100),
    note("lead-e", 52, 0, 100),
    note("lead-e-later", 52, 400, 500),
    note("free-c", 48, 0, 100),
    note("free-c-later", 48, 300, 400),
  ];
  const ownerOf = (id: string) => (id.startsWith("free") ? null : id.split("-")[0]);
  const ids = (selected: readonly MidiNote[]) => selected.map(({ id }) => id);
  const pick = (...wanted: string[]) => notes.filter(({ id }) => wanted.includes(id));

  it("stays with the exact pitch and the owning part, however far away", () => {
    expect(ids(selectSamePitch(notes, pick("bass-c"), ownerOf))).toEqual(["bass-c", "bass-c-far"]);
  });

  it("treats the unassigned notes as one part", () => {
    expect(ids(selectSamePitch(notes, pick("free-c-later"), ownerOf))).toEqual([
      "free-c",
      "free-c-later",
    ]);
  });

  it("pairs each pitch with its own part instead of mixing them", () => {
    expect(ids(selectSamePitch(notes, pick("bass-c", "lead-e"), ownerOf))).toEqual([
      "bass-c",
      "bass-c-far",
      "lead-e",
      "lead-e-later",
    ]);
  });

  it("finds nothing for no selection, and never what may not be selected", () => {
    expect(selectSamePitch(notes, [], ownerOf)).toEqual([]);
    const selectable = notes.filter(({ id }) => id !== "bass-c-far");
    expect(ids(selectSamePitch(selectable, pick("bass-c"), ownerOf))).toEqual(["bass-c"]);
  });

  it("finds a pitch class in every octave, within the part of the selected note", () => {
    expect(ids(selectSamePitchClass(notes, pick("bass-c"), ownerOf))).toEqual([
      "bass-c",
      "bass-c-far",
      "bass-c-high",
    ]);
    // C in Bass and E in Lead, never the C in Lead.
    expect(ids(selectSamePitchClass(notes, pick("bass-c", "lead-e"), ownerOf))).toEqual([
      "bass-c",
      "bass-c-far",
      "bass-c-high",
      "lead-e",
      "lead-e-later",
    ]);
  });

  it("leaves drums out: their note numbers are not pitches", () => {
    const drum = { ...note("bass-drum", 36, 0, 10), channel: 9 };
    expect(ids(selectSamePitchClass([...notes, drum], pick("bass-c"), ownerOf))).not.toContain(
      "bass-drum",
    );
    expect(selectSamePitchClass([...notes, drum], [drum], ownerOf)).toEqual([]);
    expect(countPitchClasses([drum, ...pick("bass-c", "bass-c-high", "lead-e")])).toEqual([
      { pitchClass: 0, count: 2 },
      { pitchClass: 4, count: 1 },
    ]);
    expect(ids(keepPitchClass([...notes, drum], 4))).toEqual(["lead-e", "lead-e-later"]);
  });

  it("answers a piano key for the given parts only", () => {
    expect(ids(notesOfPitch(notes, 48, new Set(["lead"]), ownerOf))).toEqual(["lead-c"]);
    expect(ids(notesOfPitch(notes, 48, new Set([null, "lead"]), ownerOf))).toEqual([
      "lead-c",
      "free-c",
      "free-c-later",
    ]);
    expect(notesOfPitch(notes, 49, new Set(["lead"]), ownerOf)).toEqual([]);
  });
});
