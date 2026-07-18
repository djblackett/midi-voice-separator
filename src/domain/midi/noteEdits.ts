import type { MidiNote, MidiProject } from "./midiProject";

/**
 * The fields of an imported note that the repair layer may override. Identity
 * and assignment remain owned by the base project and voice overrides.
 */
export interface NoteContentPatch {
  readonly pitch?: number;
  readonly velocity?: number;
  readonly startTick?: number;
  readonly endTick?: number;
}

/** Complete content for a note introduced by the editor correction layer. */
export interface EditorCreatedNote {
  readonly id: string;
  readonly voiceId: string;
  readonly channel: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly startTick: number;
  readonly endTick: number;
}

/**
 * Sparse note-content corrections. Imported notes use updates or tombstones;
 * created notes are complete values and never receive a second patch layer.
 */
export interface NoteEdits {
  readonly updatedById: Readonly<Record<string, NoteContentPatch>>;
  readonly deletedNoteIds: ReadonlySet<string>;
  readonly createdById: Readonly<Record<string, EditorCreatedNote>>;
}

/** Source-track value for notes that were created in the editor, not imported. */
export const EDITOR_CREATED_SOURCE_TRACK_INDEX = -1;

export function emptyNoteEdits(): NoteEdits {
  return {
    updatedById: {},
    deletedNoteIds: new Set(),
    createdById: {},
  };
}

function isMidiByte(value: number | undefined): value is number {
  return value !== undefined && Number.isInteger(value) && value >= 0 && value <= 127;
}

function isTick(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value >= 0;
}

function isChannel(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 15;
}

function isCreatedNoteValid(note: EditorCreatedNote): boolean {
  return (
    note.id.length > 0 &&
    note.voiceId.length > 0 &&
    isChannel(note.channel) &&
    isMidiByte(note.pitch) &&
    isMidiByte(note.velocity) &&
    isTick(note.startTick) &&
    isTick(note.endTick) &&
    note.endTick > note.startTick
  );
}

function normalizedPatch(base: MidiNote, patch: NoteContentPatch): NoteContentPatch | null {
  const next: { pitch?: number; velocity?: number; startTick?: number; endTick?: number } = {};

  if (isMidiByte(patch.pitch) && patch.pitch !== base.pitch) {
    next.pitch = patch.pitch;
  }
  if (isMidiByte(patch.velocity) && patch.velocity !== base.velocity) {
    next.velocity = patch.velocity;
  }

  const startTick = isTick(patch.startTick) ? patch.startTick : base.startTick;
  const endTick = isTick(patch.endTick) ? patch.endTick : base.endTick;
  if (endTick >= startTick) {
    if (isTick(patch.startTick) && patch.startTick !== base.startTick) {
      next.startTick = patch.startTick;
    }
    if (isTick(patch.endTick) && patch.endTick !== base.endTick) {
      next.endTick = patch.endTick;
    }
  }

  return Object.keys(next).length > 0 ? next : null;
}

/**
 * Makes an untrusted or partly stale correction layer safe to materialize.
 * Invalid or orphaned entries are discarded rather than repaired implicitly.
 */
export function normalizeNoteEdits(project: MidiProject | null, noteEdits: NoteEdits): NoteEdits {
  if (!project) {
    return emptyNoteEdits();
  }

  const baseById = new Map(project.notes.map((note) => [note.id, note]));
  const deletedNoteIds = new Set<string>();
  for (const noteId of noteEdits.deletedNoteIds) {
    if (baseById.has(noteId)) {
      deletedNoteIds.add(noteId);
    }
  }

  const updatedById: Record<string, NoteContentPatch> = {};
  for (const [noteId, patch] of Object.entries(noteEdits.updatedById)) {
    const base = baseById.get(noteId);
    if (!base || deletedNoteIds.has(noteId)) {
      continue;
    }
    const normalized = normalizedPatch(base, patch);
    if (normalized) {
      updatedById[noteId] = normalized;
    }
  }

  const createdById: Record<string, EditorCreatedNote> = {};
  const createdIds = new Set<string>();
  for (const [recordId, note] of Object.entries(noteEdits.createdById)) {
    if (
      recordId !== note.id ||
      baseById.has(note.id) ||
      createdIds.has(note.id) ||
      !isCreatedNoteValid(note)
    ) {
      continue;
    }
    createdIds.add(note.id);
    createdById[note.id] = { ...note };
  }

  return { updatedById, deletedNoteIds, createdById };
}

