import { describe, expect, it } from "vitest";
import { DEFAULT_NOTE_REPAIR_GRID, noteRepairGridStepTicks } from "./noteRepairGrid";

describe("note repair grid", () => {
  it("defaults to a sixteenth and keeps document ticks integral", () => {
    expect(DEFAULT_NOTE_REPAIR_GRID).toEqual({ denominator: 16, enabled: true });
    expect(noteRepairGridStepTicks(480, DEFAULT_NOTE_REPAIR_GRID)).toBe(120);
    expect(noteRepairGridStepTicks(100, { denominator: 32, enabled: true })).toBe(13);
  });

  it("uses a one-tick keyboard step when snap is disabled", () => {
    expect(noteRepairGridStepTicks(480, { denominator: 4, enabled: false })).toBe(1);
  });
});
