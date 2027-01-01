import { applyRangePatchPreservingHandCorrections } from "../../domain/midi/rangeRules";
import { nextVoiceId } from "../../domain/midi/voiceManagement";
import type { MidiProject } from "../../domain/midi/midiProject";
import { emptyNoteEdits, type EditorCreatedNote } from "../../domain/midi/noteEdits";
import {
  createNotes,
  deleteNotes,
  moveNotes,
  nudgeNotes,
  resizeNoteEnds,
  setNoteTimes,
  type NoteTiming,
  setNoteVelocity,
  transposeNotes,
} from "../../domain/midi/noteTransforms";
import {
  applyExtractionCommand,
  findTrack,
  type ExtractionCommand,
  type ExtractionState,
} from "../../domain/midi/partExtraction";
import {
  applyHarmonyCommand,
  withoutNotes,
  type HarmonyCommand,
  type HarmonyState,
} from "../../domain/midi/harmonyState";
import { withOwner } from "../../domain/midi/noteOwnership";
import type { VoiceOverrides } from "../../domain/midi/voiceAssignments";
import type { AssignmentProvenance, EditorDocument } from "./editorDocument";

export type EditorCommand =
  | { readonly kind: "assignNotes"; readonly noteIds: readonly string[]; readonly voiceId: string }
  | { readonly kind: "createVoice"; readonly assignSelection?: readonly string[] }
  | { readonly kind: "renameVoice"; readonly voiceId: string; readonly label: string }
  | { readonly kind: "mergeVoice"; readonly from: string; readonly to: string }
  | { readonly kind: "reorderVoice"; readonly voiceId: string; readonly direction: -1 | 1 }
  | {
      readonly kind: "applyRangeAssignments";
      readonly assignments: ReadonlyMap<string, string>;
    }
  | { readonly kind: "paintNotes"; readonly noteIds: readonly string[]; readonly voiceId: string }
  | {
      readonly kind: "transposeNotes";
      readonly noteIds: readonly string[];
      readonly semitones: number;
    }
  | {
      readonly kind: "nudgeNotes";
      readonly noteIds: readonly string[];
      readonly deltaTicks: number;
    }
  | {
      readonly kind: "moveNotes";
      readonly noteIds: readonly string[];
      readonly deltaTicks: number;
      readonly deltaPitch: number;
    }
  | {
      readonly kind: "resizeNoteEnds";
      readonly noteIds: readonly string[];
      readonly deltaTicks: number;
    }
  /** Each note to its own time, all or none. */
  | { readonly kind: "setNoteTimes"; readonly times: readonly NoteTiming[] }
  | { readonly kind: "deleteNotes"; readonly noteIds: readonly string[] }
  | {
      readonly kind: "setNoteVelocity";
      readonly noteIds: readonly string[];
      readonly velocity: number;
    }
  | { kind: "pasteNotes"; notes: readonly EditorCreatedNote[]; ownerTrackId: string | null }
  | {
      readonly kind: "createNote";
      readonly note: EditorCreatedNote;
      /**
       * The destination track that owns the new note; omitted or unknown means
       * Unassigned. A drawn note never lands in a track the musician did not name.
       */
      readonly ownerTrackId?: string | null;
    }
  /**
   * Several commands as one change and one undo entry, applied in order (a
   * join, a split, an overlap trim). A sub-command that changes nothing is
   * skipped, as it would be on its own.
   */
  | { readonly kind: "compound"; readonly commands: readonly EditorCommand[] }
  | {
      readonly kind: "replaceProject";
      readonly project: MidiProject;
      readonly provenance: AssignmentProvenance;
      readonly voiceOrder: readonly string[];
      readonly voiceLabels: Readonly<Record<string, string>>;
      readonly voiceOverrides?: VoiceOverrides;
      readonly rangeAssignedNoteIds?: ReadonlySet<string>;
    }
  /** Destination-track and note-ownership changes; never touches note content. */
  | { readonly kind: "extraction"; readonly command: ExtractionCommand }
  /** Declared tonalities, intentional marks and chord names; never touches note content. */
  | { readonly kind: "harmony"; readonly command: HarmonyCommand }
  | { readonly kind: "restoreDocument"; readonly document: EditorDocument };

