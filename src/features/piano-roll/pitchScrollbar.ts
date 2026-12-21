import {
  clampPitchZoomLevel,
  visiblePitchRange,
  type PitchRange,
  type PitchViewportWindow,
} from "./pitchViewportWindow";

/**
 * The pitch scrollbar and every other way of moving the pitch window (wheel,
 * buttons, keyboard) read and write the one `PitchViewportWindow`. This module
 * holds the arithmetic they share, so they cannot disagree about where the
 * window may go or how far along it is.
 *
 * Pitch rises upward on screen, so the scrollbar's top is the highest pitch:
 * position 0 is the top of the range, 1 the bottom.
 */

function lowestPitchBounds(fullSpan: PitchRange, window: PitchViewportWindow) {
  const total = Math.max(1, fullSpan.highestPitch - fullSpan.lowestPitch + 1);
  const windowPitches = total / clampPitchZoomLevel(window.zoomLevel);
  return {
    min: fullSpan.lowestPitch,
    // The highest the window's lowest row can be while its top stays in range.
    max: Math.max(fullSpan.lowestPitch, Math.floor(fullSpan.lowestPitch + total - windowPitches)),
    total,
  };
}

/**
 * Moves the window by `semitones` (positive scrolls up toward higher pitches),
 * to a whole semitone and never past either end of the range.
 */
export function scrollPitchBy(
  window: PitchViewportWindow,
  fullSpan: PitchRange,
  semitones: number,
): PitchViewportWindow {
  const { min, max } = lowestPitchBounds(fullSpan, window);
  const current = visiblePitchRange(fullSpan, window).lowestPitch;
  return { ...window, panPitch: Math.min(max, Math.max(min, Math.round(current + semitones))) };
}

export interface PitchScrollbarLayout {
  /** False when the whole range is visible, so there is nothing to scroll. */
  readonly scrollable: boolean;
  /** Thumb length and offset from the top of the track, in pixels. */
  readonly thumbPixels: number;
  readonly offsetPixels: number;
  /** Position 0 (top of the range) to 1 (bottom). */
  readonly position: number;
  /** Visible rows over all rows. */
  readonly visibleFraction: number;
}

export const MIN_THUMB_PIXELS = 24;

/** Where the thumb sits for the window that is actually drawn. */
export function pitchScrollbarLayout(
  fullSpan: PitchRange,
  window: PitchViewportWindow,
  trackPixels: number,
  minThumbPixels = MIN_THUMB_PIXELS,
): PitchScrollbarLayout {
  const { min, max, total } = lowestPitchBounds(fullSpan, window);
  const range = visiblePitchRange(fullSpan, window);
  const rows = range.highestPitch - range.lowestPitch + 1;
  const visibleFraction = Math.min(1, rows / total);
  const thumbPixels = Math.min(
    trackPixels,
    Math.max(Math.min(minThumbPixels, trackPixels), visibleFraction * trackPixels),
  );
  const scrollable = max > min;
  const position = scrollable
    ? Math.min(1, Math.max(0, (max - range.lowestPitch) / (max - min)))
    : 0;
  return {
    scrollable,
    thumbPixels,
    offsetPixels: position * (trackPixels - thumbPixels),
    position,
    visibleFraction,
  };
}

/**
 * The window for a thumb dragged to `offsetPixels` from the top of a track, the
 * inverse of `pitchScrollbarLayout`.
 */
export function pitchWindowForThumbOffset(
  window: PitchViewportWindow,
  fullSpan: PitchRange,
  trackPixels: number,
  thumbPixels: number,
  offsetPixels: number,
): PitchViewportWindow {
  const { min, max } = lowestPitchBounds(fullSpan, window);
  const travel = trackPixels - thumbPixels;
  const position = travel <= 0 ? 0 : Math.min(1, Math.max(0, offsetPixels / travel));
  return { ...window, panPitch: Math.round(max - position * (max - min)) };
}
