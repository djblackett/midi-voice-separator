import { describe, expect, test } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { distinctDurations, splitByLength, suggestLengthThreshold } from "./lengthSplit";

function n(id: string, durationTicks: number): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 100,
    startTick: 0,
    endTick: durationTicks,
    durationTicks,
  } as MidiNote;
}

describe("suggestLengthThreshold", () => {
  test("suggests the boundary at the largest length ratio", () => {
    // 16ths/8ths (120, 240) vs beat-long chord tones (480, 960) at ppq 480
    const notes = [120, 120, 240, 480, 960, 960].map((d, i) => n(`n${i}`, d));
    // 120→240 and 240→480 tie at 2x; 480→960 also 2x. Earliest pair wins: 240.
    expect(suggestLengthThreshold(notes)).toBe(240);
  });

  test("picks the widest ratio gap between short fills and long chords", () => {
    const notes = [60, 120, 120, 480, 960, 960].map((d, i) => n(`n${i}`, d));
    expect(suggestLengthThreshold(notes)).toBe(480);
  });

  test("ratio, not difference: 30 vs 60 splits before 900 vs 1000", () => {
    expect(suggestLengthThreshold([n("a", 30), n("b", 60), n("c", 900), n("d", 1000)])).toBe(900);
  });

  test("returns null for one note or one distinct length", () => {
    expect(suggestLengthThreshold([])).toBeNull();
    expect(suggestLengthThreshold([n("a", 240)])).toBeNull();
    expect(suggestLengthThreshold([n("a", 240), n("b", 240)])).toBeNull();
  });

  test("tolerates zero-length notes", () => {
    expect(suggestLengthThreshold([n("a", 0), n("b", 480)])).toBe(480);
  });
});

describe("splitByLength", () => {
  test("puts a note exactly on the threshold in long, preserving order", () => {
    const { long, short } = splitByLength([n("a", 120), n("b", 480), n("c", 960)], 480);
    expect(long.map((x) => x.id)).toEqual(["b", "c"]);
    expect(short.map((x) => x.id)).toEqual(["a"]);
  });
});

describe("distinctDurations", () => {
  test("dedupes and sorts", () => {
    expect(distinctDurations([n("a", 480), n("b", 120), n("c", 480)])).toEqual([120, 480]);
  });
});
