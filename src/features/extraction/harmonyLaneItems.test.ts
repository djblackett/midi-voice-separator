import { describe, expect, it } from "vitest";
import type { ChordQuality, HarmonyReading, ReadingSpan } from "../../domain/midi/harmonyReading";
import { EMPTY_HARMONY, tonalSegments, type HarmonyState } from "../../domain/midi/harmonyState";
import { namedTonality } from "../../domain/midi/tonality";
import { laneChords, laneTonalities } from "./harmonyLaneItems";

const span = (
  start: number,
  end: number,
  root: number,
  quality: ChordQuality,
  verdict: ReadingSpan["verdict"] = "chord",
): ReadingSpan => ({
  start,
  end,
  verdict,
  readings:
    verdict === "chord" || verdict === "unclear"
      ? [{ chord: { root, quality }, support: 80, sounding: 0, missing: 0, other: 0 }]
      : [],
  rootSupport: 80,
  bass: root,
});
const reading: HarmonyReading = {
  frameTicks: 120,
  spans: [
    span(0, 400, 10, "Major"),
    span(400, 500, 0, "Fifth", "sparse"),
    span(500, 900, 5, "Major", "unclear"),
  ],
  tonality: [
    { start: 0, end: 600, tonic: 5, mode: "Major" },
    { start: 600, end: 900, tonic: 2, mode: "Minor" },
  ],
};
const show = (items: readonly { label: string; startTick: number; endTick: number }[]) =>
  items.map(({ label, startTick, endTick }) => `${startTick}-${endTick} ${label}`);
const undeclared = tonalSegments(EMPTY_HARMONY, 1000);

describe("harmony lane", () => {
  it("shows readings with their doubt, spelled by the suggested key", () => {
    expect(show(laneChords(reading, [], undeclared))).toEqual(["0-400 Bb", "500-900 F?"]);
  });

  it("never lets a reading cover a chord the musician named", () => {
    const named = [
      { id: "chord-1", startTick: 100, endTick: 200, label: "Gm7" },
      { id: "chord-2", startTick: 350, endTick: 600, label: "C9" },
    ];
    expect(show(laneChords(reading, named, undeclared))).toEqual([
      "0-100 Bb",
      "100-200 Gm7",
      "200-350 Bb",
      "350-600 C9",
      "600-900 F?",
    ]);
    expect(show(laneChords(null, named, undeclared))).toEqual(["100-200 Gm7", "350-600 C9"]);
  });

  it("keeps declarations apart from suggestions, which fill only undeclared time", () => {
    const state: HarmonyState = {
      ...EMPTY_HARMONY,
      regions: [
        { id: "region-1", startTick: 200, endTick: 300, tonality: namedTonality(4, "phrygian") },
        { id: "region-2", startTick: 300, endTick: 700, tonality: null },
      ],
    };
    const items = laneTonalities(tonalSegments(state, 1000), reading);
    expect(show(items)).toEqual([
      "0-200 F major?",
      "200-300 E Phrygian",
      "300-700 No tonality",
      "700-900 D natural minor?",
    ]);
    expect(items.map(({ kind }) => kind)).toEqual(["suggested", "declared", "none", "suggested"]);
    const declared = tonalSegments({ ...state, global: namedTonality(0, "major") }, 1000);
    expect(laneTonalities(declared, reading).some(({ kind }) => kind === "suggested")).toBe(false);
  });
});
