import { describe, expect, it } from "vitest";
import {
  formatLoop,
  isInsideLoop,
  loopAroundNotes,
  nudgeLoop,
  resolveLoopDrag,
  seekTickNearLoop,
  snapToGrid,
  snapUnitFor,
  stepOnGrid,
  stepSpeed,
  type LoopDrag,
} from "./passageLoop";
import { buildMusicalGrid } from "./timeline";

const ppq = 480;
// 4/4 for two bars, then 3/4 to the end: bars at 0, 1920, 3840, 5280, 6720; end 8160.
const grid = buildMusicalGrid({
  ppq,
  timeSignatures: [
    { tick: 0, numerator: 4, denominator: 4 },
    { tick: 3840, numerator: 3, denominator: 4 },
  ],
  tempoChanges: [],
  durationTicks: 8000,
});
const region = { startTick: 1920, endTick: 3840 };
const drag = (part: LoopDrag["part"], originTick: number, from = region): LoopDrag => ({
  part,
  originTick,
  region: part === "create" ? null : from,
});

describe("a loop around a selection", () => {
  const notes = [
    { startTick: 2500, endTick: 2600 },
    { startTick: 2050, endTick: 4000 },
  ];
  it("runs from the earliest onset to the latest end, widened as asked", () => {
    expect(loopAroundNotes(notes, "exact", grid, ppq)).toEqual({ startTick: 2050, endTick: 4000 });
    expect(loopAroundNotes(notes, "beats", grid, ppq)).toEqual({ startTick: 1920, endTick: 4320 });
    // The second bar and the first 3/4 bar.
    expect(loopAroundNotes(notes, "bars", grid, ppq)).toEqual({ startTick: 1920, endTick: 5280 });
    expect(loopAroundNotes(notes, "extraBar", grid, ppq)).toEqual({ startTick: 0, endTick: 6720 });
  });

  it("does not widen a selection that already ends on the line", () => {
    const whole = [{ startTick: 1920, endTick: 3840 }];
    for (const fit of ["exact", "beats", "bars"] as const) {
      expect(loopAroundNotes(whole, fit, grid, ppq)).toEqual(region);
    }
  });

  it("does not add a beat or bar for a note that only leans over the line", () => {
    const played = [
      { startTick: 1900, endTick: 2600 }, // struck 20 ticks early
      { startTick: 2880, endTick: 3930 }, // rings 90 ticks past the bar
    ];
    expect(loopAroundNotes(played, "beats", grid, ppq)).toEqual(region);
    expect(loopAroundNotes(played, "bars", grid, ppq)).toEqual(region);
    expect(loopAroundNotes(played, "exact", grid, ppq)).toEqual({ startTick: 1900, endTick: 3930 });
    // A short note that is really there, on either side, is never left out.
    const pickup = [{ startTick: 1895, endTick: 1915 }, ...played];
    expect(loopAroundNotes(pickup, "bars", grid, ppq)!.startTick).toBe(0);
    const grace = [...played, { startTick: 3850, endTick: 3900 }];
    expect(loopAroundNotes(grace, "beats", grid, ppq)!.endTick).toBe(4320);
    // One that leans further belongs to the next beat too.
    const held = [{ startTick: 1920, endTick: 3840 + 200 }];
    expect(loopAroundNotes(held, "beats", grid, ppq)!.endTick).toBe(4320);
    // And a loop never becomes empty for it.
    expect(loopAroundNotes([{ startTick: 1900, endTick: 1960 }], "beats", grid, ppq)).toEqual({
      startTick: 1920,
      endTick: 2400,
    });
  });

  it("stays inside the piece and is never empty", () => {
    expect(loopAroundNotes([], "bars", grid, ppq)).toBeNull();
    expect(loopAroundNotes([{ startTick: 0, endTick: 8000 }], "extraBar", grid, ppq)).toEqual({
      startTick: 0,
      endTick: 8160,
    });
    expect(loopAroundNotes([{ startTick: 100, endTick: 101 }], "exact", grid, ppq)).toEqual({
      startTick: 100,
      endTick: 160,
    });
  });

  it("includes a note edited past the last bar", () => {
    const beyond = [{ startTick: 8000, endTick: 9000 }];
    for (const fit of ["exact", "beats", "bars", "extraBar"] as const) {
      const loop = loopAroundNotes(beyond, fit, grid, ppq)!;
      expect(loop.startTick).toBeLessThanOrEqual(8000);
      expect(loop.endTick).toBeGreaterThanOrEqual(9000);
    }
  });
});

