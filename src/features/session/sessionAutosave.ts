/**
 * Crash-recovery autosave policy.
 *
 * The decision is a pure function of three timestamps so it can be tested
 * without timers, and the hook that drives it only has to poll. Polling on a
 * coarse tick is deliberately simpler than a debounce with a max-wait: the two
 * behaviours that matter (don't write mid-gesture, don't go long without a
 * write during continuous editing) fall out of two thresholds.
 */

/** Wait for a lull before writing, so a drag or brush stroke isn't interrupted. */
export const AUTOSAVE_QUIET_PERIOD_MS = 3_000;

/**
 * Upper bound on unsaved work during *continuous* editing, where the quiet
 * period alone would never be reached.
 */
export const AUTOSAVE_MAX_INTERVAL_MS = 25_000;

/** How often the hook re-evaluates the policy. */
export const AUTOSAVE_TICK_MS = 2_000;

/**
 * Both timestamps describe changes made *since the last recovery write*; the
 * caller clears them when a write completes. Tracking the window that way
 * rather than "when did we last write" keeps the two thresholds independent:
 * the quiet period is always honoured, and the interval bound measures how long
 * unsaved work has been accumulating rather than how long the app has been idle.
 */
export interface AutosaveClock {
  readonly now: number;
  /** The most recent change since the last write, or `null` if there is none. */
  readonly lastChangeAt: number | null;
  /** The first change since the last write, or `null` if there is none. */
  readonly dirtySince: number | null;
  readonly isDirty: boolean;
}

export function shouldWriteRecovery(clock: AutosaveClock): boolean {
  if (!clock.isDirty || clock.lastChangeAt === null || clock.dirtySince === null) {
    return false;
  }

  // Editing has paused: the normal case, and the only one that can interrupt
  // nothing. Always honoured, including for a session never written before.
  if (clock.now - clock.lastChangeAt >= AUTOSAVE_QUIET_PERIOD_MS) {
    return true;
  }

  // Still editing continuously, so the quiet period will never be reached.
  // Bound how much unrecoverable work can accumulate anyway.
  return clock.now - clock.dirtySince >= AUTOSAVE_MAX_INTERVAL_MS;
}

/** Formats "Autosaved 14:32" style status text for the session toolbar. */
export function formatAutosaveStatus(lastWriteAt: number | null): string | null {
  if (lastWriteAt === null) {
    return null;
  }
  const time = new Date(lastWriteAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `Autosaved ${time}`;
}

/**
 * Describes a found recovery file for the restore prompt. Kept separate from
 * the decode step so the prompt can be shown before paying to parse a large
 * session payload.
 */
export function formatRecoveryPrompt(savedAt: number, sessionPath: string | null): string {
  const when = new Date(savedAt).toLocaleString();
  const origin =
    sessionPath === null
      ? "a session that was never saved to a file"
      : `“${sessionPath.split(/[\\/]/).pop()}”`;
  return `Unsaved work from ${origin} was autosaved at ${when}. Restore it?`;
}
