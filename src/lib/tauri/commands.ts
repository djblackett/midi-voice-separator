import { invokeBackend, invokeBackendForBytes } from "../../platform/backend";
import type { AssignmentProvenance } from "../../domain/midi/assignmentProvenance";
import type { MidiProject, SeparationStrategy } from "../../domain/midi/midiProject";
import type { HarmonyReading, ReadHarmonyRequest } from "../../domain/midi/harmonyReading";
import type { PatternReport, PatternVariation } from "../../domain/midi/patternProposals";
import type {
  AmbiguousCorrespondenceGroup,
  CorrespondenceNotePair,
  CrossImportMatchForConsumers,
} from "../../domain/midi/noteCorrespondence";
import type {
  AnalyzeMusicRequest,
  InspectMusicRequest,
  MusicInspection,
  MusicReport,
} from "../../features/analysis-lab/analysisTypes";
import type {
  AssignmentEvaluationRequest,
  AssignmentMetricReport,
} from "../../domain/midi/assignmentMetric";

const COMMANDS = {
  backendStatus: "backend_status",
  importMidi: "import_midi",
  compareExternalMidi: "compare_external_midi",
  exportMidi: "export_midi",
  reassignVoices: "reassign_voices",
  evaluateAssignment: "evaluate_assignment",
  analyzeMusic: "analyze_music",
  searchPatterns: "search_patterns",
  inspectMusicStructure: "inspect_music_structure",
  readHarmony: "read_harmony",
  compareRepeats: "compare_repeats",
  locateReferenceAudio: "locate_reference_audio",
  readReferenceAudio: "read_reference_audio",
  cancelMusicAnalysis: "cancel_music_analysis",
  saveAnalysisReport: "save_analysis_report",
  saveSession: "save_session",
  loadSession: "load_session",
  writeSessionRecovery: "write_session_recovery",
  listSessionRecoveries: "list_session_recoveries",
  readSessionRecovery: "read_session_recovery",
  discardSessionRecovery: "discard_session_recovery",
  deleteSessionRecovery: "delete_session_recovery",
  listRecentSessions: "list_recent_sessions",
  recordRecentSession: "record_recent_session",
  forgetRecentSession: "forget_recent_session",
} as const;

export interface BackendStatus {
  status: "ready";
  application: string;
}

export interface AppCommandError {
  code: string;
  message: string;
}

export interface ExportMidiResult {
  readonly path: string;
  readonly trackCount: number;
  readonly noteCount: number;
  readonly verification: RoundTripVerificationReport;
}

export type RoundTripVerificationStatus =
  | "VERIFIED"
  | "DIFFERENCES_FOUND"
  | "INCONCLUSIVE"
  | "COULD_NOT_VERIFY";

export type RoundTripDifferenceKind =
  | "MISSING_NOTE"
  | "UNEXPECTED_NOTE"
  | "AMBIGUOUS_DUPLICATE_PARTITION"
  | "VOICE_PARTITION"
  | "VOICE_LABEL"
  | "VOICE_ROLE"
  | "PPQ"
  | "DURATION"
  | "TEMPO_MAP"
  | "TIME_SIGNATURES"
  | "OVERLAPPING_DUPLICATE_PAIRING";

export interface VerificationNoteRef {
  readonly documentId: string;
  readonly noteId: string;
}

export interface StrictNoteVerificationSummary {
  readonly expectedNoteCount: number;
  readonly reimportedNoteCount: number;
  readonly exactMatchMultiplicity: number;
  readonly contentPreserved: boolean;
  readonly ambiguousExactGroupCount: number;
  readonly missingExpected: readonly VerificationNoteRef[];
  readonly unexpectedReimported: readonly VerificationNoteRef[];
}

export interface VoicePartitionVerification {
  readonly unambiguousPairCount: number;
  readonly ambiguousDuplicateGroupCount: number;
  readonly comparable: boolean;
  readonly preserved: boolean;
}

export interface TimelineMetadataVerification {
  readonly ppqPreserved: boolean;
  readonly durationPreserved: boolean;
  readonly tempoMapPreserved: boolean;
  readonly timeSignaturesPreserved: boolean;
}

export interface RoundTripDifference {
  readonly kind: RoundTripDifferenceKind;
  readonly expectedNotes: readonly VerificationNoteRef[];
  readonly reimportedNotes: readonly VerificationNoteRef[];
  readonly expectedVoiceId: string | null;
  readonly reimportedVoiceId: string | null;
}

