import type { MidiNote } from "./midiProject";

export type NoteContentField = "pitch" | "velocity" | "startTick" | "endTick";

export interface NoteContentChange {
  readonly noteId: string;
  readonly fields: readonly NoteContentField[];
}

export interface NoteContentDiff {
  readonly changed: readonly NoteContentChange[];
  readonly addedNoteIds: readonly string[];
  readonly deletedNoteIds: readonly string[];
}

const CONTENT_FIELDS: readonly NoteContentField[] = ["pitch", "velocity", "startTick", "endTick"];

/**
 * Compares two known same-lineage note collections. Assignment changes are
 * deliberately excluded: callers present them through assignmentDiff instead.
 */
export function diffNoteContent(
  before: readonly MidiNote[],
  after: readonly MidiNote[],
): NoteContentDiff {
  const beforeById = new Map(before.map((note) => [note.id, note]));
  const afterById = new Map(after.map((note) => [note.id, note]));
  const changed: NoteContentChange[] = [];
  const deletedNoteIds: string[] = [];

  for (const beforeNote of before) {
    const afterNote = afterById.get(beforeNote.id);
    if (!afterNote) {
      deletedNoteIds.push(beforeNote.id);
      continue;
    }
    const fields = CONTENT_FIELDS.filter((field) => beforeNote[field] !== afterNote[field]);
    if (fields.length > 0) {
      changed.push({ noteId: beforeNote.id, fields });
    }
  }

  return {
    changed,
    addedNoteIds: after.filter((note) => !beforeById.has(note.id)).map((note) => note.id),
    deletedNoteIds,
  };
}

export function changedNoteIdsForContentDiff(diff: NoteContentDiff): ReadonlySet<string> {
  return new Set(diff.changed.map((change) => change.noteId));
}
