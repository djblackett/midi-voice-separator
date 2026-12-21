/**
 * Selection-based auditioning: a transient listening filter laid over whatever
 * the transport would normally play. It is never document state.
 *
 * With N the notes normally eligible (listening mode, scope, mute and solo
 * already applied) and S the current selection:
 *
 * - normal:  N
 * - selected: N ∩ S   (members of S that are not in N stay silent)
 * - exclude:  N − S
 *
 * Both selection modes are one predicate with opposite polarity, so they can
 * never disagree about which notes belong to the selection.
 */
export type AuditionMode = "normal" | "selected" | "exclude";

export interface AuditionState {
  readonly mode: AuditionMode;
  /** The selection S. Ignored in `normal`. */
  readonly noteIds: ReadonlySet<string>;
}

export const NORMAL_AUDITION: AuditionState = { mode: "normal", noteIds: new Set() };

export const AUDITION_MODES: readonly {
  readonly id: AuditionMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "normal", label: "Normal", hint: "Hear everything that Listen to plays" },
  { id: "selected", label: "Selected only", hint: "Hear only the selected notes (I)" },
  {
    id: "exclude",
    label: "Exclude selected",
    hint: "Hear everything except the selected notes (O)",
  },
];

/** Whether a note that is in N should sound under `state`. */
export function isNoteAudible(state: AuditionState, noteId: string): boolean {
  switch (state.mode) {
    case "normal":
      return true;
    case "selected":
      return state.noteIds.has(noteId);
    case "exclude":
      return !state.noteIds.has(noteId);
  }
}

/** The audible subset of `notes` (which must already be N), in the same order. */
export function applyAudition<T extends { readonly id: string }>(
  notes: readonly T[],
  state: AuditionState,
): readonly T[] {
  return state.mode === "normal" ? notes : notes.filter((note) => isNoteAudible(state, note.id));
}

/**
 * Why a selection mode would be silent, or `null` when something would sound.
 * `audibleInPiece` counts the notes of N that pass the filter anywhere in the
 * piece; `audibleAhead` counts only those still to sound after the playhead.
 */
export function silentAuditionReason(
  state: AuditionState,
  audibleInPiece: number,
  audibleAhead: number,
): string | null {
  if (state.mode === "normal" || audibleAhead > 0) {
    return null;
  }
  if (state.mode === "selected") {
    if (state.noteIds.size === 0) {
      return "Select some notes to hear them";
    }
    return audibleInPiece === 0
      ? "The selected notes are not part of what Listen to plays (check mute, solo and Listen to)"
      : "No selected notes to play from here";
  }
  return audibleInPiece === 0
    ? "Everything left to play is selected"
    : "Everything from here on is selected";
}
