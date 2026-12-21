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
export const AUTOSAVE_QUIET_PERIOD_MS = 2_000;

/**
 * Upper bound on unsaved work during *continuous* editing, where the quiet
 * period alone would never be reached.
 */
export const AUTOSAVE_MAX_INTERVAL_MS = 10_000;

/** How often the hook re-evaluates the policy. */
export const AUTOSAVE_TICK_MS = 500;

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

/**
 * The changes not yet in any recovery write. Both are `null` when there are none.
 */
export interface AutosaveWindow {
  readonly firstChangeAt: number | null;
  readonly lastChangeAt: number | null;
}

export const EMPTY_AUTOSAVE_WINDOW: AutosaveWindow = { firstChangeAt: null, lastChangeAt: null };

/** Adds a change made at `now` to the window. */
export function recordAutosaveChange(window: AutosaveWindow, now: number): AutosaveWindow {
  return { firstChangeAt: window.firstChangeAt ?? now, lastChangeAt: now };
}

/**
 * Starts a write of everything in `window`. The returned window is what is left
 * unsaved once the write is captured: nothing. Changes made while the write is
 * in flight therefore open a *new* window and get a write of their own, instead
 * of being cleared by a write that never contained them.
 */
export function beginAutosaveWrite(window: AutosaveWindow): {
  readonly captured: AutosaveWindow;
  readonly remaining: AutosaveWindow;
} {
  return { captured: window, remaining: EMPTY_AUTOSAVE_WINDOW };
}

/**
 * A failed write did not save the changes it captured, so they rejoin whatever
 * accumulated meanwhile, keeping the earliest first change so the interval
 * bound still counts from when the work started to be at risk.
 */
export function failAutosaveWrite(
  current: AutosaveWindow,
  captured: AutosaveWindow,
): AutosaveWindow {
  const firsts = [current.firstChangeAt, captured.firstChangeAt].filter(
    (value): value is number => value !== null,
  );
  const lasts = [current.lastChangeAt, captured.lastChangeAt].filter(
    (value): value is number => value !== null,
  );
  return {
    firstChangeAt: firsts.length > 0 ? Math.min(...firsts) : null,
    lastChangeAt: lasts.length > 0 ? Math.max(...lasts) : null,
  };
}

/** What the autosave indicator shows. */
export type AutosaveStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "saving"; readonly lastSavedAt: number | null }
  | { readonly kind: "saved"; readonly at: number }
  | {
      readonly kind: "failed";
      readonly message: string;
      readonly lastSavedAt: number | null;
      /** Consecutive failures; the alert is raised on the first. */
      readonly failures: number;
    };

function clockTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Formats "Autosaved 14:32" style status text for the session toolbar. */
export function formatAutosaveStatus(lastWriteAt: number | null): string | null {
  if (lastWriteAt === null) {
    return null;
  }
  return `Autosaved ${clockTime(lastWriteAt)}`;
}

/** The indicator's text, or `null` when there is nothing worth showing. */
export function describeAutosaveStatus(status: AutosaveStatus, isDirty: boolean): string | null {
  switch (status.kind) {
    case "idle":
      return isDirty ? "Not yet autosaved" : null;
    case "saving":
      return "Autosaving…";
    case "saved":
      return formatAutosaveStatus(status.at);
    case "failed":
      return status.lastSavedAt === null
        ? "Autosave failed"
        : `Autosave failed · last ${clockTime(status.lastSavedAt)}`;
  }
}

/** A recovery slot id: unique per editing session, safe as a file name. */
export function newRecoverySlotId(now: number = Date.now()): string {
  const globalCrypto = globalThis.crypto as Crypto | undefined;
  const random =
    globalCrypto && typeof globalCrypto.randomUUID === "function"
      ? globalCrypto
          .randomUUID()
          .replace(/[^a-z0-9]/gi, "")
          .slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `s-${now.toString(36)}-${random}`;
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