interface DocumentChanges {
  project?: MidiProject | null;
  noteEdits?: EditorDocument["noteEdits"];
  voiceOverrides?: VoiceOverrides;
  voiceOrder?: readonly string[];
  voiceLabels?: Readonly<Record<string, string>>;
  rangeAssignedNoteIds?: ReadonlySet<string>;
  assignmentProvenance?: AssignmentProvenance;
  extraction?: ExtractionState;
  harmony?: HarmonyState;
}

function normalizeRangeAssignedNoteIds(
  rangeAssignedNoteIds: ReadonlySet<string>,
  voiceOverrides: VoiceOverrides,
): Set<string> {
  return new Set(
    Array.from(rangeAssignedNoteIds).filter((noteId) =>
      Object.prototype.hasOwnProperty.call(voiceOverrides, noteId),
    ),
  );
}

function commitDocument(doc: EditorDocument, changes: DocumentChanges = {}): EditorDocument {
  const voiceOverrides = { ...(changes.voiceOverrides ?? doc.voiceOverrides) };
  const rangeAssignedNoteIds = normalizeRangeAssignedNoteIds(
    changes.rangeAssignedNoteIds ?? doc.rangeAssignedNoteIds,
    voiceOverrides,
  );
  const next = {
    documentId: doc.documentId,
    revision: doc.revision + 1,
    project: Object.prototype.hasOwnProperty.call(changes, "project")
      ? changes.project!
      : doc.project,
    noteEdits: changes.noteEdits ?? doc.noteEdits,
    voiceOverrides,
    voiceOrder: [...(changes.voiceOrder ?? doc.voiceOrder)],
    voiceLabels: { ...(changes.voiceLabels ?? doc.voiceLabels) },
    rangeAssignedNoteIds,
    assignmentProvenance: changes.assignmentProvenance ?? doc.assignmentProvenance,
    extraction: changes.extraction ?? doc.extraction,
    harmony: changes.harmony ?? doc.harmony,
  };
  return sameDocument(doc, next) ? doc : next;
}

function sameRecord<T>(
  left: Readonly<Record<string, T>>,
  right: Readonly<Record<string, T>>,
): boolean {
  const leftEntries = Object.entries(left);
  return (
    leftEntries.length === Object.keys(right).length &&
    leftEntries.every(([key, value]) => right[key] === value)
  );
}

function sameSet(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  return left.size === right.size && [...left].every((value) => right.has(value));
}

