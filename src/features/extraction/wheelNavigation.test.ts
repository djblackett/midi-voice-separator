import { describe, expect, it } from "vitest";
import {
  arrangementPanPixels,
  interpretRollWheel,
  LINE_PIXELS,
  wheelPixels,
  type WheelInput,
} from "./wheelNavigation";

const PAGE = { width: 1000, height: 400 };
const wheel = (change: Partial<WheelInput>): WheelInput => ({
  deltaX: 0,
  deltaY: 0,
  deltaMode: 0,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  ...change,
});

describe("wheelPixels", () => {
  it("passes pixel deltas through, fractions included", () => {
    expect(wheelPixels(wheel({ deltaX: 0.25, deltaY: -3.5 }), PAGE)).toEqual({ x: 0.25, y: -3.5 });
  });

  it("converts lines and pages to pixels", () => {
    expect(wheelPixels(wheel({ deltaMode: 1, deltaX: 2, deltaY: 3 }), PAGE)).toEqual({
      x: 2 * LINE_PIXELS,
      y: 3 * LINE_PIXELS,
    });
    expect(wheelPixels(wheel({ deltaMode: 2, deltaX: 1, deltaY: -1 }), PAGE)).toEqual({
      x: 1000,
      y: -400,
    });
  });
});

describe("interpretRollWheel", () => {
  it("ignores an empty event", () => {
    expect(interpretRollWheel(wheel({}), PAGE)).toEqual({ kind: "none" });
  });

  it("scrolls pitch, not time, for a vertical wheel", () => {
    expect(interpretRollWheel(wheel({ deltaY: 100 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 0,
      pitchPixels: 100,
    });
  });

  it("scrolls time, not pitch, for a horizontal thumb wheel", () => {
    expect(interpretRollWheel(wheel({ deltaX: -120 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: -120,
      pitchPixels: 0,
    });
  });

  it("moves both ways for a genuinely diagonal trackpad swipe", () => {
    expect(interpretRollWheel(wheel({ deltaX: 30, deltaY: 20 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 30,
      pitchPixels: 20,
    });
  });

  it("drops the wobble of an almost-horizontal or almost-vertical swipe", () => {
    expect(interpretRollWheel(wheel({ deltaX: 60, deltaY: 4 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 60,
      pitchPixels: 0,
    });
    expect(interpretRollWheel(wheel({ deltaX: 3, deltaY: -50 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 0,
      pitchPixels: -50,
    });
  });

  it("keeps small fractional trackpad motion exactly", () => {
    expect(interpretRollWheel(wheel({ deltaY: 0.4 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 0,
      pitchPixels: 0.4,
    });
  });

  it("turns Shift plus a vertical wheel into horizontal travel", () => {
    expect(interpretRollWheel(wheel({ shiftKey: true, deltaY: 100 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 100,
      pitchPixels: 0,
    });
  });

  it("does not double Shift travel when the browser already swapped the axes", () => {
    // Chromium on Windows and Linux reports Shift+wheel as deltaX only.
    expect(interpretRollWheel(wheel({ shiftKey: true, deltaX: 100 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 100,
      pitchPixels: 0,
    });
  });

  it("converts line and page deltas before choosing an axis", () => {
    expect(interpretRollWheel(wheel({ deltaMode: 1, deltaX: 3 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 3 * LINE_PIXELS,
      pitchPixels: 0,
    });
    expect(interpretRollWheel(wheel({ deltaMode: 2, deltaY: 1 }), PAGE)).toEqual({
      kind: "pan",
      timePixels: 0,
      pitchPixels: 400,
    });
  });

  it("zooms time with Ctrl or Cmd and pitch with Shift added", () => {
    expect(interpretRollWheel(wheel({ ctrlKey: true, deltaY: -10 }), PAGE)).toEqual({
      kind: "zoom-time",
      direction: "in",
    });
    expect(interpretRollWheel(wheel({ metaKey: true, deltaY: 10 }), PAGE)).toEqual({
      kind: "zoom-time",
      direction: "out",
    });
    expect(interpretRollWheel(wheel({ ctrlKey: true, shiftKey: true, deltaY: -10 }), PAGE)).toEqual(
      { kind: "zoom-pitch", direction: "in" },
    );
    // Shift+Ctrl on a platform that swaps the axes still has a direction.
    expect(interpretRollWheel(wheel({ ctrlKey: true, shiftKey: true, deltaX: 10 }), PAGE)).toEqual({
      kind: "zoom-pitch",
      direction: "out",
    });
  });
});

describe("arrangementPanPixels", () => {
  it("leaves a vertical wheel to scroll the track list", () => {
    expect(arrangementPanPixels(wheel({ deltaY: 100 }), PAGE)).toBeNull();
  });

  it("pans the shared timeline for horizontal motion and Shift+wheel", () => {
    expect(arrangementPanPixels(wheel({ deltaX: 80 }), PAGE)).toBe(80);
    expect(arrangementPanPixels(wheel({ deltaX: 80, deltaY: 10 }), PAGE)).toBe(80);
    expect(arrangementPanPixels(wheel({ shiftKey: true, deltaY: 100 }), PAGE)).toBe(100);
    expect(arrangementPanPixels(wheel({ deltaMode: 1, deltaX: 2 }), PAGE)).toBe(2 * LINE_PIXELS);
  });

  it("leaves zoom to its own handler", () => {
    expect(arrangementPanPixels(wheel({ ctrlKey: true, deltaX: 80 }), PAGE)).toBeNull();
  });
});
