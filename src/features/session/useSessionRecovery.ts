import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  deleteSessionRecovery,
  discardSessionRecovery,
  listSessionRecoveries,
  readSessionRecovery,
  writeSessionRecovery,
  type RecoveredSession,
  type RecoverySlot,
} from "../../lib/tauri/commands";
import { RecoveryWriter, type RecoveryBackend } from "./recoveryWriter";
import {
  AUTOSAVE_TICK_MS,
  beginAutosaveWrite,
  EMPTY_AUTOSAVE_WINDOW,
  failAutosaveWrite,
  newRecoverySlotId,
  recordAutosaveChange,
  shouldWriteRecovery,
  type AutosaveStatus,
  type AutosaveWindow,
} from "./sessionAutosave";

const commandBackend: RecoveryBackend = {
  write: writeSessionRecovery,
  remove: deleteSessionRecovery,
  discard: discardSessionRecovery,
};

/** After a failure, wait this long (doubling, capped) before trying again on our own. */
const RETRY_BASE_MS = 2_000;
const RETRY_MAX_MS = 30_000;

export function retryDelayMs(failures: number): number {
  return Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.max(0, failures - 1));
}

function errorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return "The recovery copy could not be written.";
}

export interface SessionRecoveryInput {
  /** The session holds work not in its `.cvsproj` (or has none). */
  readonly isDirty: boolean;
  /** The encoded session as it is now. Called once per write, when requested. */
  readonly encodeSession: () => string;
  readonly sessionPath: () => string | null;
  readonly backend?: RecoveryBackend;
}

export interface SessionRecovery {
  readonly status: AutosaveStatus;
  /** Recoverable work from other sessions; never includes this session's own slot. */
  readonly slots: readonly RecoverySlot[];
  readonly isPromptOpen: boolean;
  readonly openPrompt: () => void;
  readonly closePrompt: () => void;
  /** Call when the session's content changes. */
  readonly noteChange: () => void;
  /** Writes now, ignoring the quiet period. Resolves `true` when the work is on disk. */
  readonly flushNow: () => Promise<boolean>;
  /** A new import or an opened file: autosaves go to a fresh slot from now on. */
  readonly beginSession: () => void;
  /** The work is durably saved to its `.cvsproj`; the recovery copy is no longer needed. */
  readonly markSaved: () => void;
  /** Continue autosaving into a restored slot. */
  readonly adoptSlot: (slotId: string) => void;
  readonly readSlot: (slotId: string) => Promise<RecoveredSession | null>;
  readonly discardSlot: (slotId: string) => Promise<void>;
  readonly deleteSlot: (slotId: string) => Promise<void>;
  readonly refreshSlots: (openIfAny?: boolean) => Promise<void>;
}

/**
 * Crash-recovery autosave for the whole session.
 *
 * Every editing session writes to its own slot in the app's recovery folder,
 * never to the musician's `.cvsproj`. A write is requested after a quiet period
 * (or after a bounded time during continuous editing), queued behind any
 * earlier operation on the store, and reported in `status`. A failure is shown
 * and retried with backoff; it never interrupts editing.
 */
