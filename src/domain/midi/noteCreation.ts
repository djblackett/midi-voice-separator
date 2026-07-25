import type { MidiNote } from "./midiProject";
import type { EditorCreatedNote } from "./noteEdits";

/**
 * Content a created note inherits when the user does not state it. Pitch and
 * timing come from the gesture; channel and velocity are the two fields a
 * drawn note has no geometry for, so they are resolved from context instead of
 * being silently invented.
 */
export interface CreatedNoteDefaults {
  readonly channel: number;
  readonly velocity: number;
}

/** Used only when the project has no note to inherit from at all. */
export const FALLBACK_CREATED_NOTE_DEFAULTS: CreatedNoteDefaults = { channel: 0, velocity: 100 };

export interface CreatedNoteDefaultsInput {
  /** Materialized live notes — created notes participate like imported ones. */
  readonly notes: readonly MidiNote[];
  /** The selection anchor, when the user had a note selected. */
  readonly anchorNoteId?: string | null;
  /** The voice the new note will be locked to. */
  readonly activeVoiceId?: string | null;
  /** Where the new note starts, used to pick the nearest voice neighbour. */
  readonly startTick: number;
}

function nearestInVoice(
  notes: readonly MidiNote[],
  activeVoiceId: string,
  startTick: number,
): MidiNote | null {
  let best: MidiNote | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const note of notes) {
    if (note.voiceId !== activeVoiceId) {
      continue;
    }
    const distance = Math.abs(note.startTick - startTick);
    // Deterministic tie-breaking: nearest onset, then earliest, then lowest
    // pitch, then ID — so the same gesture always inherits the same content.
    if (
      best === null ||
      distance < bestDistance ||
      (distance === bestDistance &&
        (note.startTick < best.startTick ||
          (note.startTick === best.startTick &&
            (note.pitch < best.pitch ||
              (note.pitch === best.pitch && note.id.localeCompare(best.id) < 0)))))
    ) {
      best = note;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Resolves a created note's channel and velocity: the selection anchor first,
 * then the nearest note already in the active voice, then a documented
 * fallback. Pure, so preview and commit cannot disagree.
 */
export function resolveCreatedNoteDefaults(input: CreatedNoteDefaultsInput): CreatedNoteDefaults {
  const anchor = input.anchorNoteId
    ? (input.notes.find((note) => note.id === input.anchorNoteId) ?? null)
    : null;
  const source =
    anchor ??
    (input.activeVoiceId
      ? nearestInVoice(input.notes, input.activeVoiceId, input.startTick)
      : null);
  return source
    ? { channel: source.channel, velocity: source.velocity }
    : FALLBACK_CREATED_NOTE_DEFAULTS;
}

/** Prefix marking an ID as allocated by the editor's correction layer. */
export const CREATED_NOTE_ID_PREFIX = "editor";

/**
 * Formats a created-note ID. The document scope plus a unique suffix keeps two
 * branches from ever allocating the same ID, and the reducer stays free of
 * randomness. Export/reimport still regenerates IDs; nothing depends on this
 * surviving a round trip.
 */
export function formatCreatedNoteId(documentId: string, uniqueSuffix: string): string {
  return `${CREATED_NOTE_ID_PREFIX}:${documentId}:${uniqueSuffix}`;
}

function randomSuffix(): string {
  const globalCrypto = globalThis.crypto as Crypto | undefined;
  if (globalCrypto && typeof globalCrypto.randomUUID === "function") {
    return globalCrypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Allocates one collision-free created-note ID outside the reducer. */
export function allocateCreatedNoteId(documentId: string, uniqueSuffix = randomSuffix()): string {
  return formatCreatedNoteId(documentId, uniqueSuffix);
}

export interface CreatedNotePlanInput {
  readonly id: string;
  readonly voiceId: string;
  readonly pitch: number;
  readonly startTick: number;
  readonly endTick: number;
  readonly defaults: CreatedNoteDefaults;
}

function clampInteger(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, Math.round(value)));
}

/**
 * Turns a gesture result into a valid created note, or `null` when it cannot be
 * one. Created notes always have at least one tick of duration — a zero-length
 * created note is a mistake, while an imported one is a supported edge case.
 */
export function planCreatedNote(input: CreatedNotePlanInput): EditorCreatedNote | null {
  if (input.id.length === 0 || input.voiceId.length === 0) {
    return null;
  }
  if (!Number.isFinite(input.startTick) || !Number.isFinite(input.endTick)) {
    return null;
  }
  const startTick = Math.max(0, Math.round(input.startTick));
  const endTick = Math.max(startTick + 1, Math.round(input.endTick));
  if (!Number.isSafeInteger(startTick) || !Number.isSafeInteger(endTick)) {
    return null;
  }
  return {
    id: input.id,
    voiceId: input.voiceId,
    channel: clampInteger(input.defaults.channel, 0, 15),
    pitch: clampInteger(input.pitch, 0, 127),
    velocity: clampInteger(input.defaults.velocity, 1, 127),
    startTick,
    endTick,
  };
}
