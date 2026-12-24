import { describe, expect, it } from "vitest";
import {
  applyHarmonyCommand,
  EMPTY_HARMONY,
  isIntentional,
  isOutside,
  MAX_REGIONS,
  segmentAt,
  tonalSegments,
  type HarmonyCommand,
  type HarmonyState,
} from "./harmonyState";
import { namedTonality, sameTonality, tonalityLabel } from "./tonality";

const E_PHRYGIAN = namedTonality(4, "phrygian");
const A_MINOR = namedTonality(9, "harmonicMinor");
const G_MAJOR = namedTonality(7, "major");

const run = (commands: readonly HarmonyCommand[], from: HarmonyState = EMPTY_HARMONY) =>
  commands.reduce((state, command) => applyHarmonyCommand(state, command, () => true), from);
const region = (startTick: number, endTick: number, tonality = A_MINOR): HarmonyCommand => ({
  kind: "addRegion",
  startTick,
  endTick,
  tonality,
});
const shape = (state: HarmonyState) =>
  state.regions.map(
    ({ startTick, endTick, tonality }) =>
      `${startTick}-${endTick} ${tonality ? tonalityLabel(tonality) : "none"}`,
  );

describe("tonal regions", () => {
  it("overlapping: the last edit wins, and what it cuts keeps the rest", () => {
    const state = run([region(0, 1000), region(400, 600, G_MAJOR)]);
    expect(shape(state)).toEqual([
      "0-400 A harmonic minor",
      "400-600 G major",
      "600-1000 A harmonic minor",
    ]);
    expect(new Set(state.regions.map(({ id }) => id)).size).toBe(3);
    expect(shape(run([region(300, 1200, G_MAJOR)], state))).toEqual([
      "0-300 A harmonic minor",
      "300-1200 G major",
    ]);
  });

  it("moves a boundary over a neighbour, which gives way", () => {
    const state = run([region(0, 400), region(400, 800, G_MAJOR)]);
    const [first] = state.regions;
    const moved = run(
      [{ kind: "changeRegion", regionId: first.id, range: { startTick: 0, endTick: 500 } }],
      state,
    );
    expect(shape(moved)).toEqual(["0-500 A harmonic minor", "500-800 G major"]);
    expect(moved.regions[0].id).toBe(first.id);
  });

  it("changes the tonality alone, and removal returns the passage to the global one", () => {
    const state = run([{ kind: "declareGlobal", tonality: E_PHRYGIAN }, region(0, 400)]);
    const regionId = state.regions[0].id;
    const changed = run([{ kind: "changeRegion", regionId, tonality: G_MAJOR }], state);
    expect(shape(changed)).toEqual(["0-400 G major"]);
    const removed = run([{ kind: "removeRegion", regionId }], changed);
    expect(tonalSegments(removed, 800)).toEqual([
      { startTick: 0, endTick: 800, tonality: E_PHRYGIAN, regionId: null },
    ]);
  });

  it("returns the same state for a change that changes nothing or makes no sense", () => {
    const state = run([{ kind: "declareGlobal", tonality: G_MAJOR }, region(0, 400)]);
    const regionId = state.regions[0].id;
    for (const command of [
      { kind: "declareGlobal", tonality: namedTonality(7, "major") },
      { kind: "changeRegion", regionId, tonality: A_MINOR },
      { kind: "changeRegion", regionId, range: { startTick: 400, endTick: 400 } },
      { kind: "changeRegion", regionId: "region-99", tonality: G_MAJOR },
      { kind: "removeRegion", regionId: "region-99" },
      region(500, 500),
      region(-1, 500),
    ] satisfies HarmonyCommand[]) {
      expect(run([command], state)).toBe(state);
    }
  });

  it("refuses more regions than the chord reader takes", () => {
    const full = run(Array.from({ length: MAX_REGIONS }, (_, i) => region(i * 10, i * 10 + 10)));
    expect(full.regions).toHaveLength(MAX_REGIONS);
    expect(run([region(9000, 9010)], full)).toBe(full);
  });

  it("agrees with painting ticks one by one, for random edits", () => {
    let seed = 7;
    const random = (limit: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * limit);
    };
    const choices = [E_PHRYGIAN, A_MINOR, G_MAJOR, null];
    let state = run([{ kind: "declareGlobal", tonality: E_PHRYGIAN }]);
    // The model: what each tick was last told, `undefined` for the global declaration.
    const model = new Array<(typeof choices)[number] | undefined>(100).fill(undefined);
    for (let step = 0; step < 400; step += 1) {
      const target = state.regions[random(state.regions.length + 1)];
      if (target && random(3) === 0) {
        state = run([{ kind: "removeRegion", regionId: target.id }], state);
        model.fill(undefined, target.startTick, target.endTick);
      } else {
        const startTick = random(90);
        const endTick = startTick + 1 + random(100 - startTick);
        const tonality = target && random(2) === 0 ? target.tonality : choices[random(4)];
        if (target && random(2) === 0) {
          model.fill(undefined, target.startTick, target.endTick);
          state = run(
            [
              {
                kind: "changeRegion",
                regionId: target.id,
                tonality,
                range: { startTick, endTick },
              },
            ],
            state,
          );
        } else {
          state = run([{ kind: "addRegion", startTick, endTick, tonality }], state);
        }
        model.fill(tonality, startTick, endTick);
      }
      const segments = tonalSegments(state, 100);
      expect(new Set(state.regions.map(({ id }) => id)).size).toBe(state.regions.length);
      expect(segments[0].startTick).toBe(0);
      segments.slice(1).forEach((s, i) => expect(s.startTick).toBe(segments[i].endTick));
      const wrong = model.findIndex((said, tick) => {
        const { tonality, regionId } = segmentAt(segments, tick);
        return said === undefined
          ? regionId !== null || !sameTonality(tonality, E_PHRYGIAN)
          : regionId === null || !sameTonality(tonality, said);
      });
      expect(wrong).toBe(-1);
    }
  });
});

