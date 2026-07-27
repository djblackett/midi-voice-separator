import { describe, expect, it } from "vitest";
import {
  AUTOSAVE_MAX_INTERVAL_MS,
  AUTOSAVE_QUIET_PERIOD_MS,
  formatAutosaveStatus,
  formatRecoveryPrompt,
  shouldWriteRecovery,
} from "./sessionAutosave";

const BASE = 1_000_000;

describe("shouldWriteRecovery", () => {
  it("never writes a session with no unsaved changes", () => {
    expect(
      shouldWriteRecovery({
        now: BASE,
        lastChangeAt: BASE - 60_000,
        dirtySince: BASE - 60_000,
        isDirty: false,
      }),
    ).toBe(false);
  });

  it("never writes when nothing has changed since the last write", () => {
    expect(
      shouldWriteRecovery({ now: BASE, lastChangeAt: null, dirtySince: null, isDirty: true }),
    ).toBe(false);
  });

  it("waits out the quiet period so a drag or brush stroke is not interrupted", () => {
    expect(
      shouldWriteRecovery({
        now: BASE,
        lastChangeAt: BASE - (AUTOSAVE_QUIET_PERIOD_MS - 1),
        dirtySince: BASE - (AUTOSAVE_QUIET_PERIOD_MS - 1),
        isDirty: true,
      }),
    ).toBe(false);
  });

  it("writes once editing settles", () => {
    expect(
      shouldWriteRecovery({
        now: BASE,
        lastChangeAt: BASE - AUTOSAVE_QUIET_PERIOD_MS,
        dirtySince: BASE - AUTOSAVE_QUIET_PERIOD_MS,
        isDirty: true,
      }),
    ).toBe(true);
  });

  it("writes again after a further change following an earlier write", () => {
    // The caller resets the window on each write, so a fresh change looks
    // exactly like the first one rather than being suppressed by history.
    expect(
      shouldWriteRecovery({
        now: BASE,
        lastChangeAt: BASE - AUTOSAVE_QUIET_PERIOD_MS,
        dirtySince: BASE - AUTOSAVE_QUIET_PERIOD_MS,
        isDirty: true,
      }),
    ).toBe(true);
  });

  it("forces a write during continuous editing once the interval bound is reached", () => {
    // Changes keep arriving, so the quiet period is never satisfied; without
    // the interval bound an unbroken editing session would never autosave.
    expect(
      shouldWriteRecovery({
        now: BASE,
        lastChangeAt: BASE - 100,
        dirtySince: BASE - AUTOSAVE_MAX_INTERVAL_MS,
        isDirty: true,
      }),
    ).toBe(true);
  });

  it("does not force a write before the interval bound during continuous editing", () => {
    expect(
      shouldWriteRecovery({
        now: BASE,
        lastChangeAt: BASE - 100,
        dirtySince: BASE - (AUTOSAVE_MAX_INTERVAL_MS - 1),
        isDirty: true,
      }),
    ).toBe(false);
  });

  it("honours the quiet period even for a session never written before", () => {
    expect(
      shouldWriteRecovery({
        now: BASE,
        lastChangeAt: BASE - 100,
        dirtySince: BASE - 100,
        isDirty: true,
      }),
    ).toBe(false);
  });
});

describe("autosave presentation", () => {
  it("has no status before the first write", () => {
    expect(formatAutosaveStatus(null)).toBeNull();
  });

  it("labels the last write time", () => {
    expect(formatAutosaveStatus(Date.UTC(2026, 6, 26, 12, 0))).toMatch(/^Autosaved /);
  });

  it("names the originating session file in the recovery prompt", () => {
    expect(formatRecoveryPrompt(BASE, "C:\\work\\boss.cvsproj")).toContain("boss.cvsproj");
  });

  it("explains a recovery from a session that was never saved", () => {
    expect(formatRecoveryPrompt(BASE, null)).toContain("never saved");
  });
});
