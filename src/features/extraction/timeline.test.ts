import { describe, expect, it } from "vitest";
import {
  buildMusicalGrid,
  clampWindow,
  formatMusicalPosition,
  openingWindow,
  pixelToTick,
  revealInWindow,
  tickToPixel,
  visibleGridLines,
  zoomWindow,
} from "./timeline";
import { materialProject, transcriptionMaterial } from "./extractionTestMaterial";

const changing = {
  ppq: 480,
  durationTicks: 1920 * 2 + 720 * 2,
  // 4/4 for two bars, then 6/8.
  timeSignatures: [
    { tick: 0, numerator: 4, denominator: 4 },
    { tick: 3840, numerator: 6, denominator: 8 },
  ],
  tempoChanges: [
    { tick: 0, microsecondsPerQuarter: 500_000 },
    { tick: 4000, microsecondsPerQuarter: 600_000 },
  ],
};

describe("buildMusicalGrid", () => {
  it("follows a meter change in bar length and beat length", () => {
    const grid = buildMusicalGrid(changing);

    expect(grid.bars.map((bar) => bar.startTick)).toEqual([0, 1920, 3840]);
    expect(grid.bars.map((bar) => bar.beatTicks)).toEqual([480, 480, 240]);
    expect(grid.endTick).toBe(3840 + 1440);
    expect(grid.marks).toEqual([
      { tick: 0, label: "4/4" },
      { tick: 0, label: "120 bpm" },
      { tick: 3840, label: "6/8" },
      { tick: 4000, label: "100 bpm" },
    ]);
  });

  it("names positions in the meter in force", () => {
    const grid = buildMusicalGrid(changing);

    expect(formatMusicalPosition(grid, 0)).toBe("1.1");
    expect(formatMusicalPosition(grid, 1920 + 960)).toBe("2.3");
    expect(formatMusicalPosition(grid, 3840 + 240 * 5)).toBe("3.6");
  });

  it("gives an empty piece one bar", () => {
    const grid = buildMusicalGrid({
      ppq: 96,
      durationTicks: 0,
      timeSignatures: [],
      tempoChanges: [],
    });
    expect(grid.endTick).toBe(384);
    expect(formatMusicalPosition(grid, 0)).toBe("1.1");
  });
});

describe("visibleGridLines", () => {
  it("shows beats up close and thins bars far out", () => {
    const grid = buildMusicalGrid(materialProject(transcriptionMaterial(40)));
    const close = visibleGridLines(grid, { startTick: 0, spanTicks: 1920 }, 1000);
    const far = visibleGridLines(grid, { startTick: 0, spanTicks: grid.endTick }, 100);

    expect(close.filter((line) => line.kind === "beat")).toHaveLength(3);
    expect(far.every((line) => line.kind === "bar")).toBe(true);
    expect(far.length).toBeLessThan(20);
  });
});

describe("beat numbers", () => {
  it("appear only where a beat has room for one, counted in the meter in force", () => {
    const grid = buildMusicalGrid(changing);
    const labels = (width: number) =>
      visibleGridLines(grid, { startTick: 0, spanTicks: grid.endTick }, width)
        .filter((line) => line.kind === "beat" && line.label !== null)
        .map((line) => line.label);
    // 5280 ticks: a quarter is 480 of them, the eighth of the 6/8 bar 240.
    expect(labels((5280 / 480) * 35)).toEqual([]);
    expect(labels((5280 / 480) * 36)).toEqual(["1.2", "1.3", "1.4", "2.2", "2.3", "2.4"]);
    expect(labels((5280 / 240) * 36).slice(-5)).toEqual(["3.2", "3.3", "3.4", "3.5", "3.6"]);
  });
});

describe("timeline window", () => {
  const end = 100_000;

  it("keeps the anchor tick still while zooming", () => {
    const before = { startTick: 20_000, spanTicks: 20_000 };
    const after = zoomWindow(before, 2, 25_000, end, 480);

    expect(after.spanTicks).toBe(10_000);
    expect(tickToPixel(25_000, after, 800)).toBeCloseTo(tickToPixel(25_000, before, 800));
  });

  it("never leaves the piece or zooms past its limits", () => {
    expect(clampWindow({ startTick: -50, spanTicks: 1e9 }, end, 480)).toEqual({
      startTick: 0,
      spanTicks: end,
    });
    expect(clampWindow({ startTick: 1e9, spanTicks: 1 }, end, 480)).toEqual({
      startTick: end - 120,
      spanTicks: 120,
    });
  });

  it("reveals only when something is out of view", () => {
    const window = { startTick: 1000, spanTicks: 1000 };
    expect(revealInWindow(window, 1100, 1200, end, 480)).toBe(window);
    const later = revealInWindow(window, 5000, 5100, end, 480);
    expect(later.startTick).toBeLessThan(5000);
    expect(later.startTick + later.spanTicks).toBeGreaterThan(5100);
  });

  it("inverts pixels and opens on the first bars of a long piece", () => {
    const window = { startTick: 300, spanTicks: 700 };
    expect(pixelToTick(tickToPixel(444, window, 913), window, 913)).toBeCloseTo(444);
    const grid = buildMusicalGrid(materialProject(transcriptionMaterial(40)));
    expect(openingWindow(grid)).toEqual({ startTick: 0, spanTicks: 16 * 1920 });
  });
});
