import type { MidiNote, MidiProject, MidiVoice } from "./midiProject";
import {
  EMPTY_OWNERSHIP,
  noteIdsOwnedBy,
  ownerOf,
  withOwner,
  type NoteOwnership,
} from "./noteOwnership";

/**
 * Musician-guided part extraction: the user's own statement of which notes form
 * which part.
 *
 * This is a layer beside the voice assignment, not a reuse of it. Voices are
 * the separator's hypothesis and every note always has one; destination tracks
 * start empty, may be polyphonic, and hold only what the musician confirmed.
 * Keeping them apart means extraction cannot disturb the separation workflow
 * (or the other way round), and confirmed ownership stays distinguishable from
 * anything an algorithm proposed.
 *
 * The layer stores track metadata and note ids only. It holds no note content,
 * so no command here can retime, trim, copy or drop a note.
 */
export interface DestinationTrack {
  readonly id: string;
  readonly name: string;
  /** `#rrggbb`. */
  readonly color: string;
}

export interface ExtractionState {
  /** Display and export order. */
  readonly tracks: readonly DestinationTrack[];
  readonly ownership: NoteOwnership;
  /** Monotonic, so deleting a track never lets a new one inherit its id. */
  readonly nextTrackNumber: number;
}

export const EMPTY_EXTRACTION: ExtractionState = {
  tracks: [],
  ownership: EMPTY_OWNERSHIP,
  nextTrackNumber: 1,
};

export const TRACK_COLORS = [
  "#38bdf8",
  "#fbbf24",
  "#34d399",
  "#fb7185",
  "#a78bfa",
  "#fb923c",
  "#a3e635",
  "#f472b6",
  "#22d3ee",
  "#e879f9",
  "#facc15",
  "#818cf8",
] as const;

export const MAX_TRACK_NAME_LENGTH = 80;

export type ExtractionCommand =
  | { readonly kind: "createTrack"; readonly name?: string; readonly noteIds?: readonly string[] }
  | { readonly kind: "renameTrack"; readonly trackId: string; readonly name: string }
  | { readonly kind: "recolorTrack"; readonly trackId: string; readonly color: string }
  | { readonly kind: "moveTrack"; readonly trackId: string; readonly direction: -1 | 1 }
  /** Removes the track and returns its notes to the unassigned collection. */
  | { readonly kind: "deleteTrack"; readonly trackId: string }
  /** One completed gesture: every note gets exactly this owner (`null` = unassigned). */
  | {
      readonly kind: "assignNotes";
      readonly noteIds: readonly string[];
      readonly trackId: string | null;
      /** A proposal may acquire free notes, provided every target is still live
       * and free or already on the same destination track. */
      readonly protectExisting?: boolean;
    };

export function isTrackColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

export function normalizeTrackName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, MAX_TRACK_NAME_LENGTH);
}

/** The id the next `createTrack` command will use. */
export function nextTrackId(state: ExtractionState): string {
  return `track-${state.nextTrackNumber}`;
}

export function findTrack(state: ExtractionState, trackId: string | null): DestinationTrack | null {
  return state.tracks.find((track) => track.id === trackId) ?? null;
}

function replaceTrack(
  state: ExtractionState,
  trackId: string,
  change: Partial<Pick<DestinationTrack, "name" | "color">>,
): ExtractionState {
  const track = findTrack(state, trackId);
  if (
    !track ||
    ((change.name ?? track.name) === track.name && (change.color ?? track.color) === track.color)
  ) {
    return state;
  }
  return {
    ...state,
    tracks: state.tracks.map((entry) => (entry === track ? { ...track, ...change } : entry)),
  };
}

/**
 * Pure and total: an unknown track, unknown note or empty change returns the
 * same state, so callers can treat identity as "nothing happened".
 *
 * `isLiveNote` is supplied by the document. Ids that do not name a live note
 * are ignored rather than recorded, which keeps ownership a subset of the notes
 * that really exist.
 */
