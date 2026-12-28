import { describe, expect, it } from "vitest";
import { filterStructures, layersFor, type Structure } from "./musicalStructures";
import { structureAnnotations } from "./structureAnnotations";
import type { MidiNote } from "../../domain/midi/midiProject";

const place = (index: number, startTick: number, endTick: number, noteIds: string[]) => ({
  ref: { kind: "figure" as const, index: 0, occurrence: index },
  startTick,
  endTick,
  noteIds,
  detail: "",
});
const motif: Structure = {
  id: "figure:0",
  kind: "melody",
  title: "Melodic motif of 2 notes",
  detail: "",
  places: [place(0, 0, 100, ["a", "b"]), place(1, 500, 600, ["c", "d"])],
};
const key: Structure = {
  id: "keys:C major",
  kind: "keys",
  title: "C major",
  detail: "",
  places: [{ ...place(0, 0, 1000, ["a"]), ref: { kind: "centre", index: 0 } }],
};
const context = {
  view: { startTick: 450, endTick: 900 },
  loop: { startTick: 100, endTick: 500 },
  selectedIds: new Set(["b"]),
};
const kinds = new Set(["melody", "keys"] as const);

describe("listing structures", () => {
  const list = (filter: Parameters<typeof filterStructures>[2], of: ReadonlySet<"melody" | "keys"> = kinds) =>
    filterStructures([motif, key], of, filter, context).map(({ structure, matching }) => [structure.id, matching]); // prettier-ignore

  it("keeps an entry when one of its places qualifies, and says which", () => {
    expect(list("all")).toEqual([["figure:0", [0, 1]], ["keys:C major", [0]]]); // prettier-ignore
    expect(list("view")).toEqual([["figure:0", [1]], ["keys:C major", [0]]]); // prettier-ignore
    // The loop only touches both places at an edge, which is not inside.
    expect(list("loop")).toEqual([["keys:C major", [0]]]);
    expect(list("selection")).toEqual([["figure:0", [0]]]);
    expect(list("all", new Set(["keys"]))).toEqual([["keys:C major", [0]]]);
  });

  it("asks the engine only for what the kinds need", () => {
    expect(layersFor(new Set(["melody"]))).toEqual({ harmony: false, figures: true });
    expect(layersFor(new Set(["chords"]))).toEqual({ harmony: true, figures: false });
    expect(layersFor(new Set(["uncertain"]))).toEqual({ harmony: true, figures: true });
  });
});

describe("marks on the roll", () => {
  const pitches: [string, number][] = [["a", 60], ["b", 64], ["c", 65], ["d", 69]]; // prettier-ignore
  const notes = new Map(pitches.map(([id, pitch]) => [id, { id, pitch } as MidiNote]));

  it("draws only the kinds switched on, and the entry being looked at", () => {
    const marks = (overlays: ReadonlySet<"melody" | "keys">, active = false) =>
      structureAnnotations([motif, key], overlays, active ? { structure: motif, place: 1 } : null, null, notes); // prettier-ignore
    expect(marks(new Set())).toEqual({ spans: [], frames: [], links: [], outlines: [] });
    expect(marks(new Set(["keys"])).spans.map(({ label }) => label)).toEqual(["C major"]);
    expect(marks(new Set(["melody"])).frames).toHaveLength(2);
    const looking = marks(new Set(), true).frames;
    expect(looking.map(({ dashed, lowestPitch }) => [dashed, lowestPitch])).toEqual([
      [true, 60],
      [false, 65],
    ]);
  });
});
