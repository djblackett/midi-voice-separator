import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  DEFAULT_SNAP,
  findOverlaps,
  planDraw,
  planJoin,
  planMove,
  planResize,
  planSplit,
  snapDeltaTicks,
  snapStepTicks,
  summarizeNotes,
} from "./noteEditing";

const PPQ = 480;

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

const unowned = () => null;

describe("snapping", () => {
  it("moves by whole steps in relative mode, keeping micro-timing", () => {
    expect(snapStepTicks(PPQ, DEFAULT_SNAP)).toBe(120);
    // A note 7 ticks late stays 7 ticks late after the move.
    expect(snapDeltaTicks(487, 130, PPQ, DEFAULT_SNAP)).toBe(120);
    expect(snapDeltaTicks(487, 170, PPQ, DEFAULT_SNAP)).toBe(120);
    expect(snapDeltaTicks(487, 190, PPQ, DEFAULT_SNAP)).toBe(240);
  });

  it("lands the anchor on a grid line in grid mode", () => {
    const grid = { mode: "grid" as const, denominator: 16 as const };
    expect(487 + snapDeltaTicks(487, 130, PPQ, grid)).toBe(600);
  });

  it("is exact with snapping off or bypassed", () => {
    expect(snapDeltaTicks(487, 13.4, PPQ, { ...DEFAULT_SNAP, mode: "off" })).toBe(13);
    expect(snapDeltaTicks(487, 13.4, PPQ, DEFAULT_SNAP, true)).toBe(13);
  });
});

describe("planMove and planResize", () => {
  it("moves a group earlier until its earliest note reaches tick zero, and says so", () => {
    const notes = [note("a", 60, 100, 200), note("b", 64, 300, 400)];
    expect(planMove(notes, -40, 0)).toEqual({ deltaTicks: -40, deltaPitch: 0, limited: false });
    expect(planMove(notes, -500, 0)).toEqual({ deltaTicks: -100, deltaPitch: 0, limited: true });
    expect(planMove([note("c", 126, 0, 10)], 0, 5)).toEqual({
      deltaTicks: 0,
      deltaPitch: 1,
      limited: true,
    });
  });

  it("never shortens a note below one tick", () => {
    const notes = [note("a", 60, 100, 160), note("b", 60, 300, 500)];
    expect(planResize(notes, -50)).toEqual({ deltaTicks: -50, limited: false });
    expect(planResize(notes, -100)).toEqual({ deltaTicks: -59, limited: true });
    expect(planResize(notes, 30)).toEqual({ deltaTicks: 30, limited: false });
  });
});

describe("planDraw", () => {
  it("expands a drawn span to the grid, and a click becomes one step", () => {
    expect(planDraw(130, 350, PPQ, DEFAULT_SNAP)).toEqual({ startTick: 120, endTick: 360 });
    expect(planDraw(130, 130, PPQ, DEFAULT_SNAP)).toEqual({ startTick: 120, endTick: 240 });
    expect(planDraw(130, 350, PPQ, { ...DEFAULT_SNAP, mode: "off" })).toEqual({
      startTick: 130,
      endTick: 350,
    });
  });
});

describe("planJoin", () => {
  it("joins touching and near fragments of one pitch; the earliest survives", () => {
    const notes = [
      note("a1", 60, 0, 100),
      note("a2", 60, 100, 200),
      note("a3", 60, 230, 300),
      note("far", 60, 2000, 2100),
      note("b", 62, 0, 100),
    ];
    expect(planJoin(notes, 60, unowned)).toEqual({
      survivors: [{ id: "a1", endTick: 300 }],
      absorbed: ["a2", "a3"],
    });
  });

  it("never joins notes of different owners", () => {
    const owners: Record<string, string> = { x: "bass", y: "melody" };
    const notes = [note("x", 60, 0, 100), note("y", 60, 100, 200)];
    expect(planJoin(notes, 60, (id) => owners[id] ?? null)).toEqual({
      survivors: [],
      absorbed: [],
    });
  });

  it("keeps the longest end when fragments overlap", () => {
    const notes = [note("a", 60, 0, 500), note("b", 60, 100, 200)];
    expect(planJoin(notes, 0, unowned).survivors).toEqual([{ id: "a", endTick: 500 }]);
  });
});

describe("planSplit", () => {
  it("splits only notes that sound across the split point", () => {
    const notes = [note("a", 60, 0, 480), note("b", 62, 240, 480), note("c", 64, 480, 960)];
    expect(planSplit(notes, 240).shortened.map((entry) => entry.id)).toEqual(["a"]);
    expect(planSplit(notes, 480).shortened).toEqual([]);
  });
});

describe("findOverlaps", () => {
  it("plans trims for same-pitch overlaps and counts same-start duplicates", () => {
    const notes = [
      note("a", 60, 0, 300),
      note("b", 60, 200, 400),
      note("c", 60, 200, 260),
      note("d", 62, 0, 300),
    ];
    const report = findOverlaps(notes, unowned);
    expect(report.trims).toEqual([{ id: "a", endTick: 200 }]);
    expect(report.duplicates).toBe(1);
  });

  it("ignores overlaps between different owners", () => {
    const owners: Record<string, string> = { a: "bass" };
    const report = findOverlaps(
      [note("a", 60, 0, 300), note("b", 60, 200, 400)],
      (id) => owners[id] ?? null,
    );
    expect(report).toEqual({ trims: [], duplicates: 0 });
  });
});

describe("summarizeNotes", () => {
  it("reports shared and differing properties", () => {
    expect(summarizeNotes([])).toBeNull();
    expect(summarizeNotes([note("a", 60, 0, 120, 90), note("b", 64, 240, 360, 90)])).toMatchObject({
      count: 2,
      lowestPitch: 60,
      highestPitch: 64,
      velocity: 90,
      durationTicks: 120,
    });
    expect(summarizeNotes([note("a", 60, 0, 120, 80), note("b", 64, 240, 300, 90)])).toMatchObject({
      velocity: null,
      minVelocity: 80,
      maxVelocity: 90,
      durationTicks: null,
    });
  });
});
