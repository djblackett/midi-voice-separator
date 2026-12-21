import {
  commit,
  createEditorBranch,
  redo,
  undo,
  type BranchId,
  type EditorBranch,
} from "./editorBranch";
import { materializeEditorProject } from "../../domain/midi/editorMaterialization";
import { correspondVoices, type VoiceCorrespondence } from "../../domain/midi/voiceCorrespondence";
import type { EditorCommand } from "./editorCommand";
import type { HistoryEntryMeta } from "../editorHistory";
import type { EditorDocument } from "./editorDocument";

/**
 * The two comparison sides sharing one branch type and one command system
 * (M2). `A` is the primary working branch; `B` is forked from an immutable
 * snapshot only while a comparison is open. `activeSide` names the branch that
 * edits, undo/redo, and inspectors bind to -- never a copied project, diff, or
 * score (M4). Every mutation routes through the same `commit`/`undo`/`redo`
 * used for a lone branch, so neither side can drift onto a private edit path.
 */
export interface ComparisonBranches {
  readonly activeSide: BranchId;
  readonly A: EditorBranch;
  readonly B: EditorBranch | null;
  /** Frozen at fork so ordinary note edits cannot recolor untouched voices. */
  readonly correspondence: VoiceCorrespondence | null;
}

export function createComparisonBranches(a: EditorBranch): ComparisonBranches {
  return { activeSide: "A", A: a, B: null, correspondence: null };
}

export function activeBranch(branches: ComparisonBranches): EditorBranch {
  return branches.activeSide === "B" && branches.B ? branches.B : branches.A;
}

export function branchForSide(branches: ComparisonBranches, side: BranchId): EditorBranch | null {
  return side === "A" ? branches.A : branches.B;
}

/**
 * Matches A's voices to B's by note overlap. Voice ids are side-local, so this
 * is the only safe cross-side lookup (see `mapVoiceIdAcrossSides` in App).
 */
function correspondenceBetween(a: EditorDocument, b: EditorDocument): VoiceCorrespondence | null {
  const aProject = materializeEditorProject(a);
  const bProject = materializeEditorProject(b);
  if (!aProject || !bProject) {
    return null;
  }
  return correspondVoices(
    {
      voiceIds: aProject.voices.map((voice) => voice.id),
      assignments: new Map(aProject.notes.map((note) => [note.id, note.voiceId])),
    },
    {
      voiceIds: bProject.voices.map((voice) => voice.id),
      assignments: new Map(bProject.notes.map((note) => [note.id, note.voiceId])),
    },
  );
}

/**
 * Forks side B from a document (a named snapshot's materialized state). The
 * source document is never retained or mutated -- B gets its own branch with a
 * fresh, independent history, so editing B can never touch the snapshot or A.
 */
export function forkSideB(
  branches: ComparisonBranches,
  document: EditorDocument,
  forkedFrom: string | null,
): ComparisonBranches {
  return {
    ...branches,
    B: createEditorBranch("B", document, forkedFrom),
    correspondence: correspondenceBetween(branches.A.present, document),
  };
}

/**
 * Replaces both branches wholesale, as when a saved session is opened. Unlike
 * `resetSideA` this can restore an open comparison, so correspondence is
 * recomputed from the two restored documents rather than carried in the file:
 * it is derived evidence about the current pair, not user state.
 */
export function restoreComparisonBranches(
  a: EditorBranch,
  b: EditorBranch | null,
  activeSide: BranchId,
): ComparisonBranches {
  return {
    activeSide: b ? activeSide : "A",
    A: a,
    B: b,
    correspondence: b ? correspondenceBetween(a.present, b.present) : null,
  };
}

export function discardSideB(branches: ComparisonBranches): ComparisonBranches {
  return { ...branches, activeSide: "A", B: null, correspondence: null };
}

export function setActiveSide(branches: ComparisonBranches, side: BranchId): ComparisonBranches {
  if (side === branches.activeSide || (side === "B" && !branches.B)) {
    return branches;
  }
  return { ...branches, activeSide: side };
}

function replaceActive(branches: ComparisonBranches, next: EditorBranch): ComparisonBranches {
  if (next === activeBranch(branches)) {
    return branches;
  }
  return branches.activeSide === "B" ? { ...branches, B: next } : { ...branches, A: next };
}

export function commitActive(
  branches: ComparisonBranches,
  command: EditorCommand,
  meta?: HistoryEntryMeta,
): ComparisonBranches {
  return replaceActive(branches, commit(activeBranch(branches), command, meta));
}

export function undoActive(branches: ComparisonBranches): ComparisonBranches {
  return replaceActive(branches, undo(activeBranch(branches)));
}

export function redoActive(branches: ComparisonBranches): ComparisonBranches {
  return replaceActive(branches, redo(activeBranch(branches)));
}

/** Resets side A on a fresh import and drops any open comparison branch. */
export function resetSideA(
  branches: ComparisonBranches,
  document: EditorDocument,
): ComparisonBranches {
  return {
    activeSide: "A",
    A: createEditorBranch("A", document, branches.A.forkedFrom),
    B: null,
    correspondence: null,
  };
}
