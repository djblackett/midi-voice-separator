import type { AssignmentProvenance } from "../../domain/midi/assignmentProvenance";
import type { MidiProject } from "../../domain/midi/midiProject";
import { EMPTY_HARMONY, type HarmonyState } from "../../domain/midi/harmonyState";
import { emptyNoteEdits, type NoteEdits } from "../../domain/midi/noteEdits";
import { EMPTY_EXTRACTION, type ExtractionState } from "../../domain/midi/partExtraction";
import type { VoiceOverrides } from "../../domain/midi/voiceAssignments";

export type DocumentId = string;

export type { AssignmentProvenance } from "../../domain/midi/assignmentProvenance";

/**
 * The complete, atomic editable value for one editor branch.
 *
 * `rangeAssignedNoteIds` is always normalized by `applyEditorCommand` so it
 * remains a subset of the keys in `voiceOverrides`.
 */
export interface EditorDocumentState {
  readonly project: MidiProject | null;
  readonly noteEdits: NoteEdits;
  readonly voiceOverrides: VoiceOverrides;
  readonly voiceOrder: readonly string[];
  readonly voiceLabels: Readonly<Record<string, string>>;
  readonly rangeAssignedNoteIds: ReadonlySet<string>;
  readonly assignmentProvenance: AssignmentProvenance;
  /** Destination tracks and confirmed note ownership; independent of voices. */
  readonly extraction: ExtractionState;
  /** Declared tonalities, intentional notes and chord annotations; never note content. */
  readonly harmony: HarmonyState;
}

/** The complete, atomic editable value for one editor branch. */
export interface EditorDocument extends EditorDocumentState {
  readonly documentId: DocumentId;
  readonly revision: number;
}

/**
 * Copies the complete correction payload for history and named snapshots.
 * Identity and revision stay with the live document, while mutable containers
 * never leak from a snapshot back into editor state.
 */
export function snapshotEditorDocumentState(document: EditorDocumentState): EditorDocumentState {
  return {
    project: document.project,
    noteEdits: {
      updatedById: Object.fromEntries(
        Object.entries(document.noteEdits.updatedById).map(([id, patch]) => [id, { ...patch }]),
      ),
      deletedNoteIds: new Set(document.noteEdits.deletedNoteIds),
      createdById: Object.fromEntries(
        Object.entries(document.noteEdits.createdById).map(([id, note]) => [id, { ...note }]),
      ),
    },
    voiceOverrides: { ...document.voiceOverrides },
    voiceOrder: [...document.voiceOrder],
    voiceLabels: { ...document.voiceLabels },
    rangeAssignedNoteIds: new Set(document.rangeAssignedNoteIds),
    assignmentProvenance: document.assignmentProvenance,
    // Persistent values, never mutated in place, so sharing them is safe.
    extraction: document.extraction,
    harmony: document.harmony,
  };
}

export function emptyEditorDocumentState(): EditorDocumentState {
  return {
    project: null,
    noteEdits: emptyNoteEdits(),
    voiceOverrides: {},
    voiceOrder: [],
    voiceLabels: {},
    rangeAssignedNoteIds: new Set(),
    assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
    extraction: EMPTY_EXTRACTION,
    harmony: EMPTY_HARMONY,
  };
}
