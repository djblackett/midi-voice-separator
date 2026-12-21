/**
 * Turns a wheel event into a navigation intent for the reconstruction workspace.
 * Pure, so every device convention is unit-tested without a browser.
 *
 * Conventions:
 * - Vertical wheel or trackpad motion scrolls the pitch range.
 * - Horizontal motion (`deltaX`: thumb wheel, trackpad swipe, tilt wheel) scrolls
 *   the timeline.
 * - Shift turns vertical motion into horizontal (some platforms and browsers
 *   already swap the axes themselves, so both axes are summed, never chosen).
 * - Ctrl or Cmd zooms time; Ctrl or Cmd with Shift zooms pitch.
 * - A swipe that is almost purely along one axis ignores the other, so the small
 *   vertical wobble of a horizontal trackpad swipe does not scroll pitch.
 */

export interface WheelInput {
  readonly deltaX: number;
  readonly deltaY: number;
  /** DOM_DELTA_PIXEL (0), DOM_DELTA_LINE (1) or DOM_DELTA_PAGE (2). */
  readonly deltaMode: number;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

/** Size of the element the wheel is over, which a page of scrolling is measured in. */
export interface PageSize {
  readonly width: number;
  readonly height: number;
}

/** A line of scrolling, in pixels, for browsers that report lines (Firefox mice). */
export const LINE_PIXELS = 16;
/** One axis must exceed the other by this factor before the other is ignored. */
export const AXIS_LOCK_RATIO = 3;

export type WheelIntent =
  | { readonly kind: "zoom-time"; readonly direction: "in" | "out" }
  | { readonly kind: "zoom-pitch"; readonly direction: "in" | "out" }
  | {
      readonly kind: "pan";
      /** Pixels along the timeline; positive moves later. */
      readonly timePixels: number;
      /** Pixels along the pitch axis; positive scrolls toward lower pitches. */
      readonly pitchPixels: number;
    }
  | { readonly kind: "none" };

/** Wheel deltas in pixels, whatever unit the device reported them in. */
export function wheelPixels(
  input: Pick<WheelInput, "deltaX" | "deltaY" | "deltaMode">,
  page: PageSize,
): { readonly x: number; readonly y: number } {
  switch (input.deltaMode) {
    case 1:
      return { x: input.deltaX * LINE_PIXELS, y: input.deltaY * LINE_PIXELS };
    case 2:
      return { x: input.deltaX * page.width, y: input.deltaY * page.height };
    default:
      return { x: input.deltaX, y: input.deltaY };
  }
}

export function interpretRollWheel(input: WheelInput, page: PageSize): WheelIntent {
  const { x, y } = wheelPixels(input, page);
  if (x === 0 && y === 0) {
    return { kind: "none" };
  }
  if (input.ctrlKey || input.metaKey) {
    // A zoom has no magnitude; the dominant axis gives its direction.
    const dominant = Math.abs(y) >= Math.abs(x) ? y : x;
    return {
      kind: input.shiftKey ? "zoom-pitch" : "zoom-time",
      direction: dominant < 0 ? "in" : "out",
    };
  }
  if (input.shiftKey) {
    return { kind: "pan", timePixels: x + y, pitchPixels: 0 };
  }
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  return {
    kind: "pan",
    timePixels: ay > ax * AXIS_LOCK_RATIO ? 0 : x,
    pitchPixels: ax > ay * AXIS_LOCK_RATIO ? 0 : y,
  };
}

/**
 * The arrangement's own wheel: only horizontal intent is taken, because plain
 * vertical motion scrolls the track list natively. Returns the timeline pixels
 * to pan (and the caller prevents the default), or `null` to leave the event.
 */
export function arrangementPanPixels(input: WheelInput, page: PageSize): number | null {
  if (input.ctrlKey || input.metaKey) {
    return null;
  }
  const { x, y } = wheelPixels(input, page);
  if (input.shiftKey) {
    return x + y === 0 ? null : x + y;
  }
  return x !== 0 && Math.abs(x) > Math.abs(y) ? x : null;
}