/** Native verification of the materialized project against the exact written file. */
export interface RoundTripVerificationReport {
  readonly verifierVersion: number;
  readonly matcherVersion: number;
  readonly policy: "STRICT_ROUND_TRIP_V1";
  readonly status: RoundTripVerificationStatus;
  readonly noteSummary: StrictNoteVerificationSummary;
  readonly voicePartition: VoicePartitionVerification;
  readonly metadata: TimelineMetadataVerification;
  readonly differences: readonly RoundTripDifference[];
}

/** Result returned by import and rerun commands before B2 carries it on the document. */
export interface AssignmentOperationResult {
  project: MidiProject;
  provenance: AssignmentProvenance;
}

export interface CrossImportComparisonRequest {
  readonly referencePath: string;
  readonly referenceDocumentId: string;
  readonly editable: {
    readonly documentId: string;
    readonly project: MidiProject;
  };
}

export interface RationalQuarterDistance {
  readonly numerator: string;
  readonly denominator: string;
}

export interface CrossImportFuzzyNotePair extends CorrespondenceNotePair {
  readonly onsetDistance: RationalQuarterDistance;
  readonly durationDistance: RationalQuarterDistance;
  readonly sameChannel: boolean;
  readonly velocityDifference: number;
}

export interface CrossImportAmbiguityGroup extends AmbiguousCorrespondenceGroup {
  readonly matchedMultiplicity: number;
  readonly candidateCount: number;
}

/** Native Feature 7 result, enriched only with display-only fuzzy scores. */
export type CrossImportMatchResult = CrossImportMatchForConsumers & {
  readonly fuzzyPairs: readonly CrossImportFuzzyNotePair[];
  readonly ambiguous: readonly CrossImportAmbiguityGroup[];
};

export interface ExternalReferenceImportResult {
  readonly documentId: string;
  readonly path: string;
  readonly project: MidiProject;
  readonly provenance: AssignmentProvenance;
}

export interface CrossImportComparisonResponse {
  readonly reference: ExternalReferenceImportResult;
  readonly correspondence: CrossImportMatchResult;
}

// `SeparationStrategy` is a domain concept (it also appears in the
// imported project's strategy suggestion), so its definition lives in
// `midiProject.ts`; re-exported here so command callers keep one import
// site for command-related types.
export type { SeparationStrategy } from "../../domain/midi/midiProject";

/**
 * Selects which assignment algorithm scores/searches for a voice per note
 * -- orthogonal to `SeparationStrategy`, which only picks the cost
 * weighting either algorithm scores with. `GREEDY` commits each note to
 * its single cheapest compatible voice immediately, before the next note
 * is even known. `GLOBAL` buffers a short lookahead window of unlocked
 * notes and searches for the true minimum-cost grouping across that whole
 * window before committing any of them, which can find a better overall
 * split than greedy's note-at-a-time commitment allows, at the cost of
 * being slower on large files. `CONTIG` is a different algorithm family
 * (contig mapping): it segments the piece into spans of constant polyphony,
 * where voice-leading is unambiguous, and only makes real decisions where
 * those spans meet. See `AssignmentMode` in `model.rs`.
 */
export type AssignmentMode = "GREEDY" | "GLOBAL" | "CONTIG";

function toCommandError(error: unknown): AppCommandError {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "message" in error &&
    typeof error.code === "string" &&
    typeof error.message === "string"
  ) {
    return { code: error.code, message: error.message };
  }

  return {
    code: "UNKNOWN_ERROR",
    message: error instanceof Error ? error.message : "An unexpected application error occurred.",
  };
}

