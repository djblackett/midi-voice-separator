import type { HistoryEntryMeta } from "../editorHistory";
import type { ExtractionCommand } from "../../domain/midi/partExtraction";
import type { EditorCommand } from "./editorCommand";

function notes(count: number): string {
  return `${count.toLocaleString()} note${count === 1 ? "" : "s"}`;
}

function semitoneText(semitones: number): string {
  const size = Math.abs(semitones);
  const direction = semitones > 0 ? "up" : "down";
  if (size % 12 === 0) {
    const octaves = size / 12;
    return `${direction} ${octaves} octave${octaves === 1 ? "" : "s"}`;
  }
  return `${direction} ${size} semitone${size === 1 ? "" : "s"}`;
}

function describeExtractionCommand(command: ExtractionCommand): string {
  switch (command.kind) {
    case "createTrack":
      return command.noteIds && command.noteIds.length > 0
        ? `Create a track from ${notes(command.noteIds.length)}`
        : "Create a track";
    case "renameTrack":
      return `Rename a track to "${command.name}"`;
    case "recolorTrack":
      return "Change a track's colour";
    case "moveTrack":
      return command.direction < 0 ? "Move a track up" : "Move a track down";
    case "deleteTrack":
      return "Delete a track";
    case "assignNotes":
      return command.trackId === null
        ? `Return ${notes(command.noteIds.length)} to Unassigned`
        : `Move ${notes(command.noteIds.length)} to a track`;
  }
}

/**
 * The fallback history label for a command, used when the caller has no better
 * description (the caller usually knows track and voice names; this does not).
 * Every label is a short sentence-case phrase that reads after "Undo ".
 */
export function describeEditorCommand(command: EditorCommand): HistoryEntryMeta {
  return { label: labelOf(command) };
}

function labelOf(command: EditorCommand): string {
  switch (command.kind) {
    case "assignNotes":
      return `Reassign ${notes(command.noteIds.length)}`;
    case "createVoice":
      return command.assignSelection && command.assignSelection.length > 0
        ? `Create a voice from ${notes(command.assignSelection.length)}`
        : "Create a voice";
    case "renameVoice":
      return `Rename a voice to "${command.label}"`;
    case "mergeVoice":
      return "Merge voices";
    case "reorderVoice":
      return "Reorder voices";
    case "applyRangeAssignments":
      return `Apply range rules to ${notes(command.assignments.size)}`;
    case "paintNotes":
      return `Paint ${notes(command.noteIds.length)}`;
    case "transposeNotes":
      return `Transpose ${notes(command.noteIds.length)} ${semitoneText(command.semitones)}`;
    case "nudgeNotes":
      return `Move ${notes(command.noteIds.length)} ${command.deltaTicks < 0 ? "earlier" : "later"}`;
    case "moveNotes":
      return `Move ${notes(command.noteIds.length)}`;
    case "resizeNoteEnds":
      return `${command.deltaTicks < 0 ? "Shorten" : "Lengthen"} ${notes(command.noteIds.length)}`;
    case "deleteNotes":
      return `Delete ${notes(command.noteIds.length)}`;
    case "setNoteVelocity":
      return `Set velocity of ${notes(command.noteIds.length)} to ${command.velocity}`;
    case "createNote":
      return "Draw a note";
    case "replaceProject":
      return "Re-run separation";
    case "extraction":
      return describeExtractionCommand(command.command);
    case "restoreDocument":
      return "Restore a snapshot";
    case "compound":
      return command.commands.length === 1 ? labelOf(command.commands[0]) : "Edit notes";
  }
}
