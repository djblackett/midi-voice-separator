import type { MidiNote, MidiProject } from "./midiProject";
import {
  materializeNoteEdits,
  normalizeNoteEdits,
  type EditorCreatedNote,
  type NoteEdits,
} from "./noteEdits";

function selectedNotes(
  project: MidiProject | null,
  edits: NoteEdits,
  ids: readonly string[],
): MidiNote[] {
  const wanted = new Set(ids);
  return materializeNoteEdits(project, edits).filter((note) => wanted.has(note.id));
}

function replaceContent(
  project: MidiProject,
  edits: NoteEdits,
  replacements: ReadonlyMap<string, MidiNote>,
): NoteEdits {
  const normalized = normalizeNoteEdits(project, edits);
  const baseById = new Map(project.notes.map((note) => [note.id, note]));
  const updatedById = { ...normalized.updatedById };
  const createdById = { ...normalized.createdById };
  for (const [id, replacement] of replacements) {
    const base = baseById.get(id);
    if (base) {
      updatedById[id] = {
        ...(replacement.pitch === base.pitch ? {} : { pitch: replacement.pitch }),
        ...(replacement.velocity === base.velocity ? {} : { velocity: replacement.velocity }),
        ...(replacement.startTick === base.startTick ? {} : { startTick: replacement.startTick }),
        ...(replacement.endTick === base.endTick ? {} : { endTick: replacement.endTick }),
      };
    } else if (createdById[id]) {
      createdById[id] = {
        id: replacement.id,
        voiceId: replacement.voiceId,
        channel: replacement.channel,
        pitch: replacement.pitch,
        velocity: replacement.velocity,
        startTick: replacement.startTick,
        endTick: replacement.endTick,
      } satisfies EditorCreatedNote;
    }
  }
  return normalizeNoteEdits(project, {
    updatedById,
    deletedNoteIds: normalized.deletedNoteIds,
    createdById,
  });
}

export function transposeNotes(
  project: MidiProject | null,
  edits: NoteEdits,
  ids: readonly string[],
  semitones: number,
): NoteEdits {
  if (!project || !Number.isInteger(semitones)) return edits;
  const notes = selectedNotes(project, edits, ids);
  if (notes.length === 0) return edits;
  const delta = Math.max(
    -Math.min(...notes.map((note) => note.pitch)),
    Math.min(semitones, 127 - Math.max(...notes.map((note) => note.pitch))),
  );
  return replaceContent(
    project,
    edits,
    new Map(notes.map((note) => [note.id, { ...note, pitch: note.pitch + delta }])),
  );
}

export function nudgeNotes(
  project: MidiProject | null,
  edits: NoteEdits,
  ids: readonly string[],
  deltaTicks: number,
): NoteEdits {
  if (!project || !Number.isSafeInteger(deltaTicks)) return edits;
  const notes = selectedNotes(project, edits, ids);
  if (notes.length === 0) return edits;
  const delta = Math.max(-Math.min(...notes.map((note) => note.startTick)), deltaTicks);
  return replaceContent(
    project,
    edits,
    new Map(
      notes.map((note) => [
        note.id,
        { ...note, startTick: note.startTick + delta, endTick: note.endTick + delta },
      ]),
    ),
  );
}

export function moveNotes(
  project: MidiProject | null,
  edits: NoteEdits,
  ids: readonly string[],
  deltaTicks: number,
  deltaPitch: number,
): NoteEdits {
  if (!project || !Number.isSafeInteger(deltaTicks) || !Number.isInteger(deltaPitch)) return edits;
  const notes = selectedNotes(project, edits, ids);
  if (notes.length === 0) return edits;
  // Earlier is allowed down to tick 0 for the earliest note; never further.
  const tickDelta = Math.max(0 - Math.min(...notes.map((note) => note.startTick)), deltaTicks);
  const pitchDelta = Math.max(
    -Math.min(...notes.map((note) => note.pitch)),
    Math.min(deltaPitch, 127 - Math.max(...notes.map((note) => note.pitch))),
  );
  return replaceContent(
    project,
    edits,
    new Map(
      notes.map((note) => [
        note.id,
        {
          ...note,
          pitch: note.pitch + pitchDelta,
          startTick: note.startTick + tickDelta,
          endTick: note.endTick + tickDelta,
        },
      ]),
    ),
  );
}

/** A start and end for one note, in ticks. */
export interface NoteTiming {
  readonly id: string;
  readonly startTick: number;
  readonly endTick: number;
}