export async function getBackendStatus(): Promise<BackendStatus> {
  try {
    return await invokeBackend<BackendStatus>(COMMANDS.backendStatus);
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function importMidi(path: string): Promise<AssignmentOperationResult> {
  try {
    return await invokeBackend<AssignmentOperationResult>(COMMANDS.importMidi, { path });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function compareExternalMidi(
  request: CrossImportComparisonRequest,
): Promise<CrossImportComparisonResponse> {
  try {
    return await invokeBackend<CrossImportComparisonResponse>(COMMANDS.compareExternalMidi, {
      request,
    });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function exportMidi(path: string, project: MidiProject): Promise<ExportMidiResult> {
  try {
    return await invokeBackend<ExportMidiResult>(COMMANDS.exportMidi, { path, project });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function reassignVoices(
  project: MidiProject,
  locked: Record<string, string>,
  maxVoiceCount: number | undefined,
  strategy: SeparationStrategy,
  mode: AssignmentMode,
): Promise<AssignmentOperationResult> {
  try {
    return await invokeBackend<AssignmentOperationResult>(COMMANDS.reassignVoices, {
      project,
      locked,
      maxVoiceCount: maxVoiceCount ?? null,
      strategy,
      mode,
    });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function evaluateAssignment(
  request: AssignmentEvaluationRequest,
): Promise<AssignmentMetricReport> {
  try {
    return await invokeBackend<AssignmentMetricReport>(COMMANDS.evaluateAssignment, { request });
  } catch (error) {
    throw toCommandError(error);
  }
}

// --- Session persistence -------------------------------------------------
//
// Unlike the MIDI commands, these carry the session payload as an opaque
// string: the `.cvsproj` schema is owned by `features/session/sessionFile.ts`,
// and Rust only performs the native file access. See `commands/session.rs`.

export interface SaveSessionResult {
  readonly path: string;
  readonly byteLength: number;
}

/** Listing metadata Rust reads out of a saved session's envelope. */
export interface RecentSessionSummary {
  readonly fileName: string;
  readonly noteCount: number;
  readonly voiceCount: number;
  readonly snapshotCount: number;
  readonly hasComparison: boolean;
}

export interface RecentSession {
  readonly path: string;
  readonly fileName: string;
  readonly savedAt: number;
  readonly summary: RecentSessionSummary;
}

/** One autosaved session, read back in full for restoring. */
export interface RecoveredSession {
  readonly slotId: string;
  /** The `.cvsproj` the work belongs to, or `null` for a never-saved session. */
  readonly sessionPath: string | null;
  readonly savedAt: number;
  readonly contents: string;
  /** The newest copy was damaged, so an older copy was used. */
  readonly fromOlderCopy: boolean;
}

/** The listing summary a session file carries (see `summarizeSession`). */
export interface RecoverySessionSummary {
  readonly fileName: string;
  readonly noteCount: number;
  readonly voiceCount: number;
  readonly snapshotCount: number;
  readonly hasComparison: boolean;
}

/** One recoverable slot as the recovery prompt lists it, without its payload. */
export interface RecoverySlot {
  readonly slotId: string;
  readonly sessionPath: string | null;
  readonly sessionPathExists: boolean;
  readonly savedAt: number;
  readonly byteLength: number;
  readonly summary: RecoverySessionSummary;
  /** `olderCopy`: the newest autosave was damaged; `unreadable`: no copy verifies. */
  readonly status: "ok" | "olderCopy" | "unreadable";
  /** When the musician discarded it; discarded work is kept for a week. */
  readonly discardedAt: number | null;
}

export interface RecoveryWriteResult {
  readonly savedAt: number;
  readonly byteLength: number;
}

export async function saveSession(path: string, contents: string): Promise<SaveSessionResult> {
  try {
    return await invokeBackend<SaveSessionResult>(COMMANDS.saveSession, { path, contents });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function loadSession(path: string): Promise<string> {
  try {
    return await invokeBackend<string>(COMMANDS.loadSession, { path });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function writeSessionRecovery(
  slotId: string,
  sessionPath: string | null,
  contents: string,
): Promise<RecoveryWriteResult> {
  try {
    return await invokeBackend<RecoveryWriteResult>(COMMANDS.writeSessionRecovery, {
      slotId,
      sessionPath,
      contents,
    });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function listSessionRecoveries(): Promise<RecoverySlot[]> {
  try {
    return await invokeBackend<RecoverySlot[]>(COMMANDS.listSessionRecoveries);
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function readSessionRecovery(slotId: string): Promise<RecoveredSession | null> {
  try {
    return await invokeBackend<RecoveredSession | null>(COMMANDS.readSessionRecovery, { slotId });
  } catch (error) {
    throw toCommandError(error);
  }
}

/** Hides a slot from the startup prompt; its work stays recoverable for a week. */
export async function discardSessionRecovery(slotId: string): Promise<void> {
  try {
    await invokeBackend<void>(COMMANDS.discardSessionRecovery, { slotId });
  } catch (error) {
    throw toCommandError(error);
  }
}

/** Removes a slot for good, once its work is saved elsewhere. */
export async function deleteSessionRecovery(slotId: string): Promise<void> {
  try {
    await invokeBackend<void>(COMMANDS.deleteSessionRecovery, { slotId });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function listRecentSessions(): Promise<RecentSession[]> {
  try {
    return await invokeBackend<RecentSession[]>(COMMANDS.listRecentSessions);
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function recordRecentSession(path: string): Promise<RecentSession[]> {
  try {
    return await invokeBackend<RecentSession[]>(COMMANDS.recordRecentSession, { path });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function forgetRecentSession(path: string): Promise<RecentSession[]> {
  try {
    return await invokeBackend<RecentSession[]>(COMMANDS.forgetRecentSession, { path });
  } catch (error) {
    throw toCommandError(error);
  }
}

// Musical analysis laboratory (M4.5). These are read-only: they take an
// immutable snapshot and never touch the document, its history or its session.

export async function analyzeMusic(request: AnalyzeMusicRequest): Promise<MusicReport> {
  try {
    return await invokeBackend<MusicReport>(COMMANDS.analyzeMusic, { request });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function searchPatterns(
  requestId: string,
  project: MidiProject,
  seedIds: readonly string[],
  variation: PatternVariation,
): Promise<PatternReport> {
  try {
    return await invokeBackend<PatternReport>(COMMANDS.searchPatterns, {
      request: {
        requestId,
        ppq: project.ppq,
        timeSignatures: project.timeSignatures,
        events: project.notes.map((note) => ({
          id: note.id,
          start: note.startTick,
          end: note.endTick,
          pitch: note.pitch,
          velocity: note.velocity,
          channel: note.channel,
          track: note.sourceTrackIndex,
        })),
        seedIds,
        variation,
      },
    });
  } catch (error) {
    throw toCommandError(error);
  }
}

/** Chords and tonal areas of the sounding notes, read afresh and never stored. */
export async function readHarmony(request: ReadHarmonyRequest): Promise<HarmonyReading> {
  try {
    return await invokeBackend<HarmonyReading>(COMMANDS.readHarmony, { request });
  } catch (error) {
    throw toCommandError(error);
  }
}

/** One note that other statements of its passage have a semitone away. */
export interface RepeatDifference {
  /** Position of the note in the request. */
  readonly note: number;
  readonly semitones: -1 | 1;
  readonly differ: number;
  readonly agree: number;
  readonly places: readonly number[];
}

export interface CompareRepeatsRequest {
  readonly requestId: string;
  readonly ppq: number;
  readonly notes: readonly (readonly [startTick: number, pitch: number])[];
  readonly cells: number;
}

/** Experimental: read-only, and it never says which statement is right. */
export async function compareRepeats(
  request: CompareRepeatsRequest,
): Promise<{ readonly version: string; readonly differences: readonly RepeatDifference[] }> {
  try {
    return await invokeBackend(COMMANDS.compareRepeats, { request });
  } catch (error) {
    throw toCommandError(error);
  }
}

export interface LocateReferenceAudioRequest {
  readonly path: string;
  readonly relativePath: string | null;
  readonly byteLength: number;
  readonly sessionPath: string | null;
}

/** Where a session's recording is now, or `null` when it cannot be found. */
export async function locateReferenceAudio(
  request: LocateReferenceAudioRequest,
): Promise<{ readonly path: string; readonly byteLength: number } | null> {
  try {
    return await invokeBackend(COMMANDS.locateReferenceAudio, { request });
  } catch (error) {
    throw toCommandError(error);
  }
}

/** The bytes of a recording. The file itself is only ever read. */
export async function readReferenceAudio(path: string): Promise<ArrayBuffer> {
  try {
    return await invokeBackendForBytes(COMMANDS.readReferenceAudio, { path });
  } catch (error) {
    throw toCommandError(error);
  }
}

export async function inspectMusicStructure(
  request: InspectMusicRequest,
): Promise<MusicInspection> {
  try {
    return await invokeBackend<MusicInspection>(COMMANDS.inspectMusicStructure, { request });
  } catch (error) {
    throw toCommandError(error);
  }
}

/** Best effort: resolves whether the engine still had that request running. */
export async function cancelMusicAnalysis(requestId: string): Promise<boolean> {
  try {
    return await invokeBackend<boolean>(COMMANDS.cancelMusicAnalysis, { requestId });
  } catch {
    return false;
  }
}

export interface SaveAnalysisReportResult {
  readonly path: string;
  readonly byteLength: number;
}

export async function saveAnalysisReport(
  path: string,
  contents: string,
): Promise<SaveAnalysisReportResult> {
  try {
    return await invokeBackend<SaveAnalysisReportResult>(COMMANDS.saveAnalysisReport, {
      path,
      contents,
    });
  } catch (error) {
    throw toCommandError(error);
  }
}
