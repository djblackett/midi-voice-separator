import type { MidiNote } from "../../domain/midi/midiProject";
import {
  notesOfTrack,
  type DestinationTrack,
  type PartitionedNotes,
} from "../../domain/midi/partExtraction";
import { UNASSIGNED_LANE_ID, type VisibilityMode } from "./extractionSettings";
import type { SelectionToolId } from "./selectionTool";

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

function noteLayers(partition: PartitionedNotes, tracks: readonly DestinationTrack[]) {
  const unassigned: NoteLayer = {
    laneId: UNASSIGNED_LANE_ID,
    color: UNASSIGNED_COLOR,
    notes: partition.unassigned,
  };
  const trackLayers: NoteLayer[] = tracks.map((track) => ({
    laneId: track.id,
    color: track.color,
    notes: notesOfTrack(partition, track.id),
  }));
  return { unassigned, trackLayers };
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
  const { unassigned, trackLayers } = noteLayers(partition, tracks);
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

/** Which of the other notes are shown, faint and read-only, behind a focused track. */
export type GhostSource = "off" | "tracks" | "unassigned" | "both";

export const GHOST_SOURCES: readonly {
  readonly id: GhostSource;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "off", label: "Off", hint: "Show only the focused track" },
  { id: "tracks", label: "Tracks", hint: "Show the other tracks faintly behind it" },
  { id: "unassigned", label: "Unassigned", hint: "Show the unassigned notes faintly behind it" },
  { id: "both", label: "Both", hint: "Show every other note faintly behind it" },
];

/**
 * The roll while one track is focused: that track alone is editable, and the
 * chosen context sits in `ghosts`, which no gesture or command ever reads.
 */
export function resolveFocusContents(
  partition: PartitionedNotes,
  tracks: readonly DestinationTrack[],
  focusedTrackId: string,
  ghosts: GhostSource,
): RollContents {
  const { unassigned, trackLayers } = noteLayers(partition, tracks);
  const layers = trackLayers.filter((layer) => layer.laneId === focusedTrackId);
  return {
    ghosts: [
      ...(ghosts === "unassigned" || ghosts === "both" ? [unassigned] : []),
      ...(ghosts === "tracks" || ghosts === "both"
        ? trackLayers.filter((layer) => layer.laneId !== focusedTrackId)
        : []),
    ],
    layers,
    selectable: layers[0]?.notes ?? [],
  };
}

/**
 * Which notes the transport draws on. This is the *source* only: whether the
 * selection narrows it further is the separate, orthogonal `AuditionMode`.
 *
 * - all:        every note, each track in its own timbre. Mute and solo apply.
 * - assigned:   the notes of the tracks only. Mute and solo apply.
 * - unassigned: the remainder only.
 * - active:     the destination track only.
 * - reference:  the imported transcription as imported, ignoring tracks, mute,
 *               solo and any note repairs. A fixed point of comparison, not a mix.
 *
 * `all` and `assigned` are the mixes; mute and solo shape only them. The other
 * three answer a direct question ("what is left?", "what did the file contain?")
 * that a forgotten mute must not change.
 */
export type ListeningMode = "all" | "assigned" | "unassigned" | "active" | "reference";

export const LISTENING_MODES: readonly {
  readonly id: ListeningMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: "all",
    label: "All notes",
    hint: "Assigned tracks and unassigned notes, with mute and solo",
  },
  {
    id: "assigned",
    label: "Assigned tracks only",
    hint: "Only what you have extracted into tracks, with mute and solo",
  },
  { id: "unassigned", label: "Unassigned only", hint: "Only the notes not yet in a track" },
  { id: "active", label: "Active track", hint: "Only the destination track" },
  {
    id: "reference",
    label: "Imported reference",
    hint: "The transcription as imported: ignores tracks, mute, solo and note repairs",
  },
];

/** Listening modes in which mute and solo shape what is heard. */
export function listeningHonoursMuteAndSolo(mode: ListeningMode): boolean {
  return mode === "all" || mode === "assigned";
}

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

/** The tracks' own notes, minus any silenced lane, each in its track's timbre. */
function trackNotes(
  partition: PartitionedNotes,
  tracks: readonly DestinationTrack[],
  silenced: ReadonlySet<string>,
): MidiNote[] {
  return tracks.flatMap((track, index) =>
    silenced.has(track.id) ? [] : voiced(notesOfTrack(partition, track.id), `voice-${index + 1}`),
  );
}

/**
 * The notes to schedule, each at most once. Extraction groups the original
 * notes instead of copying them, so no listening mode can sound a note together
 * with an extracted duplicate. `referenceNotes` is the imported transcription;
 * it is used only by `reference`.
 */