/**
 * Gives each listed note its own start and end, all of them or none: one time that is
 * not a whole tick, lies before the piece or leaves a note without length refuses the
 * whole change. A note imported with no length may keep having none.
 */
export function setNoteTimes(
  project: MidiProject | null,
  edits: NoteEdits,
  times: readonly NoteTiming[],
): NoteEdits {
  if (!project || times.length === 0) return edits;
  const wanted = new Map(times.map((time) => [time.id, time]));
  const notes = selectedNotes(project, edits, [...wanted.keys()]);
  if (wanted.size !== times.length || notes.length !== wanted.size) return edits;
  const replacements = new Map<string, MidiNote>();
  for (const note of notes) {
    const { startTick, endTick } = wanted.get(note.id)!;
    const shortest = note.endTick === note.startTick ? 0 : 1;
    if (
      !Number.isSafeInteger(startTick) ||
      !Number.isSafeInteger(endTick) ||
      startTick < 0 ||
      endTick - startTick < shortest
    ) {
      return edits;
    }
    replacements.set(note.id, { ...note, startTick, endTick });
  }
  return replaceContent(project, edits, replacements);
}

export function resizeNoteEnds(
  project: MidiProject | null,
  edits: NoteEdits,
  ids: readonly string[],
  deltaTicks: number,
): NoteEdits {
  if (!project || !Number.isSafeInteger(deltaTicks)) return edits;
  const notes = selectedNotes(project, edits, ids);
  if (notes.length === 0) return edits;
  const delta = Math.max(
    ...notes.map((note) => {
      const minimumDuration = edits.createdById[note.id] ? 1 : 0;
      return note.startTick + minimumDuration - note.endTick;
    }),
    deltaTicks,
  );
  return replaceContent(
    project,
    edits,
    new Map(notes.map((note) => [note.id, { ...note, endTick: note.endTick + delta }])),
  );
}

export const MIN_EDITABLE_VELOCITY = 1;
export const MAX_EDITABLE_VELOCITY = 127;

/**
 * Sets one exact velocity on every selected note. Velocity 0 is excluded: in a
 * note-on it means note-off, so it would silently delete the note rather than
 * make it quiet.
 */
export function setNoteVelocity(
  project: MidiProject | null,
  edits: NoteEdits,
  ids: readonly string[],
  velocity: number,
): NoteEdits {
  if (!project || !Number.isInteger(velocity)) return edits;
  if (velocity < MIN_EDITABLE_VELOCITY || velocity > MAX_EDITABLE_VELOCITY) return edits;
  const notes = selectedNotes(project, edits, ids);
  if (notes.length === 0) return edits;
  return replaceContent(
    project,
    edits,
    new Map(notes.map((note) => [note.id, { ...note, velocity }])),
  );
}

/**
 * Adds one editor-created note. The caller allocates the ID, so the reducer
 * stays free of randomness; an ID that already exists is a no-op rather than a
 * silent overwrite of imported or previously created content.
 */
export function createNote(
  project: MidiProject | null,
  edits: NoteEdits,
  note: EditorCreatedNote,
): NoteEdits {
  return createNotes(project, edits, [note]);
}

/** Validate the whole paste once and reject collisions atomically. */
export function createNotes(
  project: MidiProject | null,
  edits: NoteEdits,
  notes: readonly EditorCreatedNote[],
): NoteEdits {
  if (!project || !notes.length) return edits;
  const normalized = normalizeNoteEdits(project, edits);
  const createdById = { ...normalized.createdById };
  const imported = new Set(project.notes.map((n) => n.id));
  for (const note of notes) {
    if (createdById[note.id] || imported.has(note.id)) return edits;
    createdById[note.id] = note;
  }
  const next = normalizeNoteEdits(project, { ...normalized, createdById });
  return notes.every((n) => next.createdById[n.id]) ? next : edits;
}

export function deleteNotes(
  project: MidiProject | null,
  edits: NoteEdits,
  ids: readonly string[],
): NoteEdits {
  if (!project) return edits;
  const normalized = normalizeNoteEdits(project, edits);
  const baseIds = new Set(project.notes.map((note) => note.id));
  const deletedNoteIds = new Set(normalized.deletedNoteIds);
  const updatedById = { ...normalized.updatedById };
  const createdById = { ...normalized.createdById };
  for (const id of ids) {
    if (baseIds.has(id)) {
      deletedNoteIds.add(id);
      delete updatedById[id];
    } else delete createdById[id];
  }
  return normalizeNoteEdits(project, { updatedById, deletedNoteIds, createdById });
}
