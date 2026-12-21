import { describe, expect, it } from "vitest";
import { pitchScrollbarLayout, pitchWindowForThumbOffset, scrollPitchBy } from "./pitchScrollbar";
import { visiblePitchRange, type PitchViewportWindow } from "./pitchViewportWindow";

const FULL = { lowestPitch: 36, highestPitch: 83 }; // 48 pitches
const zoomed = (zoomLevel: number, panPitch: number): PitchViewportWindow => ({
  zoomLevel,
  panPitch,
});

describe("scrollPitchBy", () => {
  it("moves a zoomed window by whole semitones, up for positive", () => {
    const next = scrollPitchBy(zoomed(4, 50), FULL, 3);
    expect(visiblePitchRange(FULL, next).lowestPitch).toBe(53);
    expect(visiblePitchRange(FULL, scrollPitchBy(next, FULL, -5)).lowestPitch).toBe(48);
  });

  it("never scrolls past either end of the range", () => {
    const top = scrollPitchBy(zoomed(4, 50), FULL, 1000);
    expect(visiblePitchRange(FULL, top).highestPitch).toBe(FULL.highestPitch);
    const bottom = scrollPitchBy(zoomed(4, 50), FULL, -1000);
    expect(visiblePitchRange(FULL, bottom).lowestPitch).toBe(FULL.lowestPitch);
  });

  it("does nothing when the whole range is visible", () => {
    const next = scrollPitchBy(zoomed(1, 0), FULL, 10);
    expect(visiblePitchRange(FULL, next)).toEqual(FULL);
  });

  it("starts from the window that is shown, not a stale pan value", () => {
    // A pan value far past the end is displayed clamped, and moving from it is relative to that.
    const next = scrollPitchBy(zoomed(4, 500), FULL, -2);
    expect(visiblePitchRange(FULL, next).highestPitch).toBe(FULL.highestPitch - 2);
  });

  it("keeps the number of visible rows constant while scrolling", () => {
    const rows = (window: PitchViewportWindow) => {
      const range = visiblePitchRange(FULL, window);
      return range.highestPitch - range.lowestPitch + 1;
    };
    const start = zoomed(5, 40);
    for (let step = 0; step < 40; step += 1) {
      expect(rows(scrollPitchBy(start, FULL, step - 10))).toBe(rows(scrollPitchBy(start, FULL, 0)));
    }
  });

  it("accumulates fractional trackpad motion only as whole semitones", () => {
    let window = zoomed(4, 50);
    const before = visiblePitchRange(FULL, window).lowestPitch;
    window = scrollPitchBy(window, FULL, 0.3);
    expect(visiblePitchRange(FULL, window).lowestPitch).toBe(before);
    window = scrollPitchBy(window, FULL, 0.7);
    expect(visiblePitchRange(FULL, window).lowestPitch).toBe(before + 1);
  });
});

describe("pitchScrollbarLayout", () => {
  const TRACK = 300;

  it("is not scrollable, and fills the track, when fully zoomed out", () => {
    const layout = pitchScrollbarLayout(FULL, zoomed(1, 0), TRACK);
    expect(layout.scrollable).toBe(false);
    expect(layout.thumbPixels).toBe(TRACK);
    expect(layout.offsetPixels).toBe(0);
  });

  it("sizes the thumb by the visible share of the range", () => {
    const layout = pitchScrollbarLayout(FULL, zoomed(4, 36), TRACK);
    expect(layout.scrollable).toBe(true);
    expect(layout.visibleFraction).toBeCloseTo(12 / 48);
    expect(layout.thumbPixels).toBeCloseTo(75);
  });

  it("puts the thumb at the top for the highest pitches and the bottom for the lowest", () => {
    const top = pitchScrollbarLayout(FULL, scrollPitchBy(zoomed(4, 50), FULL, 1000), TRACK);
    expect(top.position).toBe(0);
    expect(top.offsetPixels).toBe(0);
    const bottom = pitchScrollbarLayout(FULL, zoomed(4, 36), TRACK);
    expect(bottom.position).toBe(1);
    expect(bottom.offsetPixels + bottom.thumbPixels).toBeCloseTo(TRACK);
  });

  it("never draws a thumb shorter than the minimum, and still reaches both ends", () => {
    const tiny = zoomed(16, 36);
    const layout = pitchScrollbarLayout(FULL, tiny, TRACK);
    expect(layout.thumbPixels).toBe(24);
    expect(layout.offsetPixels + layout.thumbPixels).toBeCloseTo(TRACK);
  });

  it("moves monotonically as the window scrolls up", () => {
    let previous = Infinity;
    for (let pan = 36; pan <= 72; pan += 1) {
      const { offsetPixels } = pitchScrollbarLayout(FULL, zoomed(4, pan), TRACK);
      expect(offsetPixels).toBeLessThanOrEqual(previous);
      previous = offsetPixels;
    }
  });
});

describe("pitchWindowForThumbOffset", () => {
  const TRACK = 300;

  it("inverts the layout for every whole-semitone window", () => {
    for (const zoom of [2, 3, 4, 8]) {
      const base = zoomed(zoom, 36);
      for (let pan = 36; pan <= 83; pan += 1) {
        const window = scrollPitchBy(base, FULL, pan - 36);
        const layout = pitchScrollbarLayout(FULL, window, TRACK);
        const back = pitchWindowForThumbOffset(
          base,
          FULL,
          TRACK,
          layout.thumbPixels,
          layout.offsetPixels,
        );
        expect(visiblePitchRange(FULL, back)).toEqual(visiblePitchRange(FULL, window));
      }
    }
  });

  it("clamps a drag past either end of the track", () => {
    const base = zoomed(4, 50);
    const layout = pitchScrollbarLayout(FULL, base, TRACK);
    const above = pitchWindowForThumbOffset(base, FULL, TRACK, layout.thumbPixels, -50);
    expect(visiblePitchRange(FULL, above).highestPitch).toBe(FULL.highestPitch);
    const below = pitchWindowForThumbOffset(base, FULL, TRACK, layout.thumbPixels, 5000);
    expect(visiblePitchRange(FULL, below).lowestPitch).toBe(FULL.lowestPitch);
  });
});
