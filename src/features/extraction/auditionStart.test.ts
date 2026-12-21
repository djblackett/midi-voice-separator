import { describe, expect, it } from "vitest";
import { planAuditionStart, windowForAuditionStart } from "./auditionStart";

const PPQ = 480;
const note = (startTick: number, endTick = startTick + 240) => ({ startTick, endTick });

describe("planAuditionStart", () => {
  it("has nothing to start when nothing would sound", () => {
    expect(planAuditionStart([], 0, PPQ)).toBeNull();
  });

  it("jumps to one quarter note before the earliest onset, whatever the order given", () => {
    const plan = planAuditionStart([note(9600), note(4800), note(7000)], 0, PPQ);
    expect(plan).toEqual({ action: "seek", firstOnsetTick: 4800, startTick: 4800 - PPQ });
  });

  it("clamps the lead-in to the beginning of the document", () => {
    const plan = planAuditionStart([note(100), note(2000)], 5000, PPQ);
    expect(plan).toMatchObject({ action: "seek", firstOnsetTick: 100, startTick: 0 });
  });

  it("starts exactly at an onset at the very beginning", () => {
    expect(planAuditionStart([note(0)], 0, PPQ)).toEqual({
      action: "resume",
      firstOnsetTick: 0,
      startTick: 0,
    });
  });

  it("resumes where it was paused inside the selection", () => {
    const plan = planAuditionStart([note(4800), note(9600)], 7200, PPQ);
    expect(plan?.action).toBe("resume");
  });

  it("jumps back when the playhead is before, or past, the selection", () => {
    const selection = [note(4800), note(9600, 9840)];
    expect(planAuditionStart(selection, 0, PPQ)?.action).toBe("seek");
    expect(planAuditionStart(selection, 4800 - PPQ - 1, PPQ)?.action).toBe("seek");
    expect(planAuditionStart(selection, 4800 - PPQ, PPQ)?.action).toBe("resume");
    expect(planAuditionStart(selection, 9840, PPQ)?.action).toBe("seek");
  });
});

describe("windowForAuditionStart", () => {
  const view = { startTick: 0, spanTicks: 7680 };
  const end = 100_000;
  const start = (firstOnsetTick: number) => ({
    firstOnsetTick,
    startTick: Math.max(0, firstOnsetTick - PPQ),
  });

  it("leaves the view alone when the first onset is already visible", () => {
    expect(windowForAuditionStart(view, start(3000), end, PPQ)).toBe(view);
    // Even when its lead-in begins just off the left edge.
    const scrolled = { startTick: 4000, spanTicks: 7680 };
    expect(windowForAuditionStart(scrolled, start(4100), end, PPQ)).toBe(scrolled);
  });

  it("reveals an offscreen start without changing the zoom", () => {
    const next = windowForAuditionStart(view, start(50_000), end, PPQ);
    expect(next.spanTicks).toBe(view.spanTicks);
    expect(next.startTick).toBeLessThanOrEqual(50_000 - PPQ);
    expect(next.startTick + next.spanTicks).toBeGreaterThan(50_000);
    // The lead-in is on screen, near the left edge.
    expect(next.startTick).toBeCloseTo(50_000 - PPQ - view.spanTicks * 0.05);
  });

  it("scrolls back to a selection before the view", () => {
    const later = { startTick: 60_000, spanTicks: 7680 };
    const next = windowForAuditionStart(later, start(2000), end, PPQ);
    expect(next.spanTicks).toBe(later.spanTicks);
    expect(next.startTick).toBeCloseTo(2000 - PPQ - later.spanTicks * 0.05);
    expect(next.startTick).toBeLessThan(2000 - PPQ);
  });

  it("clamps at the beginning of the document for a selection that starts there", () => {
    const later = { startTick: 60_000, spanTicks: 7680 };
    const next = windowForAuditionStart(later, start(100), end, PPQ);
    expect(next).toEqual({ startTick: 0, spanTicks: 7680 });
  });

  it("treats the right edge as outside the view", () => {
    const next = windowForAuditionStart(view, start(7680), end, PPQ);
    expect(next.startTick).toBeGreaterThan(0);
  });

  it("stays within the end of the document", () => {
    const next = windowForAuditionStart(view, start(99_900), end, PPQ);
    expect(next.startTick + next.spanTicks).toBeLessThanOrEqual(end);
  });
});
