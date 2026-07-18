import { LOW_CONFIDENCE_THRESHOLD, type MidiProject } from "./midiProject";
import { materializeNoteEdits, type NoteEdits } from "./noteEdits";
import { applyVoiceOverrides, type VoiceOverrides } from "./voiceAssignments";
import { buildVoiceList, mergeVoiceOrder } from "./voiceManagement";

export interface MaterializableEditorState {
  project: MidiProject | null;
  noteEdits: NoteEdits;
  voiceOverrides: VoiceOverrides;
  voiceOrder: readonly string[];
  voiceLabels: Readonly<Record<string, string>>;
}

function materializedDurationTicks(project: MidiProject, latestNoteEndTick: number): number {
  const latestTimelineTick = Math.max(
    0,
    ...project.tempoChanges.map((change) => change.tick),
    ...project.timeSignatures.map((signature) => signature.tick),
  );
  return Math.max(project.durationTicks, latestNoteEndTick, latestTimelineTick);
}

/**
 * Resolves the one project value every renderer, comparison, playback source,
 * export, and native evaluator should consume. Base note content is first
 * overlaid by sparse repairs, then live assignments and summaries are rebuilt.
 */
export function materializeEditorProject(state: MaterializableEditorState): MidiProject | null {
  const { project, noteEdits, voiceOverrides, voiceOrder, voiceLabels } = state;
  if (!project) {
    return null;
  }

  const withNoteEdits = { ...project, notes: materializeNoteEdits(project, noteEdits) };
  const withOverrides = applyVoiceOverrides(withNoteEdits, voiceOverrides);
  const resolvedVoiceOrder = mergeVoiceOrder(
    voiceOrder,
    withOverrides.notes.map((note) => note.voiceId),
  );
  const voices = buildVoiceList(
    resolvedVoiceOrder,
    voiceLabels,
    withOverrides.notes,
    withOverrides.voices,
  );
  const noteCount = withOverrides.notes.length;
  const lowConfidenceNoteCount = withOverrides.notes.filter(
    (note) => note.assignmentConfidence < LOW_CONFIDENCE_THRESHOLD,
  ).length;
  const meanConfidence =
    noteCount === 0
      ? 0
      : withOverrides.notes.reduce((total, note) => total + note.assignmentConfidence, 0) /
        noteCount;
  const latestNoteEndTick = Math.max(0, ...withOverrides.notes.map((note) => note.endTick));

  return {
    ...withOverrides,
    durationTicks: materializedDurationTicks(project, latestNoteEndTick),
    voices,
    separationSummary: { meanConfidence, lowConfidenceNoteCount, voiceCount: voices.length },
  };
}
