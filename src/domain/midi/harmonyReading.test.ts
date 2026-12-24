import { describe, expect, it } from "vitest";
import {
  chordName,
  leadingSuggestion,
  spanAt,
  type ChordQuality,
  type TonalSpan,
} from "./harmonyReading";
import { namedTonality, tonalityLabel } from "./tonality";

const chord = (root: number, quality: ChordQuality) => ({ chord: { root, quality } });

describe("chord names", () => {
  it("name an inversion or pedal by its bass, and spell by the tonality", () => {
    expect(chordName(chord(9, "Minor7"), 9, null)).toBe("Am7");
    expect(chordName(chord(9, "Minor7"), 7, null)).toBe("Am7/G");
    expect(chordName(chord(10, "Major"), null, null)).toBe("A#");
    expect(chordName(chord(10, "Major"), 2, namedTonality(5, "major"))).toBe("Bb/D");
  });
});

describe("spans", () => {
  const spans: TonalSpan[] = [
    { start: 0, end: 100, tonic: 0, mode: "Major" },
    { start: 100, end: 150, tonic: 9, mode: "Minor" },
    { start: 200, end: 260, tonic: 9, mode: "Minor" },
    { start: 260, end: 900, tonic: 4, mode: null },
  ];

  it("are found by time, half-open", () => {
    expect(spanAt(spans, 99)).toBe(spans[0]);
    expect(spanAt(spans, 100)).toBe(spans[1]);
    expect(spanAt(spans, 150)).toBeNull();
    expect(spanAt(spans, 900)).toBeNull();
    expect(spanAt([], 0)).toBeNull();
  });

  it("suggest the key that lasts longest, never the declared collection itself", () => {
    expect(tonalityLabel(leadingSuggestion(spans)!)).toBe("A natural minor");
    expect(leadingSuggestion([spans[3]])).toBeNull();
  });
});