describe("notes outside a declaration", () => {
  const segments = tonalSegments(
    run([
      { kind: "declareGlobal", tonality: E_PHRYGIAN },
      { ...(region(480, 960) as object), tonality: null } as HarmonyCommand,
      region(960, 1440, G_MAJOR),
    ]),
    1920,
  );

  it("judges a note where it starts, a boundary belonging to what follows", () => {
    // F sharp: outside E Phrygian, inside G major.
    expect(isOutside(segments, { startTick: 0, pitch: 66 })).toBe(true);
    // Held from Phrygian into the undeclared passage and beyond: still judged at its onset.
    expect(isOutside(segments, { startTick: 479, pitch: 66 })).toBe(true);
    expect(isOutside(segments, { startTick: 480, pitch: 66 })).toBeNull();
    expect(isOutside(segments, { startTick: 959, pitch: 66 })).toBeNull();
    expect(isOutside(segments, { startTick: 960, pitch: 66 })).toBe(false);
    expect(isOutside(segments, { startTick: 1440, pitch: 66 })).toBe(true);
    expect(isOutside(segments, { startTick: 99_999, pitch: 66 })).toBe(true);
  });

  it("covers an empty project", () => {
    expect(tonalSegments(EMPTY_HARMONY, 0)).toHaveLength(1);
  });
});

describe("intentional marks", () => {
  const marked = run([{ kind: "markIntentional", notes: [{ id: "n", pitch: 61 }] }]);

  it("count while the pitch class stays, in any octave", () => {
    expect(isIntentional(marked, { id: "n", pitch: 61 })).toBe(true);
    expect(isIntentional(marked, { id: "n", pitch: 73 })).toBe(true);
    expect(isIntentional(marked, { id: "n", pitch: 60 })).toBe(false);
    expect(isIntentional(marked, { id: "other", pitch: 61 })).toBe(false);
  });

  it("are not made for notes that do not exist, and clearing twice changes nothing", () => {
    const command: HarmonyCommand = { kind: "markIntentional", notes: [{ id: "x", pitch: 1 }] };
    expect(applyHarmonyCommand(marked, command, () => false)).toBe(marked);
    const cleared = run([{ kind: "clearIntentional", noteIds: ["n"] }], marked);
    expect(cleared.intentional.size).toBe(0);
    expect(run([{ kind: "clearIntentional", noteIds: ["n"] }], cleared)).toBe(cleared);
  });
});

describe("chord names", () => {
  it("are kept as written, trimmed, and give way to later ones", () => {
    const state = run([
      { kind: "addChord", startTick: 0, endTick: 960, label: "  Am   (add9) " },
      { kind: "addChord", startTick: 480, endTick: 960, label: "E7" },
      { kind: "addChord", startTick: 0, endTick: 100, label: "   " },
    ]);
    expect(state.chords.map(({ label, endTick }) => [label, endTick])).toEqual([
      ["Am (add9)", 480],
      ["E7", 960],
    ]);
    const chordId = state.chords[0].id;
    expect(run([{ kind: "changeChord", chordId, label: " " }], state)).toBe(state);
    expect(run([{ kind: "changeChord", chordId, label: "Am" }], state).chords[0].label).toBe("Am");
    expect(run([{ kind: "removeChord", chordId }], state).chords).toHaveLength(1);
  });
});
