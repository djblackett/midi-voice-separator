import type { EditorDocumentState } from "./editor/editorDocument";

/** Compatibility name for the canonical snapshot payload. */
export type EditorSnapshot = EditorDocumentState;

export interface EditorHistoryState<TSnapshot = EditorSnapshot> {
  past: TSnapshot[];
  future: TSnapshot[];
}

export interface EditorHistoryStep<TSnapshot = EditorSnapshot> {
  history: EditorHistoryState<TSnapshot>;
  snapshot: TSnapshot;
}

/**
 * Rapid extraction commits one step per gesture, so an hour of work is hundreds
 * of steps. Documents share everything a command did not change.
 */
export const MAX_HISTORY_DEPTH = 500;

export function createEditorHistory<TSnapshot = EditorSnapshot>(): EditorHistoryState<TSnapshot> {
  return { past: [], future: [] };
}

/**
 * Records `snapshot` (the state immediately before a mutating action) onto
 * the undo stack and clears the redo stack, since a new action invalidates
 * whatever was previously undone. Caps depth at MAX_HISTORY_DEPTH. Snapshots
 * are whole documents, not diffs, but unchanged parts are shared by reference.
 *
 * `project` is part of the snapshot too (not just the override/order/label
 * state) so a "Re-run separation" call, which replaces `project` wholesale,
 * is undoable like every other correction.
 */
export function pushHistory<TSnapshot>(
  history: EditorHistoryState<TSnapshot>,
  snapshot: TSnapshot,
): EditorHistoryState<TSnapshot> {
  const past = [...history.past, snapshot].slice(-MAX_HISTORY_DEPTH);
  return { past, future: [] };
}

export function undoHistory<TSnapshot>(
  history: EditorHistoryState<TSnapshot>,
  current: TSnapshot,
): EditorHistoryStep<TSnapshot> | null {
  if (history.past.length === 0) {
    return null;
  }

  const snapshot = history.past[history.past.length - 1];
  const past = history.past.slice(0, -1);
  const future = [current, ...history.future];
  return { history: { past, future }, snapshot };
}

export function redoHistory<TSnapshot>(
  history: EditorHistoryState<TSnapshot>,
  current: TSnapshot,
): EditorHistoryStep<TSnapshot> | null {
  if (history.future.length === 0) {
    return null;
  }

  const snapshot = history.future[0];
  const future = history.future.slice(1);
  const past = [...history.past, current];
  return { history: { past, future }, snapshot };
}
