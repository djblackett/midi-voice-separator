import { describe, expect, it } from "vitest";
import { barIndexAtTick, barLengthTicks, buildBarGrid } from "./barGrid";

const PPQ = 480;

describe("barLengthTicks", () => {
  it("computes common meters against the project resolution", () => {
    expect(barLengthTicks({ tick: 0, numerator: 4, denominator: 4 }, PPQ)).toBe(1920);
    expect(barLengthTicks({ tick: 0, numerator: 3, denominator: 4 }, PPQ)).toBe(1440);
    expect(barLengthTicks({ tick: 0, numerator: 6, denominator: 8 }, PPQ)).toBe(1440);
    expect(barLengthTicks({ tick: 0, numerator: 7, denominator: 8 }, PPQ)).toBe(1680);
  });

  it("falls back to 4/4 rather than producing a zero-length bar", () => {
    expect(barLengthTicks({ tick: 0, numerator: 0, denominator: 0 }, PPQ)).toBe(1920);
  });
});

describe("buildBarGrid", () => {
  it("bars a plain 4/4 file", () => {
    const bars = buildBarGrid({ ppq: PPQ, timeSignatures: [], durationTicks: 1920 * 4 });
    expect(bars).toHaveLength(4);
    expect(bars[0]).toEqual({ index: 0, startTick: 0, endTick: 1920 });
    expect(bars[3]).toEqual({ index: 3, startTick: 5760, endTick: 7680 });
  });

  it("assumes 4/4 when the first signature starts late", () => {
    const bars = buildBarGrid({
      ppq: PPQ,
      timeSignatures: [{ tick: 3840, numerator: 3, denominator: 4 }],
      durationTicks: 3840 + 1440 * 2,
    });
    expect(bars.slice(0, 2)).toEqual([
      { index: 0, startTick: 0, endTick: 1920 },
      { index: 1, startTick: 1920, endTick: 3840 },
    ]);
    expect(bars[2]).toEqual({ index: 2, startTick: 3840, endTick: 5280 });
  });

  it("restarts the count at a mid-piece signature change", () => {
    const bars = buildBarGrid({
      ppq: PPQ,
      timeSignatures: [
        { tick: 0, numerator: 4, denominator: 4 },
        { tick: 1920, numerator: 3, denominator: 4 },
      ],
      durationTicks: 1920 + 1440 * 2,
    });
    expect(bars.map((bar) => bar.startTick)).toEqual([0, 1920, 3360]);
  });

  it("truncates the last bar of a segment at the signature change", () => {
    // The change lands mid-bar; the bar before it is cut rather than
    // overlapping the new meter.
    const bars = buildBarGrid({
      ppq: PPQ,
      timeSignatures: [
        { tick: 0, numerator: 4, denominator: 4 },
        { tick: 2880, numerator: 3, denominator: 4 },
      ],
      durationTicks: 2880 + 1440,
    });
    expect(bars[1]).toEqual({ index: 1, startTick: 1920, endTick: 2880 });
    expect(bars[2].startTick).toBe(2880);
  });

  it("still yields one bar for a project shorter than a measure", () => {
    const bars = buildBarGrid({ ppq: PPQ, timeSignatures: [], durationTicks: 100 });
    expect(bars).toEqual([{ index: 0, startTick: 0, endTick: 1920 }]);
  });

  it("yields a bar even for an empty project", () => {
    expect(buildBarGrid({ ppq: PPQ, timeSignatures: [], durationTicks: 0 })).toHaveLength(1);
  });

  it("caps a pathological grid instead of hanging", () => {
    const bars = buildBarGrid({
      ppq: 1,
      timeSignatures: [{ tick: 0, numerator: 1, denominator: 4 }],
      durationTicks: 10_000_000,
    });
    expect(bars.length).toBeLessThanOrEqual(20000);
  });
});

describe("barIndexAtTick", () => {
  const bars = buildBarGrid({ ppq: PPQ, timeSignatures: [], durationTicks: 1920 * 3 });

  it("finds the containing bar", () => {
    expect(barIndexAtTick(bars, 0)).toBe(0);
    expect(barIndexAtTick(bars, 1919)).toBe(0);
    expect(barIndexAtTick(bars, 1920)).toBe(1);
  });

  it("returns null past the end of the grid", () => {
    expect(barIndexAtTick(bars, 999999)).toBeNull();
  });
});