describe("dragging on the ruler", () => {
  it("makes a loop in either direction, on the nearest beats", () => {
    const made = { startTick: 1920, endTick: 3360 };
    expect(resolveLoopDrag(drag("create", 1990), 3300, "beat", grid, ppq)).toEqual(made);
    expect(resolveLoopDrag(drag("create", 3300), 1990, "beat", grid, ppq)).toEqual(made);
  });

  it("a short drag takes the beat or bar under it, across a meter change", () => {
    expect(resolveLoopDrag(drag("create", 4000), 4010, "beat", grid, ppq)).toEqual({
      startTick: 3840,
      endTick: 4320,
    });
    expect(resolveLoopDrag(drag("create", 4000), 4100, "bar", grid, ppq)).toEqual({
      startTick: 3840,
      endTick: 5280,
    });
  });

  it("without snap is exact, with a floor on the length", () => {
    expect(resolveLoopDrag(drag("create", 1001), 2003.4, null, grid, ppq)).toEqual({
      startTick: 1001,
      endTick: 2003,
    });
    expect(resolveLoopDrag(drag("create", 1000), 995, null, grid, ppq)).toEqual({
      startTick: 940,
      endTick: 1000,
    });
  });

  it("moves one boundary and leaves the other, never crossing it", () => {
    expect(resolveLoopDrag(drag("start", 1900), 2400, "beat", grid, ppq)).toEqual({
      startTick: 2400,
      endTick: 3840,
    });
    expect(resolveLoopDrag(drag("end", 3850), 5300, "beat", grid, ppq)).toEqual({
      startTick: 1920,
      endTick: 5280,
    });
    const crossed = resolveLoopDrag(drag("start", 1920), 8000, "beat", grid, ppq);
    expect(crossed).toEqual({ startTick: 3780, endTick: 3840 });
    expect(resolveLoopDrag(drag("end", 3840), 0, "beat", grid, ppq)).toEqual({
      startTick: 1920,
      endTick: 1980,
    });
  });

  it("moves the whole loop by snapped steps, keeping its length and offset", () => {
    const loose = { startTick: 1930, endTick: 2950 };
    const moved = resolveLoopDrag(drag("move", 2000, loose), 2990, "beat", grid, ppq);
    expect(moved).toEqual({ startTick: 2890, endTick: 3910 });
    // Back where it began, nothing has changed.
    expect(resolveLoopDrag(drag("move", 2000, loose), 2000, "beat", grid, ppq)).toEqual(loose);
    // Against either end it stops with its length intact.
    expect(resolveLoopDrag(drag("move", 2000, loose), -9000, "beat", grid, ppq)).toEqual({
      startTick: 0,
      endTick: 1020,
    });
    expect(resolveLoopDrag(drag("move", 2000, loose), 99999, "beat", grid, ppq)).toEqual({
      startTick: 7140,
      endTick: 8160,
    });
  });
});

describe("grid steps", () => {
  it("snap to the nearer line, bars after a meter change included", () => {
    expect(snapToGrid(grid, 4500, "bar")).toBe(3840);
    expect(snapToGrid(grid, 4600, "bar")).toBe(5280);
    expect(snapToGrid(grid, 99999, "beat")).toBe(8160);
    expect(snapToGrid(grid, 4500.6, null)).toBe(4501);
  });

  it("step to the next line on each side", () => {
    expect(stepOnGrid(grid, 1920, -1, "beat")).toBe(1440);
    expect(stepOnGrid(grid, 1930, -1, "beat")).toBe(1920);
    expect(stepOnGrid(grid, 1920, 1, "bar")).toBe(3840);
    expect(stepOnGrid(grid, 0, -1, "bar")).toBe(0);
    expect(stepOnGrid(grid, 8160, 1, "bar")).toBe(8160);
  });

  it("nudge a boundary or the whole loop", () => {
    expect(nudgeLoop(region, "end", 1, "beat", grid, ppq).endTick).toBe(4320);
    expect(nudgeLoop(region, "start", -1, "bar", grid, ppq).startTick).toBe(0);
    expect(nudgeLoop(region, "move", 1, "beat", grid, ppq)).toEqual({
      startTick: 2400,
      endTick: 4320,
    });
  });

  it("use bars once beats are too close to aim at", () => {
    expect(snapUnitFor(grid, { startTick: 0, spanTicks: 8160 }, 1000)).toBe("beat");
    expect(snapUnitFor(grid, { startTick: 0, spanTicks: 8160 }, 100)).toBe("bar");
  });
});

describe("readouts", () => {
  it("name the first beat and the one that would come next", () => {
    expect(formatLoop(grid, region)).toBe("2.1 – 3.1");
    expect(formatLoop(grid, { startTick: 480, endTick: 8160 })).toBe("1.2 – 6.1");
  });

  it("speed stops at the ends of its range", () => {
    expect(stepSpeed(1, -1)).toBe(0.75);
    expect(stepSpeed(0.5, -1)).toBe(0.5);
    expect(stepSpeed(1.25, 1)).toBe(1.25);
  });
});

describe("clicking the ruler near a loop", () => {
  it("means the boundary itself from either side of it", () => {
    for (const offset of [-10, -1, 0, 1, 10]) {
      expect(seekTickNearLoop(1920 + offset, region, 10)).toBe(1920);
      expect(seekTickNearLoop(3840 + offset, region, 10)).toBe(3840);
    }
  });

  it("means the clicked place everywhere else, and without a loop", () => {
    for (const tick of [0, 1909, 1931, 2880, 3829, 3851, 8000]) {
      expect(seekTickNearLoop(tick, region, 10)).toBe(tick);
    }
    expect(seekTickNearLoop(3841, null, 10)).toBe(3841);
  });

  it("takes the nearer boundary of a loop narrower than the tolerance", () => {
    const narrow = { startTick: 100, endTick: 110 };
    expect(seekTickNearLoop(103, narrow, 20)).toBe(100);
    expect(seekTickNearLoop(107, narrow, 20)).toBe(110);
  });

  it("counts the start as inside the loop and the end as outside", () => {
    expect([1919, 1920, 3839, 3840].map((tick) => isInsideLoop(tick, region))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});
