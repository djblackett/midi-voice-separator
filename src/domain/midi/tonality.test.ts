import { describe, expect, it } from "vitest";
import {
  customTonality,
  describeSignature,
  isInTonality,
  keysOfSignature,
  namedTonality,
  pitchClassesIn,
  pitchClassName,
  readTonality,
  SCALES,
  tonalityLabel,
  type ScaleId,
} from "./tonality";

type Named = Exclude<ScaleId, "custom">;

/** Written out independently of the table under test, as whole and half steps. */
const STEPS: Record<Named, string> = {
  major: "2212221",
  dorian: "2122212",
  phrygian: "1222122",
  lydian: "2221221",
  mixolydian: "2212212",
  minor: "2122122",
  locrian: "1221222",
  harmonicMinor: "2122131",
  melodicMinor: "2122221",
  phrygianDominant: "1312122",
};

const names = (tonic: number, scale: Named) => {
  const tonality = namedTonality(tonic, scale);
  return pitchClassesIn(tonality.mask)
    .map((pitchClass) => (pitchClass - tonic + 12) % 12)
    .sort((a, b) => a - b)
    .map((degree) => pitchClassName(tonic + degree, tonality))
    .join(" ");
};

describe("named tonalities", () => {
  it("covers every scale in the table", () => {
    expect(SCALES.map(({ id }) => id).sort()).toEqual(Object.keys(STEPS).sort());
  });

  it.each(Object.entries(STEPS) as [Named, string][])(
    "%s holds exactly its notes on every tonic, in every octave",
    (scale, steps) => {
      expect([...steps].reduce((sum, step) => sum + Number(step), 0)).toBe(12);
      for (let tonic = 0; tonic < 12; tonic += 1) {
        const expected = new Set<number>();
        let at = tonic;
        for (const step of steps) {
          expected.add(at % 12);
          at += Number(step);
        }
        const tonality = namedTonality(tonic, scale);
        for (let pitch = 0; pitch < 128; pitch += 1) {
          expect(isInTonality(tonality, pitch)).toBe(expected.has(pitch % 12));
        }
      }
    },
  );

  it("writes one letter per degree, with the fewest accidentals", () => {
    expect(names(4, "phrygian")).toBe("E F G A B C D");
    expect(names(5, "major")).toBe("F G A Bb C D E");
    expect(names(9, "harmonicMinor")).toBe("A B C D E F G#");
    expect(names(4, "phrygianDominant")).toBe("E F G# A B C D");
    expect(names(1, "major")).toBe("Db Eb F Gb Ab Bb C");
    expect(names(1, "minor")).toBe("C# D# E F# G# A B");
    expect(names(0, "locrian")).toBe("C Db Eb F Gb Ab Bb");
  });

  it("writes notes outside on the side the collection leans to", () => {
    expect(pitchClassName(1, namedTonality(4, "phrygian"))).toBe("C#");
    expect(pitchClassName(6, namedTonality(5, "major"))).toBe("Gb");
    expect(pitchClassName(6)).toBe("F#");
  });
});

describe("custom collections", () => {
  it("keeps any set of notes, with or without a tonic", () => {
    const tonality = customTonality(0b1000_1001_0001, 0)!;
    expect(pitchClassesIn(tonality.mask)).toEqual([0, 4, 7, 11]);
    expect(isInTonality(tonality, 67)).toBe(true);
    expect(isInTonality(tonality, 62)).toBe(false);
    expect(tonalityLabel(tonality)).toBe("Custom on C (4 notes)");
    expect(tonalityLabel(customTonality(0b1000_1001_0001, null)!)).toBe("Custom (4 notes)");
  });

  it("refuses an empty one, which would put every note outside", () => {
    expect(customTonality(0, 0)).toBeNull();
    expect(customTonality(0x1000, 0)).toBeNull();
  });
});

describe("reading stored tonalities", () => {
  it("restores what was stored, and takes a named scale's notes from its name", () => {
    const phrygian = namedTonality(4, "phrygian");
    expect(readTonality(JSON.parse(JSON.stringify(phrygian)))).toEqual(phrygian);
    expect(readTonality({ ...phrygian, mask: 1 })).toEqual(phrygian);
    const custom = customTonality(0b101, null);
    expect(readTonality(JSON.parse(JSON.stringify(custom)))).toEqual(custom);
  });

  it.each([null, "E Phrygian", {}, { scale: "phrygian", tonic: 12 }, { scale: "custom", mask: 0 }])(
    "reads %j as nothing declared",
    (value) => expect(readTonality(value)).toBeNull(),
  );
});

describe("key signatures", () => {
  it("names both familiar keys, since the signature does not choose", () => {
    const labels = (sharps: number) => {
      const { major, minor } = keysOfSignature({ sharps });
      return [tonalityLabel(major), tonalityLabel(minor)];
    };
    expect(labels(0)).toEqual(["C major", "A natural minor"]);
    expect(labels(-3)).toEqual(["Eb major", "C natural minor"]);
    expect(labels(4)).toEqual(["E major", "C# natural minor"]);
    expect(describeSignature({ sharps: -1 })).toBe("1 flat");
    expect(describeSignature({ sharps: 2 })).toBe("2 sharps");
  });
});
