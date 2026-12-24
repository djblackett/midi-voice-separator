import {
  loadSession,
  recordRecentSession,
  saveSession,
  type AppCommandError,
} from "../../lib/tauri/commands";
import {
  decodeSessionFile,
  encodeSessionFile,
  SESSION_FILE_EXTENSION,
  type LoadedSession,
  type SessionLoadError,
  type SessionState,
} from "./sessionFile";
import { chooseSaveTarget, deliverSavedFile, pickFile } from "../../platform/files";

const SESSION_DIALOG_FILTER = {
  name: "Voice separator sessions",
  extensions: [SESSION_FILE_EXTENSION],
};

export interface SavedSession {
  readonly path: string;
  readonly savedAt: number;
  readonly byteLength: number;
}

/** Suggests `<midi name>.cvsproj` next to the MIDI the session was imported from. */
export function defaultSessionFileName(midiFileName: string | undefined): string {
  const base = (midiFileName ?? "session").replace(/\.(mid|midi)$/i, "");
  return `${base || "session"}.${SESSION_FILE_EXTENSION}`;
}

/**
 * Writes the session to an already-known path. The recent-sessions list is
 * updated as a side effect but never allowed to fail the save itself -- losing
 * a listing entry is cosmetic, losing the save is not.
 */
export async function saveSessionTo(path: string, state: SessionState): Promise<SavedSession> {
  const savedAt = Date.now();
  const contents = encodeSessionFile(state, savedAt, path);
  const result = await saveSession(path, contents);
  // Browser mode hands the written file back as a download; native: no-op.
  deliverSavedFile(result.path);
  try {
    await recordRecentSession(result.path);
  } catch {
    // Intentionally ignored; see above.
  }
  return { path: result.path, savedAt, byteLength: result.byteLength };
}

/**
 * Prompts for a destination, then saves. Resolves `null` if the user cancels.
 *
 * `readState` is re-read *after* the dialog closes rather than taking a state
 * value up front, so a session that changed while the dialog was open is saved
 * as it is now, not as it was when the button was clicked.
 */
export async function selectAndSaveSession(
  readState: () => SessionState,
  midiFileName: string | undefined,
): Promise<SavedSession | null> {
  const selectedPath = await chooseSaveTarget(
    defaultSessionFileName(midiFileName),
    [SESSION_DIALOG_FILTER],
    "sessions",
  );

  if (selectedPath === null) {
    return null;
  }

  return saveSessionTo(selectedPath, readState());
}

export type OpenSessionOutcome =
  | { readonly kind: "cancelled" }
  | { readonly kind: "opened"; readonly path: string; readonly session: LoadedSession }
  | { readonly kind: "rejected"; readonly path: string; readonly error: SessionLoadError };

/**
 * Reads and validates a session file. A file that reads but does not decode is
 * a `rejected` outcome, not a thrown error: the app shows the reason and keeps
 * the current session intact rather than tearing it down for a bad open.
 */
export async function openSessionAt(path: string): Promise<OpenSessionOutcome> {
  const contents = await loadSession(path);
  const result = decodeSessionFile(contents);
  if (!result.ok) {
    return { kind: "rejected", path, error: result.error };
  }

  try {
    await recordRecentSession(path);
  } catch {
    // Cosmetic; see `saveSessionTo`.
  }
  return { kind: "opened", path, session: result.session };
}

export async function selectAndOpenSession(): Promise<OpenSessionOutcome> {
  const selectedPath = await pickFile([SESSION_DIALOG_FILTER]);

  if (selectedPath === null) {
    return { kind: "cancelled" };
  }

  return openSessionAt(selectedPath);
}

/** Normalizes a thrown command rejection into the app's error shape. */
export function toSessionCommandError(error: unknown): AppCommandError {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "message" in error &&
    typeof error.code === "string" &&
    typeof error.message === "string"
  ) {
    return { code: error.code, message: error.message };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: error instanceof Error ? error.message : "The session could not be opened.",
  };
}
