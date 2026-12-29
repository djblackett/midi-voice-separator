import { expect, it } from "vitest";
import { copyFragment, planPaste } from "./fragment";
import { buildMusicalGrid } from "./timeline";
import { materialProject, transcriptionMaterial } from "./extractionTestMaterial";

const project = materialProject(transcriptionMaterial());
const grid = buildMusicalGrid({
  ...project,
  ppq: 480,
  durationTicks: 12000,
  timeSignatures: [
    { tick: 0, numerator: 4, denominator: 4 },
    { tick: 3840, numerator: 6, denominator: 8 },
  ],
  tempoChanges: [{ tick: 4050, microsecondsPerQuarter: 800000 }],
});
const note = project.notes[0];
it.each([120, 160, 240, 243, 720, 1919])(
  "moves a rolled multi-bar selection exactly from tick %i",
  (tick) => {
    const source = [0, 7, 160, 3840].map((offset, i) => ({
      ...note,
      startTick: tick + offset,
      endTick: tick + offset + 501 + i,
      pitch: 55 + i,
    }));
    const clip = copyFragment(source, grid);
    for (const [mode, expected] of [
      ["onset", 1500],
      ["beat", 1440 + (tick % 480)],
      ["bar", 1920 + tick],
    ] as const) {
      const result = planPaste(clip, grid, mode === "bar" ? 2100 : 1500, mode, 12, false);
      expect(result.notes?.map((n) => [n.startTick, n.endTick, n.pitch, n.velocity])).toEqual(
        source.map((n) => [
          n.startTick - tick + expected,
          n.endTick - tick + expected,
          n.pitch + 12,
          n.velocity,
        ]),
      );
    }
  },
);
it("uses eighths in 6/8, rejects offsets outside shorter cells and permits tails beyond the last bar", () => {
  const copy = (tick: number) =>
    copyFragment([{ ...note, startTick: tick, endTick: tick + 2000 }], grid);
  expect(planPaste(copy(4200), grid, 5290, "beat", 0, false).start).toBe(5400);
  expect(planPaste(copy(1440), grid, 3840, "bar", 0, false).error).toBeTruthy();
  expect(planPaste(copy(240), grid, 3840, "beat", 0, false).error).toBeTruthy();
  expect(planPaste(copy(240), grid, grid.endTick - 1, "onset", 0, false).notes?.[0].endTick).toBe(
    grid.endTick + 1999,
  );
  expect(planPaste(copy(240), grid, 0, "onset", -128, false).error).toBeTruthy();
  const clip = copyFragment(
    [
      { ...note, startTick: 90, endTick: 620, pitch: 80 },
      { ...note, startTick: 30, endTick: 420, pitch: 60 },
    ],
    grid,
  );
  expect(
    planPaste(clip, grid, 3840, "bar", 2, true).notes?.map((n) => [
      n.startTick,
      n.endTick,
      n.pitch,
    ]),
  ).toEqual([
    [3930, 4460, 62],
    [3870, 4260, 62],
  ]);
  expect(planPaste(clip, grid, grid.endTick, "beat", 0, false).error).toBeTruthy();
});
