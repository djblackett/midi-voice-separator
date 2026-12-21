import { useCallback, useRef, useState } from "react";
import {
  activeBranch as selectActiveBranch,
  commitActive,
  createComparisonBranches,
  discardSideB,
  forkSideB,
  redoActive,
  resetSideA,
  restoreComparisonBranches,
  setActiveSide as selectSetActiveSide,
  undoActive,
  type ComparisonBranches,
} from "./comparisonBranches";
import { createEditorBranch, type BranchId, type EditorBranch } from "./editorBranch";
import type { EditorCommand } from "./editorCommand";
import { emptyEditorDocumentState, type EditorDocument } from "./editorDocument";
import { nextRedoMeta, nextUndoMeta, type HistoryEntryMeta } from "../editorHistory";

function emptyDocument(): EditorDocument {
  return {
    documentId: "A",
    revision: 0,
    ...emptyEditorDocumentState(),
  };
}

/**
 * Owns both comparison branches. App code receives a command-only mutation API
 * that always targets the active side, plus explicit fork/discard/active-side
 * controls for the comparison workspace. Until a comparison is opened, side B
 * is absent and side A behaves exactly like a lone editor branch.
 */
export function useComparisonEditor(): {
  activeSide: BranchId;
  branch: EditorBranch;
  document: EditorDocument;
  branchA: EditorBranch;
  branchB: EditorBranch | null;
  correspondence: ComparisonBranches["correspondence"];
  dispatch: (command: EditorCommand, meta?: HistoryEntryMeta) => void;
  /** Undoes the active side's last entry; returns what it undid, or null. */
  undo: () => HistoryEntryMeta | null;
  /** Redoes the active side's next entry; returns what it redid, or null. */
  redo: () => HistoryEntryMeta | null;
  reset: (document: EditorDocument) => void;
  restore: (a: EditorBranch, b: EditorBranch | null, activeSide: BranchId) => void;
  forkB: (document: EditorDocument, forkedFrom: string | null) => void;
  discardB: () => void;
  setActiveSide: (side: BranchId) => void;
  currentRevision: () => { branchId: BranchId; documentId: string; revision: number };
} {
  const [branches, setBranches] = useState<ComparisonBranches>(() =>
    createComparisonBranches(createEditorBranch("A", emptyDocument())),
  );
  const branchesRef = useRef(branches);
  branchesRef.current = branches;

  const applyTransition = useCallback(
    (transition: (current: ComparisonBranches) => ComparisonBranches): boolean => {
      const next = transition(branchesRef.current);
      if (next === branchesRef.current) {
        return false;
      }
      branchesRef.current = next;
      setBranches(next);
      return true;
    },
    [],
  );

  const dispatch = useCallback(
    (command: EditorCommand, meta?: HistoryEntryMeta) => {
      applyTransition((current) => commitActive(current, command, meta));
    },
    [applyTransition],
  );

  const undo = useCallback(() => {
    const meta = nextUndoMeta(selectActiveBranch(branchesRef.current).history);
    return applyTransition(undoActive) ? meta : null;
  }, [applyTransition]);
  const redo = useCallback(() => {
    const meta = nextRedoMeta(selectActiveBranch(branchesRef.current).history);
    return applyTransition(redoActive) ? meta : null;
  }, [applyTransition]);

  const reset = useCallback(
    (document: EditorDocument) => {
      applyTransition((current) => resetSideA(current, document));
    },
    [applyTransition],
  );

  const restore = useCallback(
    (a: EditorBranch, b: EditorBranch | null, activeSide: BranchId) => {
      applyTransition(() => restoreComparisonBranches(a, b, activeSide));
    },
    [applyTransition],
  );

  const forkB = useCallback(
    (document: EditorDocument, forkedFrom: string | null) => {
      applyTransition((current) => forkSideB(current, document, forkedFrom));
    },
    [applyTransition],
  );

  const discardB = useCallback(() => applyTransition(discardSideB), [applyTransition]);

  const setActiveSide = useCallback(
    (side: BranchId) => {
      applyTransition((current) => selectSetActiveSide(current, side));
    },
    [applyTransition],
  );

  const currentRevision = useCallback(() => {
    const active = selectActiveBranch(branchesRef.current);
    return {
      branchId: active.branchId,
      documentId: active.present.documentId,
      revision: active.present.revision,
    };
  }, []);

  const active = selectActiveBranch(branches);

  return {
    activeSide: branches.activeSide,
    branch: active,
    document: active.present,
    branchA: branches.A,
    branchB: branches.B,
    correspondence: branches.correspondence,
    dispatch,
    undo,
    redo,
    reset,
    restore,
    forkB,
    discardB,
    setActiveSide,
    currentRevision,
  };
}
