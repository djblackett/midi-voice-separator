import type { MidiNote } from "../../domain/midi/midiProject";
import {
  notesOfTrack,
  type DestinationTrack,
  type PartitionedNotes,
} from "../../domain/midi/partExtraction";
import { UNASSIGNED_LANE_ID, type VisibilityMode } from "./extractionSettings";

/** Neutral, so any track colour reads as "already extracted". */
export const UNASSIGNED_COLOR = "#93a7c4";

/** Notes drawn alike. Later layers are painted over earlier ones. */
export interface NoteLayer {
  readonly laneId: string;
  readonly color: string;
  readonly notes: readonly MidiNote[];
}

export interface RollContents {
  /** Faint, and invisible to every selection gesture. */
  readonly ghosts: readonly NoteLayer[];
  readonly layers: readonly NoteLayer[];
  /** Exactly the notes a gesture may select: the notes in `layers`. */
  readonly selectable: readonly MidiNote[];
}

/**
 * Turns a visibility mode into what is drawn and what can be selected. Keeping
 * both answers in one place is what guarantees a ghost note cannot be picked.
 */
export function resolveRollContents(
  mode: VisibilityMode,
  partition: PartitionedNotes,
  tracks: readonly DestinationTrack[],
  activeTrackId: string | null,
): RollContents {
  const unassigned: NoteLayer = {
    laneId: UNASSIGNED_LANE_ID,
    color: UNASSIGNED_COLOR,
    notes: partition.unassigned,
  };
  const trackLayers = tracks.map((track) => ({
    laneId: track.id,
    color: track.color,
    notes: notesOfTrack(partition, track.id),
  }));
  const contents = (layers: NoteLayer[], ghosts: NoteLayer[] = []): RollContents => ({
    ghosts,
    layers,
    selectable: layers.length === 1 ? layers[0].notes : layers.flatMap((layer) => layer.notes),
  });

  switch (mode) {
    case "unassigned":
      return contents([unassigned]);
    case "context":
      return contents([unassigned], trackLayers);
    case "all":
      return contents([unassigned, ...trackLayers]);
    case "active":
      return contents(trackLayers.filter((layer) => layer.laneId === activeTrackId));
  }
}

export type ListeningMode = "mix" | "original" | "unassigned" | "active" | "selection";

export const LISTENING_MODES: readonly { readonly id: ListeningMode; readonly label: string }[] = [
  { id: "mix", label: "Tracks + unassigned" },
  { id: "original", label: "Original" },
  { id: "unassigned", label: "Unassigned only" },
  { id: "active", label: "Active track" },
  { id: "selection", label: "Selected notes" },
];

/**
 * Lanes silenced by the mute and solo buttons. Any solo silences every lane
 * that is not soloed, and a soloed lane is heard even if it is muted, matching
 * the separation workspace.
 */
export function silencedLanes(
  laneIds: readonly string[],
  muted: ReadonlySet<string>,
  soloed: ReadonlySet<string>,
): ReadonlySet<string> {
  return new Set(
    laneIds.filter((laneId) => (soloed.size > 0 ? !soloed.has(laneId) : muted.has(laneId))),
  );
}

/** The playback engine derives a waveform from a numbered voice id. */
const NEUTRAL_VOICE = "voice-2";

function voiced(notes: readonly MidiNote[], voiceId: string): MidiNote[] {
  return notes.map((note) => ({ ...note, voiceId }));
}

/**
 * The notes to schedule, each at most once. Extraction groups the original
 * notes instead of copying them, so no listening mode can sound a note together
 * with an extracted duplicate.
 *
 * Mute and solo shape the mix only. The other modes answer a direct question
 * ("what is left?", "what did I select?") that a forgotten mute must not change.
 */
export function resolvePlaybackNotes(
  mode: ListeningMode,
  allNotes: readonly MidiNote[],
  partition: PartitionedNotes,
  tracks: readonly DestinationTrack[],
  activeTrackId: string | null,
  selectedNoteIds: ReadonlySet<string>,
  silenced: ReadonlySet<string>,
): readonly MidiNote[] {
  switch (mode) {
    case "original":
      return voiced(allNotes, NEUTRAL_VOICE);
    case "unassigned":
      return voiced(partition.unassigned, NEUTRAL_VOICE);
    case "active":
      return activeTrackId === null
        ? []
        : voiced(notesOfTrack(partition, activeTrackId), NEUTRAL_VOICE);
    case "selection":
      return voiced(
        allNotes.filter((note) => selectedNoteIds.has(note.id)),
        NEUTRAL_VOICE,
      );
    case "mix":
      return [
        ...(silenced.has(UNASSIGNED_LANE_ID) ? [] : voiced(partition.unassigned, NEUTRAL_VOICE)),
        ...tracks.flatMap((track, index) =>
          silenced.has(track.id)
            ? []
            : voiced(notesOfTrack(partition, track.id), `voice-${index + 1}`),
        ),
      ];
  }
}