export function useSessionRecovery(input: SessionRecoveryInput): SessionRecovery {
  const latest = useRef(input);
  latest.current = input;
  // The backend is fixed for the life of the app.
  const [writer] = useState(() => new RecoveryWriter(input.backend ?? commandBackend));
  const slotId = useRef(newRecoverySlotId());
  const unsaved = useRef<AutosaveWindow>(EMPTY_AUTOSAVE_WINDOW);
  const lastSavedAt = useRef<number | null>(null);
  const failures = useRef(0);
  const nextRetryAt = useRef(0);
  const [status, setStatus] = useState<AutosaveStatus>({ kind: "idle" });
  const [allSlots, setAllSlots] = useState<readonly RecoverySlot[]>([]);
  const [isPromptOpen, setPromptOpen] = useState(false);
  const [ownSlot, setOwnSlot] = useState(slotId.current);

  const noteChange = useCallback(() => {
    unsaved.current = latest.current.isDirty
      ? recordAutosaveChange(unsaved.current, Date.now())
      : EMPTY_AUTOSAVE_WINDOW;
  }, []);

  const write = useCallback(async (): Promise<boolean> => {
    if (!latest.current.isDirty) {
      return true;
    }
    const { captured, remaining } = beginAutosaveWrite(unsaved.current);
    unsaved.current = remaining;
    // Encoded now, for the slot that is current now: a write queued behind
    // another must never carry a later session into an earlier session's slot.
    const target = slotId.current;
    const contents = latest.current.encodeSession();
    setStatus({ kind: "saving", lastSavedAt: lastSavedAt.current });
    try {
      await writer.write(target, latest.current.sessionPath(), () => contents);
      if (target === slotId.current) {
        lastSavedAt.current = Date.now();
        failures.current = 0;
        setStatus({ kind: "saved", at: lastSavedAt.current });
      }
      return true;
    } catch (error) {
      if (target === slotId.current) {
        unsaved.current = failAutosaveWrite(unsaved.current, captured);
        failures.current += 1;
        nextRetryAt.current = Date.now() + retryDelayMs(failures.current);
        setStatus({
          kind: "failed",
          message: errorMessage(error),
          lastSavedAt: lastSavedAt.current,
          failures: failures.current,
        });
      }
      return false;
    }
  }, [writer]);

  useEffect(() => {
    if (!input.isDirty) {
      return;
    }
    const timer = setInterval(() => {
      const now = Date.now();
      if (writer.isWriting || now < nextRetryAt.current) {
        return;
      }
      if (
        shouldWriteRecovery({
          now,
          lastChangeAt: unsaved.current.lastChangeAt,
          dirtySince: unsaved.current.firstChangeAt,
          isDirty: true,
        })
      ) {
        void write();
      }
    }, AUTOSAVE_TICK_MS);
    return () => clearInterval(timer);
  }, [input.isDirty, write, writer]);

  const flushNow = useCallback(async () => {
    await writer.idle();
    nextRetryAt.current = 0;
    return write();
  }, [write, writer]);

  const resetForSlot = useCallback((next: string) => {
    slotId.current = next;
    setOwnSlot(next);
    unsaved.current = EMPTY_AUTOSAVE_WINDOW;
    lastSavedAt.current = null;
    failures.current = 0;
    nextRetryAt.current = 0;
    setStatus({ kind: "idle" });
  }, []);

  const beginSession = useCallback(() => {
    // The previous session's copy is kept (discarded, so not offered at start-up)
    // for the retention period: replacing the editor is never the moment its
    // only recoverable copy disappears. Edits made since the last autosave (or
    // whose write is still in flight and could fail) are written first, encoded
    // now, while the outgoing session is still the one on screen. The writer's
    // queue keeps the write ahead of the discard.
    const previous = slotId.current;
    if (latest.current.isDirty) {
      const contents = latest.current.encodeSession();
      void writer.write(previous, latest.current.sessionPath(), () => contents).catch(() => {});
    }
    void writer.discard(previous).catch(() => {});
    resetForSlot(newRecoverySlotId());
  }, [resetForSlot, writer]);

  const markSaved = useCallback(() => {
    void writer.remove(slotId.current).catch(() => {});
    unsaved.current = EMPTY_AUTOSAVE_WINDOW;
    lastSavedAt.current = null;
    failures.current = 0;
    setStatus({ kind: "idle" });
  }, [writer]);

  const refreshSlots = useCallback(async (openIfAny = false) => {
    try {
      const listed = await listSessionRecoveries();
      setAllSlots(listed);
      if (
        openIfAny &&
        listed.some((slot) => slot.discardedAt === null && slot.slotId !== slotId.current)
      ) {
        setPromptOpen(true);
      }
    } catch {
      // Listing is advisory; the autosave itself does not depend on it.
    }
  }, []);

  const adoptSlot = useCallback(
    (restored: string) => {
      resetForSlot(restored);
      // Restored work has never been saved to a file: write it back promptly,
      // which also clears any discarded mark on the slot.
      unsaved.current = recordAutosaveChange(EMPTY_AUTOSAVE_WINDOW, Date.now() - 60_000);
    },
    [resetForSlot],
  );

  const discardSlot = useCallback(
    async (target: string) => {
      await writer.discard(target);
      await refreshSlots();
    },
    [refreshSlots, writer],
  );

  const deleteSlot = useCallback(
    async (target: string) => {
      await writer.remove(target);
      await refreshSlots();
    },
    [refreshSlots, writer],
  );

  const slots = useMemo(
    () => allSlots.filter((slot) => slot.slotId !== ownSlot),
    [allSlots, ownSlot],
  );

  return {
    status,
    slots,
    isPromptOpen,
    openPrompt: useCallback(() => setPromptOpen(true), []),
    closePrompt: useCallback(() => setPromptOpen(false), []),
    noteChange,
    flushNow,
    beginSession,
    markSaved,
    adoptSlot,
    readSlot: readSessionRecovery,
    discardSlot,
    deleteSlot,
    refreshSlots,
  };
}