export function applyExtractionCommand(
  state: ExtractionState,
  command: ExtractionCommand,
  isLiveNote: (noteId: string) => boolean,
): ExtractionState {
  switch (command.kind) {
    case "createTrack": {
      const id = nextTrackId(state);
      const track: DestinationTrack = {
        id,
        name: normalizeTrackName(command.name ?? "") || `Track ${state.nextTrackNumber}`,
        color: TRACK_COLORS[(state.nextTrackNumber - 1) % TRACK_COLORS.length],
      };
      return {
        tracks: [...state.tracks, track],
        ownership: withOwner(state.ownership, (command.noteIds ?? []).filter(isLiveNote), id),
        nextTrackNumber: state.nextTrackNumber + 1,
      };
    }

    case "renameTrack": {
      const name = normalizeTrackName(command.name);
      return name === "" ? state : replaceTrack(state, command.trackId, { name });
    }

    case "recolorTrack":
      return isTrackColor(command.color)
        ? replaceTrack(state, command.trackId, { color: command.color })
        : state;

    case "moveTrack": {
      const index = state.tracks.findIndex((track) => track.id === command.trackId);
      const target = index + command.direction;
      if (index < 0 || target < 0 || target >= state.tracks.length) {
        return state;
      }
      const tracks = [...state.tracks];
      [tracks[index], tracks[target]] = [tracks[target], tracks[index]];
      return { ...state, tracks };
    }

    case "deleteTrack":
      return findTrack(state, command.trackId)
        ? {
            ...state,
            tracks: state.tracks.filter((track) => track.id !== command.trackId),
            ownership: withOwner(
              state.ownership,
              noteIdsOwnedBy(state.ownership, command.trackId),
              null,
            ),
          }
        : state;

    case "assignNotes": {
      if (command.trackId !== null && !findTrack(state, command.trackId)) {
        return state;
      }
      if (
        command.protectExisting &&
        command.noteIds.some((id) => {
          const owner = ownerOf(state.ownership, id);
          return !isLiveNote(id) || (owner !== null && owner !== command.trackId);
        })
      ) {
        return state;
      }
      const ownership = withOwner(
        state.ownership,
        command.noteIds.filter(isLiveNote),
        command.trackId,
      );
      return ownership === state.ownership ? state : { ...state, ownership };
    }
  }
}

/** Notes grouped by owner. Every input note appears in exactly one group. */
export interface PartitionedNotes {
  readonly unassigned: readonly MidiNote[];
  readonly byTrackId: ReadonlyMap<string, readonly MidiNote[]>;
}

const NO_NOTES: readonly MidiNote[] = [];

function reuseIfEqual(
  previous: readonly MidiNote[] | undefined,
  next: readonly MidiNote[],
): readonly MidiNote[] {
  return previous !== undefined &&
    previous.length === next.length &&
    previous.every((note, index) => note === next[index])
    ? previous
    : next;
}

/**
 * Splits the live notes by owner, preserving their order and object identity.
 *
 * Groups that did not change reuse the previous array, so after one extraction
 * only the two affected tracks have a new value and only they redraw.
 */
export function partitionNotes(
  notes: readonly MidiNote[],
  state: ExtractionState,
  previous: PartitionedNotes | null = null,
): PartitionedNotes {
  const unassigned: MidiNote[] = [];
  const groups = new Map<string, MidiNote[]>(state.tracks.map((track) => [track.id, []]));
  for (const note of notes) {
    const owner = ownerOf(state.ownership, note.id);
    // An owner whose track is missing counts as unassigned: a note must always
    // be visible somewhere.
    ((owner !== null && groups.get(owner)) || unassigned).push(note);
  }
  return {
    unassigned: reuseIfEqual(previous?.unassigned, unassigned),
    byTrackId: new Map(
      Array.from(groups, ([trackId, group]) => [
        trackId,
        reuseIfEqual(previous?.byTrackId.get(trackId), group),
      ]),
    ),
  };
}

export function notesOfTrack(partition: PartitionedNotes, trackId: string): readonly MidiNote[] {
  return partition.byTrackId.get(trackId) ?? NO_NOTES;
}