/**
 * The note groups that decide what is heard, for telling whether playback has to
 * be rescheduled. Moving a note between two audible lanes changes only its
 * timbre, so an unsilenced mix is the one group of all notes: extracting while
 * listening never interrupts the music, and a moved note takes its new timbre
 * the next time playback starts.
 */
export function audibleNoteGroups(
  mode: ListeningMode,
  allNotes: readonly MidiNote[],
  partition: PartitionedNotes,
  tracks: readonly DestinationTrack[],
  activeTrackId: string | null,
  silenced: ReadonlySet<string>,
): readonly (readonly MidiNote[])[] {
  switch (mode) {
    case "original":
    case "selection":
      return [allNotes];
    case "unassigned":
      return [partition.unassigned];
    case "active":
      return activeTrackId === null ? [] : [notesOfTrack(partition, activeTrackId)];
    case "mix":
      return silenced.size === 0
        ? [allNotes]
        : [
            ...(silenced.has(UNASSIGNED_LANE_ID) ? [] : [partition.unassigned]),
            ...tracks
              .filter((track) => !silenced.has(track.id))
              .map((track) => notesOfTrack(partition, track.id)),
          ];
  }
}

export type StepDirection = "earlier" | "later" | "higher" | "lower";

function compareNotes(left: MidiNote, right: MidiNote): number {
  return (
    left.startTick - right.startTick ||
    left.pitch - right.pitch ||
    (left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
  );
}

/**
 * The next note for keyboard selection. Earlier and later follow onset order;
 * higher and lower move between notes sounding with the anchor. Without an
 * anchor it starts from `fromTick`.
 */
export function stepNote(
  notes: readonly MidiNote[],
  anchorId: string | null,
  direction: StepDirection,
  fromTick: number,
): MidiNote | null {
  const anchor = notes.find((note) => note.id === anchorId) ?? null;
  let best: MidiNote | null = null;
  const consider = (note: MidiNote, better: boolean) => {
    if (best === null || better) {
      best = note;
    }
  };
  for (const note of notes) {
    if (anchor === null) {
      if (note.startTick >= fromTick) {
        consider(note, best !== null && compareNotes(note, best) < 0);
      }
      continue;
    }
    if (note === anchor) {
      continue;
    }
    if (direction === "later" || direction === "earlier") {
      const sign = direction === "later" ? 1 : -1;
      if (compareNotes(note, anchor) * sign > 0) {
        consider(note, best !== null && compareNotes(note, best) * sign < 0);
      }
      continue;
    }
    const sign = direction === "higher" ? 1 : -1;
    const sounding = note.startTick < anchor.endTick && note.endTick > anchor.startTick;
    if (sounding && (note.pitch - anchor.pitch) * sign > 0) {
      const distance = Math.abs(note.pitch - anchor.pitch);
      const bestDistance = best === null ? 0 : Math.abs((best as MidiNote).pitch - anchor.pitch);
      const closerOnset =
        best !== null &&
        Math.abs(note.startTick - anchor.startTick) <
          Math.abs((best as MidiNote).startTick - anchor.startTick);
      consider(note, distance < bestDistance || (distance === bestDistance && closerOnset));
    }
  }
  return best;
}

export type SelectionMode = "replace" | "add" | "toggle" | "remove";

/** One finished gesture: a click reports zero or one note, a marquee any number. */
export interface SelectionGesture {
  readonly noteIds: readonly string[];
  readonly mode: SelectionMode;
}

export function applySelectionGesture(
  current: ReadonlySet<string>,
  gesture: SelectionGesture,
): ReadonlySet<string> {
  if (gesture.mode === "replace") {
    return new Set(gesture.noteIds);
  }
  const next = new Set(current);
  for (const noteId of gesture.noteIds) {
    if (gesture.mode === "remove" || (gesture.mode === "toggle" && next.has(noteId))) {
      next.delete(noteId);
    } else {
      next.add(noteId);
    }
  }
  return next;
}
