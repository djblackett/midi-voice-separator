import { clampWindow, type TimelineWindow } from "./timeline";

/**
 * Where "Selected only" playback begins when the user starts the transport, and
 * how the view follows. Starting is different from switching mode or editing the
 * selection while playing, which must never move the playhead or the view; this
 * module is consulted only when the transport goes from stopped to playing.
 */

/** Musical context played before the first selected note: one quarter note. */
export const LEAD_IN_QUARTERS = 1;
/** Where a revealed start sits from the left edge, as a fraction of the view. */
const REVEAL_MARGIN = 0.05;

export interface AuditionStart {
  /** Begin from the playhead where it is, or jump to `startTick`. */
  readonly action: "resume" | "seek";
  /** The earliest onset among the notes that will sound. */
  readonly firstOnsetTick: number;
  /** The lead-in start: `startTick` is clamped to the beginning of the document. */
  readonly startTick: number;
}

interface TimedNote {
  readonly startTick: number;
  readonly endTick: number;
}

/**
 * `audible` are the notes that will actually sound under Selected only (the
 * selection intersected with the playback source), or an empty list.
 *
 * The playhead is left alone when it already lies within the selection's span,
 * from its lead-in to the end of its last note: a paused audition resumes where
 * it was. Otherwise playback jumps to the lead-in. Returns `null` when there is
 * nothing to hear.
 */
export function planAuditionStart(
  audible: readonly TimedNote[],
  playheadTick: number,
  ppq: number,
): AuditionStart | null {
  if (audible.length === 0) {
    return null;
  }
  let firstOnsetTick = Infinity;
  let lastEndTick = -Infinity;
  for (const note of audible) {
    firstOnsetTick = Math.min(firstOnsetTick, note.startTick);
    lastEndTick = Math.max(lastEndTick, note.endTick);
  }
  const startTick = Math.max(0, firstOnsetTick - ppq * LEAD_IN_QUARTERS);
  const inside = playheadTick >= startTick && playheadTick < lastEndTick;
  return { action: inside ? "resume" : "seek", firstOnsetTick, startTick };
}

/**
 * The window that shows where playback will begin. The view moves only when the
 * first onset is outside it; the zoom (span) never changes. When it must move,
 * the lead-in start lands a little in from the left edge. The selection is not
 * fitted: it may be most of the piece.
 */
export function windowForAuditionStart(
  view: TimelineWindow,
  start: Pick<AuditionStart, "firstOnsetTick" | "startTick">,
  timelineEndTick: number,
  ppq: number,
): TimelineWindow {
  const viewEnd = view.startTick + view.spanTicks;
  if (start.firstOnsetTick >= view.startTick && start.firstOnsetTick < viewEnd) {
    return view;
  }
  return clampWindow(
    { spanTicks: view.spanTicks, startTick: start.startTick - view.spanTicks * REVEAL_MARGIN },
    timelineEndTick,
    ppq,
  );
}
