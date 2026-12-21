import type { EditorDocumentState } from "./editor/editorDocument";

/** Compatibility name for the canonical snapshot payload. */
export type EditorSnapshot = EditorDocumentState;

/**
 * The selection a workspace had around one document change. Selection is not
 * document state and never creates a history entry of its own; it only rides
 * along with an entry, so undo can put the musician back where they were.
 */
export interface SelectionMemento {
  readonly noteIds: readonly string[];
  readonly anchorId: string | null;
}

/** What one history entry did, for tooltips, status lines and selection restore. */
export interface HistoryEntryMeta {
  /** Sentence-case description, e.g. "Extract 43 notes to Bass". */
  readonly label: string;
  /** Selection before the change, restored by undo. Absent: undo leaves selection alone. */
  readonly selectionBefore?: SelectionMemento;
  /** Selection after the change, restored by redo. */
  readonly selectionAfter?: SelectionMemento;
}

export interface EditorHistoryState<TSnapshot = EditorSnapshot> {
  past: TSnapshot[];
  future: TSnapshot[];
  /**
   * Parallel to `past` and `future`, entry for entry. Optional so a history
   * built before labels existed (or by a test) still works: a missing entry
   * reads as an unlabelled edit.
   */
  pastMeta?: (HistoryEntryMeta | undefined)[];
  futureMeta?: (HistoryEntryMeta | undefined)[];
}

export interface EditorHistoryStep<TSnapshot = EditorSnapshot> {
  history: EditorHistoryState<TSnapshot>;
  snapshot: TSnapshot;
  /** The entry that was undone or redone. */
  meta: HistoryEntryMeta | undefined;
}

/** The fallback label when an entry carries none. */
export const UNLABELLED_EDIT = "Edit";

function alignedMeta<TSnapshot>(
  snapshots: readonly TSnapshot[],
  meta: readonly (HistoryEntryMeta | undefined)[] | undefined,
): (HistoryEntryMeta | undefined)[] {
  return snapshots.map((_, index) => meta?.[index]);
}

/** The entry Undo would revert, or null when there is nothing to undo. */
export function nextUndoMeta<TSnapshot>(
  history: EditorHistoryState<TSnapshot>,
): HistoryEntryMeta | null {
  if (history.past.length === 0) return null;
  return history.pastMeta?.[history.past.length - 1] ?? { label: UNLABELLED_EDIT };
}

/** The entry Redo would reapply, or null when there is nothing to redo. */
export function nextRedoMeta<TSnapshot>(
  history: EditorHistoryState<TSnapshot>,
): HistoryEntryMeta | null {
  if (history.future.length === 0) return null;
  return history.futureMeta?.[0] ?? { label: UNLABELLED_EDIT };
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
  meta?: HistoryEntryMeta,
): EditorHistoryState<TSnapshot> {
  const past = [...history.past, snapshot].slice(-MAX_HISTORY_DEPTH);
  const pastMeta = [...alignedMeta(history.past, history.pastMeta), meta].slice(-MAX_HISTORY_DEPTH);
  return { past, future: [], pastMeta, futureMeta: [] };
}

export function undoHistory<TSnapshot>(
  history: EditorHistoryState<TSnapshot>,
  current: TSnapshot,
): EditorHistoryStep<TSnapshot> | null {
  if (history.past.length === 0) {
    return null;
  }

  const pastMeta = alignedMeta(history.past, history.pastMeta);
  const futureMeta = alignedMeta(history.future, history.futureMeta);
  const snapshot = history.past[history.past.length - 1];
  const meta = pastMeta[pastMeta.length - 1];
  const past = history.past.slice(0, -1);
  const future = [current, ...history.future];
  return {
    history: { past, future, pastMeta: pastMeta.slice(0, -1), futureMeta: [meta, ...futureMeta] },
    snapshot,
    meta,
  };
}

export function redoHistory<TSnapshot>(
  history: EditorHistoryState<TSnapshot>,
  current: TSnapshot,
): EditorHistoryStep<TSnapshot> | null {
  if (history.future.length === 0) {
    return null;
  }

  const pastMeta = alignedMeta(history.past, history.pastMeta);
  const futureMeta = alignedMeta(history.future, history.futureMeta);
  const snapshot = history.future[0];
  const meta = futureMeta[0];
  const future = history.future.slice(1);
  const past = [...history.past, current];
  return {
    history: { past, future, pastMeta: [...pastMeta, meta], futureMeta: futureMeta.slice(1) },
    snapshot,
    meta,
  };
}