export function resolvePlaybackNotes(
  mode: ListeningMode,
  allNotes: readonly MidiNote[],
  partition: PartitionedNotes,
  tracks: readonly DestinationTrack[],
  activeTrackId: string | null,
  silenced: ReadonlySet<string>,
  referenceNotes: readonly MidiNote[] = allNotes,
): readonly MidiNote[] {
  switch (mode) {
    case "reference":
      return voiced(referenceNotes, NEUTRAL_VOICE);
    case "unassigned":
      return voiced(partition.unassigned, NEUTRAL_VOICE);
    case "active":
      return activeTrackId === null
        ? []
        : voiced(notesOfTrack(partition, activeTrackId), NEUTRAL_VOICE);
    case "assigned":
      // Never falls back to the remainder: no tracks means silence.
      return trackNotes(partition, tracks, silenced);
    case "all":
      return [
        ...(silenced.has(UNASSIGNED_LANE_ID) ? [] : voiced(partition.unassigned, NEUTRAL_VOICE)),
        ...trackNotes(partition, tracks, silenced),
      ];
  }
}

/**
 * Every note the transport may sound, each once. The schedule is this whole set
 * whatever the listening source: the source, mute and solo only decide which of
 * these are audible (`resolvePlaybackNotes`), and Selected only may override that
 * for the selection. Tracks keep their own timbre, so a selected note sounds as
 * its track does; the imported reference is one neutral timbre.
 */
export function scheduleNotes(
  mode: ListeningMode,
  allNotes: readonly MidiNote[],
  partition: PartitionedNotes,
  tracks: readonly DestinationTrack[],
  referenceNotes: readonly MidiNote[] = allNotes,
): readonly MidiNote[] {
  if (mode === "reference") {
    return voiced(referenceNotes, NEUTRAL_VOICE);
  }
  return [
    ...voiced(partition.unassigned, NEUTRAL_VOICE),
    ...trackNotes(partition, tracks, new Set()),
  ];
}

/** What to tell the musician when the chosen source has nothing to play. */
export function silentSourceReason(
  mode: ListeningMode,
  activeTrack: boolean,
  anyTrackHasNotes: boolean,
): string {
  switch (mode) {
    case "assigned":
      return anyTrackHasNotes
        ? "Mute or solo silences every track with notes"
        : "No notes are assigned to a track yet";
    case "active":
      return activeTrack
        ? "The active track has no notes"
        : "Choose a destination track to hear it";
    case "unassigned":
      return "Every note has been assigned to a track";
    default:
      return "Nothing to play in this listening mode";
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

/** `common` keeps the selected notes that are also covered. */
export type SelectionMode = "replace" | "add" | "toggle" | "remove" | "common";

/** One finished gesture: a click reports zero or one note, a marquee any number. */
export interface SelectionGesture {
  readonly noteIds: readonly string[];
  readonly mode: SelectionMode;
  /** The tool that covered them, for a gesture that was more than a click or a box. */
  readonly tool?: SelectionToolId;
  /** The note a whole connected group or line was taken from. */
  readonly seedId?: string;
}

/**
 * What a press means, read once when it starts. Shift toggles a box; Ctrl widens it.
 * Both toggle a single note. Alt always removes. Without a
 * modifier it is `plain`, the combination chosen beside the roll.
 */
export function selectionModes(
  modifiers: {
    readonly shiftKey: boolean;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly altKey: boolean;
  },
  plain: Exclude<SelectionMode, "toggle"> = "replace",
): { readonly click: SelectionMode; readonly marquee: SelectionMode } {
  if (modifiers.altKey) return { click: "remove", marquee: "remove" };
  if (modifiers.ctrlKey || modifiers.metaKey) {
    return { click: "toggle", marquee: "add" };
  }
  if (modifiers.shiftKey) return { click: "toggle", marquee: "toggle" };
  return { click: plain, marquee: plain };
}

/**
 * What releasing the box now would change, for the preview: the notes to pick
 * up, or the selected notes to drop. Unselected notes under a subtractive box
 * are in neither, because nothing will happen to them.
 */
export function marqueeEffect(
  current: ReadonlySet<string>,
  covered: readonly string[],
  mode: SelectionMode,
): { readonly noteIds: ReadonlySet<string>; readonly removes: boolean } {
  if (mode === "common") {
    const kept = new Set(covered);
    return { removes: true, noteIds: new Set([...current].filter((id) => !kept.has(id))) };
  }
  const removes = mode === "remove";
  return {
    removes,
    noteIds: new Set(
      mode === "replace" || mode === "toggle"
        ? covered
        : covered.filter((id) => current.has(id) === removes),
    ),
  };
}

export function applySelectionGesture(
  current: ReadonlySet<string>,
  gesture: SelectionGesture,
): ReadonlySet<string> {
  if (gesture.mode === "replace") {
    return new Set(gesture.noteIds);
  }
  if (gesture.mode === "common") {
    return new Set(gesture.noteIds.filter((id) => current.has(id)));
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