/**
 * Splits a track's notes into lanes that one MIDI track can represent exactly.
 *
 * A note-off names only a channel and pitch, so a track cannot express a note
 * that starts inside another of the same channel and pitch and ends before it:
 * readers pair the first note-off with the first note-on and swap the two
 * lengths. Such notes go to an extra lane, which export writes as a companion
 * track, instead of being silently retimed. The order mirrors the exporter's
 * (start tick, then note id). Ordinary overlaps and exact unisons stay put.
 */
export function splitUnrepresentableOverlaps(
  notes: readonly MidiNote[],
): readonly (readonly MidiNote[])[] {
  const lanes: MidiNote[][] = [[]];
  const lastEndByLane: Map<number, number>[] = [new Map()];
  const ordered = [...notes].sort(
    (left, right) =>
      left.startTick - right.startTick || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
  );
  for (const note of ordered) {
    const key = note.channel * 128 + note.pitch;
    let lane = 0;
    while (lane < lanes.length && (lastEndByLane[lane].get(key) ?? 0) > note.endTick) {
      lane += 1;
    }
    if (lane === lanes.length) {
      lanes.push([]);
      lastEndByLane.push(new Map());
    }
    lanes[lane].push(note);
    lastEndByLane[lane].set(key, note.endTick);
  }
  return lanes;
}

export const UNASSIGNED_TRACK_NAME = "Unassigned";
const PERCUSSION_CHANNEL = 9;

export interface PartsExport {
  readonly project: MidiProject;
  /** Notes left out because the user chose not to export unassigned material. */
  readonly omittedNoteCount: number;
  /** Extra tracks added so overlapping same-pitch notes keep their exact lengths. */
  readonly companionTrackCount: number;
}

/**
 * The extraction as a project the existing exporter writes: one listed voice,
 * hence one MIDI track, per destination track in order, then the unassigned
 * remainder. Notes keep their original channel, pitch, velocity and ticks, and
 * tracks are not mapped to channels, so any number of tracks can be written.
 * Empty destination tracks are kept.
 */
export function buildPartsExport(
  project: MidiProject,
  state: ExtractionState,
  includeUnassigned: boolean,
): PartsExport {
  const partition = partitionNotes(project.notes, state);
  const voices: MidiVoice[] = [];
  const voiceIdByNoteId = new Map<string, string>();
  let companionTrackCount = 0;

  const addPart = (id: string, name: string, notes: readonly MidiNote[]) => {
    splitUnrepresentableOverlaps(notes).forEach((lane, index) => {
      const voiceId = index === 0 ? id : `${id}-overlap-${index}`;
      companionTrackCount += index === 0 ? 0 : 1;
      for (const note of lane) {
        voiceIdByNoteId.set(note.id, voiceId);
      }
      const pitches = lane.map((note) => note.pitch);
      voices.push({
        id: voiceId,
        label: index === 0 ? name : `${name} (overlap ${index})`,
        role:
          lane.length > 0 && lane.every((note) => note.channel === PERCUSSION_CHANNEL)
            ? "PERCUSSION"
            : "MELODIC",
        noteCount: lane.length,
        lowestPitch: pitches.reduce((low, pitch) => Math.min(low, pitch), pitches[0] ?? 0),
        highestPitch: pitches.reduce((high, pitch) => Math.max(high, pitch), pitches[0] ?? 0),
      });
    });
  };

  for (const track of state.tracks) {
    addPart(track.id, track.name, notesOfTrack(partition, track.id));
  }
  if (includeUnassigned && partition.unassigned.length > 0) {
    addPart("unassigned", UNASSIGNED_TRACK_NAME, partition.unassigned);
  }

  const notes = project.notes.flatMap((note) => {
    const voiceId = voiceIdByNoteId.get(note.id);
    return voiceId === undefined ? [] : [{ ...note, voiceId }];
  });
  return {
    project: {
      ...project,
      voices,
      notes,
      separationSummary: { ...project.separationSummary, voiceCount: voices.length },
    },
    omittedNoteCount: project.notes.length - notes.length,
    companionTrackCount,
  };
}
