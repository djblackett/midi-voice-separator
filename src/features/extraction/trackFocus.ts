import type { MidiNote } from "../../domain/midi/midiProject";
import { ownerOf, type NoteOwnership } from "../../domain/midi/noteOwnership";
import type { SelectionMemento } from "../../app/editorHistory";
import {
  clampPitchZoomLevel,
  type PitchRange,
  type PitchViewportWindow,
} from "../piano-roll/pitchViewportWindow";
import type { TimelineWindow } from "./timeline";

/**
 * A focused track is a temporary way of looking at the document, not a place
 * where anything is stored. This module holds the little that must be
 * remembered so the musician can go back and forth without losing their place.
 * None of it is saved, undoable or read by playback or export.
 */

/** Where the reconstruction view was when a track was focused. */
export interface ReconstructionPlace {
  readonly time: TimelineWindow;
  readonly pitch: PitchViewportWindow;
  readonly selection: SelectionMemento;
  /** Who owned what then, to tell which selected notes have been dealt with. */
  readonly ownership: NoteOwnership;
  readonly editTool: boolean;
}

export interface TrackFocusState {
  readonly trackId: string | null;
  /** Set exactly while a track is focused. */
  readonly home: ReconstructionPlace | null;
  /** The pitch window each track was last seen in. */
  readonly pitchByTrack: ReadonlyMap<string, PitchViewportWindow>;
  /** The passage last seen in focus, and the reconstruction passage left with it. */
  readonly lastPassage: { readonly home: TimelineWindow; readonly focused: TimelineWindow } | null;
  /** The edit tool's state in focus; the reconstruction view keeps its own. */
  readonly editTool: boolean;
}

export const NO_TRACK_FOCUS: TrackFocusState = {
  trackId: null,
  home: null,
  pitchByTrack: new Map(),
  lastPassage: null,
  editTool: false,
};

export interface FocusedView {
  readonly time: TimelineWindow;
  readonly pitch: PitchViewportWindow;
  readonly editTool: boolean;
}

/** At least two octaves, so a narrow bass line is not blown up to a few rows. */
const MIN_FOCUS_ROWS = 24;
const FOCUS_MARGIN = 3;

/** A pitch window that fits the track's own register, or `null` if it is empty. */
export function pitchWindowForNotes(
  notes: readonly MidiNote[],
  fullSpan: PitchRange,
): PitchViewportWindow | null {
  if (notes.length === 0) return null;
  let low = 127;
  let high = 0;
  for (const { pitch } of notes) {
    low = Math.min(low, pitch);
    high = Math.max(high, pitch);
  }
  const rows = Math.max(MIN_FOCUS_ROWS, high - low + 1 + FOCUS_MARGIN * 2);
  const total = Math.max(1, fullSpan.highestPitch - fullSpan.lowestPitch + 1);
  const zoomLevel = clampPitchZoomLevel(total / rows);
  return { zoomLevel, panPitch: Math.round((low + high + 1 - total / zoomLevel) / 2) };
}

function sameWindow(left: TimelineWindow, right: TimelineWindow): boolean {
  return left.startTick === right.startTick && left.spanTicks === right.spanTicks;
}

function rememberPitch(state: TrackFocusState, pitch: PitchViewportWindow) {
  return state.trackId === null
    ? state.pitchByTrack
    : new Map(state.pitchByTrack).set(state.trackId, pitch);
}

/**
 * Focuses a track, from the reconstruction view or from another focused track.
 *
 * The passage on screen stays on screen, so the musician looks closer at what
 * they were already looking at. The one exception is coming straight back:
 * if the reconstruction view has not moved since, the focused passage returns.
 */
export function enterFocus(
  state: TrackFocusState,
  trackId: string,
  now: ReconstructionPlace,
  fitted: PitchViewportWindow | null,
): { readonly state: TrackFocusState; readonly view: FocusedView } {
  const pitchByTrack = rememberPitch(state, now.pitch);
  const fromHome = state.home === null;
  const returning =
    fromHome && state.lastPassage !== null && sameWindow(state.lastPassage.home, now.time);
  return {
    state: { ...state, trackId, home: state.home ?? now, pitchByTrack },
    view: {
      time: returning && state.lastPassage ? state.lastPassage.focused : now.time,
      pitch: pitchByTrack.get(trackId) ?? fitted ?? now.pitch,
      editTool: fromHome ? state.editTool : now.editTool,
    },
  };
}

/** Leaves focus, returning the place to restore exactly. */
export function leaveFocus(
  state: TrackFocusState,
  now: FocusedView,
): { readonly state: TrackFocusState; readonly home: ReconstructionPlace | null } {
  const { home } = state;
  return {
    home,
    state: {
      trackId: null,
      home: null,
      pitchByTrack: rememberPitch(state, now.pitch),
      lastPassage: home === null ? state.lastPassage : { home: home.time, focused: now.time },
      editTool: now.editTool,
    },
  };
}

/**
 * The reconstruction selection to bring back: the notes that still exist and
 * still have the owner they had. A note moved to another track in the meantime
 * has been dealt with, and coming back selected it could be moved again by habit.
 */
export function homeSelection(
  home: ReconstructionPlace,
  notes: readonly MidiNote[],
  ownership: NoteOwnership,
): SelectionMemento {
  const wanted = new Set(home.selection.noteIds);
  if (wanted.size === 0) return { noteIds: [], anchorId: null };
  const noteIds = notes.flatMap(({ id }) =>
    wanted.has(id) && ownerOf(ownership, id) === ownerOf(home.ownership, id) ? [id] : [],
  );
  const { anchorId } = home.selection;
  return { noteIds, anchorId: anchorId !== null && noteIds.includes(anchorId) ? anchorId : null };
}
