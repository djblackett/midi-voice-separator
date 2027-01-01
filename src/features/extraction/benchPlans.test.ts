import { describe, it, expect } from "vitest";
import { align, compare, checkBatch, velocityPlan, correction } from "./benchPlans";
import { materialProject, stressMaterial } from "./extractionTestMaterial";
import { materializeNoteEdits, emptyNoteEdits } from "../../domain/midi/noteEdits";
import { transposeNotes } from "../../domain/midi/noteTransforms";
import type { PatternMatch } from "../../domain/midi/patternProposals";

const project = materialProject(stressMaterial(8));
const event = (id: string, pitch: number, startTick = 0, durationTicks = 120) => ({
  ...project.notes[0],
  id,
  pitch,
  startTick,
  durationTicks,
  endTick: startTick + durationTicks,
});
const seed = [event("s", 60), event("e", 63, 240)];
const anchor = event("a", 65, 960);
const target = event("b", 67, 1210, 201);
const live = {
  documentId: "fixture",
  notes: [...seed, anchor, target],
  ownership: {},
  scope: [...seed, anchor, target],
};
const write = { id: "b", before: 67, after: 69 };

describe("musical workbench", () => {
  it("compares crossing readings and a sustained bass versus changing attacks", () => {
    const bass = event("bass", 37, 0, 960);
    const left = event("left", 64, 240),
      right = event("right", 65, 240);
    const end = event("last", 78, 1800);
    const a = [bass, left, end],
      b = [bass, right, end];
    expect(compare(a, b, 480)).toEqual({
      shared: [bass, end],
      onlyA: [left],
      onlyB: [right],
      union: [...a, right],
      regions: [{ startTick: 240, endTick: 360 }],
    });
    expect(compare([bass, end], [left], 480).regions).toHaveLength(2);
    expect(velocityPlan(a, 0, 99)).not.toEqual(velocityPlan(b, 0, 99));
    expect(velocityPlan(a, 361, 99)).toEqual(velocityPlan(b, 361, 99));
    expect(compare(a, a, 480).regions).toEqual([]);
  });
  it("keeps transposition and local variation distinct, with missing and null cases", () => {
    expect(correction(seed, [anchor, target], 1, 0, 1, true).write).toEqual(write);
    expect(correction(seed, [anchor, target], 1, 0, 1, false).write?.after).toBe(68);
    for (const rule of [true, false]) {
      expect(
        correction(seed, [anchor, { ...target, pitch: 69 }], 1, 0, 1, rule).write,
      ).toBeUndefined();
      expect(correction(seed, [anchor, undefined], 1, 0, 1, rule).write).toBeUndefined();
    }
    expect(
      correction(seed, [{ ...anchor, pitch: 126 }, target], 1, 0, 1, true).write,
    ).toBeUndefined();
    const pair = {
      sourceId: "s",
      targetId: "a",
      pitchError: 0,
      onsetErrorTicks: 0,
      durationErrorTicks: 0,
    };
    const index = new Map(live.notes.map((n) => [n.id, n]));
    const match = { pairs: [pair] } as unknown as PatternMatch;
    expect(align(match, seed, index)).toEqual([anchor, undefined]);
    expect(align({ ...match, pairs: [pair, { ...pair, sourceId: "e" }] }, seed, index)).toBeNull();
  });
  it("blocks changed ownership, deletion, replacement, hidden notes, protection and competing anchors", () => {
    for (const changed of [
      { ownership: {} },
      { documentId: "other" },
      { notes: live.notes.slice(0, -1) },
      { scope: seed },
      { notes: [...live.notes] },
    ]) {
      expect(checkBatch(live, { ...live, ...changed }, [write], new Set()).moves).toBeUndefined();
    }
    expect(checkBatch(live, live, [write], new Set(["b"])).error).toBeTruthy();
    for (const change of [{ after: 68 }, { after: 128 }, { before: 66 }, { id: "gone" }])
      expect(
        checkBatch(live, live, [write, { ...write, ...change }], new Set()).moves,
      ).toBeUndefined();
  });
  it("coalesces duplicates and independently checks every field after the real transform", () => {
    const moves = checkBatch(live, live, [write, write], new Set()).moves!;
    const base = { ...project, notes: live.notes };
    let edits = emptyNoteEdits();
    for (const [delta, ids] of moves) edits = transposeNotes(base, edits, ids, delta);
    expect(materializeNoteEdits(base, edits)).toEqual([...seed, anchor, { ...target, pitch: 69 }]);
    expect(target.pitch).toBe(67);
  });
});