/** Applies a normalized patch while deriving duration from the two tick edges. */
export function applyNoteContentPatch(note: MidiNote, patch: NoteContentPatch): MidiNote {
  const normalized = normalizedPatch(note, patch);
  if (!normalized) {
    return note;
  }

  const startTick = normalized.startTick ?? note.startTick;
  const endTick = normalized.endTick ?? note.endTick;
  return {
    ...note,
    ...normalized,
    startTick,
    endTick,
    durationTicks: endTick - startTick,
  };
}

function toCreatedMidiNote(note: EditorCreatedNote): MidiNote {
  return {
    ...note,
    sourceTrackIndex: EDITOR_CREATED_SOURCE_TRACK_INDEX,
    durationTicks: note.endTick - note.startTick,
    assignmentConfidence: 1,
    assignmentReason: "USER_LOCKED",
  };
}

/**
 * Returns the full live-note set in stable base order followed by deterministic
 * created-note order. This is deliberately a pure helper; A3 wires it into
 * the application materializer.
 */
export function materializeNoteEdits(
  project: MidiProject | null,
  noteEdits: NoteEdits,
): MidiNote[] {
  if (!project) {
    return [];
  }

  const normalized = normalizeNoteEdits(project, noteEdits);
  const imported = project.notes.flatMap((note) => {
    if (normalized.deletedNoteIds.has(note.id)) {
      return [];
    }
    return [applyNoteContentPatch(note, normalized.updatedById[note.id] ?? {})];
  });
  const created = Object.values(normalized.createdById)
    .sort(
      (left, right) =>
        left.startTick - right.startTick ||
        left.endTick - right.endTick ||
        left.pitch - right.pitch ||
        left.channel - right.channel ||
        left.id.localeCompare(right.id),
    )
    .map(toCreatedMidiNote);

  return [...imported, ...created];
}

export function liveNoteIds(
  project: MidiProject | null,
  noteEdits: NoteEdits,
): ReadonlySet<string> {
  return new Set(materializeNoteEdits(project, noteEdits).map((note) => note.id));
}

export function findLiveNote(
  project: MidiProject | null,
  noteEdits: NoteEdits,
  noteId: string,
): MidiNote | null {
  return materializeNoteEdits(project, noteEdits).find((note) => note.id === noteId) ?? null;
}

/** Human-readable invariant failures for development assertions and unit tests. */
export function validateNoteEdits(
  project: MidiProject | null,
  noteEdits: NoteEdits,
): readonly string[] {
  const failures: string[] = [];
  const baseIds = new Set(project?.notes.map((note) => note.id) ?? []);
  const createdIds = new Set<string>();

  for (const noteId of noteEdits.deletedNoteIds) {
    if (!baseIds.has(noteId)) {
      failures.push(`Deleted note ${noteId} is not an imported base note.`);
    }
  }

  for (const [noteId, patch] of Object.entries(noteEdits.updatedById)) {
    const base = project?.notes.find((note) => note.id === noteId);
    if (!baseIds.has(noteId)) {
      failures.push(`Updated note ${noteId} is not an imported base note.`);
    } else if (noteEdits.deletedNoteIds.has(noteId)) {
      failures.push(`Updated note ${noteId} is also deleted.`);
    } else if (!normalizedPatch(base!, patch)) {
      failures.push(`Updated note ${noteId} has no valid content change.`);
    }
  }

  for (const [recordId, note] of Object.entries(noteEdits.createdById)) {
    if (recordId !== note.id) {
      failures.push(`Created-note key ${recordId} does not match note ID ${note.id}.`);
    }
    if (baseIds.has(note.id) || createdIds.has(note.id)) {
      failures.push(`Created note ${note.id} collides with an existing note ID.`);
    }
    if (noteEdits.deletedNoteIds.has(note.id)) {
      failures.push(`Created note ${note.id} is also deleted.`);
    }
    if (!isCreatedNoteValid(note)) {
      failures.push(`Created note ${note.id} is invalid.`);
    }
    createdIds.add(note.id);
  }

  return failures;
}
