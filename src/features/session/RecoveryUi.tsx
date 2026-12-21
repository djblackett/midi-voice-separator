import { useState } from "react";
import type { RecoverySlot } from "../../lib/tauri/commands";
import { describeAutosaveStatus, type AutosaveStatus } from "./sessionAutosave";
import { fileNameFromPath } from "./sessionDirty";

/**
 * A compact autosave indicator for the session header. Quiet while things
 * work; a failure is an alert with a retry, never a dialog.
 */
export function AutosaveIndicator(props: {
  readonly status: AutosaveStatus;
  readonly isDirty: boolean;
  readonly onRetry: () => void;
}) {
  const text = describeAutosaveStatus(props.status, props.isDirty);
  if (text === null) {
    return null;
  }
  if (props.status.kind === "failed") {
    return (
      <span className="autosave-status failed" role="alert" data-testid="autosave-status">
        <span
          title={`${props.status.message} Your work is still open; use Save session or Save as to keep a copy.`}
        >
          {text}
        </span>
        <button type="button" onClick={props.onRetry}>
          Retry
        </button>
      </span>
    );
  }
  return (
    <span
      className="autosave-status"
      data-testid="autosave-status"
      data-saved-at={props.status.kind === "saved" ? props.status.at : undefined}
      title="Unsaved work is copied to the app's recovery folder so it survives a crash. Save session keeps a file of your own."
    >
      {text}
    </span>
  );
}

function slotTitle(slot: RecoverySlot): string {
  if (slot.summary.fileName) {
    return slot.summary.fileName;
  }
  return slot.sessionPath ? fileNameFromPath(slot.sessionPath) : "Untitled session";
}

function slotDetails(slot: RecoverySlot, now: number): string[] {
  const details = [`Autosaved ${new Date(slot.savedAt).toLocaleString()}`];
  if (slot.summary.noteCount > 0) {
    details.push(`${slot.summary.noteCount.toLocaleString()} notes`);
  }
  if (slot.sessionPath === null) {
    details.push("never saved to a file");
  } else if (slot.sessionPathExists) {
    details.push(`newer than ${fileNameFromPath(slot.sessionPath)}`);
  } else {
    details.push(`its file ${fileNameFromPath(slot.sessionPath)} was moved or deleted`);
  }
  if (slot.status === "olderCopy") {
    details.push("the newest autosave was damaged; an earlier one is used");
  }
  if (now - slot.savedAt < 30_000 && slot.discardedAt === null) {
    details.push("written moments ago: it may still be open in another window");
  }
  return details;
}

/**
 * Lists work found in the recovery folder. Shown at start-up when there is any,
 * and reopened from the header. Discarding only hides an entry: discarded work
 * stays restorable for a week.
 */
export function RecoveryPanel(props: {
  readonly slots: readonly RecoverySlot[];
  readonly busy: boolean;
  readonly onRestore: (slotId: string) => void;
  readonly onDiscard: (slotId: string) => void;
  readonly onDelete: (slotId: string) => void;
  readonly onClose: () => void;
}) {
  const [showDiscarded, setShowDiscarded] = useState(false);
  const now = Date.now();
  const active = props.slots.filter((slot) => slot.discardedAt === null);
  const discarded = props.slots.filter((slot) => slot.discardedAt !== null);
  const shown = showDiscarded ? [...active, ...discarded] : active;

  return (
    <section className="session-recovery" role="region" aria-label="Recoverable work">
      <div className="session-recovery-heading">
        <strong>
          {active.length > 0
            ? `Unsaved work was found (${active.length})`
            : "No unsaved work is waiting"}
        </strong>
        <button type="button" className="secondary-button" onClick={props.onClose}>
          Not now
        </button>
      </div>
      <p className="session-recovery-hint">
        Restoring opens the work as unsaved; nothing is written to your own session files until you
        save.
      </p>
      <ul className="session-recovery-list">
        {shown.map((slot) => (
          <li key={slot.slotId} aria-label={`Recoverable session ${slotTitle(slot)}`}>
            <div>
              <strong>{slotTitle(slot)}</strong>
              {slot.discardedAt !== null ? <em> (discarded)</em> : null}
              <p>
                {slot.status === "unreadable"
                  ? "This autosave is damaged and cannot be restored."
                  : slotDetails(slot, now).join(" · ")}
              </p>
            </div>
            <div className="session-actions">
              {slot.status === "unreadable" ? (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={props.busy}
                  onClick={() => props.onDelete(slot.slotId)}
                >
                  Remove
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={props.busy}
                    onClick={() => props.onRestore(slot.slotId)}
                  >
                    Restore
                  </button>
                  {slot.discardedAt === null ? (
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={props.busy}
                      title="Hide it from this list. It stays restorable for a week."
                      onClick={() => props.onDiscard(slot.slotId)}
                    >
                      Discard
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {discarded.length > 0 ? (
        <button
          type="button"
          className="link-button"
          onClick={() => setShowDiscarded((value) => !value)}
        >
          {showDiscarded
            ? "Hide discarded work"
            : `Show discarded work from the last week (${discarded.length})`}
        </button>
      ) : null}
    </section>
  );
}
