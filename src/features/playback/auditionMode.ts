/**
 * Selection-based auditioning: a transient listening filter over the running
 * schedule. It is never document state, and it never edits mute, solo or the
 * playback source: the override below lives only in this predicate.
 *
 * With N the notes the current mix normally plays (playback source, mute and
 * solo already applied) and S the current selection:
 *
 * - mix: assigned mix plus selected unassigned notes
 * - normal:   N
 * - selected: S        a temporary note-level solo: it overrides mute, solo and
 *                      the playback source, so a selected note sounds even when
 *                      its track is muted or outside the source
 * - exclude:  N − S
 *
 * One predicate decides all modes, so they cannot disagree about which notes
 * belong to the selection. The schedule contains every note of the document;
 * `eligibleIds` is N, and selecting a mode only changes which are audible.
 */
export type AuditionMode = "normal" | "mix" | "selected" | "exclude";

export interface AuditionState {
  readonly mode: AuditionMode;
  readonly unassignedIds?: ReadonlySet<string>;
  /** The selection S. Ignored in `normal`. */
  readonly noteIds: ReadonlySet<string>;
  /** N, the notes the current mix plays. `null` means every scheduled note. */
  readonly eligibleIds?: ReadonlySet<string> | null;
}

export const NORMAL_AUDITION: AuditionState = { mode: "normal", noteIds: new Set() };

export const AUDITION_MODES: readonly {
  readonly id: AuditionMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: "mix",
    label: "Mix + Selection",
    hint: "Assigned mix plus selected unassigned notes, even when muted (Shift+M)",
  },
  { id: "normal", label: "Normal", hint: "Hear what Listen to, mute and solo play" },
  {
    id: "selected",
    label: "Selected only",
    hint: "Hear only the selected notes, even from muted tracks or outside Listen to (I)",
  },
  {
    id: "exclude",
    label: "Exclude selected",
    hint: "Hear what Listen to, mute and solo play, minus the selected notes (O)",
  },
];

/** Whether a scheduled note should sound under `state`. */
export function isNoteAudible(state: AuditionState, noteId: string): boolean {
  const eligible = state.eligibleIds == null || state.eligibleIds.has(noteId);
  switch (state.mode) {
    case "mix":
      return state.unassignedIds?.has(noteId) ? state.noteIds.has(noteId) : eligible;
    case "normal":
      return eligible;
    case "selected":
      return state.noteIds.has(noteId);
    case "exclude":
      return eligible && !state.noteIds.has(noteId);
  }
}

/** The audible subset of the scheduled `notes`, in the same order. */
export function applyAudition<T extends { readonly id: string }>(
  notes: readonly T[],
  state: AuditionState,
): readonly T[] {
  return state.mode === "normal" && state.eligibleIds == null
    ? notes
    : notes.filter((note) => isNoteAudible(state, note.id));
}

/**
 * How many of the audible notes Play would reach. Selected only moves the
 * playhead to the selection when nothing selected lies ahead, so every audible
 * note counts; the other modes play from the playhead, so only notes still
 * sounding after it count.
 */
export function audibleAheadCount(
  mode: AuditionMode,
  audible: readonly { readonly endTick: number }[],
  playheadTick: number,
): number {
  if (mode === "selected") return audible.length;
  let ahead = 0;
  for (const note of audible) if (note.endTick > playheadTick) ahead += 1;
  return ahead;
}

/**
 * Why a selection mode would be silent, or `null` when something would sound.
 * `audibleInPiece` counts the scheduled notes that pass the filter anywhere in
 * the piece; `audibleAhead` counts only those still to sound after the playhead.
 */
export function silentAuditionReason(
  state: AuditionState,
  audibleInPiece: number,
  audibleAhead: number,
): string | null {
  if (state.mode === "normal" || audibleAhead > 0) {
    return null;
  }
  if (state.mode === "mix") return "No audible assigned tracks or selected unassigned notes ahead";
  if (state.mode === "selected") {
    if (state.noteIds.size === 0) {
      return "Select some notes to hear them";
    }
    return audibleInPiece === 0
      ? "The selected notes are not in the piece being played"
      : "No selected notes to play from here";
  }
  return audibleInPiece === 0
    ? "Everything left to play is selected"
    : "Everything from here on is selected";
}

/**
 * Why a loop would be silent, or `null` when something in it sounds. Unlike the
 * reasons above it also answers for `normal`: a loop with nothing to hear repeats
 * for ever, so it must never look like a fault.
 */
export function silentLoopReason(
  state: AuditionState,
  audible: readonly { readonly startTick: number; readonly endTick: number }[],
  loop: { readonly startTick: number; readonly endTick: number },
): string | null {
  if (audible.some((note) => note.startTick < loop.endTick && note.endTick > loop.startTick)) {
    return null;
  }
  switch (state.mode) {
    case "mix":
    case "normal":
      return "Nothing in the loop is audible with this listening choice, mute and solo";
    case "selected":
      return state.noteIds.size === 0
        ? "Select some notes to hear them"
        : "The selected notes are outside the loop";
    case "exclude":
      return "Everything audible in the loop is selected";
  }
}