function sameArray(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
function sameNoteEdits(
  left: EditorDocument["noteEdits"],
  right: EditorDocument["noteEdits"],
): boolean {
  return (
    JSON.stringify(left.updatedById) === JSON.stringify(right.updatedById) &&
    JSON.stringify(left.createdById) === JSON.stringify(right.createdById) &&
    [...left.deletedNoteIds].sort().join("\u0000") ===
      [...right.deletedNoteIds].sort().join("\u0000")
  );
}

function sameDocument(left: EditorDocument, right: EditorDocument): boolean {
  return (
    left.project === right.project &&
    sameNoteEdits(left.noteEdits, right.noteEdits) &&
    sameRecord(left.voiceOverrides, right.voiceOverrides) &&
    sameArray(left.voiceOrder, right.voiceOrder) &&
    sameRecord(left.voiceLabels, right.voiceLabels) &&
    sameSet(left.rangeAssignedNoteIds, right.rangeAssignedNoteIds) &&
    left.assignmentProvenance === right.assignmentProvenance &&
    left.extraction === right.extraction &&
    left.harmony === right.harmony
  );
}
function applyNoteRepair(doc: EditorDocument, next: EditorDocument["noteEdits"]): EditorDocument {
  return sameNoteEdits(doc.noteEdits, next) ? doc : commitDocument(doc, { noteEdits: next });
}
function assignNotes(
  doc: EditorDocument,
  noteIds: readonly string[],
  voiceId: string,
): EditorDocument {
  const voiceOverrides = { ...doc.voiceOverrides };
  const rangeAssignedNoteIds = new Set(doc.rangeAssignedNoteIds);

  for (const noteId of noteIds) {
    voiceOverrides[noteId] = voiceId;
    rangeAssignedNoteIds.delete(noteId);
  }

  return commitDocument(doc, { voiceOverrides, rangeAssignedNoteIds });
}

function mergeVoice(doc: EditorDocument, from: string, to: string): EditorDocument {
  if (!doc.project || from === to || to === "") {
    return commitDocument(doc);
  }

  const voiceOverrides = { ...doc.voiceOverrides };
  const rangeAssignedNoteIds = new Set(doc.rangeAssignedNoteIds);

  for (const note of doc.project.notes) {
    const assignedVoiceId = voiceOverrides[note.id] ?? note.voiceId;
    if (assignedVoiceId === from) {
      voiceOverrides[note.id] = to;
      rangeAssignedNoteIds.delete(note.id);
    }
  }

  return commitDocument(doc, {
    voiceOverrides,
    voiceOrder: doc.voiceOrder.filter((voiceId) => voiceId !== from),
    rangeAssignedNoteIds,
  });
}

const baseNoteIds = new WeakMap<MidiProject, ReadonlySet<string>>();

/** Whether `noteId` names a note that exists after repairs. */
function isLiveNote(doc: EditorDocument, noteId: string): boolean {
  if (Object.prototype.hasOwnProperty.call(doc.noteEdits.createdById, noteId)) {
    return true;
  }
  if (!doc.project || doc.noteEdits.deletedNoteIds.has(noteId)) {
    return false;
  }
  let ids = baseNoteIds.get(doc.project);
  if (!ids) {
    ids = new Set(doc.project.notes.map((note) => note.id));
    baseNoteIds.set(doc.project, ids);
  }
  return ids.has(noteId);
}

/**
 * Bypasses `commitDocument`, which copies and compares the whole correction
 * layer: an extraction gesture shares every other field with the previous
 * document, so one costs the notes it moves rather than the size of the piece.
 */
function applyExtraction(doc: EditorDocument, command: ExtractionCommand): EditorDocument {
  const extraction = applyExtractionCommand(doc.extraction, command, (noteId) =>
    isLiveNote(doc, noteId),
  );
  return extraction === doc.extraction ? doc : { ...doc, revision: doc.revision + 1, extraction };
}

/** Shares every other field with the previous document, like `applyExtraction`. */
function applyHarmony(doc: EditorDocument, command: HarmonyCommand): EditorDocument {
  const harmony = applyHarmonyCommand(doc.harmony, command, (noteId) => isLiveNote(doc, noteId));
  return harmony === doc.harmony ? doc : { ...doc, revision: doc.revision + 1, harmony };
}

/** The sole editor mutation boundary. It is pure, total, and unwired in A1. */
export function applyEditorCommand(doc: EditorDocument, command: EditorCommand): EditorDocument {
  switch (command.kind) {
    case "assignNotes":
    case "paintNotes":
      return assignNotes(doc, command.noteIds, command.voiceId);

    case "transposeNotes":
      return applyNoteRepair(
        doc,
        transposeNotes(doc.project, doc.noteEdits, command.noteIds, command.semitones),
      );
    case "nudgeNotes":
      return applyNoteRepair(
        doc,
        nudgeNotes(doc.project, doc.noteEdits, command.noteIds, command.deltaTicks),
      );
    case "moveNotes":
      return applyNoteRepair(
        doc,
        moveNotes(
          doc.project,
          doc.noteEdits,
          command.noteIds,
          command.deltaTicks,
          command.deltaPitch,
        ),
      );
    case "setNoteTimes":
      return applyNoteRepair(doc, setNoteTimes(doc.project, doc.noteEdits, command.times));
    case "resizeNoteEnds":
      return applyNoteRepair(
        doc,
        resizeNoteEnds(doc.project, doc.noteEdits, command.noteIds, command.deltaTicks),
      );
    case "setNoteVelocity":
      return applyNoteRepair(
        doc,
        setNoteVelocity(doc.project, doc.noteEdits, command.noteIds, command.velocity),
      );

    case "deleteNotes": {
      const noteEdits = deleteNotes(doc.project, doc.noteEdits, command.noteIds);
      if (sameNoteEdits(doc.noteEdits, noteEdits)) {
        return doc;
      }
      // Every layer drops its reference to a deleted note, so no track owns a
      // note that does not exist and a reused created id starts clean. Undo
      // restores the whole document, references included.
      const after = { ...doc, noteEdits };
      const gone = command.noteIds.filter((noteId) => !isLiveNote(after, noteId));
      const ownership = withOwner(doc.extraction.ownership, gone, null);
      const voiceOverrides = { ...doc.voiceOverrides };
      const rangeAssignedNoteIds = new Set(doc.rangeAssignedNoteIds);
      for (const noteId of gone) {
        delete voiceOverrides[noteId];
        rangeAssignedNoteIds.delete(noteId);
      }
      return commitDocument(doc, {
        noteEdits,
        voiceOverrides,
        rangeAssignedNoteIds,
        extraction:
          ownership === doc.extraction.ownership
            ? doc.extraction
            : { ...doc.extraction, ownership },
        harmony: withoutNotes(doc.harmony, gone),
      });
    }

    case "pasteNotes":
    case "createNote": {
      const notes = command.kind === "createNote" ? [command.note] : command.notes;
      const ids = notes.map((n) => n.id);
      // A created note is content *and* an assignment: it is immediately locked
      // to its voice so a re-run cannot reassign a note the user just drew.
      const noteEdits = createNotes(doc.project, doc.noteEdits, notes);
      if (sameNoteEdits(doc.noteEdits, noteEdits)) {
        return doc;
      }
      return commitDocument(doc, {
        noteEdits,
        voiceOverrides: {
          ...doc.voiceOverrides,
          ...Object.fromEntries(notes.map((n) => [n.id, n.voiceId])),
        },
        // Created ids can be reused after a delete, so ownership is always set:
        // to the named track when it exists, otherwise Unassigned.
        extraction: {
          ...doc.extraction,
          ownership: withOwner(
            doc.extraction.ownership,
            ids,
            findTrack(doc.extraction, command.ownerTrackId ?? null)?.id ?? null,
          ),
        },
        harmony: withoutNotes(doc.harmony, ids),
      });
    }

    case "compound": {
      let next = doc;
      for (const sub of command.commands) next = applyEditorCommand(next, sub);
      // One change: the revision advances once, however many steps it took.
      return next === doc ? doc : { ...next, revision: doc.revision + 1 };
    }

    case "createVoice": {
      const voiceId = nextVoiceId(doc.voiceOrder);
      const voiceOverrides = { ...doc.voiceOverrides };
      const rangeAssignedNoteIds = new Set(doc.rangeAssignedNoteIds);

      for (const noteId of command.assignSelection ?? []) {
        voiceOverrides[noteId] = voiceId;
        rangeAssignedNoteIds.delete(noteId);
      }

      return commitDocument(doc, {
        voiceOverrides,
        voiceOrder: [...doc.voiceOrder, voiceId],
        rangeAssignedNoteIds,
      });
    }

    case "renameVoice":
      return commitDocument(doc, {
        voiceLabels: { ...doc.voiceLabels, [command.voiceId]: command.label },
      });

    case "mergeVoice":
      return mergeVoice(doc, command.from, command.to);

    case "reorderVoice": {
      const index = doc.voiceOrder.indexOf(command.voiceId);
      const targetIndex = index + command.direction;
      if (index < 0 || targetIndex < 0 || targetIndex >= doc.voiceOrder.length) {
        return commitDocument(doc);
      }

      const voiceOrder = [...doc.voiceOrder];
      [voiceOrder[index], voiceOrder[targetIndex]] = [voiceOrder[targetIndex], voiceOrder[index]];
      return commitDocument(doc, { voiceOrder });
    }

    case "applyRangeAssignments": {
      const rangePatch = Object.fromEntries(command.assignments);
      const { overrides, rangeAssignedNoteIds } = applyRangePatchPreservingHandCorrections(
        doc.voiceOverrides,
        doc.rangeAssignedNoteIds,
        rangePatch,
      );
      return commitDocument(doc, { voiceOverrides: overrides, rangeAssignedNoteIds });
    }

    case "replaceProject":
      return commitDocument(doc, {
        project: command.project,
        noteEdits: emptyNoteEdits(),
        assignmentProvenance: command.provenance,
        voiceOrder: command.voiceOrder,
        voiceLabels: command.voiceLabels,
        voiceOverrides: command.voiceOverrides,
        rangeAssignedNoteIds: command.rangeAssignedNoteIds,
      });

    case "extraction":
      return applyExtraction(doc, command.command);

    case "harmony":
      return applyHarmony(doc, command.command);

    case "restoreDocument":
      return commitDocument(doc, {
        project: command.document.project,
        noteEdits: command.document.noteEdits,
        voiceOverrides: command.document.voiceOverrides,
        voiceOrder: command.document.voiceOrder,
        voiceLabels: command.document.voiceLabels,
        rangeAssignedNoteIds: command.document.rangeAssignedNoteIds,
        assignmentProvenance: command.document.assignmentProvenance,
        extraction: command.document.extraction,
        harmony: command.document.harmony,
      });
  }
}
