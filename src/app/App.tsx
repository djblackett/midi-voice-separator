import { AnalysisLabPanel } from "../features/analysis-lab/AnalysisLabPanel";
import { useAnalysisLab } from "../features/analysis-lab/useAnalysisLab";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MidiNote, MidiProject } from "../domain/midi/midiProject";
import { emptyNoteEdits } from "../domain/midi/noteEdits";
import {
  buildPartsExport,
  EMPTY_EXTRACTION,
  type ExtractionCommand,
} from "../domain/midi/partExtraction";
import { EMPTY_HARMONY } from "../domain/midi/harmonyState";
import {
  formatMidiChannel,
  formatMidiWarningLocation,
  formatPitchName,
  formatProjectSummary,
  formatSelectedNote,
  formatSelectionSummary,
  formatSeparationSummary,
  formatStrategySuggestion,
  STRATEGY_LABELS,
} from "../domain/midi/midiProject";
import {
  buildDisagreementMap,
  disagreementNoteIds,
  findNextDisagreement,
  formatDisagreementSummary,
  type DisagreementSide,
} from "../domain/midi/disagreementMap";
import { buildBarGrid } from "../domain/midi/barGrid";
import { buildArpeggioNoteIndex, detectArpeggioFigures } from "../domain/midi/arpeggioFigures";
import { DEFAULT_PAINT_MASK, type PaintMask } from "../features/piano-roll/paintMask";
import { describeSelectionLevel, expandSelection } from "../features/piano-roll/selectionLadder";
import {
  createAssignmentRule,
  describeRule,
  evaluateAssignmentRules,
  formatRuleCascadeSummary,
  moveRule,
  type AssignmentRule,
} from "../domain/midi/assignmentRules";
import {
  buildVoiceEvidence,
  explainAssignmentReason,
  formatVoiceEvidence,
  rankVoiceEvidence,
} from "../domain/midi/assignmentEvidence";
import {
  buildScopedResolvePlan,
  canScopedResolve,
  formatScopedResolveOffer,
  formatScopedResolveOutcome,
  summarizeScopedResolve,
  type ScopedResolveOutcome,
} from "../domain/midi/scopedResolve";
import {
  buildRepeatPropagation,
  buildRepeatSiteIndex,
  detectRepeatGroups,
  formatRepeatPropagationOffer,
  formatRepeatStructureSummary,
  propagationByVoice,
} from "../domain/midi/repeatGroups";
import { MidiImportButton } from "../features/midi-import/MidiImportButton";
import { selectAndImportMidi } from "../features/midi-import/importMidi";
import { selectExternalComparisonMidi } from "../features/midi-import/selectExternalComparisonMidi";
import { listenForMidiFileDrop } from "../features/midi-import/dropImport";
import { confirmAction } from "../platform/dialogs";
import { isBrowserRuntime } from "../platform/runtime";
import { MidiExportButton } from "../features/midi-export/MidiExportButton";
import { selectAndExportMidi } from "../features/midi-export/exportMidi";
import {
  PianoRoll,
  type DrawnNoteDraft,
  type InteractionMode,
  type LinkedLaneRevealRequest,
  type PianoRollViewMode,
  type RepairTool,
} from "../features/piano-roll/PianoRoll";
import {
  defaultLaneViewportWindow,
  type LaneViewportWindow,
} from "../features/piano-roll/laneViewport";
import {
  clampBrushRadius,
  DEFAULT_BRUSH_RADIUS,
  MAX_BRUSH_RADIUS,
  MIN_BRUSH_RADIUS,
  stepBrushRadius,
  supportsPaintTool,
  type PaintTool,
} from "../features/piano-roll/paintBrush";
import { resolveViewCapabilities } from "../features/piano-roll/viewGeometry";
import { getVoiceFillColor } from "../features/piano-roll/drawPianoRoll";
import {
  DEFAULT_NOTE_REPAIR_GRID,
  noteRepairGridStepTicks,
  type NoteRepairGrid,
} from "../features/piano-roll/noteRepairGrid";
import {
  allocateCreatedNoteId,
  planCreatedNote,
  resolveCreatedNoteDefaults,
} from "../domain/midi/noteCreation";
import { EDITOR_CREATED_SOURCE_TRACK_INDEX } from "../domain/midi/noteEdits";
import { MAX_EDITABLE_VELOCITY, MIN_EDITABLE_VELOCITY } from "../domain/midi/noteTransforms";
import {
  clampWandReach,
  DEFAULT_WAND_REACH,
  MAX_WAND_REACH,
  MIN_WAND_REACH,
} from "../features/piano-roll/smartSelect";
import {
  forgetRecentSession,
  getBackendStatus,
  importMidi,
  listRecentSessions,
  reassignVoices,
  type AppCommandError,
  type AssignmentMode,
  type RecentSession,
  type SeparationStrategy,
} from "../lib/tauri/commands";
import {
  decodeSessionFile,
  encodeSessionFile,
  type LoadedSession,
  type SessionPreferences,
  type SessionState,
} from "../features/session/sessionFile";
import {
  openSessionAt,
  saveSessionTo,
  selectAndOpenSession,
  selectAndSaveSession,
  toSessionCommandError,
} from "../features/session/sessionStorage";
import {
  formatSessionLabel,
  isSessionDirty,
  sessionMarker,
  type SessionMarker,
} from "../features/session/sessionDirty";
import { useSessionRecovery } from "../features/session/useSessionRecovery";
import { AutosaveIndicator, RecoveryPanel } from "../features/session/RecoveryUi";
import { voiceIdForNumber } from "../domain/midi/voiceAssignments";
import { materializeEditorProject } from "../domain/midi/editorMaterialization";
import { seedVoiceLabelsFromImport } from "../domain/midi/voiceManagement";
import { reconcileVoicesAfterReassign } from "../domain/midi/voiceReconciliation";
import type { VoiceCorrespondence } from "../domain/midi/voiceCorrespondence";
import {
  buildFlaggedNoteQueue,
  buildReviewProgress,
  findCurrentFlaggedNote,
  findNextFlaggedNoteId,
} from "../domain/midi/reviewQueue";
import {
  analyzeVoiceDiagnostics,
  buildSplitAllWidePitchRepair,
  buildSplitAllMixedChannelsRepair,
  buildSplitVoiceByChannelRepair,
  buildSplitVoiceByPitchRepair,
  formatSplitVoiceByChannelRepairLabel,
  formatSplitVoiceByPitchRepairLabel,
  flaggedNoteIdsForVoice,
  formatVoiceChannelDistribution,
  formatVoiceDiagnosticSummary,
  formatVoiceFlaggedReviewLabel,
  noteIdsForVoice,
  recommendSeparationAction,
  sortVoiceDiagnosticsForDisplay,
} from "../domain/midi/voiceDiagnostics";
import {
  conflictNoteIds,
  findNextConflict,
  findVoiceConflicts,
} from "../domain/midi/voiceConflicts";
import {
  buildDefaultPitchMarkers,
  buildDefaultVoiceRangeRules,
  buildVoiceOverridesFromRangeRules,
  clampMidiPitch,
  describePitchRangeRule,
  type PitchMarker,
} from "../domain/midi/rangeRules";
import type { EditorDocument } from "./editor/editorDocument";
import { canApplyRerunResult } from "./editor/rerunGuard";
import {
  createExportVerificationState,
  isExportVerificationCurrent,
  retainExportVerificationForTarget,
  type ExportVerificationState,
} from "./editor/exportVerificationState";
import { presentExportVerification } from "./editor/exportVerificationPresentation";
import {
  resolveComparisonProjection,
  singleLayoutSide,
  type ComparisonPaneProjection,
} from "./editor/comparisonProjection";
import { resolveLinkedLaneTarget } from "./editor/laneViewportLink";
import { projectVoiceMixAcrossSides } from "./editor/voiceMixProjection";
import {
  isExtractionCommand,
  resolveKeyboardCommand,
  type CommandAvailabilityContext,
  type ExtractionCommandId,
  type KeyboardCommandId,
} from "./keyboard/keyboardCommands";
import {
  claimSpace,
  enterPressesControl,
  installFocusPolicy,
  keyOwnership,
} from "./keyboard/focusPolicy";
import { CommandPalette } from "../features/shortcuts/CommandPalette";
import { ShortcutCheatsheet } from "../features/shortcuts/ShortcutCheatsheet";
import { IS_MAC_PLATFORM } from "../features/shortcuts/platform";
import { useComparisonEditor } from "./editor/useComparisonEditor";
import type { EditorCommand } from "./editor/editorCommand";
import { defaultViewportWindow, type ViewportWindow } from "../features/piano-roll/viewportWindow";
import {
  defaultPitchViewportWindow,
  type PitchViewportWindow,
} from "../features/piano-roll/pitchViewportWindow";
import {
  appendSnapshot,
  createNamedSnapshot,
  reserveSnapshotIds,
  formatSnapshotSummary,
  formatSnapshotTimestamp,
  restoreEditorState,
  type NamedSnapshot,
  type RerunSettings,
} from "./editorSnapshots";
import {
  createComparisonWorkspace,
  createExternalReferenceWorkspace,
  isEditingDisabledForComparison,
  materializeSnapshotProject,
  updateComparisonViewing,
  type ComparisonWorkspace,
  type CompareViewing,
  type ReferenceCompareViewing,
} from "./editorCompare";
import { useCrossImportComparison } from "./editor/useCrossImportComparison";
import {
  describeCrossImportIncomparable,
  formatCorrespondenceNoteRef,
  formatMatcherCoverage,
  formatTrustedPairCoverage,
} from "./editor/crossImportSummary";
import {
  diffAssignments,
  formatConfidenceDelta,
  formatOnlyInOneSideSummary,
  formatPercussionDelta,
  toDiffSide,
} from "../domain/midi/assignmentDiff";
import { diffNoteContent } from "../domain/midi/noteContentDiff";
import { pruneLiveNoteIds, pruneLiveVoiceId } from "../domain/midi/liveReferences";
import { resolveCrossImportPaneOverlay } from "./editor/crossImportPaneOverlay";
import { buildTempoMap, tickToSeconds } from "../domain/midi/tempoMap";
import {
  buildExportReadinessSummary,
  formatExportReadinessStatus,
} from "../domain/midi/exportReadiness";
import {
  buildSmartFixSuggestions,
  formatSmartFixActionDetail,
  type SmartFixSuggestion,
} from "../domain/midi/smartFixSuggestions";
import { formatPlaybackTime } from "../features/playback/formatPlaybackTime";
import type { Instrument } from "../features/playback/playbackEngine";
import {
  DEFAULT_EXTRACTION_WORKSPACE,
  type ExtractionWorkspaceSettings,
} from "../features/extraction/extractionSettings";
import {
  ExtractionWorkspace,
  type PassageLoop,
  type ExtractionSelectionHandle,
  type ReconstructionViewport,
} from "../features/extraction/ExtractionWorkspace";
import { historyStatus } from "../features/extraction/historyLabels";
import { nextRedoMeta, nextUndoMeta, type HistoryEntryMeta } from "./editorHistory";
import { usePlaybackEngine, type PlaybackSource } from "../features/playback/usePlaybackEngine";
import {
  toLoopRegion,
  type LoopRegion,
  type PlaybackScope,
  type VoiceMix,
} from "../features/playback/scheduledNotes";
import { useReferenceAudio } from "../features/reference-audio/useReferenceAudio";
import { AssignmentMetricPanel } from "../features/assignment-metric/AssignmentMetricPanel";
import { useAssignmentMetricComparison } from "../features/assignment-metric/useAssignmentMetricComparison";

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "An unexpected error occurred.";
}

function toAppCommandError(commandError: unknown): AppCommandError {
  return typeof commandError === "object" &&
    commandError !== null &&
    "code" in commandError &&
    "message" in commandError &&
    typeof commandError.code === "string" &&
    typeof commandError.message === "string"
    ? { code: commandError.code, message: commandError.message }
    : { code: "UNKNOWN_ERROR", message: getErrorMessage(commandError) };
}

type PlaybackScopeMode = "all" | "selected" | "voice" | "changed" | "flagged";
type CompareSide = "A" | "B";

interface SplitLinkedLaneReveal extends LinkedLaneRevealRequest {
  readonly targetSide: CompareSide;
}

function defaultSplitLaneViewports(): Record<CompareSide, LaneViewportWindow> {
  return {
    A: defaultLaneViewportWindow(),
    B: defaultLaneViewportWindow(),
  };
}

const FLAGGED_PLAYBACK_WINDOW_TICKS = 960;

/** Identity presentation map (single side plays with its own per-voice timbre). */
const EMPTY_PRESENTATION_KEYS: ReadonlyMap<string, string> = new Map();
const EMPTY_NOTE_IDS: ReadonlySet<string> = new Set();

/** Voice ids are side-local; correspondence is the only safe cross-side lookup. */
function mapVoiceIdAcrossSides(
  voiceId: string | null,
  fromSide: CompareSide,
  toSide: CompareSide,
  correspondence: VoiceCorrespondence | null,
): string | null {
  if (voiceId === null || fromSide === toSide) {
    return voiceId;
  }
  if (!correspondence) {
    return null;
  }

  const match = correspondence.matched.find((pair) =>
    fromSide === "A" ? pair.aVoiceId === voiceId : pair.bVoiceId === voiceId,
  );
  if (!match) {
    return null;
  }
  return toSide === "A" ? match.aVoiceId : match.bVoiceId;
}

function parseMaxVoiceCount(input: string): number | undefined {
  const parsed = Number.parseInt(input, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

const RANGE_BLOCKS_VOICE_LANES_HINT_ID = "range-blocks-voice-lanes-hint";
const VOICE_LANES_BLOCK_RANGE_HINT_ID = "voice-lanes-block-range-hint";
const RANGE_BLOCKS_VOICE_LANES_MESSAGE = "Exit Range markers before switching to Voice lanes.";
const VOICE_LANES_BLOCK_RANGE_MESSAGE = "Switch to Piano roll before enabling Range markers.";

function fileNameFromPath(path: string): string {
  const pathSegments = path.split(/[\\/]/);
  return pathSegments[pathSegments.length - 1] || path;
}

export default function App() {
  const [status, setStatus] = useState("Checking backend...");
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isReassigning, setIsReassigning] = useState(false);
  const [error, setError] = useState<AppCommandError | null>(null);
  const [exportError, setExportError] = useState<AppCommandError | null>(null);
  const [reassignError, setReassignError] = useState<AppCommandError | null>(null);
  const [exportResult, setExportResult] = useState<ExportVerificationState | null>(null);
  const [selectedNoteIds, setSelectedNoteIds] = useState<ReadonlySet<string>>(new Set());
  const [skippedReviewNoteIds, setSkippedReviewNoteIds] = useState<ReadonlySet<string>>(new Set());
  const [activeVoiceId, setActiveVoiceId] = useState<string | null>(null);
  const [soloVoiceId, setSoloVoiceId] = useState<string | null>(null);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>("select");
  const [paintTool, setPaintTool] = useState<PaintTool>("brush");
  const [brushRadius, setBrushRadius] = useState(DEFAULT_BRUSH_RADIUS);
  const [wandReach, setWandReach] = useState(DEFAULT_WAND_REACH);
  const [isAuditionEnabled, setIsAuditionEnabled] = useState(true);
  const [isConfidenceHeatOn, setIsConfidenceHeatOn] = useState(false);
  const [showArpeggioFigures, setShowArpeggioFigures] = useState(false);
  const [showVoiceThreads, setShowVoiceThreads] = useState(false);
  const [paintMask, setPaintMask] = useState<PaintMask>(DEFAULT_PAINT_MASK);
  const [assignmentRules, setAssignmentRules] = useState<AssignmentRule[]>([]);
  const [selectionLadderLevel, setSelectionLadderLevel] = useState<string | null>(null);
  const nextRuleId = useRef(1);
  // The ladder's undo stack. Only valid while the selection is still the
  // one the last expand produced; any other change to the selection makes
  // it stale and it is rebuilt from scratch.
  const selectionLadderRef = useRef<{ history: Set<string>[]; produced: Set<string> } | null>(null);
  // The second opinion keeps only the *alternative run's* assignment, never
  // a computed diff: the map itself is derived below, so accepting a
  // proposal re-derives it and that note drops out of the queue on its own.
  const [secondOpinion, setSecondOpinion] = useState<{
    strategy: SeparationStrategy;
    assignmentMode: AssignmentMode;
    side: DisagreementSide;
  } | null>(null);
  const [secondOpinionStrategy, setSecondOpinionStrategy] =
    useState<SeparationStrategy>("REGISTER_PRIORITY");
  const [secondOpinionMode, setSecondOpinionMode] = useState<AssignmentMode>("GLOBAL");
  const [isSecondOpinionRunning, setIsSecondOpinionRunning] = useState(false);
  const [secondOpinionError, setSecondOpinionError] = useState<string | null>(null);
  const [currentDisagreementNoteId, setCurrentDisagreementNoteId] = useState<string | null>(null);
  const [scopedResolveOutcome, setScopedResolveOutcome] = useState<ScopedResolveOutcome | null>(
    null,
  );
  const [noteRepairGrid, setNoteRepairGrid] = useState<NoteRepairGrid>(DEFAULT_NOTE_REPAIR_GRID);
  const [repairTool, setRepairTool] = useState<RepairTool>("edit");
  /** In-progress inspector text; `null` means "show the selection's value". */
  const [velocityDraft, setVelocityDraft] = useState<string | null>(null);
  const [pianoRollViewMode, setPianoRollViewMode] = useState<PianoRollViewMode>("piano");
  const currentViewCapabilities = resolveViewCapabilities(pianoRollViewMode);
  const [pitchMarkers, setPitchMarkers] = useState<PitchMarker[]>([]);
  const [maxVoiceCountInput, setMaxVoiceCountInput] = useState("");
  const [separationStrategy, setSeparationStrategy] = useState<SeparationStrategy>("BALANCED");
  const [assignmentMode, setAssignmentMode] = useState<AssignmentMode>("GREEDY");
  const [isDragOver, setIsDragOver] = useState(false);
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [instrument, setInstrument] = useState<Instrument>("chiptune");
  const [playbackScopeMode, setPlaybackScopeMode] = useState<PlaybackScopeMode>("all");
  const [mutedVoiceIds, setMutedVoiceIds] = useState<ReadonlySet<string>>(new Set());
  /** Per-voice 0..1 gain; a voice with no entry plays at unity. */
  const [voiceLevels, setVoiceLevels] = useState<ReadonlyMap<string, number>>(new Map());
  const [loopRegion, setLoopRegion] = useState<LoopRegion | null>(null);
  const [isLoopEnabled, setIsLoopEnabled] = useState(false);
  const passageLoop = useMemo<PassageLoop>(
    () => ({ region: loopRegion, enabled: isLoopEnabled && loopRegion !== null }),
    [loopRegion, isLoopEnabled],
  );
  const changePassageLoop = useCallback((loop: PassageLoop) => {
    setLoopRegion(loop.region);
    setIsLoopEnabled(loop.enabled && loop.region !== null);
  }, []);
  const [extractionWorkspace, setExtractionWorkspace] = useState<ExtractionWorkspaceSettings>(
    DEFAULT_EXTRACTION_WORKSPACE,
  );
  const changeExtractionWorkspace = useCallback(
    (change: Partial<ExtractionWorkspaceSettings>) =>
      setExtractionWorkspace((current) => ({ ...current, ...change })),
    [],
  );
  /** Remounts the workspace, and so its selection and zoom, for another file. */
  const [extractionWorkspaceKey, setExtractionWorkspaceKey] = useState(0);
  const extractionViewportRef = useRef<ReconstructionViewport | null>(null);
  const extractionCommandRef = useRef<
    ((command: ExtractionCommandId, fromKey: boolean) => void) | null
  >(null);
  const extractionSelectionRef = useRef<ExtractionSelectionHandle | null>(null);
  const [namedSnapshots, setNamedSnapshots] = useState<NamedSnapshot[]>([]);
  const [snapshotNameDraft, setSnapshotNameDraft] = useState("");
  const [diffTargetId, setDiffTargetId] = useState("");
  const [showChangedNotes, setShowChangedNotes] = useState(false);
  const [onlyChangedNotes, setOnlyChangedNotes] = useState(false);
  const [compareState, setCompareState] = useState<ComparisonWorkspace | null>(null);
  const [pendingCompareExit, setPendingCompareExit] = useState(false);
  // Which side the transport monitors. `null` follows the active side; a split
  // "Monitor A/B" control pins it so you can audition one side while editing the
  // other.
  const [monitorOverride, setMonitorOverride] = useState<"A" | "B" | null>(null);
  // Split panes share one time viewport so they stay aligned in musical time.
  // Vertical navigation is independent by default. Piano mode can share pitch
  // directly; lane mode links semantic voice anchors while retaining two
  // independent pixel windows.
  const [splitTimeViewport, setSplitTimeViewport] = useState<ViewportWindow>(defaultViewportWindow);
  const [splitPitchViewport, setSplitPitchViewport] = useState<PitchViewportWindow>(
    defaultPitchViewportWindow,
  );
  const [splitLaneViewports, setSplitLaneViewports] = useState(defaultSplitLaneViewports);
  const [linkVerticalNavigation, setLinkVerticalNavigation] = useState(false);
  const [linkedLaneReveal, setLinkedLaneReveal] = useState<SplitLinkedLaneReveal | null>(null);
  const [laneLinkStatus, setLaneLinkStatus] = useState<string | null>(null);
  const linkedLaneRequestSequence = useRef(0);
  const referenceKeyboardLockRef = useRef(false);
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  // --- Session persistence ---
  const [sessionPath, setSessionPath] = useState<string | null>(null);
  const [savedMarker, setSavedMarker] = useState<SessionMarker | null>(null);
  const [sessionError, setSessionError] = useState<AppCommandError | null>(null);
  const [sessionStatus, setSessionStatus] = useState<string | null>(null);
  const [isSavingSession, setIsSavingSession] = useState(false);
  const [isOpeningSession, setIsOpeningSession] = useState(false);
  const [recentSessions, setRecentSessions] = useState<readonly RecentSession[]>([]);
  const [isRecoveryBusy, setIsRecoveryBusy] = useState(false);

  // Tracks whether a control was focused by the pointer or the keyboard, which
  // decides who owns Space (see keyboard/focusPolicy.ts).
  useEffect(() => installFocusPolicy(), []);

  useEffect(() => {
    if (pianoRollViewMode !== "voice-lanes") {
      setLinkedLaneReveal(null);
      setLaneLinkStatus(null);
    }
  }, [pianoRollViewMode]);

  const {
    branch: editorBranch,
    document: editorDocument,
    activeSide: editorActiveSide,
    branchA: editorBranchA,
    branchB: editorBranchB,
    correspondence: editorVoiceCorrespondence,
    dispatch: dispatchEditorCommand,
    undo: undoEditorBranch,
    redo: redoEditorBranch,
    reset: resetEditorBranch,
    restore: restoreEditorBranches,
    forkB: forkEditorSideB,
    discardB: discardEditorSideB,
    setActiveSide: setEditorActiveSide,
    currentRevision: currentEditorRevision,
  } = useComparisonEditor();
  const rerunRequestSequence = useRef(0);
  const latestRerunRequestId = useRef(0);
  const { project, noteEdits, voiceOverrides, voiceOrder, voiceLabels, rangeAssignedNoteIds } =
    editorDocument;
  const history = editorBranch.history;
  const undoMeta = nextUndoMeta(history);
  const redoMeta = nextRedoMeta(history);
  const undoTitle = undoMeta ? `Undo: ${undoMeta.label} (Ctrl+Z)` : "Nothing to undo (Ctrl+Z)";
  const redoTitle = redoMeta
    ? `Redo: ${redoMeta.label} (Ctrl+Shift+Z)`
    : "Nothing to redo (Ctrl+Shift+Z)";
  const currentExportTarget = {
    branchId: editorBranch.branchId,
    documentId: editorDocument.documentId,
    revision: editorDocument.revision,
  };
  const visibleExportResult = retainExportVerificationForTarget(exportResult, currentExportTarget);
  const exportVerificationPresentation = visibleExportResult
    ? presentExportVerification(visibleExportResult.report)
    : null;
  useEffect(() => {
    setExportResult((current) => retainExportVerificationForTarget(current, currentExportTarget));
  }, [currentExportTarget.branchId, currentExportTarget.documentId, currentExportTarget.revision]);
  const displayedProject = useMemo(
    () => materializeEditorProject({ project, noteEdits, voiceOverrides, voiceOrder, voiceLabels }),
    [project, noteEdits, voiceOverrides, voiceOrder, voiceLabels],
  );
  // A comparison edits two documents side by side; extraction works on one.
  const isExtractionOpen =
    extractionWorkspace.isOpen && displayedProject !== null && compareState === null;
  const dispatchExtraction = useCallback(
    (command: ExtractionCommand, meta: HistoryEntryMeta) => {
      dispatchEditorCommand({ kind: "extraction", command }, meta);
      setExportResult(null);
    },
    [dispatchEditorCommand],
  );
  const dispatchReconstructionNotes = useCallback(
    (command: EditorCommand, meta: HistoryEntryMeta) => {
      dispatchEditorCommand(command, meta);
      setExportResult(null);
    },
    [dispatchEditorCommand],
  );
  const [analysisLabOpen, setAnalysisLabOpen] = useState(false);
  const analysisLab = useAnalysisLab(
    displayedProject,
    editorBranch.branchId + ":" + editorDocument.documentId,
    analysisLabOpen,
  );
  const crossImportTarget = useMemo(
    () =>
      displayedProject
        ? {
            branchId: editorBranch.branchId,
            documentId: editorDocument.documentId,
            revision: editorDocument.revision,
            project: displayedProject,
          }
        : null,
    [displayedProject, editorBranch.branchId, editorDocument.documentId, editorDocument.revision],
  );
  const crossImportComparison = useCrossImportComparison(crossImportTarget);
  const crossImportState = crossImportComparison.state;
  const externalReferencePath =
    crossImportState.reference?.sourcePath ??
    (crossImportState.status === "idle" ? null : crossImportState.request.referencePath);
  const externalReferenceName = externalReferencePath
    ? fileNameFromPath(externalReferencePath)
    : null;
  const isExternalComparisonOpen = compareState?.kind === "externalReference";
  const isExternalComparisonLoading = crossImportState.status === "loading";
  const externalComparisonDiff =
    crossImportState.status === "ready" && crossImportState.diff.comparable
      ? crossImportState.diff
      : null;
  const canShowExternalDiff = externalComparisonDiff !== null;
  const externalReferenceProjection = crossImportState.reference
    ? {
        reference: crossImportState.reference,
        diff: externalComparisonDiff,
      }
    : null;

  useEffect(() => {
    if (crossImportState.status !== "ready") {
      return;
    }

    setCompareState((current) => {
      if (current?.kind === "editableSnapshot") {
        return current;
      }
      if (
        current?.kind === "externalReference" &&
        current.referenceDocumentId === crossImportState.reference.documentId
      ) {
        return current;
      }
      return createExternalReferenceWorkspace(crossImportState.reference.documentId, {
        branchId: crossImportState.request.branchId,
        documentId: crossImportState.request.documentId,
        revision: crossImportState.request.revision,
      });
    });
    setMonitorOverride(null);
    setPendingCompareExit(false);
  }, [crossImportState]);

  useEffect(() => {
    if (compareState?.kind !== "externalReference") {
      referenceKeyboardLockRef.current = false;
      return;
    }
    if (crossImportState.status !== "ready" && compareState.viewing === "diff") {
      setCompareState((current) =>
        current?.kind === "externalReference" ? { ...current, viewing: "current" } : current,
      );
    }
  }, [compareState, crossImportState.status]);
  useEffect(() => {
    const liveNoteIds = new Set(displayedProject?.notes.map((note) => note.id) ?? []);
    const liveVoiceIds = new Set(displayedProject?.voices.map((voice) => voice.id) ?? []);
    setSelectedNoteIds((current) => pruneLiveNoteIds(current, liveNoteIds));
    setSkippedReviewNoteIds((current) => pruneLiveNoteIds(current, liveNoteIds));
    setActiveVoiceId((current) => pruneLiveVoiceId(current, liveVoiceIds));
    setSoloVoiceId((current) => pruneLiveVoiceId(current, liveVoiceIds));
  }, [displayedProject]);
  // A half-typed velocity belongs to the selection it was typed for.
  useEffect(() => {
    setVelocityDraft(null);
  }, [selectedNoteIds, interactionMode]);
  const noteRepairStepTicks = displayedProject
    ? noteRepairGridStepTicks(displayedProject.ppq, noteRepairGrid)
    : 1;
  const selectedNotes = useMemo(
    () => displayedProject?.notes.filter((note) => selectedNoteIds.has(note.id)) ?? [],
    [displayedProject, selectedNoteIds],
  );
  const selectedNote = selectedNotes.length === 1 ? selectedNotes[0] : null;
  // One exact velocity for the whole selection, or null when they differ —
  // an inspector that showed one note's value would mislead on a bulk edit.
  const selectionVelocity =
    selectedNotes.length > 0 &&
    selectedNotes.every((note) => note.velocity === selectedNotes[0].velocity)
      ? selectedNotes[0].velocity
      : null;
  const velocityFieldValue =
    velocityDraft ?? (selectionVelocity === null ? "" : String(selectionVelocity));
  const flaggedNotes = useMemo(
    () => buildFlaggedNoteQueue(displayedProject?.notes ?? []),
    [displayedProject],
  );
  const currentFlaggedNote = useMemo(
    () => findCurrentFlaggedNote(flaggedNotes, selectedNoteIds),
    [flaggedNotes, selectedNoteIds],
  );
  const reviewProgress = useMemo(
    () => buildReviewProgress(flaggedNotes, voiceOverrides, skippedReviewNoteIds),
    [flaggedNotes, voiceOverrides, skippedReviewNoteIds],
  );
  const voiceRangeRules = useMemo(
    () => buildDefaultVoiceRangeRules(displayedProject?.voices.map((voice) => voice.id) ?? []),
    [displayedProject],
  );
  const voiceDiagnostics = useMemo(
    () => (displayedProject ? analyzeVoiceDiagnostics(displayedProject) : []),
    [displayedProject],
  );
  const voiceConflicts = useMemo(
    () => (displayedProject ? findVoiceConflicts(displayedProject.notes) : []),
    [displayedProject],
  );
  const pianoRollConflictNoteIds = useMemo(() => conflictNoteIds(voiceConflicts), [voiceConflicts]);
  const sortedVoiceDiagnostics = useMemo(
    () => sortVoiceDiagnosticsForDisplay(voiceDiagnostics),
    [voiceDiagnostics],
  );
  const voiceSplitPreviews = useMemo(() => {
    const previews = new Map<
      string,
      {
        channelRepair: ReturnType<typeof buildSplitVoiceByChannelRepair>;
        pitchRepair: ReturnType<typeof buildSplitVoiceByPitchRepair>;
      }
    >();
    if (!displayedProject) {
      return previews;
    }

    for (const diagnostic of voiceDiagnostics) {
      previews.set(diagnostic.voiceId, {
        channelRepair: buildSplitVoiceByChannelRepair(
          displayedProject.notes,
          voiceOrder,
          diagnostic.voiceId,
        ),
        pitchRepair: diagnostic.suspicious
          ? buildSplitVoiceByPitchRepair(displayedProject.notes, voiceOrder, diagnostic.voiceId)
          : null,
      });
    }
    return previews;
  }, [displayedProject, voiceDiagnostics, voiceOrder]);
  const flaggedNoteIdsByVoice = useMemo(() => {
    const noteIdsByVoice = new Map<string, string[]>();
    if (!displayedProject) {
      return noteIdsByVoice;
    }

    for (const diagnostic of voiceDiagnostics) {
      noteIdsByVoice.set(
        diagnostic.voiceId,
        flaggedNoteIdsForVoice(displayedProject.notes, diagnostic.voiceId),
      );
    }
    return noteIdsByVoice;
  }, [displayedProject, voiceDiagnostics]);
  const channelSplitVoiceIds = sortedVoiceDiagnostics
    .filter((diagnostic) => voiceSplitPreviews.get(diagnostic.voiceId)?.channelRepair)
    .map((diagnostic) => diagnostic.voiceId);
  const pitchSplitVoiceIds = sortedVoiceDiagnostics
    .filter((diagnostic) => voiceSplitPreviews.get(diagnostic.voiceId)?.pitchRepair)
    .map((diagnostic) => diagnostic.voiceId);
  const suspiciousVoiceCount = voiceDiagnostics.filter(
    (diagnostic) => diagnostic.suspicious,
  ).length;
  const selectedMaxVoiceCount = parseMaxVoiceCount(maxVoiceCountInput);
  const separationRecommendation = displayedProject
    ? recommendSeparationAction(displayedProject, voiceDiagnostics, selectedMaxVoiceCount)
    : null;
  const importSnapshot = namedSnapshots.find((entry) => entry.source === "import");
  const mostRecentSnapshot =
    namedSnapshots.length > 0 ? namedSnapshots[namedSnapshots.length - 1] : undefined;
  const diffTarget = namedSnapshots.find((entry) => entry.id === diffTargetId) ?? null;
  // The diff's reference ("before") side. While a comparison is open it is the
  // live B branch -- so editing B is reflected in the diff -- rather than the
  // frozen snapshot B was forked from. Outside a comparison it is the selected
  // diff-target snapshot. Both expose the same materializable/provenance shape.
  const diffReference = useMemo(() => {
    if (compareState && editorBranchB) {
      return {
        state: editorBranchB.present,
        assignmentProvenance: editorBranchB.present.assignmentProvenance,
      };
    }
    if (diffTarget) {
      return { state: diffTarget.state, assignmentProvenance: diffTarget.assignmentProvenance };
    }
    return null;
  }, [compareState, editorBranchB, diffTarget]);
  const assignmentMetricTargetProject = useMemo(
    () =>
      compareState && editorBranchB
        ? materializeEditorProject(editorBranchB.present)
        : materializeSnapshotProject(diffTarget),
    [compareState, editorBranchB, diffTarget],
  );
  const assignmentMetric = useAssignmentMetricComparison(
    assignmentMetricTargetProject,
    displayedProject,
  );
  // Diffs the reference ("before") side against the live current state
  // ("after"), never a raw project or override map alone (C6) -- toDiffSide
  // reconstructs the same displayed composition App.tsx itself renders.
  const assignmentDiffResult = useMemo(() => {
    if (!diffReference) {
      return null;
    }
    const targetSide = toDiffSide(diffReference.state, diffReference.assignmentProvenance);
    const currentSide = toDiffSide(
      { project, noteEdits, voiceOverrides, voiceOrder, voiceLabels },
      editorDocument.assignmentProvenance,
    );
    if (!targetSide || !currentSide) {
      return null;
    }
    return diffAssignments(targetSide, currentSide);
  }, [diffReference, project, noteEdits, voiceOverrides, voiceOrder, voiceLabels, editorDocument]);
  const noteContentDiffResult = useMemo(() => {
    if (!diffReference) {
      return null;
    }
    const targetSide = toDiffSide(diffReference.state, diffReference.assignmentProvenance);
    const currentSide = toDiffSide(
      { project, noteEdits, voiceOverrides, voiceOrder, voiceLabels },
      editorDocument.assignmentProvenance,
    );
    return targetSide && currentSide ? diffNoteContent(targetSide.notes, currentSide.notes) : null;
  }, [diffReference, project, noteEdits, voiceOverrides, voiceOrder, voiceLabels, editorDocument]);
  const exportReadinessSummary = useMemo(
    () =>
      buildExportReadinessSummary({
        project: displayedProject,
        reviewProgress,
        baselineDiff:
          assignmentDiffResult && assignmentDiffResult.comparable ? assignmentDiffResult : null,
        lockedNoteIds: new Set(Object.keys(voiceOverrides)),
        hasCurrentVerification: visibleExportResult !== null,
      }),
    [displayedProject, reviewProgress, assignmentDiffResult, voiceOverrides, visibleExportResult],
  );
  const smartFixSuggestions = useMemo(
    () =>
      displayedProject
        ? buildSmartFixSuggestions({
            notes: displayedProject.notes,
            voices: displayedProject.voices,
            lockedNoteIds: new Set(Object.keys(voiceOverrides)),
          })
        : [],
    [displayedProject, voiceOverrides],
  );
  /** Manual corrections, as the paint mask's `protectLocked` rail reads them. */
  const lockedNoteIdsForPaint = useMemo(
    () => new Set(Object.keys(voiceOverrides)),
    [voiceOverrides],
  );

  const scopedResolvePlan = useMemo(
    () =>
      buildScopedResolvePlan({
        notes: displayedProject?.notes ?? [],
        selectedNoteIds,
        lockedNoteIds: new Set(Object.keys(voiceOverrides)),
      }),
    [displayedProject, selectedNoteIds, voiceOverrides],
  );

  // Only ever computed for a single selected note, so the O(notes x voices)
  // scan stays trivial — it is an inspector detail, not a per-frame cost.
  const rankedVoiceEvidence = useMemo(
    () =>
      selectedNote && displayedProject
        ? rankVoiceEvidence(buildVoiceEvidence(selectedNote, displayedProject))
        : [],
    [selectedNote, displayedProject],
  );

  const barGrid = useMemo(
    () =>
      displayedProject
        ? buildBarGrid({
            ppq: displayedProject.ppq,
            timeSignatures: displayedProject.timeSignatures,
            durationTicks: displayedProject.durationTicks,
          })
        : [],
    [displayedProject],
  );

  // Grouped on note content only, never on voice — two copies of a figure
  // must stay a repeat after one of them has been corrected, or the offer
  // to propagate would vanish exactly when it became useful.
  const repeatGroups = useMemo(
    () => (displayedProject ? detectRepeatGroups(displayedProject.notes, barGrid) : []),
    [displayedProject, barGrid],
  );
  const repeatSiteIndex = useMemo(() => buildRepeatSiteIndex(repeatGroups), [repeatGroups]);

  // The ladder needs the same arpeggio index the roll uses, but App does
  // not otherwise compute one -- PianoRoll derives its own internally.
  const arpeggioByNoteIdForLadder = useMemo(
    () =>
      displayedProject
        ? buildArpeggioNoteIndex(
            detectArpeggioFigures(displayedProject.notes, { ppq: displayedProject.ppq }),
          )
        : new Map(),
    [displayedProject],
  );

  // The level caption belongs to the ladder, not to the selection. Any
  // selection the ladder did not produce — a click, a marquee, a smart
  // action — drops it, so the caption can never describe something the
  // user has since replaced.
  useEffect(() => {
    const ladder = selectionLadderRef.current;
    if (!ladder || !sameSelection(ladder.produced, selectedNoteIds)) {
      setSelectionLadderLevel(null);
    }
  }, [selectedNoteIds]);

  const ruleEvaluation = useMemo(
    () => evaluateAssignmentRules(displayedProject?.notes ?? [], assignmentRules, barGrid),
    [displayedProject, assignmentRules, barGrid],
  );

  const repeatPropagation = useMemo(() => {
    if (!displayedProject || selectedNoteIds.size === 0) {
      return null;
    }
    return buildRepeatPropagation({
      sourceNoteIds: [...selectedNoteIds],
      assignments: new Map(displayedProject.notes.map((note) => [note.id, note.voiceId])),
      siteIndex: repeatSiteIndex,
      lockedNoteIds: new Set(Object.keys(voiceOverrides)),
    });
  }, [displayedProject, selectedNoteIds, repeatSiteIndex, voiceOverrides]);

  /**
   * Derived, never stored. Accepting a proposal edits `displayedProject`,
   * which re-derives this, which drops that note out of the queue — so the
   * count falls as the work gets done without any invalidation bookkeeping.
   * It also means the map cannot go quietly stale after an unrelated edit.
   */
  const disagreementMap = useMemo(
    () =>
      displayedProject && secondOpinion
        ? buildDisagreementMap(
            displayedProject.notes,
            {
              voiceIds: displayedProject.voices.map((voice) => voice.id),
              assignments: new Map(displayedProject.notes.map((note) => [note.id, note.voiceId])),
            },
            secondOpinion.side,
            { lockedNoteIds: new Set(Object.keys(voiceOverrides)) },
          )
        : null,
    [displayedProject, secondOpinion, voiceOverrides],
  );
  const currentDisagreement =
    disagreementMap?.disagreements.find((entry) => entry.noteId === currentDisagreementNoteId) ??
    null;
  // The reference ("before") side's own materialized assignments -- its
  // noteId -> voiceId map, reused directly as the changed-note overlay's
  // "previous voice" lookup rather than recomputing it from the diff result.
  const changedNotePreviousVoiceId = useMemo(() => {
    if (!diffReference) {
      return new Map<string, string>();
    }
    const targetSide = toDiffSide(diffReference.state, diffReference.assignmentProvenance);
    return targetSide?.assignments ?? new Map<string, string>();
  }, [diffReference]);
  const isDiffPreview = compareState?.viewing === "diff";
  const pianoRollChangedNoteIdsFromSnapshot = useMemo(() => {
    if (
      (!showChangedNotes && !isDiffPreview) ||
      !assignmentDiffResult ||
      !assignmentDiffResult.comparable
    ) {
      return new Set<string>();
    }
    return new Set(assignmentDiffResult.changedNoteIds);
  }, [showChangedNotes, isDiffPreview, assignmentDiffResult]);
  const canShowChangedNotes =
    assignmentDiffResult !== null &&
    assignmentDiffResult.comparable &&
    assignmentDiffResult.changedNoteIds.length > 0;
  const pianoRollOnlyChangedNotesFromSnapshot =
    showChangedNotes && onlyChangedNotes && pianoRollChangedNoteIdsFromSnapshot.size > 0;
  const isCompareReadOnly = isEditingDisabledForComparison(compareState, editorActiveSide);
  // Side B is "dirty" once it has been edited past its fork; its history is
  // empty at fork and gains an entry per committed edit (undoing back to the
  // fork empties it again).
  const isSideBDirty = editorBranchB !== null && editorBranchB.history.past.length > 0;
  // The one workspace projection (M11): it decides what renders, what edits,
  // and how each side's voices map to presentation. In single layout it yields
  // one visible side; in split it yields both, with correspondence-derived
  // presentation keys so a matched B voice takes its A partner's color.
  const comparisonProjection = useMemo(
    () =>
      resolveComparisonProjection(
        {
          activeSide: editorActiveSide,
          A: editorBranchA,
          B: editorBranchB,
          correspondence: editorVoiceCorrespondence,
        },
        compareState,
        externalReferenceProjection,
      ),
    [
      editorActiveSide,
      editorBranchA,
      editorBranchB,
      editorVoiceCorrespondence,
      compareState,
      externalReferenceProjection,
    ],
  );
  const displayedPresentationKeyByVoiceId =
    editorActiveSide === "B" && comparisonProjection.sideB
      ? comparisonProjection.sideB.presentationKeyByVoiceId
      : comparisonProjection.sideA.presentationKeyByVoiceId;
  const isSplitLayout = comparisonProjection.visibleSides.length === 2;
  const verticalNavigationAxisLabel = pianoRollViewMode === "voice-lanes" ? "Lanes" : "Pitch";
  const verticalNavigationTitle =
    pianoRollViewMode === "voice-lanes"
      ? "Reveal matched voice lanes in the other pane; unmatched lanes stay independent"
      : "Scroll and zoom both panes' pitch axis together";
  // Outside split view, playback always follows the active/rendered side. In
  // split, an explicit override can pin either side while the other is edited.
  const monitoredSide: CompareSide =
    isSplitLayout && monitorOverride ? monitorOverride : editorActiveSide;
  const monitoredProjection =
    monitoredSide === "B" && comparisonProjection.sideB
      ? comparisonProjection.sideB
      : comparisonProjection.sideA;
  const monitoredProject = monitoredProjection.project;
  // The canvas always renders the active side's own materialized document:
  // switching the A/B toggle switches the active branch, so `displayedProject`
  // already is the viewed side.
  const singleComparisonPane = singleLayoutSide(comparisonProjection);
  const singlePaneOverlay =
    compareState?.kind === "externalReference"
      ? resolveCrossImportPaneOverlay(externalComparisonDiff, {
          side: singleComparisonPane.kind === "reference" ? "reference" : "editable",
          documentId: singleComparisonPane.document.documentId,
        })
      : null;
  const pianoRollProject = singleComparisonPane.project;
  const pianoRollSoloVoiceId = singleComparisonPane.kind === "reference" ? null : soloVoiceId;
  const pianoRollChangedNoteIds =
    singlePaneOverlay?.changedNoteIds ?? pianoRollChangedNoteIdsFromSnapshot;
  const pianoRollPreviousVoiceId = singlePaneOverlay?.previousVoiceId ?? changedNotePreviousVoiceId;
  const pianoRollOnlyChangedNotes =
    singlePaneOverlay === null ? pianoRollOnlyChangedNotesFromSnapshot : false;
  const flaggedNoteIdSet = useMemo(
    () => new Set(flaggedNotes.map((note) => note.id)),
    [flaggedNotes],
  );
  const currentFlaggedNoteId =
    selectedNote && flaggedNoteIdSet.has(selectedNote.id) ? selectedNote.id : null;
  const playbackChangedNoteIds = useMemo(() => {
    if (!assignmentDiffResult || !assignmentDiffResult.comparable) {
      return new Set<string>();
    }
    return new Set(assignmentDiffResult.changedNoteIds);
  }, [assignmentDiffResult]);
  const canUseChangedPlaybackScope = playbackChangedNoteIds.size > 0;
  const canUseVoicePlaybackScope = activeVoiceId !== null;
  const canUseFlaggedPlaybackScope = currentFlaggedNoteId !== null;
  const playbackScope = useMemo<PlaybackScope>(() => {
    switch (playbackScopeMode) {
      case "selected":
        return { type: "selected", noteIds: selectedNoteIds };
      case "voice":
        return { type: "voice", voiceId: activeVoiceId };
      case "changed":
        return { type: "changed", noteIds: playbackChangedNoteIds };
      case "flagged":
        return {
          type: "around-note",
          noteId: currentFlaggedNoteId,
          beforeTicks: FLAGGED_PLAYBACK_WINDOW_TICKS,
          afterTicks: FLAGGED_PLAYBACK_WINDOW_TICKS,
        };
      case "all":
      default:
        return { type: "all" };
    }
  }, [
    playbackScopeMode,
    selectedNoteIds,
    activeVoiceId,
    playbackChangedNoteIds,
    currentFlaggedNoteId,
  ]);
  // Mute and level are authored against the edited side's voice ids, so
  // monitoring the other side has to carry them across the fork correspondence.
  // Anything that cannot be carried is reported rather than dropped in silence
  // -- an unapplied mute is exactly what makes the two sides sound
  // inexplicably different.
  const projectedVoiceMix = useMemo(
    () =>
      projectVoiceMixAcrossSides(
        { mutedVoiceIds, levelByVoiceId: voiceLevels },
        editorActiveSide,
        monitoredSide,
        comparisonProjection.correspondence,
        displayedProject?.voices.map((voice) => voice.id) ?? [],
      ),
    [
      mutedVoiceIds,
      voiceLevels,
      editorActiveSide,
      monitoredSide,
      comparisonProjection.correspondence,
      displayedProject,
    ],
  );
  // Solo keeps the strict 1:1 `matched` mapping it always had: it is an
  // exclusive gesture, and following a split would sound a voice carrying
  // material the user did not ask to hear. Only mute and level use the richer
  // correspondence (see `voiceMixProjection`).
  const monitoredSoloVoiceId = mapVoiceIdAcrossSides(
    soloVoiceId,
    editorActiveSide,
    monitoredSide,
    comparisonProjection.correspondence,
  );
  const monitoredVoiceMix = useMemo<VoiceMix>(
    () => ({
      soloVoiceId: monitoredSoloVoiceId,
      mutedVoiceIds: projectedVoiceMix.mutedVoiceIds,
      levelByVoiceId: projectedVoiceMix.levelByVoiceId,
    }),
    [monitoredSoloVoiceId, projectedVoiceMix],
  );
  const activeLoopRegion = isLoopEnabled ? loopRegion : null;
  const monitoredPlaybackScope = useMemo<PlaybackScope>(() => {
    if (playbackScope.type !== "voice") {
      return playbackScope;
    }
    return {
      ...playbackScope,
      voiceId: mapVoiceIdAcrossSides(
        playbackScope.voiceId,
        editorActiveSide,
        monitoredSide,
        comparisonProjection.correspondence,
      ),
    };
  }, [playbackScope, editorActiveSide, monitoredSide, comparisonProjection.correspondence]);
  // Voices whose mute/level could not be carried to the monitored side. Named
  // rather than counted: "Bass" tells you what you are hearing that you did not
  // expect, where "1 voice" leaves you guessing.
  const unmappedMixVoiceLabels = useMemo(() => {
    if (monitoredSide === editorActiveSide || projectedVoiceMix.unmappedVoiceIds.length === 0) {
      return [];
    }
    const labelById = new Map(
      (displayedProject?.voices ?? []).map((voice) => [voice.id, voice.label]),
    );
    return projectedVoiceMix.unmappedVoiceIds.map((voiceId) => labelById.get(voiceId) ?? voiceId);
  }, [projectedVoiceMix, monitoredSide, editorActiveSide, displayedProject]);
  const monitorMappingMessage =
    monitoredSide !== editorActiveSide && soloVoiceId !== null && monitoredSoloVoiceId === null
      ? `Soloed voice has no match on ${monitoredSide}; playback will use all voices.`
      : unmappedMixVoiceLabels.length > 0
        ? `Mute/level for ${unmappedMixVoiceLabels.join(", ")} does not carry to ${monitoredSide}; ${monitoredSide} plays those voices as they are.`
        : monitoredSide !== editorActiveSide &&
            playbackScope.type === "voice" &&
            playbackScope.voiceId !== null &&
            monitoredPlaybackScope.type === "voice" &&
            monitoredPlaybackScope.voiceId === null
          ? `Current voice has no match on ${monitoredSide}.`
          : null;
  // Cross-side "matches voice X" / "new in preview" descriptions came from the
  // read-only B preview's voice matching. With B now a live editable branch,
  // rich correspondence-based labels move to the split-screen feature (M9/M10).
  const pianoRollVoiceDescriptions = useMemo(() => new Map<string, string>(), []);
  // The transport plays one source at a time (M12). `sourceId` carries the
  // monitored side + that branch's revision so edits to the other side do not
  // reschedule pinned audio, while monitor switches do.
  const playbackSource = useMemo<PlaybackSource | null>(() => {
    if (!monitoredProject) {
      return null;
    }
    return {
      sourceId: `${monitoredSide}:${monitoredProjection.revisionRef.revision}`,
      lineageId: monitoredProject.fileName,
      notes: monitoredProject.notes,
      ppq: monitoredProject.ppq,
      tempoChanges: monitoredProject.tempoChanges,
      durationTicks: monitoredProject.durationTicks,
      mix: monitoredVoiceMix,
      scope: monitoredPlaybackScope,
      presentationKeyByVoiceId:
        monitoredProjection.presentationKeyByVoiceId ?? EMPTY_PRESENTATION_KEYS,
      loop: activeLoopRegion,
    };
  }, [
    monitoredProject,
    monitoredSide,
    monitoredProjection,
    monitoredVoiceMix,
    monitoredPlaybackScope,
    activeLoopRegion,
  ]);
  const playback = usePlaybackEngine(playbackSource, instrument);
  // The workspace has a transport of its own. However it was opened (the button, a
  // session, a recovered one), this one must not play on where nothing can stop it.
  const stopEditorPlayback = playback.stop;
  useEffect(() => {
    if (isExtractionOpen) stopEditorPlayback();
  }, [isExtractionOpen, stopEditorPlayback]);
  const tempoMap = useMemo(
    () => buildTempoMap(playbackSource?.tempoChanges ?? [], playbackSource?.ppq ?? 480),
    [playbackSource?.tempoChanges, playbackSource?.ppq],
  );
  const playbackCurrentSeconds = tickToSeconds(tempoMap, playback.currentTick);
  const playbackDurationSeconds = tickToSeconds(tempoMap, playbackSource?.durationTicks ?? 0);

  useEffect(() => {
    if (playbackScopeMode === "changed" && !canUseChangedPlaybackScope) {
      setPlaybackScopeMode("all");
    } else if (playbackScopeMode === "voice" && !canUseVoicePlaybackScope) {
      setPlaybackScopeMode("all");
    } else if (playbackScopeMode === "flagged" && !canUseFlaggedPlaybackScope) {
      setPlaybackScopeMode("all");
    }
  }, [
    playbackScopeMode,
    canUseChangedPlaybackScope,
    canUseVoicePlaybackScope,
    canUseFlaggedPlaybackScope,
  ]);
  useEffect(() => {
    void getBackendStatus()
      .then((backendStatus) =>
        setStatus(`${backendStatus.application} backend ${backendStatus.status}`),
      )
      .catch((commandError: unknown) => setStatus(getErrorMessage(commandError)));
  }, []);

  // The permission gates the keyboard resolver applies, shared with the
  // cheatsheet and the palette so all three agree on what can run right now.
  const commandAvailabilityContext = useMemo<CommandAvailabilityContext>(
    () => ({
      hasProject: displayedProject !== null,
      activeSideEditable: !isCompareReadOnly,
      busy: isReassigning,
      comparisonOpen: compareState !== null,
      repairMode: interactionMode === "repair" && pianoRollViewMode === "piano",
      hasRepairSelection: selectedNoteIds.size > 0,
      extractionOpen: isExtractionOpen,
    }),
    [
      isExtractionOpen,
      displayedProject,
      isCompareReadOnly,
      isReassigning,
      compareState,
      interactionMode,
      pianoRollViewMode,
      selectedNoteIds,
    ],
  );

  /**
   * Lets the palette run a command without a key event. It is refreshed by the
   * same effect that registers the keydown listener, so a palette invocation
   * closes over exactly the state a keypress would have -- no more, no less.
   */
  const runKeyboardCommandRef = useRef<(command: KeyboardCommandId) => void>(() => {});

  useEffect(() => {
    // Command implementations. The registry (`resolveKeyboardCommand`) has
    // already applied the focus guard and the project/editable permission
    // gates; each case only re-checks the finer, command-specific applicability
    // (a flagged note exists, paint mode is active, a selection is present),
    // no-oping and skipping preventDefault when unmet -- as the handlers did
    // before the registry.
    function runKeyboardCommand(
      command: KeyboardCommandId,
      // A palette click has no key event to suppress, so only the ability to
      // cancel the default is required here.
      event: { preventDefault: () => void },
    ) {
      if (isExtractionCommand(command)) {
        event.preventDefault();
        extractionCommandRef.current?.(command, event instanceof KeyboardEvent);
        return;
      }
      switch (command) {
        case "toggleShortcutHelp":
          event.preventDefault();
          setIsShortcutHelpOpen((open) => !open);
          return;
        case "openCommandPalette":
          event.preventDefault();
          setIsCommandPaletteOpen(true);
          return;
        case "saveSession":
          event.preventDefault();
          void handleSaveSession();
          return;
        case "undo":
          event.preventDefault();
          handleUndo();
          return;
        case "redo":
          event.preventDefault();
          handleRedo();
          return;
        case "clearSelectionOrExitPaint":
          if (interactionMode === "paint") {
            setInteractionMode("select");
          } else {
            setSelectedNoteIds(new Set());
          }
          return;
        case "stepFlaggedForward":
        case "stepFlaggedBackward": {
          if (flaggedNotes.length === 0) {
            return;
          }
          event.preventDefault();
          const currentStartTick = selectedNote ? selectedNote.startTick : null;
          const nextId = findNextFlaggedNoteId(
            flaggedNotes,
            currentStartTick,
            command === "stepFlaggedBackward" ? -1 : 1,
          );
          if (nextId) {
            setSelectedNoteIds(new Set([nextId]));
          }
          return;
        }
        case "toolPencil":
        case "toolBrush":
        case "toolLasso":
        case "toolFollow":
        case "toolWand": {
          const tool: PaintTool =
            command === "toolPencil"
              ? "pencil"
              : command === "toolBrush"
                ? "brush"
                : command === "toolLasso"
                  ? "lasso"
                  : command === "toolFollow"
                    ? "follow"
                    : "wand";
          if (interactionMode === "paint" && paintTool === tool) {
            event.preventDefault();
            setInteractionMode("select");
            return;
          }
          if (!supportsPaintTool(currentViewCapabilities, tool)) {
            return;
          }
          event.preventDefault();
          setPaintTool(tool);
          setInteractionMode("paint");
          return;
        }
        case "brushSmaller":
        case "brushLarger": {
          if (
            interactionMode !== "paint" ||
            paintTool !== "brush" ||
            !supportsPaintTool(currentViewCapabilities, "brush")
          ) {
            return;
          }
          event.preventDefault();
          setBrushRadius((radius) => stepBrushRadius(radius, command === "brushLarger" ? 1 : -1));
          return;
        }
        case "toggleConfidenceHeat":
          event.preventDefault();
          setIsConfidenceHeatOn((current) => !current);
          return;
        case "toggleArpeggioFigures":
          event.preventDefault();
          setShowArpeggioFigures((current) => !current);
          return;
        case "expandSelection":
          event.preventDefault();
          handleExpandSelection();
          return;
        case "contractSelection":
          event.preventDefault();
          handleContractSelection();
          return;
        case "toggleVoiceThreads":
          event.preventDefault();
          setShowVoiceThreads((current) => !current);
          return;
        case "repairTransposeUp":
          event.preventDefault();
          handleNoteRepairAction("transposeUp");
          return;
        case "repairTransposeDown":
          event.preventDefault();
          handleNoteRepairAction("transposeDown");
          return;
        case "repairNudgeEarlier":
          event.preventDefault();
          handleNoteRepairAction("nudgeEarlier");
          return;
        case "repairNudgeLater":
          event.preventDefault();
          handleNoteRepairAction("nudgeLater");
          return;
        case "repairResizeEarlier":
          event.preventDefault();
          handleNoteRepairAction("resizeEarlier");
          return;
        case "repairResizeLater":
          event.preventDefault();
          handleNoteRepairAction("resizeLater");
          return;
        case "repairDelete":
          event.preventDefault();
          handleNoteRepairAction("delete");
          return;
        case "activateSideA":
        case "activateSideB": {
          event.preventDefault();
          const side = command === "activateSideA" ? "A" : "B";
          // In split both panes are on screen, so just move the active side; in
          // single view, switch which side the one canvas shows and edits.
          if (isSplitLayout) {
            handleActivateSide(side);
          } else {
            handleSetCompareViewing(side);
          }
          return;
        }
        default: {
          // assignVoice1-9
          const voiceNumber = Number(command.slice("assignVoice".length));
          if (!displayedProject) {
            return;
          }
          const targetVoiceId = voiceIdForNumber(displayedProject, voiceNumber);
          if (!targetVoiceId) {
            return;
          }
          event.preventDefault();
          if (interactionMode === "paint") {
            setActiveVoiceId(targetVoiceId);
            return;
          }
          if (selectedNoteIds.size === 0) {
            return;
          }
          dispatchEditorCommand({
            kind: "assignNotes",
            noteIds: Array.from(selectedNoteIds),
            voiceId: targetVoiceId,
          });
          setExportResult(null);
        }
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (referenceKeyboardLockRef.current) {
        return;
      }
      // The cheatsheet and palette own the keyboard while open; each closes
      // itself on Escape. Letting shortcuts through would fire edits at a
      // document the user cannot currently see.
      if (isShortcutHelpOpen || isCommandPaletteOpen) {
        return;
      }
      // A focused control keeps only the keys it needs (see focusPolicy.ts).
      // Space on a control the pointer left focused belongs to the application,
      // and the control's own Space action is cancelled so nothing runs twice.
      const ownership = keyOwnership(event);
      if (ownership.cancelNativeSpace) {
        claimSpace(event);
      }
      const command = resolveKeyboardCommand(event, {
        focusInEditableField: ownership.controlOwnsKey,
        ...commandAvailabilityContext,
        sculptingOpen:
          !enterPressesControl(event) && (extractionSelectionRef.current?.sculpting() ?? false),
      });
      if (command) {
        runKeyboardCommand(command, event);
      }
    }

    runKeyboardCommandRef.current = (command) =>
      runKeyboardCommand(command, { preventDefault: () => {} });
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    commandAvailabilityContext,
    displayedProject,
    selectedNoteIds,
    selectedNote,
    flaggedNotes,
    interactionMode,
    paintTool,
    history,
    voiceOverrides,
    voiceOrder,
    voiceLabels,
    isCompareReadOnly,
    isReassigning,
    compareState,
    isSplitLayout,
    isShortcutHelpOpen,
    isCommandPaletteOpen,
    dispatchEditorCommand,
    currentViewCapabilities,
  ]);

  const sessionPathRef = useRef(sessionPath);
  sessionPathRef.current = sessionPath;
  // The recording outlives a visit to the separation editor, so it is kept up here.
  const reference = useReferenceAudio({
    sessionPath: () => sessionPathRef.current,
    onError: (referenceError) => setError(toAppCommandError(referenceError)),
  });
  const referenceLoader = reference.loader;
  const referenceLink = reference.state.link;
  const handleDroppedRecordingRef = useRef<(name: string, path: Promise<string>) => void>(() => {});
  handleDroppedRecordingRef.current = (name, path) => {
    if (!displayedProject) {
      setError({
        code: "INVALID_INPUT",
        message: "Import the MIDI file first, then drop its recording.",
      });
      return;
    }
    // It is heard and seen in the reconstruction workspace.
    changeExtractionWorkspace({ isOpen: true });
    referenceLoader
      .receive(name, path)
      .catch((referenceError) => setError(toAppCommandError(referenceError)));
  };

  useEffect(() => {
    // The listener registration is itself async (it's real Tauri IPC), so
    // a cleanup that runs before it resolves (e.g. React StrictMode's
    // double-invoke in development, or this effect's own dependencies
    // changing again quickly) must still unlisten once it does resolve --
    // otherwise the earlier listener leaks and drops end up double-handled.
    let cancelled = false;
    let unlisten: (() => void) | undefined;

    listenForMidiFileDrop({
      onDragActive: setIsDragOver,
      onDrop: (path) => {
        if (isImporting || isExporting || isReassigning) {
          return;
        }
        void handleDroppedPath(path);
      },
      onDropSession: (path) => {
        if (isImporting || isExporting || isReassigning) {
          return;
        }
        void handleOpenSessionPath(path);
      },
      onDropAudio: (name, path) => {
        if (isImporting || isExporting || isReassigning) {
          return;
        }
        handleDroppedRecordingRef.current(name, path);
      },
      onError: (uploadError) => setError(toAppCommandError(uploadError)),
    }).then((unlistenFn) => {
      if (cancelled) {
        unlistenFn();
      } else {
        unlisten = unlistenFn;
      }
    });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [isImporting, isExporting, isReassigning]);

  // --- Session persistence -------------------------------------------------

  const sessionPreferences = useMemo<SessionPreferences>(
    () => ({
      separationStrategy,
      assignmentMode,
      maxVoiceCountInput,
      instrument,
      pitchMarkers,
      assignmentRules,
      diffTargetId,
      mutedVoiceIds: [...mutedVoiceIds],
      voiceLevels: Object.fromEntries(voiceLevels),
      loopRegion,
      loopEnabled: isLoopEnabled,
      extractionWorkspace,
    }),
    [
      separationStrategy,
      assignmentMode,
      maxVoiceCountInput,
      instrument,
      pitchMarkers,
      assignmentRules,
      diffTargetId,
      mutedVoiceIds,
      voiceLevels,
      loopRegion,
      isLoopEnabled,
      extractionWorkspace,
    ],
  );

  const currentSessionState = useMemo<SessionState>(
    () => ({
      branchA: editorBranchA,
      branchB: editorBranchB,
      activeSide: editorActiveSide,
      snapshots: namedSnapshots,
      preferences: sessionPreferences,
      referenceAudio: referenceLink,
    }),
    [
      editorBranchA,
      editorBranchB,
      editorActiveSide,
      namedSnapshots,
      sessionPreferences,
      referenceLink,
    ],
  );

  const currentMarker = useMemo(() => sessionMarker(currentSessionState), [currentSessionState]);
  const hasUnsavedChanges = isSessionDirty(savedMarker, currentMarker);
  const sessionLabel = formatSessionLabel(sessionPath, hasUnsavedChanges);

  // Read by the autosave interval, which must not re-subscribe on every edit.
  const sessionStateRef = useRef(currentSessionState);
  sessionStateRef.current = currentSessionState;
  // The close guard subscribes once, so it reads dirtiness through a ref.
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
  hasUnsavedChangesRef.current = hasUnsavedChanges;
  // Crash recovery: every editing session autosaves to its own slot in the app's
  // recovery folder, never to the musician's .cvsproj (useSessionRecovery.ts).
  const recovery = useSessionRecovery({
    isDirty: hasUnsavedChanges,
    encodeSession: () =>
      encodeSessionFile(sessionStateRef.current, undefined, sessionPathRef.current),
    sessionPath: () => sessionPathRef.current,
  });

  /**
   * Asks before an action that replaces the whole editor. Import and Open both
   * discard the current correction layer *and* clear the recovery file, so
   * without this the one action the session feature exists to protect against
   * -- losing an hour of hand-correction -- is a single misclick with no
   * recovery path left behind. Mirrors the window close guard.
   */
  async function confirmDiscardUnsavedWork(action: string): Promise<boolean> {
    if (!hasUnsavedChangesRef.current) {
      return true;
    }
    // Native: Tauri's warning dialog; browser mode: window.confirm. If no
    // prompt can be shown, this resolves false rather than discarding work.
    return confirmAction(
      `This session has unsaved changes. ${action} without saving? An autosaved copy stays restorable for a week.`,
      "Unsaved changes",
    );
  }

  function markSessionSaved(state: SessionState, path: string, savedAt: number) {
    setSavedMarker(sessionMarker(state));
    setSessionPath(path);
    setSessionStatus(
      `Saved ${fileNameFromPath(path)} at ${new Date(savedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}`,
    );
    recovery.markSaved();
    void listRecentSessions()
      .then(setRecentSessions)
      .catch(() => {
        // Listing is cosmetic; a failure here must not shadow a good save.
      });
  }

  /**
   * Restores a decoded session. Mirrors `applyImportedProject`, but replaces
   * both branches instead of resetting side A, so an open comparison survives
   * a save/reopen cycle.
   */
  function applyLoadedSession(session: LoadedSession, path: string | null, isRecovered: boolean) {
    restoreEditorBranches(session.branchA, session.branchB, session.activeSide);
    // Must precede any later snapshot creation, or a new snapshot re-issues an
    // id this session already restored.
    reserveSnapshotIds(session.snapshots);
    setNamedSnapshots([...session.snapshots]);
    setSeparationStrategy(session.preferences.separationStrategy);
    setAssignmentMode(session.preferences.assignmentMode);
    setMaxVoiceCountInput(session.preferences.maxVoiceCountInput);
    setInstrument(session.preferences.instrument);
    setPitchMarkers([...session.preferences.pitchMarkers]);
    setAssignmentRules([...session.preferences.assignmentRules]);
    // Rule ids are minted from a counter, so reopening a session has to
    // resume past the highest id it carries or a newly added rule would
    // collide with a restored one.
    nextRuleId.current =
      session.preferences.assignmentRules.reduce((highest, rule) => {
        const parsed = Number.parseInt(rule.id.replace("rule-", ""), 10);
        return Number.isFinite(parsed) ? Math.max(highest, parsed) : highest;
      }, 0) + 1;
    setDiffTargetId(session.preferences.diffTargetId);
    setMutedVoiceIds(new Set(session.preferences.mutedVoiceIds));
    setVoiceLevels(new Map(Object.entries(session.preferences.voiceLevels)));
    setLoopRegion(session.preferences.loopRegion);
    setIsLoopEnabled(session.preferences.loopEnabled && session.preferences.loopRegion !== null);
    setExtractionWorkspace(session.preferences.extractionWorkspace);
    setExtractionWorkspaceKey((key) => key + 1);

    setSelectedNoteIds(new Set());
    setSkippedReviewNoteIds(new Set());
    setActiveVoiceId(null);
    setSoloVoiceId(null);
    setMonitorOverride(null);
    setInteractionMode("select");
    setShowChangedNotes(false);
    setOnlyChangedNotes(false);
    setCompareState(null);
    setExportResult(null);
    setExportError(null);
    setError(null);
    setReassignError(null);
    setSessionError(null);
    crossImportComparison.reset();
    resetSplitNavigation();

    setSessionPath(path);
    void referenceLoader.open(session.referenceAudio ?? null, path);
    // Recovered work was, by definition, never written to its `.cvsproj`, so it
    // stays dirty until the user saves it -- restoring must not imply saved.
    setSavedMarker(isRecovered ? null : sessionMarker(session));
    // A restored slot is adopted by the caller; an opened file starts a new one.
    if (!isRecovered) {
      recovery.beginSession();
    }
  }

  function reportSessionOutcome(outcome: Awaited<ReturnType<typeof openSessionAt>>) {
    if (outcome.kind === "cancelled") {
      return;
    }
    if (outcome.kind === "rejected") {
      setSessionError(outcome.error);
      return;
    }
    applyLoadedSession(outcome.session, outcome.path, false);
    setSessionStatus(`Opened ${fileNameFromPath(outcome.path)}`);
    void listRecentSessions()
      .then(setRecentSessions)
      .catch(() => {});
  }

  async function handleSaveSession(forcePrompt = false) {
    if (!project) {
      return;
    }

    const targetPath = forcePrompt ? null : sessionPath;

    setIsSavingSession(true);
    setSessionError(null);

    try {
      // Snapshotted at the moment of writing, not before the dialog, so the
      // marker records exactly what landed on disk. Anything edited after this
      // point correctly leaves the session dirty again.
      let written = sessionStateRef.current;
      const saved =
        targetPath === null
          ? await selectAndSaveSession(() => (written = sessionStateRef.current), project.fileName)
          : await saveSessionTo(targetPath, written);
      if (saved) {
        markSessionSaved(written, saved.path, saved.savedAt);
      }
    } catch (commandError) {
      setSessionError(toSessionCommandError(commandError));
    } finally {
      setIsSavingSession(false);
    }
  }

  async function handleOpenSession() {
    if (!(await confirmDiscardUnsavedWork("Open a different session"))) {
      return;
    }

    setIsOpeningSession(true);
    setSessionError(null);

    try {
      reportSessionOutcome(await selectAndOpenSession());
    } catch (commandError) {
      setSessionError(toSessionCommandError(commandError));
    } finally {
      setIsOpeningSession(false);
    }
  }

  async function handleOpenSessionPath(path: string) {
    if (!(await confirmDiscardUnsavedWork("Open this session"))) {
      return;
    }

    setIsOpeningSession(true);
    setSessionError(null);

    try {
      reportSessionOutcome(await openSessionAt(path));
    } catch (commandError) {
      setSessionError(toSessionCommandError(commandError));
      // A recent entry that cannot be opened is dropped so the list stays
      // trustworthy rather than offering the same dead link again.
      void forgetRecentSession(path)
        .then(setRecentSessions)
        .catch(() => {});
    } finally {
      setIsOpeningSession(false);
    }
  }

  async function handleRestoreRecovery(slotId: string) {
    if (!(await confirmDiscardUnsavedWork("Restore other work"))) {
      return;
    }
    setIsRecoveryBusy(true);
    setSessionError(null);
    try {
      const recovered = await recovery.readSlot(slotId);
      if (!recovered) {
        setSessionError({
          code: "RECOVERY_UNREADABLE",
          message: "That autosave could not be read. It has been kept so nothing is lost.",
        });
        await recovery.refreshSlots();
        return;
      }
      const decoded = decodeSessionFile(recovered.contents);
      if (!decoded.ok) {
        // Kept, not deleted: a newer build may read what this one cannot.
        setSessionError(decoded.error);
        return;
      }
      const slot = recovery.slots.find((candidate) => candidate.slotId === slotId);
      const pathStillThere = recovered.sessionPath !== null && slot?.sessionPathExists !== false;
      const previousSlotDirty = hasUnsavedChangesRef.current;
      if (previousSlotDirty) {
        // The work being replaced stays restorable, exactly as for an import.
        recovery.beginSession();
      }
      applyLoadedSession(decoded.session, pathStillThere ? recovered.sessionPath : null, true);
      recovery.adoptSlot(slotId);
      recovery.closePrompt();
      setSessionStatus(
        recovered.sessionPath !== null && !pathStillThere
          ? `Restored autosaved work. Its session file ${fileNameFromPath(recovered.sessionPath)} was not found; use Save as to keep it.`
          : recovered.fromOlderCopy
            ? "Restored the previous autosave (the newest copy was damaged) — save it to keep it."
            : "Restored autosaved work — save it to keep it.",
      );
      await recovery.refreshSlots();
    } catch (commandError) {
      setSessionError(toSessionCommandError(commandError));
    } finally {
      setIsRecoveryBusy(false);
    }
  }

  async function runRecoveryAction(action: () => Promise<void>) {
    setIsRecoveryBusy(true);
    try {
      await action();
    } catch (commandError) {
      setSessionError(toSessionCommandError(commandError));
    } finally {
      setIsRecoveryBusy(false);
    }
  }

  function applyImportedProject(
    importedProject: MidiProject,
    assignmentProvenance: EditorDocument["assignmentProvenance"],
  ) {
    const importVoiceOrder = importedProject.voices.map((voice) => voice.id);
    const importVoiceLabels = seedVoiceLabelsFromImport(importedProject.voices);

    resetEditorBranch({
      documentId: "A",
      revision: 0,
      project: importedProject,
      noteEdits: emptyNoteEdits(),
      voiceOverrides: {},
      voiceOrder: importVoiceOrder,
      voiceLabels: importVoiceLabels,
      rangeAssignedNoteIds: new Set(),
      assignmentProvenance,
      extraction: EMPTY_EXTRACTION,
      harmony: EMPTY_HARMONY,
    });
    setSelectedNoteIds(new Set());
    setSkippedReviewNoteIds(new Set());
    setSeparationStrategy(importedProject.strategySuggestion.strategy);
    setActiveVoiceId(null);
    setSoloVoiceId(null);
    setMonitorOverride(null);
    setInteractionMode("select");
    changeExtractionWorkspace({ activeTrackId: null, mutedLaneIds: [] });
    // The passage being repeated belongs to the piece that is being replaced.
    handleClearLoop();
    setExtractionWorkspaceKey((key) => key + 1);
    setPitchMarkers(buildDefaultPitchMarkers(importedProject.notes));
    // Cleared for the same reason the markers are rebuilt: a cascade
    // describes one piece's channels, registers and bars, and its target
    // voice ids belong to the project that is being replaced. Carrying it
    // into a different file would silently point rules at voices that no
    // longer mean what they did.
    setAssignmentRules([]);
    nextRuleId.current = 1;
    setMaxVoiceCountInput("");
    setExportResult(null);
    setExportError(null);
    // A new import invalidates every prior snapshot: note ids embed the
    // source track index, so snapshots from a different import reference
    // ids this project can never contain (see editorSnapshots.ts C2).
    setNamedSnapshots([
      createNamedSnapshot(
        {
          project: importedProject,
          noteEdits: emptyNoteEdits(),
          voiceOverrides: {},
          voiceOrder: importVoiceOrder,
          voiceLabels: importVoiceLabels,
          rangeAssignedNoteIds: new Set(),
          assignmentProvenance,
          extraction: EMPTY_EXTRACTION,
          harmony: EMPTY_HARMONY,
        },
        {
          strategy: importedProject.strategySuggestion.strategy,
          assignmentMode: "GREEDY",
          maxVoiceCount: null,
        },
        "import",
        undefined,
        undefined,
        assignmentProvenance,
      ),
    ]);
    setDiffTargetId("");
    setShowChangedNotes(false);
    setOnlyChangedNotes(false);
    setCompareState(null);
    crossImportComparison.reset();
    resetSplitNavigation();
    // A fresh import starts a new session: it is unsaved work with no file of
    // its own, and must not overwrite whatever `.cvsproj` was open before.
    setSessionPath(null);
    setSavedMarker(null);
    setSessionError(null);
    setSessionStatus(null);
    // The recording was of the piece that is being replaced.
    referenceLoader.reset();
    // The replaced session's autosave stays restorable for the retention period.
    recovery.beginSession();
  }

  // Records *when* the session changed, so the autosave policy can wait for a
  // lull. Deliberately keyed on the marker's fields rather than the marker
  // object, which is rebuilt on every render.
  const noteRecoveryChange = recovery.noteChange;
  useEffect(() => {
    noteRecoveryChange();
  }, [
    noteRecoveryChange,
    hasUnsavedChanges,
    currentMarker.documentA,
    currentMarker.documentB,
    currentMarker.snapshotsKey,
    currentMarker.activeSide,
    currentMarker.preferencesKey,
    currentMarker.referenceKey,
  ]);

  // Leaving the page or hiding the window writes the recovery copy at once, so a
  // tab or window closed straight after an edit still leaves that edit behind.
  const flushRecovery = recovery.flushNow;
  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden" && hasUnsavedChangesRef.current) {
        void flushRecovery();
      }
    };
    document.addEventListener("visibilitychange", flushWhenHidden);
    window.addEventListener("pagehide", flushWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      window.removeEventListener("pagehide", flushWhenHidden);
    };
  }, [flushRecovery]);

  const refreshRecoverySlots = recovery.refreshSlots;
  useEffect(() => {
    void listRecentSessions()
      .then(setRecentSessions)
      .catch(() => {
        // No recent list is a fine empty state.
      });
    void refreshRecoverySlots(true);
  }, [refreshRecoverySlots]);

  // Native close guard. The window is the only way to lose unsaved work
  // silently, so a dirty session asks before the app goes away.
  useEffect(() => {
    if (isBrowserRuntime()) {
      // Browser mode: the tab closing or reloading is the equivalent risk.
      const warnBeforeUnload = (event: BeforeUnloadEvent) => {
        if (hasUnsavedChangesRef.current) {
          event.preventDefault();
        }
      };
      window.addEventListener("beforeunload", warnBeforeUnload);
      return () => window.removeEventListener("beforeunload", warnBeforeUnload);
    }

    let cancelled = false;
    let unlisten: (() => void) | undefined;

    void import("@tauri-apps/api/window")
      .then(({ getCurrentWindow }) =>
        getCurrentWindow().onCloseRequested(async (event) => {
          if (!hasUnsavedChangesRef.current) {
            return;
          }
          // Write the recovery copy first, so closing without saving still
          // leaves this session's latest edits restorable.
          await flushRecovery();
          const shouldClose = await confirmAction(
            "This session has unsaved changes. Close without saving?",
            "Unsaved changes",
          );
          if (!shouldClose) {
            event.preventDefault();
          }
        }),
      )
      .then((unlistenFn) => {
        if (cancelled) {
          unlistenFn();
        } else {
          unlisten = unlistenFn;
        }
      })
      .catch(() => {
        // Outside a Tauri window (tests, plain browser preview) there is no
        // close event to guard; editing works normally without it.
      });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [flushRecovery]);

  async function handleImport() {
    if (!(await confirmDiscardUnsavedWork("Import a different MIDI file"))) {
      return;
    }

    setIsImporting(true);
    setError(null);

    try {
      const imported = await selectAndImportMidi();
      if (imported) {
        applyImportedProject(imported.project, imported.provenance);
      }
    } catch (commandError) {
      setError(toAppCommandError(commandError));
    } finally {
      setIsImporting(false);
    }
  }

  async function handleDroppedPath(path: string) {
    if (!(await confirmDiscardUnsavedWork("Import the dropped MIDI file"))) {
      return;
    }

    setIsImporting(true);
    setError(null);

    try {
      const imported = await importMidi(path);
      applyImportedProject(imported.project, imported.provenance);
    } catch (commandError) {
      setError(toAppCommandError(commandError));
    } finally {
      setIsImporting(false);
    }
  }

  async function handleExport(contents: "voices" | "parts" = "voices") {
    if (!displayedProject) {
      return;
    }
    const exported =
      contents === "parts"
        ? buildPartsExport(
            displayedProject,
            editorDocument.extraction,
            extractionWorkspace.exportUnassigned,
          ).project
        : // The corrected-voices export writes notes only, as it always has.
          { ...displayedProject, controlTracks: undefined };

    const exportTarget = currentEditorRevision();

    setIsExporting(true);
    setExportError(null);
    setExportResult(null);

    try {
      const result = await selectAndExportMidi(exported, contents);
      if (result && isExportVerificationCurrent(exportTarget, currentEditorRevision())) {
        setExportResult(createExportVerificationState(exportTarget, result));
      }
    } catch (commandError) {
      setExportError(
        typeof commandError === "object" &&
          commandError !== null &&
          "code" in commandError &&
          "message" in commandError &&
          typeof commandError.code === "string" &&
          typeof commandError.message === "string"
          ? { code: commandError.code, message: commandError.message }
          : { code: "UNKNOWN_ERROR", message: getErrorMessage(commandError) },
      );
    } finally {
      setIsExporting(false);
    }
  }

  /**
   * The constraints a re-run must honour: manual overrides on notes that
   * still exist, plus every note the user drew. The second opinion passes
   * exactly the same set, so any disagreement it reports is the algorithm's
   * own doing rather than an artefact of differing constraints.
   */
  function currentRerunLocks(): Record<string, string> {
    const liveNoteIds = new Set(displayedProject?.notes.map((note) => note.id) ?? []);
    return {
      ...Object.fromEntries(
        Object.entries(voiceOverrides).filter(([noteId]) => liveNoteIds.has(noteId)),
      ),
      ...Object.fromEntries(
        Object.values(noteEdits.createdById).map((note) => [note.id, note.voiceId]),
      ),
    };
  }

  async function handleScopedResolve() {
    if (!displayedProject || !canScopedResolve(scopedResolvePlan) || isCompareReadOnly) {
      return;
    }
    const before = new Map(displayedProject.notes.map((note) => [note.id, note.voiceId]));
    const freeNoteIds = scopedResolvePlan.freeNoteIds;

    setScopedResolveOutcome(null);
    const solved = await handleReassign(scopedResolvePlan.locks);
    if (solved) {
      setScopedResolveOutcome(
        summarizeScopedResolve(
          freeNoteIds,
          before,
          new Map(solved.notes.map((note) => [note.id, note.voiceId])),
        ),
      );
    }
  }

  async function handleRunSecondOpinion() {
    if (!displayedProject) {
      return;
    }

    setIsSecondOpinionRunning(true);
    setSecondOpinionError(null);
    try {
      const result = await reassignVoices(
        displayedProject,
        currentRerunLocks(),
        parseMaxVoiceCount(maxVoiceCountInput),
        secondOpinionStrategy,
        secondOpinionMode,
      );
      setSecondOpinion({
        strategy: secondOpinionStrategy,
        assignmentMode: secondOpinionMode,
        side: {
          voiceIds: result.project.voices.map((voice) => voice.id),
          assignments: new Map(result.project.notes.map((note) => [note.id, note.voiceId])),
        },
      });
      setCurrentDisagreementNoteId(null);
    } catch (error) {
      setSecondOpinionError(getErrorMessage(error));
    } finally {
      setIsSecondOpinionRunning(false);
    }
  }

  /**
   * `scopedLocks` turns the whole-file re-run into a scoped re-solve
   * without a second solver: pinning every note outside the region to what
   * it already is leaves the solver free only inside it, while still
   * seeing the entire piece as context. Everything downstream — snapshots,
   * voice reconciliation, undo — is deliberately identical, because a
   * scoped solve *is* a re-run, just a constrained one.
   */
  async function handleReassign(scopedLocks?: Record<string, string>) {
    if (!project || !displayedProject) {
      return;
    }

    const liveNoteIds = new Set(displayedProject.notes.map((note) => note.id));
    const liveManualLocks = Object.fromEntries(
      Object.entries(voiceOverrides).filter(([noteId]) => liveNoteIds.has(noteId)),
    );
    const rerunLocks = scopedLocks ?? {
      ...liveManualLocks,
      ...Object.fromEntries(
        Object.values(noteEdits.createdById).map((note) => [note.id, note.voiceId]),
      ),
    };
    const maxVoiceCount = parseMaxVoiceCount(maxVoiceCountInput);
    const rerunRequest = {
      branchId: editorBranch.branchId,
      revision: editorDocument.revision,
      requestId: ++rerunRequestSequence.current,
    };
    latestRerunRequestId.current = rerunRequest.requestId;

    setIsReassigning(true);
    setReassignError(null);

    try {
      const reassigned = await reassignVoices(
        displayedProject,
        rerunLocks,
        maxVoiceCount,
        separationStrategy,
        assignmentMode,
      );
      if (
        !canApplyRerunResult(rerunRequest, {
          ...currentEditorRevision(),
          requestId: latestRerunRequestId.current,
        })
      ) {
        setReassignError({
          code: "STALE_RERUN_DROPPED",
          message: "Your edit during rerun was kept; rerun result dropped — rerun again.",
        });
        return;
      }
      const reassignedProject = reassigned.project;
      const rerunSettings: RerunSettings = {
        strategy: separationStrategy,
        assignmentMode,
        maxVoiceCount: maxVoiceCount ?? null,
      };
      // A failed reassignVoices call above throws before any undo or
      // automatic snapshot is recorded, keeping this one whole command
      // transaction atomic from the editor's perspective.
      setNamedSnapshots((current) =>
        appendSnapshot(
          current,
          createNamedSnapshot(
            {
              project,
              noteEdits,
              voiceOverrides,
              voiceOrder: [...voiceOrder],
              voiceLabels,
              rangeAssignedNoteIds,
              assignmentProvenance: editorDocument.assignmentProvenance,
              extraction: editorDocument.extraction,
              harmony: editorDocument.harmony,
            },
            rerunSettings,
            "before-rerun",
            undefined,
            undefined,
            editorDocument.assignmentProvenance,
          ),
        ),
      );
      // Reconcile voice order, labels, and the active/solo voice through voice
      // correspondence (M9): a full re-run reallocates ids for the same
      // grouping, so metadata follows the voices it belongs to instead of being
      // orphaned by raw id.
      const reconciled = reconcileVoicesAfterReassign(
        {
          voiceIds: displayedProject?.voices.map((voice) => voice.id) ?? [],
          assignments: new Map(
            (displayedProject?.notes ?? []).map((note) => [note.id, note.voiceId]),
          ),
        },
        {
          voiceIds: [...new Set(reassignedProject.notes.map((note) => note.voiceId))],
          assignments: new Map(reassignedProject.notes.map((note) => [note.id, note.voiceId])),
        },
        voiceOrder,
        voiceLabels,
      );
      dispatchEditorCommand({
        kind: "replaceProject",
        project: reassignedProject,
        provenance: reassigned.provenance,
        voiceOrder: reconciled.voiceOrder,
        voiceLabels: reconciled.voiceLabels,
        voiceOverrides: liveManualLocks,
        rangeAssignedNoteIds: new Set(
          Array.from(rangeAssignedNoteIds).filter((noteId) =>
            Object.prototype.hasOwnProperty.call(liveManualLocks, noteId),
          ),
        ),
      });
      setActiveVoiceId((current) => (current ? (reconciled.oldToNew.get(current) ?? null) : null));
      setSoloVoiceId((current) => (current ? (reconciled.oldToNew.get(current) ?? null) : null));
      setSkippedReviewNoteIds(new Set());
      setNamedSnapshots((current) =>
        appendSnapshot(
          current,
          createNamedSnapshot(
            {
              project: reassignedProject,
              noteEdits: emptyNoteEdits(),
              voiceOverrides: liveManualLocks,
              voiceOrder: reconciled.voiceOrder,
              voiceLabels: reconciled.voiceLabels,
              rangeAssignedNoteIds,
              assignmentProvenance: reassigned.provenance,
              extraction: editorDocument.extraction,
              harmony: editorDocument.harmony,
            },
            rerunSettings,
            "after-rerun",
            undefined,
            undefined,
            reassigned.provenance,
          ),
        ),
      );
      setExportResult(null);
      // Returned rather than read back off state: the caller resumes
      // immediately after the await, before React has flushed the
      // dispatch above, so `displayedProject` is still the pre-run value.
      return reassignedProject;
    } catch (commandError) {
      setReassignError(
        typeof commandError === "object" &&
          commandError !== null &&
          "code" in commandError &&
          "message" in commandError &&
          typeof commandError.code === "string" &&
          typeof commandError.message === "string"
          ? { code: commandError.code, message: commandError.message }
          : { code: "UNKNOWN_ERROR", message: getErrorMessage(commandError) },
      );
      return null;
    } finally {
      setIsReassigning(false);
    }
  }

  function handleUndo() {
    // Undo/redo are authorized against the active side; a read-only view (the
    // diff) cannot mutate any branch (M14 -- closes the read-only undo leak).
    if (
      extractionSelectionRef.current?.gestureActive() ||
      extractionSelectionRef.current?.stepProposal(-1)
    ) {
      return;
    }
    const undone = isCompareReadOnly ? null : undoEditorBranch();
    if (!undone) {
      return;
    }
    setSkippedReviewNoteIds(new Set());
    setExportResult(null);
    // Undo returns the musician to the selection they had before the change.
    extractionSelectionRef.current?.restore(
      undone.selectionBefore,
      historyStatus("undo", undone.label),
    );
  }

  function handleRedo() {
    if (
      extractionSelectionRef.current?.gestureActive() ||
      extractionSelectionRef.current?.stepProposal(1)
    ) {
      return;
    }
    const redone = isCompareReadOnly ? null : redoEditorBranch();
    if (!redone) {
      return;
    }
    setSkippedReviewNoteIds(new Set());
    setExportResult(null);
    extractionSelectionRef.current?.restore(
      redone.selectionAfter,
      historyStatus("redo", redone.label),
    );
  }

  function handleSaveSnapshot() {
    if (!project || isCompareReadOnly) {
      return;
    }
    const name = snapshotNameDraft.trim();
    setNamedSnapshots((current) =>
      appendSnapshot(
        current,
        createNamedSnapshot(
          {
            project,
            noteEdits,
            voiceOverrides,
            voiceOrder: [...voiceOrder],
            voiceLabels,
            rangeAssignedNoteIds,
            assignmentProvenance: editorDocument.assignmentProvenance,
            extraction: editorDocument.extraction,
            harmony: editorDocument.harmony,
          },
          {
            strategy: separationStrategy,
            assignmentMode,
            maxVoiceCount: selectedMaxVoiceCount ?? null,
          },
          "manual",
          name === "" ? undefined : name,
          undefined,
          editorDocument.assignmentProvenance,
        ),
      ),
    );
    setSnapshotNameDraft("");
  }

  // Restoring rewrites voiceOverrides, which doubles as the lock set the
  // next "Re-run separation" honors -- see editorSnapshots.ts C4. The
  // whole restore travels through one undoable editor transaction.
  function handleRestoreSnapshot(snapshot: NamedSnapshot) {
    if (isCompareReadOnly) {
      return;
    }
    const restored = restoreEditorState(snapshot);
    dispatchEditorCommand({
      kind: "restoreDocument",
      document: {
        ...editorDocument,
        ...restored,
        assignmentProvenance: snapshot.assignmentProvenance,
      },
    });
    setSkippedReviewNoteIds(new Set());
    setSelectedNoteIds(new Set());
    setExportResult(null);
    setCompareState(null);
    setMonitorOverride(null);
    resetSplitNavigation();
  }

  function handleRenameSnapshot(id: string, name: string) {
    if (isCompareReadOnly) {
      return;
    }
    setNamedSnapshots((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, name } : entry)),
    );
  }

  function handleDeleteSnapshot(id: string) {
    if (isCompareReadOnly) {
      return;
    }
    setNamedSnapshots((current) => current.filter((entry) => entry.id !== id));
    if (diffTargetId === id) {
      setDiffTargetId("");
      setShowChangedNotes(false);
      setOnlyChangedNotes(false);
      setCompareState(null);
      setMonitorOverride(null);
      resetSplitNavigation();
    }
  }

  // Settings travel with a snapshot but only apply on request -- restoring
  // a snapshot deliberately leaves the Strategy/Search/Max-voices selectors
  // alone, since those are UI preferences, not corrigible editor state.
  function handleUseSnapshotSettings(snapshot: NamedSnapshot) {
    if (isCompareReadOnly) {
      return;
    }
    setSeparationStrategy(snapshot.rerunSettings.strategy);
    setAssignmentMode(snapshot.rerunSettings.assignmentMode);
    setMaxVoiceCountInput(
      snapshot.rerunSettings.maxVoiceCount === null
        ? ""
        : String(snapshot.rerunSettings.maxVoiceCount),
    );
  }

  function handleDiffTargetChange(nextTargetId: string) {
    setDiffTargetId(nextTargetId);
    setShowChangedNotes(false);
    setOnlyChangedNotes(false);
    setCompareState(null);
    crossImportComparison.close();
    setMonitorOverride(null);
    resetSplitNavigation();
  }

  function handleStartCompare() {
    if (compareState?.kind === "externalReference") {
      return;
    }
    const target = namedSnapshots.find((snapshot) => snapshot.id === diffTargetId);
    if (!target) {
      return;
    }
    // Fork B from the immutable snapshot into its own live editable branch;
    // the snapshot is never mutated by later B edits.
    forkEditorSideB(
      {
        documentId: "B",
        revision: 0,
        ...target.state,
        assignmentProvenance: target.assignmentProvenance,
        // A comparison is about voices. Side B keeps the current extraction and
        // harmony, so adopting it never rolls either back to an old snapshot.
        extraction: editorDocument.extraction,
        harmony: editorDocument.harmony,
      },
      target.id,
    );
    setCompareState(createComparisonWorkspace(diffTargetId));
    setMonitorOverride(null);
    setPendingCompareExit(false);
    setInteractionMode("select");
    setSelectedNoteIds(new Set());
    setSoloVoiceId(null);
    setOnlyChangedNotes(false);
    resetSplitNavigation();
  }

  async function handleStartExternalComparison() {
    if (!displayedProject || editorBranchB) {
      return;
    }

    try {
      const referencePath = await selectExternalComparisonMidi();
      if (referencePath !== null) {
        await crossImportComparison.load(referencePath);
      }
    } catch (commandError) {
      setError(toAppCommandError(commandError));
    }
  }

  function handleCloseExternalComparison() {
    crossImportComparison.close();
    setCompareState((current) => (current?.kind === "externalReference" ? null : current));
    setMonitorOverride(null);
    resetSplitNavigation();
  }

  function handleSetExternalReferenceViewing(viewing: ReferenceCompareViewing) {
    setCompareState((current) =>
      current?.kind === "externalReference" ? updateComparisonViewing(current, viewing) : current,
    );
    referenceKeyboardLockRef.current = viewing === "reference";
    setPendingCompareExit(false);
    setInteractionMode("select");
    setSelectedNoteIds(new Set());
    setSoloVoiceId(null);
    setMonitorOverride(null);
  }

  // The A/B toggle doubles as the active-side switch: viewing A or B makes that
  // side the editable one; "diff" is read-only, so editing stays on A. Context
  // that is voice/note-id specific to one side is cleared on every switch.
  function handleSetCompareViewing(viewing: CompareViewing) {
    setCompareState((current) => updateComparisonViewing(current, viewing));
    setEditorActiveSide(viewing === "B" ? "B" : "A");
    setPendingCompareExit(false);
    setInteractionMode("select");
    setSelectedNoteIds(new Set());
    setSoloVoiceId(null);
    setMonitorOverride(null);
  }

  function resetSplitNavigation() {
    setSplitTimeViewport(defaultViewportWindow());
    setSplitPitchViewport(defaultPitchViewportWindow());
    setSplitLaneViewports(defaultSplitLaneViewports());
    setLinkVerticalNavigation(false);
    setLinkedLaneReveal(null);
    setLaneLinkStatus(null);
  }

  function handleSplitLaneViewportChange(side: CompareSide, next: LaneViewportWindow) {
    setSplitLaneViewports((current) =>
      current[side].scrollTopPx === next.scrollTopPx ? current : { ...current, [side]: next },
    );
  }

  function handleSplitLaneNavigationAnchor(sourceSide: CompareSide, sourceVoiceId: string | null) {
    if (
      !isSplitLayout ||
      !linkVerticalNavigation ||
      pianoRollViewMode !== "voice-lanes" ||
      sourceVoiceId === null
    ) {
      return;
    }

    const resolution = resolveLinkedLaneTarget(
      sourceSide,
      sourceVoiceId,
      comparisonProjection.correspondence,
    );
    if (resolution.kind === "unresolved") {
      setLinkedLaneReveal(null);
      setLaneLinkStatus(
        resolution.reason === "ambiguous"
          ? `Lane match on side ${resolution.targetSide} is ambiguous; that pane stayed independent.`
          : `No matched lane on side ${resolution.targetSide}; that pane stayed independent.`,
      );
      return;
    }

    linkedLaneRequestSequence.current += 1;
    setLinkedLaneReveal({
      targetSide: resolution.targetSide,
      requestId: linkedLaneRequestSequence.current,
      voiceId: resolution.targetVoiceId,
    });
    setLaneLinkStatus(null);
  }

  function handleToggleVerticalNavigation() {
    const next = !linkVerticalNavigation;
    setLinkVerticalNavigation(next);
    if (!next) {
      setLinkedLaneReveal(null);
      setLaneLinkStatus(null);
    }
  }

  // Toggle between a single canvas and a two-pane split. The external target
  // always returns to its editable current view when leaving split.
  function handleToggleSplitLayout() {
    setCompareState((current) =>
      current?.kind === "editableSnapshot"
        ? { ...current, layout: current.layout === "split" ? "single" : "split", viewing: "A" }
        : current?.kind === "externalReference"
          ? {
              ...current,
              layout: current.layout === "split" ? "single" : "split",
              viewing: "current",
            }
          : current,
    );
    referenceKeyboardLockRef.current = false;
    setEditorActiveSide("A");
    setInteractionMode("select");
    setSelectedNoteIds(new Set());
    setSoloVoiceId(null);
    setMonitorOverride(null);
    if (isSplitLayout) {
      setLinkedLaneReveal(null);
      setLaneLinkStatus(null);
    }
  }

  // Split panes: clicking a pane makes its side the active (editable) one.
  function handleActivateSide(side: "A" | "B") {
    if (side === editorActiveSide) {
      return;
    }
    setActiveVoiceId((current) =>
      mapVoiceIdAcrossSides(current, editorActiveSide, side, comparisonProjection.correspondence),
    );
    setSoloVoiceId((current) =>
      mapVoiceIdAcrossSides(current, editorActiveSide, side, comparisonProjection.correspondence),
    );
    setEditorActiveSide(side);
  }

  /** Renders either an editable branch or the immutable external reference. */
  function renderComparisonPane(paneProjection: ComparisonPaneProjection) {
    const { side, editable } = paneProjection;
    const isReferencePane = paneProjection.kind === "reference";
    const paneOverlay =
      compareState?.kind === "externalReference"
        ? resolveCrossImportPaneOverlay(externalComparisonDiff, {
            side: isReferencePane ? "reference" : "editable",
            documentId: paneProjection.document.documentId,
          })
        : null;
    const viewLabel = pianoRollViewMode === "voice-lanes" ? "voice lane" : "piano roll";
    const paneSoloVoiceId =
      paneProjection.kind === "editable"
        ? mapVoiceIdAcrossSides(
            soloVoiceId,
            editorActiveSide,
            paneProjection.side,
            comparisonProjection.correspondence,
          )
        : null;
    return (
      <div
        key={side}
        role="group"
        aria-label={
          isReferencePane
            ? "External reference " + viewLabel + " (read-only)"
            : "Side " + side + " " + viewLabel + (editable ? " (editing)" : "")
        }
        className={
          isReferencePane
            ? "editor-pane editor-pane-reference"
            : editable
              ? "editor-pane editor-pane-active"
              : "editor-pane"
        }
        data-reference-pane={isReferencePane ? "true" : undefined}
        onPointerDownCapture={
          paneProjection.kind === "editable"
            ? () => handleActivateSide(paneProjection.side)
            : undefined
        }
      >
        <div className="editor-pane-label">
          {isReferencePane
            ? "External reference · read-only"
            : "Side " +
              side +
              (side === "A" ? " · Current" : " · Draft") +
              (editable ? " · editing" : "")}
        </div>
        <PianoRoll
          analysisOverlay={editable && side === editorActiveSide ? analysisLab.overlay : null}
          project={paneProjection.project}
          presentationKeyByVoiceId={paneProjection.presentationKeyByVoiceId}
          selectedNoteIds={isReferencePane ? EMPTY_NOTE_IDS : selectedNoteIds}
          onSelectionChange={editable ? setSelectedNoteIds : () => {}}
          soloVoiceId={paneSoloVoiceId}
          interactionMode={isReferencePane ? "select" : interactionMode}
          activeVoiceId={isReferencePane ? null : activeVoiceId}
          onPaintNotes={editable ? handlePaintNotes : () => {}}
          onMoveNotes={editable ? handleRepairMove : () => {}}
          onResizeNoteEnds={editable ? handleRepairResize : () => {}}
          onCreateNote={editable ? handleCreateNote : () => {}}
          repairTool={repairTool}
          repairGrid={noteRepairGrid}
          paintTool={paintTool}
          brushRadius={brushRadius}
          onBrushRadiusChange={setBrushRadius}
          wandReach={wandReach}
          onAssignNotes={editable ? handleAssignNotesToVoice : () => {}}
          onSelectVoice={editable ? handleSelectVoiceSwatch : () => {}}
          onAuditionNotes={editable ? handleAuditionNotes : () => {}}
          confidenceHeatmap={isConfidenceHeatOn}
          showArpeggioFigures={showArpeggioFigures}
          paintMask={paintMask}
          lockedNoteIds={lockedNoteIdsForPaint}
          showVoiceThreads={showVoiceThreads}
          pitchMarkers={isReferencePane ? [] : pitchMarkers}
          onPitchMarkersChange={editable ? setPitchMarkers : () => {}}
          currentPlaybackTick={playback.currentTick}
          isPlaying={playback.isPlaying}
          onSeek={editable ? playback.seek : () => {}}
          loopRegion={activeLoopRegion}
          onLoopRangeChange={handleLoopRangeDrag}
          changedNoteIds={paneOverlay?.changedNoteIds}
          previousVoiceId={paneOverlay?.previousVoiceId}
          readOnly={!editable}
          viewMode={pianoRollViewMode}
          accessibleLabelPrefix={isReferencePane ? "External reference" : "Side " + side}
          referencePane={isReferencePane}
          timeViewport={splitTimeViewport}
          onTimeViewportChange={setSplitTimeViewport}
          pitchViewport={
            linkVerticalNavigation && pianoRollViewMode === "piano" ? splitPitchViewport : undefined
          }
          onPitchViewportChange={
            linkVerticalNavigation && pianoRollViewMode === "piano"
              ? setSplitPitchViewport
              : undefined
          }
          laneViewport={
            paneProjection.kind === "editable" ? splitLaneViewports[paneProjection.side] : undefined
          }
          onLaneViewportChange={
            paneProjection.kind === "editable"
              ? (next) => handleSplitLaneViewportChange(paneProjection.side, next)
              : undefined
          }
          onLaneNavigationAnchor={
            paneProjection.kind === "editable"
              ? (voiceId) => handleSplitLaneNavigationAnchor(paneProjection.side, voiceId)
              : undefined
          }
          linkedLaneReveal={
            paneProjection.kind === "editable" &&
            linkedLaneReveal?.targetSide === paneProjection.side
              ? linkedLaneReveal
              : null
          }
        />
      </div>
    );
  }

  function snapshotStateOfDocument(document: EditorDocument) {
    return {
      project: document.project,
      noteEdits: document.noteEdits,
      voiceOverrides: document.voiceOverrides,
      voiceOrder: [...document.voiceOrder],
      voiceLabels: { ...document.voiceLabels },
      rangeAssignedNoteIds: new Set(document.rangeAssignedNoteIds),
      assignmentProvenance: document.assignmentProvenance,
      extraction: document.extraction,
      harmony: document.harmony,
    };
  }

  function appendManualSnapshot(document: EditorDocument, name: string) {
    setNamedSnapshots((current) =>
      appendSnapshot(
        current,
        createNamedSnapshot(
          snapshotStateOfDocument(document),
          {
            strategy: separationStrategy,
            assignmentMode,
            maxVoiceCount: selectedMaxVoiceCount ?? null,
          },
          "manual",
          name,
          undefined,
          document.assignmentProvenance,
        ),
      ),
    );
  }

  // Save the current side-B draft as its own immutable named snapshot.
  function handleSaveSideBSnapshot() {
    if (!editorBranchB) {
      return;
    }
    appendManualSnapshot(editorBranchB.present, "Side B");
  }

  // Promote side B to the primary working result, preserving the pre-promotion
  // A as a snapshot first (M5). The promotion is one undoable A transaction.
  function handleUseSideB() {
    if (!editorBranchB) {
      return;
    }
    const promoted = editorBranchB.present;
    appendManualSnapshot(editorBranchA.present, "A before using B");
    setEditorActiveSide("A");
    dispatchEditorCommand({ kind: "restoreDocument", document: promoted });
    discardEditorSideB();
    setCompareState(null);
    setPendingCompareExit(false);
    setSelectedNoteIds(new Set());
    setSoloVoiceId(null);
    setMonitorOverride(null);
    setExportResult(null);
    resetSplitNavigation();
  }

  // Exiting keeps A and drops B. Unsaved B edits are confirmed first so they
  // are never silently lost (M5).
  function handleExitCompare() {
    if (isSideBDirty && !pendingCompareExit) {
      setPendingCompareExit(true);
      return;
    }
    discardEditorSideB();
    setCompareState(null);
    setPendingCompareExit(false);
    setSelectedNoteIds(new Set());
    setSoloVoiceId(null);
    setMonitorOverride(null);
    resetSplitNavigation();
  }

  function handleCancelExitCompare() {
    setPendingCompareExit(false);
  }

  function handleCreateVoice() {
    dispatchEditorCommand({
      kind: "createVoice",
      assignSelection: selectedNoteIds.size > 0 ? Array.from(selectedNoteIds) : undefined,
    });
    setExportResult(null);
  }

  function handleRenameVoice(voiceId: string, label: string) {
    dispatchEditorCommand({ kind: "renameVoice", voiceId, label });
  }

  function handleMergeVoice(fromVoiceId: string, toVoiceId: string) {
    if (!displayedProject || fromVoiceId === toVoiceId || toVoiceId === "") {
      return;
    }

    dispatchEditorCommand({ kind: "mergeVoice", from: fromVoiceId, to: toVoiceId });
    setActiveVoiceId((current) => (current === fromVoiceId ? null : current));
    setSoloVoiceId((current) => (current === fromVoiceId ? null : current));
    setExportResult(null);
  }

  function handleReorderVoice(voiceId: string, direction: -1 | 1) {
    dispatchEditorCommand({ kind: "reorderVoice", voiceId, direction });
  }

  function handleToggleSolo(voiceId: string) {
    setSoloVoiceId((current) => (current === voiceId ? null : voiceId));
  }

  function handleToggleMute(voiceId: string) {
    setMutedVoiceIds((current) => {
      const next = new Set(current);
      if (!next.delete(voiceId)) {
        next.add(voiceId);
      }
      return next;
    });
  }

  function handleVoiceLevelChange(voiceId: string, level: number) {
    setVoiceLevels((current) => {
      const next = new Map(current);
      // Unity is the default, so storing it would only make the session file
      // (and the cross-side mapping) carry entries that mean nothing.
      if (level >= 1) {
        next.delete(voiceId);
      } else {
        next.set(voiceId, level);
      }
      return next;
    });
  }

  function handleResetVoiceMix() {
    setMutedVoiceIds(new Set());
    setVoiceLevels(new Map());
    setSoloVoiceId(null);
  }

  function handleSetLoopFromSelection() {
    if (!displayedProject || selectedNoteIds.size === 0) {
      return;
    }
    const selected = displayedProject.notes.filter((note) => selectedNoteIds.has(note.id));
    if (selected.length === 0) {
      return;
    }
    const region = toLoopRegion(
      Math.min(...selected.map((note) => note.startTick)),
      Math.max(...selected.map((note) => note.endTick)),
    );
    if (region) {
      setLoopRegion(region);
      setIsLoopEnabled(true);
    }
  }

  function handleClearLoop() {
    setLoopRegion(null);
    setIsLoopEnabled(false);
  }

  /** Shift-dragging the time ruler defines the loop; a bare drag still selects. */
  function handleLoopRangeDrag(anchorTick: number, releaseTick: number) {
    const region = toLoopRegion(anchorTick, releaseTick);
    if (!region) {
      return;
    }
    setLoopRegion(region);
    setIsLoopEnabled(true);
  }

  function applyNoteReassignment(noteIds: string[], voiceId: string) {
    dispatchEditorCommand({ kind: "assignNotes", noteIds, voiceId });
    setExportResult(null);
  }

  function handlePaintNotes(noteIds: string[]) {
    if (!activeVoiceId) {
      return;
    }
    dispatchEditorCommand({ kind: "paintNotes", noteIds, voiceId: activeVoiceId });
    setExportResult(null);
  }

  /** Context-menu "Assign to" — same reassignment path, explicit voice. */
  function handleAssignNotesToVoice(noteIds: string[], voiceId: string) {
    if (noteIds.length === 0) {
      return;
    }
    applyNoteReassignment(noteIds, voiceId);
  }

  function handleAuditionNotes(notes: MidiNote[]) {
    if (!isAuditionEnabled) {
      return;
    }
    playback.audition(notes);
  }

  function handleMarkerPitchChange(markerId: string, pitch: number) {
    if (!Number.isFinite(pitch)) {
      return;
    }

    setPitchMarkers((currentMarkers) =>
      currentMarkers.map((marker) =>
        marker.id === markerId ? { ...marker, pitch: clampMidiPitch(pitch) } : marker,
      ),
    );
  }

  function updateRule(ruleId: string, changes: Partial<AssignmentRule>) {
    setAssignmentRules((current) =>
      current.map((rule) => (rule.id === ruleId ? { ...rule, ...changes } : rule)),
    );
  }

  function handleAddRule() {
    const voiceId = activeVoiceId ?? displayedProject?.voices[0]?.id;
    if (!voiceId) {
      return;
    }
    setAssignmentRules((current) => [
      ...current,
      createAssignmentRule(`rule-${nextRuleId.current++}`, voiceId),
    ]);
  }

  /**
   * Applies the cascade through the same editor command pitch ranges use,
   * which is what keeps hand corrections winning: that command skips any
   * note whose override was not itself rule-made. Rules and pitch markers
   * are deliberately the same layer — both are rules, and the app should
   * only have one notion of "assigned by a rule rather than by hand".
   */
  function handleApplyAssignmentRules() {
    const assignments = ruleEvaluation.assignments;
    if (!displayedProject || Object.keys(assignments).length === 0 || isCompareReadOnly) {
      return;
    }
    dispatchEditorCommand({
      kind: "applyRangeAssignments",
      assignments: new Map(Object.entries(assignments)),
    });
    setSelectedNoteIds(new Set(Object.keys(assignments)));
    setExportResult(null);
  }

  function handleApplyPitchRanges() {
    if (!displayedProject || voiceRangeRules.length === 0) {
      return;
    }

    const rangePatch = buildVoiceOverridesFromRangeRules(
      displayedProject.notes,
      pitchMarkers,
      voiceRangeRules,
    );
    if (Object.keys(rangePatch).length === 0) {
      return;
    }

    dispatchEditorCommand({
      kind: "applyRangeAssignments",
      assignments: new Map(Object.entries(rangePatch)),
    });
    setSelectedNoteIds(new Set(Object.keys(rangePatch)));
    setExportResult(null);
  }

  function restoreEditorDocument(
    changes: Partial<
      Pick<
        EditorDocument,
        "project" | "voiceOverrides" | "voiceOrder" | "voiceLabels" | "rangeAssignedNoteIds"
      >
    >,
  ) {
    dispatchEditorCommand({
      kind: "restoreDocument",
      document: { ...editorDocument, ...changes },
    });
  }

  function handleSplitVoiceByPitch(voiceId: string) {
    if (!displayedProject) {
      return;
    }

    const repair = buildSplitVoiceByPitchRepair(displayedProject.notes, voiceOrder, voiceId);
    if (!repair) {
      return;
    }

    const sourceLabel =
      displayedProject.voices.find((voice) => voice.id === voiceId)?.label ?? voiceId;
    const nextRangeAssignedNoteIds = new Set(rangeAssignedNoteIds);
    for (const noteId of repair.movedNoteIds) {
      nextRangeAssignedNoteIds.delete(noteId);
    }
    restoreEditorDocument({
      voiceOverrides: { ...voiceOverrides, ...repair.overrides },
      voiceOrder: repair.voiceOrder,
      voiceLabels: {
        ...voiceLabels,
        [repair.newVoiceId]: `${sourceLabel} high`,
      },
      rangeAssignedNoteIds: nextRangeAssignedNoteIds,
    });
    setSelectedNoteIds(new Set(repair.movedNoteIds));
    setActiveVoiceId(repair.newVoiceId);
    setExportResult(null);
  }

  function handleSplitAllWidePitchVoices() {
    if (!displayedProject || pitchSplitVoiceIds.length === 0) {
      return;
    }

    const repair = buildSplitAllWidePitchRepair(
      displayedProject.notes,
      voiceOrder,
      pitchSplitVoiceIds,
    );
    if (!repair) {
      return;
    }

    const sourceLabels = new Map(displayedProject.voices.map((voice) => [voice.id, voice.label]));
    const nextLabels = { ...voiceLabels };
    for (const item of repair.repairs) {
      const sourceLabel = sourceLabels.get(item.sourceVoiceId) ?? item.sourceVoiceId;
      nextLabels[item.newVoiceId] = `${sourceLabel} high`;
    }
    const nextRangeAssignedNoteIds = new Set(rangeAssignedNoteIds);
    for (const noteId of repair.movedNoteIds) {
      nextRangeAssignedNoteIds.delete(noteId);
    }
    restoreEditorDocument({
      voiceOverrides: { ...voiceOverrides, ...repair.overrides },
      voiceOrder: repair.voiceOrder,
      voiceLabels: nextLabels,
      rangeAssignedNoteIds: nextRangeAssignedNoteIds,
    });
    setSelectedNoteIds(new Set(repair.movedNoteIds));
    setActiveVoiceId(repair.repairs[0]?.newVoiceId ?? null);
    setExportResult(null);
  }
  function handleSplitAllMixedChannels() {
    if (!displayedProject || channelSplitVoiceIds.length === 0) {
      return;
    }

    const repair = buildSplitAllMixedChannelsRepair(
      displayedProject.notes,
      voiceOrder,
      channelSplitVoiceIds,
    );
    if (!repair) {
      return;
    }

    const sourceLabels = new Map(displayedProject.voices.map((voice) => [voice.id, voice.label]));
    const nextLabels = { ...voiceLabels };
    for (const item of repair.repairs) {
      const sourceLabel = sourceLabels.get(item.sourceVoiceId) ?? item.sourceVoiceId;
      nextLabels[item.newVoiceId] = `${sourceLabel} ${formatMidiChannel(item.movedChannel)}`;
    }
    const nextRangeAssignedNoteIds = new Set(rangeAssignedNoteIds);
    for (const noteId of repair.movedNoteIds) {
      nextRangeAssignedNoteIds.delete(noteId);
    }
    restoreEditorDocument({
      voiceOverrides: { ...voiceOverrides, ...repair.overrides },
      voiceOrder: repair.voiceOrder,
      voiceLabels: nextLabels,
      rangeAssignedNoteIds: nextRangeAssignedNoteIds,
    });
    setSelectedNoteIds(new Set(repair.movedNoteIds));
    setActiveVoiceId(repair.repairs[0]?.newVoiceId ?? null);
    setExportResult(null);
  }
  function handleSplitVoiceByChannel(voiceId: string) {
    if (!displayedProject) {
      return;
    }

    const repair = buildSplitVoiceByChannelRepair(displayedProject.notes, voiceOrder, voiceId);
    if (!repair) {
      return;
    }

    const sourceLabel =
      displayedProject.voices.find((voice) => voice.id === voiceId)?.label ?? voiceId;
    const nextRangeAssignedNoteIds = new Set(rangeAssignedNoteIds);
    for (const noteId of repair.movedNoteIds) {
      nextRangeAssignedNoteIds.delete(noteId);
    }
    restoreEditorDocument({
      voiceOverrides: { ...voiceOverrides, ...repair.overrides },
      voiceOrder: repair.voiceOrder,
      voiceLabels: {
        ...voiceLabels,
        [repair.newVoiceId]: `${sourceLabel} ${formatMidiChannel(repair.movedChannel)}`,
      },
      rangeAssignedNoteIds: nextRangeAssignedNoteIds,
    });
    setSelectedNoteIds(new Set(repair.movedNoteIds));
    setActiveVoiceId(repair.newVoiceId);
    setExportResult(null);
  }
  function handleTogglePaintMode() {
    if (interactionMode === "paint") {
      setInteractionMode("select");
      return;
    }
    if (!supportsPaintTool(currentViewCapabilities, paintTool)) {
      return;
    }
    setInteractionMode("paint");
  }

  function handleSelectPaintTool(tool: PaintTool) {
    if (!supportsPaintTool(currentViewCapabilities, tool)) {
      return;
    }
    setPaintTool(tool);
  }

  function handleToggleRepairMode() {
    if (pianoRollViewMode !== "piano") {
      return;
    }
    setInteractionMode((current) => (current === "repair" ? "select" : "repair"));
  }

  function handleRepairMove(noteIds: string[], deltaTicks: number, deltaPitch: number) {
    if (
      isCompareReadOnly ||
      interactionMode !== "repair" ||
      pianoRollViewMode !== "piano" ||
      noteIds.length === 0
    ) {
      return;
    }
    dispatchEditorCommand({ kind: "moveNotes", noteIds, deltaTicks, deltaPitch });
    setExportResult(null);
  }
  function handleRepairResize(noteIds: string[], deltaTicks: number) {
    if (isCompareReadOnly || interactionMode !== "repair" || pianoRollViewMode !== "piano") return;
    dispatchEditorCommand({ kind: "resizeNoteEnds", noteIds, deltaTicks });
    setExportResult(null);
  }
  function handleCreateNote(draft: DrawnNoteDraft) {
    if (
      isCompareReadOnly ||
      interactionMode !== "repair" ||
      pianoRollViewMode !== "piano" ||
      repairTool !== "draw" ||
      !activeVoiceId ||
      !displayedProject
    ) {
      return;
    }
    const note = planCreatedNote({
      id: allocateCreatedNoteId(editorDocument.documentId),
      voiceId: activeVoiceId,
      pitch: draft.pitch,
      startTick: draft.startTick,
      endTick: draft.endTick,
      defaults: resolveCreatedNoteDefaults({
        notes: displayedProject.notes,
        anchorNoteId: selectedNote?.id ?? null,
        activeVoiceId,
        startTick: draft.startTick,
      }),
    });
    if (!note) {
      return;
    }
    dispatchEditorCommand({ kind: "createNote", note });
    setSelectedNoteIds(new Set([note.id]));
    // Audition after the commit, never during the drag — a preview must not
    // make sound the document does not yet contain.
    handleAuditionNotes([
      {
        ...note,
        sourceTrackIndex: EDITOR_CREATED_SOURCE_TRACK_INDEX,
        durationTicks: note.endTick - note.startTick,
        assignmentConfidence: 1,
        assignmentReason: "USER_LOCKED",
      },
    ]);
    setExportResult(null);
  }
  function handleCommitVelocity() {
    const draft = velocityDraft;
    setVelocityDraft(null);
    if (draft === null || draft.trim() === "") {
      return;
    }
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const velocity = Math.max(
      MIN_EDITABLE_VELOCITY,
      Math.min(MAX_EDITABLE_VELOCITY, Math.round(parsed)),
    );
    if (
      isCompareReadOnly ||
      interactionMode !== "repair" ||
      pianoRollViewMode !== "piano" ||
      selectedNoteIds.size === 0
    ) {
      return;
    }
    dispatchEditorCommand({
      kind: "setNoteVelocity",
      noteIds: Array.from(selectedNoteIds),
      velocity,
    });
    setExportResult(null);
  }
  function handleNoteRepairAction(
    action:
      | "transposeUp"
      | "transposeDown"
      | "nudgeEarlier"
      | "nudgeLater"
      | "resizeEarlier"
      | "resizeLater"
      | "delete",
  ) {
    if (
      isCompareReadOnly ||
      interactionMode !== "repair" ||
      pianoRollViewMode !== "piano" ||
      selectedNoteIds.size === 0
    ) {
      return;
    }
    const noteIds = Array.from(selectedNoteIds);
    switch (action) {
      case "transposeUp":
        dispatchEditorCommand({ kind: "transposeNotes", noteIds, semitones: 1 });
        break;
      case "transposeDown":
        dispatchEditorCommand({ kind: "transposeNotes", noteIds, semitones: -1 });
        break;
      case "nudgeEarlier":
        dispatchEditorCommand({ kind: "nudgeNotes", noteIds, deltaTicks: -noteRepairStepTicks });
        break;
      case "nudgeLater":
        dispatchEditorCommand({ kind: "nudgeNotes", noteIds, deltaTicks: noteRepairStepTicks });
        break;
      case "resizeEarlier":
        dispatchEditorCommand({
          kind: "resizeNoteEnds",
          noteIds,
          deltaTicks: -noteRepairStepTicks,
        });
        break;
      case "resizeLater":
        dispatchEditorCommand({ kind: "resizeNoteEnds", noteIds, deltaTicks: noteRepairStepTicks });
        break;
      case "delete":
        dispatchEditorCommand({ kind: "deleteNotes", noteIds });
        setSelectedNoteIds(new Set());
        break;
    }
    setExportResult(null);
  }
  function handleToggleRangeMode() {
    if (interactionMode === "range") {
      setInteractionMode("select");
      return;
    }
    if (!currentViewCapabilities.pitchRangeMarkers) {
      return;
    }
    setInteractionMode("range");
  }

  function handleSetPianoRollViewMode(nextViewMode: PianoRollViewMode) {
    const targetCapabilities = resolveViewCapabilities(nextViewMode);
    if (
      (interactionMode === "range" && !targetCapabilities.pitchRangeMarkers) ||
      (interactionMode === "repair" && nextViewMode !== "piano")
    ) {
      return;
    }
    if (interactionMode === "paint" && !supportsPaintTool(targetCapabilities, paintTool)) {
      return;
    }
    setPianoRollViewMode(nextViewMode);
  }

  function handleAcceptCurrentReviewNote() {
    if (!currentFlaggedNote) {
      return;
    }
    dispatchEditorCommand({
      kind: "assignNotes",
      noteIds: [currentFlaggedNote.id],
      voiceId: currentFlaggedNote.voiceId,
    });
    setSkippedReviewNoteIds((current) => {
      const next = new Set(current);
      next.delete(currentFlaggedNote.id);
      return next;
    });
    setExportResult(null);
  }

  function handleAssignCurrentReviewNote(voiceId: string) {
    if (!currentFlaggedNote || voiceId === "") {
      return;
    }
    dispatchEditorCommand({ kind: "assignNotes", noteIds: [currentFlaggedNote.id], voiceId });
    setSkippedReviewNoteIds((current) => {
      const next = new Set(current);
      next.delete(currentFlaggedNote.id);
      return next;
    });
    setSelectedNoteIds(new Set([currentFlaggedNote.id]));
    setExportResult(null);
  }

  function handleSkipCurrentReviewNote() {
    if (!currentFlaggedNote) {
      return;
    }
    setSkippedReviewNoteIds((current) => new Set(current).add(currentFlaggedNote.id));
  }
  function handleReviewStep(direction: 1 | -1) {
    const currentStartTick = selectedNote ? selectedNote.startTick : null;
    const nextId = findNextFlaggedNoteId(flaggedNotes, currentStartTick, direction);
    if (nextId) {
      setSelectedNoteIds(new Set([nextId]));
    }
  }

  function handleConflictStep(direction: 1 | -1) {
    const currentStartTick =
      selectedNotes.length > 0 ? Math.min(...selectedNotes.map((note) => note.startTick)) : null;
    const nextConflict = findNextConflict(voiceConflicts, currentStartTick, direction);
    if (nextConflict) {
      setSelectedNoteIds(new Set(nextConflict.noteIds));
    }
  }

  function handleSmartFix(suggestion: SmartFixSuggestion) {
    if (isCompareReadOnly) {
      return;
    }

    switch (suggestion.action.type) {
      case "select":
        setSelectedNoteIds(new Set(suggestion.action.noteIds));
        break;
      case "assign":
        applyNoteReassignment(suggestion.action.noteIds, suggestion.action.targetVoiceId);
        setSelectedNoteIds(new Set(suggestion.action.noteIds));
        setActiveVoiceId(suggestion.action.targetVoiceId);
        break;
      case "merge":
        handleMergeVoice(suggestion.action.sourceVoiceId, suggestion.action.targetVoiceId);
        setActiveVoiceId(suggestion.action.targetVoiceId);
        break;
    }
  }
  function voiceLabelFor(voiceId: string): string {
    return displayedProject?.voices.find((voice) => voice.id === voiceId)?.label ?? voiceId;
  }

  function handleStepDisagreement(direction: 1 | -1) {
    if (!disagreementMap) {
      return;
    }
    const next = findNextDisagreement(disagreementMap, currentDisagreementNoteId, direction);
    if (next) {
      setCurrentDisagreementNoteId(next.noteId);
      setSelectedNoteIds(new Set([next.noteId]));
    }
  }

  /**
   * Both verdicts go through the ordinary reassignment path, so both are one
   * undo step. "Keep" assigns the note to the voice it is already in, which
   * looks like a no-op but is the point: it records a manual override, which
   * locks the note, which removes it from the queue and from every future
   * re-run's search. Deciding to keep something is a decision worth storing.
   */
  function handleResolveDisagreement(verdict: "alternative" | "current") {
    if (!currentDisagreement || isCompareReadOnly) {
      return;
    }
    const targetVoiceId =
      verdict === "alternative"
        ? currentDisagreement.suggestedVoiceId
        : currentDisagreement.currentVoiceId;
    if (!targetVoiceId) {
      return;
    }
    applyNoteReassignment([currentDisagreement.noteId], targetVoiceId);
    handleStepDisagreement(1);
  }

  /**
   * Applies the selection's assignment to the same notes in every other
   * copy of their repeated bars.
   *
   * Batched one call per distinct voice, so a propagation that spreads a
   * single voice — the common case — is one undo step. Spreading several
   * voices at once costs one step per voice, which is the honest cost of
   * reusing the ordinary reassignment path rather than inventing a
   * compound command for it.
   */
  function handlePropagateRepeats() {
    if (!repeatPropagation || repeatPropagation.targets.length === 0 || isCompareReadOnly) {
      return;
    }
    for (const batch of propagationByVoice(repeatPropagation)) {
      applyNoteReassignment(batch.noteIds, batch.voiceId);
    }
    setSelectedNoteIds(
      (current) => new Set([...current, ...repeatPropagation.targets.map((t) => t.noteId)]),
    );
  }

  function sameSelection(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
    return left.size === right.size && [...left].every((noteId) => right.has(noteId));
  }

  function handleExpandSelection() {
    if (!displayedProject || selectedNoteIds.size === 0) {
      return;
    }
    const step = expandSelection(selectedNoteIds, {
      notes: displayedProject.notes,
      bars: barGrid,
      ppq: displayedProject.ppq,
      arpeggioByNoteId: arpeggioByNoteIdForLadder,
      repeatSiteIndex: repeatSiteIndex,
      maxPitchJumpSemitones: wandReach,
    });
    if (!step) {
      return;
    }

    const ladder = selectionLadderRef.current;
    // A selection the user built by other means starts a fresh ladder, so
    // contract can never step back into a history that no longer describes
    // what is on screen.
    const history =
      ladder && sameSelection(ladder.produced, selectedNoteIds)
        ? ladder.history
        : [new Set(selectedNoteIds)];
    const next = new Set(step.noteIds);
    selectionLadderRef.current = { history: [...history, next], produced: next };
    setSelectedNoteIds(next);
    setSelectionLadderLevel(describeSelectionLevel(step.level));
  }

  function handleContractSelection() {
    const ladder = selectionLadderRef.current;
    if (!ladder || !sameSelection(ladder.produced, selectedNoteIds) || ladder.history.length < 2) {
      return;
    }
    const history = ladder.history.slice(0, -1);
    const previous = history[history.length - 1];
    selectionLadderRef.current = { history, produced: previous };
    setSelectedNoteIds(new Set(previous));
    setSelectionLadderLevel(history.length === 1 ? null : selectionLadderLevel);
  }

  function handleSelectAllDisagreements() {
    if (!disagreementMap) {
      return;
    }
    setSelectedNoteIds(disagreementNoteIds(disagreementMap));
  }

  function handleInspectDiagnosticVoice(voiceId: string) {
    if (!displayedProject) {
      return;
    }

    setActiveVoiceId(voiceId);
    setSoloVoiceId(voiceId);
    setSelectedNoteIds(new Set(noteIdsForVoice(displayedProject.notes, voiceId)));
  }

  function handleInspectDiagnosticNoteIds(voiceId: string, noteIds: readonly string[]) {
    setActiveVoiceId(voiceId);
    setSoloVoiceId(voiceId);
    setSelectedNoteIds(new Set(noteIds));
  }
  function handleSelectVoiceSwatch(voiceId: string) {
    setActiveVoiceId((current) => (current === voiceId ? null : voiceId));
    if (!displayedProject) {
      return;
    }
    setSelectedNoteIds(new Set(noteIdsForVoice(displayedProject.notes, voiceId)));
  }

  const overlayContext: CommandAvailabilityContext = {
    ...commandAvailabilityContext,
    sculptingOpen: extractionSelectionRef.current?.sculpting() ?? false,
  };
  const keyboardOverlays = (
    <>
      {isShortcutHelpOpen ? (
        <ShortcutCheatsheet
          context={overlayContext}
          mac={IS_MAC_PLATFORM}
          onClose={() => setIsShortcutHelpOpen(false)}
        />
      ) : null}
      {isCommandPaletteOpen ? (
        <CommandPalette
          context={overlayContext}
          mac={IS_MAC_PLATFORM}
          onRun={(command) => runKeyboardCommandRef.current(command)}
          onClose={() => setIsCommandPaletteOpen(false)}
        />
      ) : null}
    </>
  );
  const dropOverlay = isDragOver ? (
    <div className="drop-overlay" role="status" aria-live="polite">
      <p>
        Drop a .mid to import, or a .cvsproj to open a saved session
        {displayedProject ? ", or an audio file to use as the reference recording" : ""}
      </p>
    </div>
  ) : null;

  const autosaveIndicator = (
    <AutosaveIndicator
      status={recovery.status}
      isDirty={hasUnsavedChanges}
      onRetry={() => void recovery.flushNow()}
    />
  );
  const waitingRecoveries = recovery.slots.filter((slot) => slot.discardedAt === null).length;
  const recoveryButton =
    recovery.slots.length > 0 && !recovery.isPromptOpen ? (
      <button
        type="button"
        className="link-button recovery-open"
        onClick={() => {
          recovery.openPrompt();
          void recovery.refreshSlots();
        }}
      >
        {waitingRecoveries > 0 ? `Recover unsaved work (${waitingRecoveries})` : "Recover…"}
      </button>
    ) : null;
  const recoveryPanel = recovery.isPromptOpen ? (
    <RecoveryPanel
      slots={recovery.slots}
      busy={isRecoveryBusy}
      onRestore={(slotId) => void handleRestoreRecovery(slotId)}
      onDiscard={(slotId) => void runRecoveryAction(() => recovery.discardSlot(slotId))}
      onDelete={(slotId) => void runRecoveryAction(() => recovery.deleteSlot(slotId))}
      onClose={recovery.closePrompt}
    />
  ) : null;

  if (isExtractionOpen) {
    const sessionBusy = isSavingSession || isOpeningSession || isImporting || isExporting;
    return (
      <main className="extraction-shell">
        {dropOverlay}
        <header className="extraction-header">
          <button type="button" onClick={() => changeExtractionWorkspace({ isOpen: false })}>
            ← Separation editor
          </button>
          <span className="reconstruction-workspace-label">Reconstruction</span>
          <h1 title={displayedProject.fileName}>{displayedProject.fileName}</h1>
          <span className={hasUnsavedChanges ? "session-name unsaved" : "session-name"}>
            {sessionLabel}
          </span>
          {sessionStatus ? <span className="session-status">{sessionStatus}</span> : null}
          {autosaveIndicator}
          {recoveryButton}
          <span className="extraction-header-actions">
            <button
              type="button"
              title={undoTitle}
              disabled={history.past.length === 0}
              onClick={handleUndo}
            >
              Undo
            </button>
            <button
              type="button"
              title={redoTitle}
              disabled={history.future.length === 0}
              onClick={handleRedo}
            >
              Redo
            </button>
            <button type="button" disabled={sessionBusy} onClick={() => void handleImport()}>
              Import MIDI
            </button>
            <button type="button" disabled={sessionBusy} onClick={() => void handleOpenSession()}>
              Open session
            </button>
            <button type="button" disabled={sessionBusy} onClick={() => void handleSaveSession()}>
              Save session
            </button>
            <button
              type="button"
              disabled={sessionBusy}
              onClick={() => void handleSaveSession(true)}
            >
              Save as...
            </button>
            <button type="button" onClick={() => setIsShortcutHelpOpen(true)}>
              Shortcuts
            </button>
          </span>
        </header>
        {recoveryPanel}
        <div className="extraction-alerts">
          {[error, exportError, sessionError].map((problem) =>
            problem ? (
              <p key={problem.code} className="extraction-alert danger" role="alert">
                <strong>{problem.code}</strong> {problem.message}
              </p>
            ) : null,
          )}
          {visibleExportResult && exportVerificationPresentation ? (
            <div
              className={`extraction-alert ${exportVerificationPresentation.tone}`}
              role="status"
              aria-label="Export result"
            >
              <p>
                <strong>
                  Exported {visibleExportResult.noteCount.toLocaleString()} notes in{" "}
                  {visibleExportResult.trackCount} tracks.
                </strong>{" "}
                {exportVerificationPresentation.heading}. {exportVerificationPresentation.metadata}
              </p>
              <button type="button" onClick={() => setExportResult(null)}>
                Dismiss
              </button>
            </div>
          ) : null}
        </div>
        <ExtractionWorkspace
          key={extractionWorkspaceKey}
          viewportKey={extractionWorkspaceKey}
          viewportRef={extractionViewportRef}
          project={displayedProject}
          importedNotes={project?.notes}
          extraction={editorDocument.extraction}
          harmony={editorDocument.harmony}
          settings={extractionWorkspace}
          onSettingsChange={changeExtractionWorkspace}
          dispatch={dispatchExtraction}
          dispatchNotes={dispatchReconstructionNotes}
          documentId={editorDocument.documentId}
          instrument={instrument}
          onInstrumentChange={setInstrument}
          loop={passageLoop}
          onLoopChange={changePassageLoop}
          reference={reference}
          isExporting={isExporting}
          onExport={() => void handleExport("parts")}
          commandRef={extractionCommandRef}
          selectionRef={extractionSelectionRef}
        />
        {keyboardOverlays}
      </main>
    );
  }

  return (
    <main
      className="app-shell"
      onPointerDownCapture={(event) => {
        const target = event.target;
        referenceKeyboardLockRef.current =
          target instanceof Element && target.closest("[data-reference-pane='true']") !== null;
      }}
    >
      {dropOverlay}

      <header className="app-header">
        <div>
          <h1>Chiptune Voice Separator</h1>
          <p>{status}</p>
          <p className="session-identity">
            <span className={hasUnsavedChanges ? "session-name unsaved" : "session-name"}>
              {sessionLabel}
            </span>
            {sessionStatus ? <span className="session-status">{sessionStatus}</span> : null}
            {autosaveIndicator}
            {recoveryButton}
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="secondary-button"
            title={undoTitle}
            onClick={handleUndo}
            disabled={history.past.length === 0 || isReassigning || isCompareReadOnly}
          >
            Undo
          </button>
          <button
            type="button"
            className="secondary-button"
            title={redoTitle}
            onClick={handleRedo}
            disabled={history.future.length === 0 || isReassigning || isCompareReadOnly}
          >
            Redo
          </button>
          <MidiImportButton
            disabled={isImporting || isExporting || isReassigning || isCompareReadOnly}
            onImport={() => void handleImport()}
          />
          <MidiExportButton
            disabled={
              !displayedProject || isImporting || isExporting || isReassigning || isCompareReadOnly
            }
            onExport={() => void handleExport()}
          />
          <span className="header-action-divider" aria-hidden="true" />
          <button
            type="button"
            className="secondary-button"
            onClick={() => setIsShortcutHelpOpen(true)}
            title={`Keyboard shortcuts (?) and command palette (${IS_MAC_PLATFORM ? "Cmd" : "Ctrl"}+K)`}
          >
            Shortcuts
          </button>
          <span className="header-action-divider" aria-hidden="true" />
          <button
            type="button"
            className="secondary-button"
            onClick={() => void handleSaveSession()}
            disabled={!project || isSavingSession || isOpeningSession}
            title="Save this session, including corrections, snapshots and comparison branches (Ctrl+S)"
          >
            {isSavingSession ? "Saving..." : "Save session"}
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => void handleSaveSession(true)}
            disabled={!project || isSavingSession || isOpeningSession}
          >
            Save as...
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => void handleOpenSession()}
            disabled={isSavingSession || isOpeningSession || isImporting}
          >
            {isOpeningSession ? "Opening..." : "Open session"}
          </button>
        </div>
      </header>

      <section
        className={
          isEditorFullscreen ? "editor-workspace editor-workspace-fullscreen" : "editor-workspace"
        }
        aria-label="MIDI editor workspace"
      >
        {displayedProject ? (
          <section className="piano-roll-toolbar">
            <button
              type="button"
              className="primary-button"
              disabled={compareState !== null || isReassigning}
              title={
                compareState !== null
                  ? "Close the comparison first"
                  : "Move notes into parts you define, keeping their exact timing"
              }
              onClick={() => {
                playback.stop();
                changeExtractionWorkspace({ isOpen: true });
              }}
            >
              Part extraction
            </button>
            <button
              type="button"
              className="secondary-button"
              aria-pressed={analysisLabOpen}
              onClick={() => setAnalysisLabOpen((open) => !open)}
            >
              Analysis Laboratory
            </button>
            {compareState?.kind === "editableSnapshot" ? (
              <div className="compare-toolbar-group" aria-label="A/B compare preview controls">
                <div className="compare-view-toggle" role="group" aria-label="Compare view">
                  {(isSplitLayout ? (["A", "B"] as const) : (["A", "B", "diff"] as const)).map(
                    (viewing) => {
                      // In split, the A/B buttons pick the active (editable) side;
                      // in single they pick which side the one canvas shows.
                      const isActive = isSplitLayout
                        ? editorActiveSide === viewing
                        : compareState.viewing === viewing;
                      return (
                        <button
                          key={viewing}
                          type="button"
                          className={isActive ? "secondary-button active" : "secondary-button"}
                          onClick={() =>
                            isSplitLayout && viewing !== "diff"
                              ? handleActivateSide(viewing)
                              : handleSetCompareViewing(viewing)
                          }
                          aria-pressed={isActive ? "true" : "false"}
                        >
                          {viewing === "A" ? "A: Current" : viewing === "B" ? "B: Draft" : "Diff"}
                        </button>
                      );
                    },
                  )}
                </div>
                <button
                  type="button"
                  className={isSplitLayout ? "secondary-button active" : "secondary-button"}
                  onClick={handleToggleSplitLayout}
                  aria-pressed={isSplitLayout ? "true" : "false"}
                  title="Show sides A and B side by side"
                >
                  {isSplitLayout ? "Single view" : "Split view"}
                </button>
                {isSplitLayout ? (
                  <>
                    <div className="compare-view-toggle" role="group" aria-label="Playback monitor">
                      <button
                        type="button"
                        className={
                          monitorOverride === null ? "secondary-button active" : "secondary-button"
                        }
                        onClick={() => setMonitorOverride(null)}
                        aria-pressed={monitorOverride === null ? "true" : "false"}
                        title="Sound whichever side is being edited"
                      >
                        Follow editing
                      </button>
                      {(["A", "B"] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          className={
                            monitorOverride === side
                              ? "secondary-button active"
                              : "secondary-button"
                          }
                          onClick={() => setMonitorOverride(side)}
                          aria-pressed={monitorOverride === side ? "true" : "false"}
                        >
                          Monitor {side}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className={
                        linkVerticalNavigation ? "secondary-button active" : "secondary-button"
                      }
                      onClick={handleToggleVerticalNavigation}
                      aria-pressed={linkVerticalNavigation ? "true" : "false"}
                      title={verticalNavigationTitle}
                    >
                      {verticalNavigationAxisLabel}:{" "}
                      {linkVerticalNavigation ? "linked" : "independent"}
                    </button>
                    {pianoRollViewMode === "voice-lanes" && laneLinkStatus ? (
                      <span className="lane-link-status" role="status" aria-live="polite">
                        {laneLinkStatus}
                      </span>
                    ) : null}
                  </>
                ) : null}
                {pendingCompareExit ? (
                  <span className="compare-exit-confirm" role="alert">
                    Discard side B&rsquo;s unsaved edits?
                    <button type="button" className="secondary-button" onClick={handleExitCompare}>
                      Discard B
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleCancelExitCompare}
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleUseSideB}
                      title="Make side B the working result and keep A as a snapshot"
                    >
                      Use B
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleSaveSideBSnapshot}
                      title="Save the side-B draft as its own snapshot"
                    >
                      Save B
                    </button>
                    <button type="button" className="secondary-button" onClick={handleExitCompare}>
                      Exit compare
                    </button>
                  </>
                )}
              </div>
            ) : compareState?.kind === "externalReference" && externalReferenceName ? (
              <div className="compare-toolbar-group" aria-label="External reference controls">
                <span className="external-reference-name">
                  External reference: {externalReferenceName}
                </span>
                {!isSplitLayout ? (
                  <div
                    className="compare-view-toggle"
                    role="group"
                    aria-label="External reference view"
                  >
                    {(["current", "reference", "diff"] as const).map((viewing) => (
                      <button
                        key={viewing}
                        type="button"
                        className={
                          compareState.viewing === viewing
                            ? "secondary-button active"
                            : "secondary-button"
                        }
                        onClick={() => handleSetExternalReferenceViewing(viewing)}
                        aria-pressed={compareState.viewing === viewing ? "true" : "false"}
                        disabled={viewing === "diff" && !canShowExternalDiff}
                      >
                        {viewing === "current"
                          ? "Current"
                          : viewing === "reference"
                            ? "Reference"
                            : "Diff"}
                      </button>
                    ))}
                  </div>
                ) : null}
                <button
                  type="button"
                  className={isSplitLayout ? "secondary-button active" : "secondary-button"}
                  onClick={handleToggleSplitLayout}
                  aria-pressed={isSplitLayout ? "true" : "false"}
                  title="Show the current document beside the external reference"
                >
                  {isSplitLayout ? "Single view" : "Split view"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void handleStartExternalComparison()}
                  disabled={isExternalComparisonLoading}
                >
                  {isExternalComparisonLoading
                    ? "Replacing external MIDI…"
                    : "Replace external MIDI…"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleCloseExternalComparison}
                >
                  Close external comparison
                </button>
              </div>
            ) : null}
            <button
              type="button"
              className={
                pianoRollViewMode === "piano" ? "secondary-button active" : "secondary-button"
              }
              onClick={() => handleSetPianoRollViewMode("piano")}
              aria-pressed={pianoRollViewMode === "piano" ? "true" : "false"}
            >
              Piano roll
            </button>
            <button
              type="button"
              className={
                pianoRollViewMode === "voice-lanes" ? "secondary-button active" : "secondary-button"
              }
              onClick={() => handleSetPianoRollViewMode("voice-lanes")}
              aria-pressed={pianoRollViewMode === "voice-lanes" ? "true" : "false"}
              disabled={interactionMode === "range" || interactionMode === "repair"}
              title={
                interactionMode === "range"
                  ? RANGE_BLOCKS_VOICE_LANES_MESSAGE
                  : interactionMode === "repair"
                    ? "Exit Repair mode before switching to Voice lanes."
                    : undefined
              }
              aria-describedby={
                interactionMode === "range" ? RANGE_BLOCKS_VOICE_LANES_HINT_ID : undefined
              }
            >
              Voice lanes
            </button>
            <button
              type="button"
              className={isEditorFullscreen ? "secondary-button active" : "secondary-button"}
              onClick={() => setIsEditorFullscreen((current) => !current)}
              aria-pressed={isEditorFullscreen ? "true" : "false"}
            >
              {isEditorFullscreen ? "Exit fullscreen" : "Fullscreen workspace"}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={playback.isPlaying ? playback.pause : playback.play}
              disabled={isImporting || isExporting || isReassigning || isCompareReadOnly}
            >
              {playback.isPlaying ? "Pause" : "Play"}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={playback.stop}
              disabled={isImporting || isExporting || isReassigning || isCompareReadOnly}
            >
              Stop
            </button>
            <button
              type="button"
              className={isLoopEnabled ? "secondary-button active" : "secondary-button"}
              onClick={() => setIsLoopEnabled((current) => !current)}
              disabled={!loopRegion || isCompareReadOnly}
              aria-pressed={isLoopEnabled ? "true" : "false"}
              title={
                loopRegion
                  ? "Repeat the loop region instead of playing to the end"
                  : "Shift-drag the time ruler, or use Loop selection, to set a region first"
              }
            >
              {isLoopEnabled ? "Loop: on" : "Loop: off"}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={handleSetLoopFromSelection}
              disabled={selectedNoteIds.size === 0 || isCompareReadOnly}
              title="Loop the tick range spanned by the selected notes"
            >
              Loop selection
            </button>
            {loopRegion ? (
              <span className="playback-loop" role="status">
                Loop {formatPlaybackTime(tickToSeconds(tempoMap, loopRegion.startTick))}-
                {formatPlaybackTime(tickToSeconds(tempoMap, loopRegion.endTick))}
                <button
                  type="button"
                  className="playback-loop-clear"
                  onClick={handleClearLoop}
                  aria-label="Clear loop region"
                >
                  ×
                </button>
              </span>
            ) : null}
            <label className="instrument-label">
              Sound
              <select
                className="instrument-select"
                value={instrument}
                onChange={(event) => setInstrument(event.target.value as Instrument)}
                aria-label="Playback instrument"
              >
                <option value="chiptune">Chiptune</option>
                <option value="piano">Piano</option>
              </select>
            </label>
            <button
              type="button"
              className={isAuditionEnabled ? "secondary-button active" : "secondary-button"}
              onClick={() => setIsAuditionEnabled((current) => !current)}
              aria-pressed={isAuditionEnabled ? "true" : "false"}
              title="Play a short blip for notes as you click or paint them"
            >
              {isAuditionEnabled ? "Audition: on" : "Audition: off"}
            </button>
            <span className="playback-time">
              {formatPlaybackTime(playbackCurrentSeconds)} /{" "}
              {formatPlaybackTime(playbackDurationSeconds)}
            </span>
            {compareState ? (
              <span className="playback-monitor" role="status">
                Sounding: {monitoredSide === "B" ? "B (Draft)" : "A (Current)"}
              </span>
            ) : null}
            {monitorMappingMessage ? (
              <span className="playback-scope-message" role="status">
                {monitorMappingMessage}
              </span>
            ) : null}
            <label
              className="playback-scope-label"
              title={
                !canUseChangedPlaybackScope
                  ? "Changed notes scope requires a comparable diff with changed notes."
                  : !canUseFlaggedPlaybackScope
                    ? "Select a flagged note to enable that scope."
                    : undefined
              }
            >
              Scope
              <select
                className="playback-scope-select"
                value={playbackScopeMode}
                onChange={(event) => setPlaybackScopeMode(event.target.value as PlaybackScopeMode)}
                aria-label="Playback scope"
                disabled={isCompareReadOnly}
              >
                <option value="all">All notes</option>
                <option value="selected">Selected notes</option>
                <option value="voice" disabled={!canUseVoicePlaybackScope}>
                  Current voice
                </option>
                <option value="changed" disabled={!canUseChangedPlaybackScope}>
                  Changed notes
                </option>
                <option value="flagged" disabled={!canUseFlaggedPlaybackScope}>
                  Around flagged note
                </option>
              </select>
            </label>
            {playback.blockedReason ? (
              <span className="playback-scope-message" role="status">
                {playback.blockedReason}
              </span>
            ) : null}
            <button
              type="button"
              className={
                interactionMode === "repair" ? "secondary-button active" : "secondary-button"
              }
              onClick={handleToggleRepairMode}
              aria-pressed={interactionMode === "repair" ? "true" : "false"}
              disabled={
                isCompareReadOnly || (interactionMode !== "repair" && pianoRollViewMode !== "piano")
              }
              title={
                pianoRollViewMode === "voice-lanes"
                  ? "Repair mode is available in the Piano roll only."
                  : "Repair selected notes with buttons or keyboard shortcuts"
              }
            >
              {interactionMode === "repair" ? "Repair mode: on" : "Repair mode: off"}
            </button>
            {interactionMode === "repair" ? (
              <div className="paint-toolbar" aria-label="Note repair actions">
                <div className="paint-tool-segment" role="group" aria-label="Repair tool">
                  <button
                    type="button"
                    className={
                      repairTool === "edit" ? "paint-tool-button active" : "paint-tool-button"
                    }
                    onClick={() => setRepairTool("edit")}
                    aria-pressed={repairTool === "edit" ? "true" : "false"}
                    title="Move and resize the selected notes"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={
                      repairTool === "draw" ? "paint-tool-button active" : "paint-tool-button"
                    }
                    onClick={() => setRepairTool("draw")}
                    aria-pressed={repairTool === "draw" ? "true" : "false"}
                    disabled={!activeVoiceId}
                    title={
                      activeVoiceId
                        ? "Draw a missing note into the active voice"
                        : "Choose an active voice (press 1-9) before drawing notes."
                    }
                  >
                    Draw
                  </button>
                </div>
                {repairTool === "draw" ? (
                  activeVoiceId ? (
                    <span className="paint-voice-chip" title="The voice a drawn note is locked to">
                      <span
                        className="paint-voice-chip-swatch"
                        style={{
                          backgroundColor: getVoiceFillColor(
                            displayedPresentationKeyByVoiceId.get(activeVoiceId) ?? activeVoiceId,
                          ),
                        }}
                      />
                      {displayedProject?.voices.find((voice) => voice.id === activeVoiceId)
                        ?.label ?? activeVoiceId}
                    </span>
                  ) : (
                    <span className="paint-voice-chip empty">No voice — press 1-9</span>
                  )
                ) : null}
                <label className="paint-size-control">
                  <input
                    type="checkbox"
                    checked={noteRepairGrid.enabled}
                    onChange={(event) =>
                      setNoteRepairGrid((current) => ({
                        ...current,
                        enabled: event.target.checked,
                      }))
                    }
                  />
                  Snap
                </label>
                <label className="paint-size-control">
                  Grid
                  <select
                    value={noteRepairGrid.denominator}
                    onChange={(event) =>
                      setNoteRepairGrid((current) => ({
                        ...current,
                        denominator: Number(event.target.value) as NoteRepairGrid["denominator"],
                      }))
                    }
                    aria-label="Repair snap grid"
                  >
                    <option value={4}>Quarter</option>
                    <option value={8}>Eighth</option>
                    <option value={16}>Sixteenth</option>
                    <option value={32}>Thirty-second</option>
                  </select>
                </label>
                <span className="paint-voice-chip">
                  {selectedNoteIds.size} selected · {noteRepairStepTicks} tick step
                </span>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleNoteRepairAction("transposeDown")}
                  disabled={selectedNoteIds.size === 0}
                >
                  − semitone
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleNoteRepairAction("transposeUp")}
                  disabled={selectedNoteIds.size === 0}
                >
                  + semitone
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleNoteRepairAction("nudgeEarlier")}
                  disabled={selectedNoteIds.size === 0}
                >
                  Earlier
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleNoteRepairAction("nudgeLater")}
                  disabled={selectedNoteIds.size === 0}
                >
                  Later
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleNoteRepairAction("resizeEarlier")}
                  disabled={selectedNoteIds.size === 0}
                >
                  Shorten
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleNoteRepairAction("resizeLater")}
                  disabled={selectedNoteIds.size === 0}
                >
                  Extend
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleNoteRepairAction("delete")}
                  disabled={selectedNoteIds.size === 0}
                >
                  Delete selected
                </button>
              </div>
            ) : null}{" "}
            <button
              type="button"
              className={
                interactionMode === "paint" ? "secondary-button active" : "secondary-button"
              }
              onClick={handleTogglePaintMode}
              aria-pressed={interactionMode === "paint" ? "true" : "false"}
              disabled={
                isCompareReadOnly ||
                (interactionMode !== "paint" &&
                  !supportsPaintTool(currentViewCapabilities, paintTool))
              }
            >
              {interactionMode === "paint" ? "Paint mode: on" : "Paint mode: off"}
            </button>
            {interactionMode === "paint" ? (
              <div className="paint-toolbar">
                <div className="paint-tool-segment" role="group" aria-label="Paint tool">
                  <button
                    type="button"
                    className={
                      paintTool === "pencil" ? "paint-tool-button active" : "paint-tool-button"
                    }
                    onClick={() => handleSelectPaintTool("pencil")}
                    aria-pressed={paintTool === "pencil" ? "true" : "false"}
                    disabled={
                      isCompareReadOnly || !supportsPaintTool(currentViewCapabilities, "pencil")
                    }
                    title="Pencil — paint exactly the note under the cursor (P)"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <path d="M11.5 2.5l2 2L5 13l-2.7.7.7-2.7z" strokeLinejoin="round" />
                    </svg>
                    <span>Pencil</span>
                  </button>
                  <button
                    type="button"
                    className={
                      paintTool === "brush" ? "paint-tool-button active" : "paint-tool-button"
                    }
                    onClick={() => handleSelectPaintTool("brush")}
                    aria-pressed={paintTool === "brush" ? "true" : "false"}
                    disabled={
                      isCompareReadOnly || !supportsPaintTool(currentViewCapabilities, "brush")
                    }
                    title="Brush — paint every note inside the round brush (B)"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <path
                        d="M13.5 2.5c-2.2.6-5 3.1-6.5 5.1l1.4 1.4c2-1.5 4.5-4.3 5.1-6.5z"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M6.3 8.4c-1.6.1-3 1.6-3 4.1 2.5 0 4-1.4 4.1-3z"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Brush</span>
                  </button>
                  <button
                    type="button"
                    className={
                      paintTool === "lasso" ? "paint-tool-button active" : "paint-tool-button"
                    }
                    onClick={() => handleSelectPaintTool("lasso")}
                    aria-pressed={paintTool === "lasso" ? "true" : "false"}
                    disabled={
                      isCompareReadOnly || !supportsPaintTool(currentViewCapabilities, "lasso")
                    }
                    title="Lasso — draw a loop and paint every enclosed note (L)"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <ellipse cx="8" cy="6" rx="5.5" ry="3.5" />
                      <path
                        d="M4.5 8.8c-1 1.2-.4 2.8 1 3.2 1.2.3 2.4-.3 2.7-1.4"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>Lasso</span>
                  </button>
                  <button
                    type="button"
                    className={
                      paintTool === "wand" ? "paint-tool-button active" : "paint-tool-button"
                    }
                    onClick={() => handleSelectPaintTool("wand")}
                    aria-pressed={paintTool === "wand" ? "true" : "false"}
                    disabled={
                      isCompareReadOnly || !supportsPaintTool(currentViewCapabilities, "wand")
                    }
                    title="Wand — click a note to paint its whole connected phrase (W)"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <path d="M3 13l6.5-6.5" strokeLinecap="round" />
                      <path
                        d="M11.5 1.8v2.4M11.5 6.4v1.4M9.2 4.1h1.4M12.4 4.1h1.9"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>Wand</span>
                  </button>
                  <button
                    type="button"
                    className={
                      paintTool === "follow" ? "paint-tool-button active" : "paint-tool-button"
                    }
                    onClick={() => handleSelectPaintTool("follow")}
                    aria-pressed={paintTool === "follow" ? "true" : "false"}
                    disabled={
                      isCompareReadOnly || !supportsPaintTool(currentViewCapabilities, "follow")
                    }
                    title="Follow — drag along one melodic line and paint only that line, however dense the texture (F)"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <path d="M1.5 11.5C4 11.5 4 5 6.5 5s2.5 6.5 5 6.5" strokeLinecap="round" />
                      <circle cx="14" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
                    </svg>
                    <span>Follow</span>
                  </button>
                </div>
                <div className="paint-mask-controls" aria-label="Paint protection">
                  <label title="Leave notes you have already corrected by hand untouched, however wide the stroke">
                    <input
                      type="checkbox"
                      checked={paintMask.protectLocked}
                      onChange={(event) =>
                        setPaintMask((current) => ({
                          ...current,
                          protectLocked: event.target.checked,
                        }))
                      }
                    />
                    Protect corrected
                  </label>
                  <label title="Paint only notes the separator was unsure about, leaving confident ones alone">
                    <input
                      type="checkbox"
                      checked={paintMask.onlyFlagged}
                      onChange={(event) =>
                        setPaintMask((current) => ({
                          ...current,
                          onlyFlagged: event.target.checked,
                        }))
                      }
                    />
                    Flagged only
                  </label>
                </div>
                {paintTool === "follow" || paintTool === "wand" ? (
                  <label
                    className="paint-size-control"
                    title="Max pitch jump (semitones) the wand's phrase fill will cross"
                  >
                    Reach
                    <input
                      type="range"
                      min={MIN_WAND_REACH}
                      max={MAX_WAND_REACH}
                      value={wandReach}
                      onChange={(event) => setWandReach(clampWandReach(Number(event.target.value)))}
                      aria-label="Wand reach"
                    />
                    <span className="paint-size-value">{wandReach} st</span>
                  </label>
                ) : null}
                {paintTool === "brush" ? (
                  <label
                    className="paint-size-control"
                    title="Brush size — also [ and ] keys, or Alt+scroll over the roll"
                  >
                    Size
                    <input
                      type="range"
                      min={MIN_BRUSH_RADIUS}
                      max={MAX_BRUSH_RADIUS}
                      value={brushRadius}
                      onChange={(event) =>
                        setBrushRadius(clampBrushRadius(Number(event.target.value)))
                      }
                      aria-label="Brush size"
                    />
                    <span className="paint-size-value">{brushRadius * 2}px</span>
                  </label>
                ) : null}
                {activeVoiceId ? (
                  <span className="paint-voice-chip" title="The voice this stroke paints into">
                    <span
                      className="paint-voice-chip-swatch"
                      style={{
                        backgroundColor: getVoiceFillColor(
                          displayedPresentationKeyByVoiceId.get(activeVoiceId) ?? activeVoiceId,
                        ),
                      }}
                    />
                    {displayedProject.voices.find((voice) => voice.id === activeVoiceId)?.label ??
                      activeVoiceId}
                  </span>
                ) : (
                  <span className="paint-voice-chip empty">No voice — press 1-9</span>
                )}
              </div>
            ) : null}
            <button
              type="button"
              className={
                interactionMode === "range" ? "secondary-button active" : "secondary-button"
              }
              onClick={handleToggleRangeMode}
              aria-pressed={interactionMode === "range" ? "true" : "false"}
              disabled={
                isCompareReadOnly ||
                (interactionMode !== "range" && !currentViewCapabilities.pitchRangeMarkers)
              }
              title={
                pianoRollViewMode === "voice-lanes" ? VOICE_LANES_BLOCK_RANGE_MESSAGE : undefined
              }
              aria-describedby={
                pianoRollViewMode === "voice-lanes" ? VOICE_LANES_BLOCK_RANGE_HINT_ID : undefined
              }
            >
              {interactionMode === "range" ? "Range markers: on" : "Range markers: off"}
            </button>
            <button
              type="button"
              className={isConfidenceHeatOn ? "secondary-button active" : "secondary-button"}
              onClick={() => setIsConfidenceHeatOn((current) => !current)}
              aria-pressed={isConfidenceHeatOn ? "true" : "false"}
              title="Color notes by assignment confidence instead of voice (H)"
            >
              {isConfidenceHeatOn ? "Confidence heat: on" : "Confidence heat: off"}
            </button>
            {isConfidenceHeatOn ? (
              <span className="confidence-heat-legend">
                <span aria-hidden="true">uncertain</span>
                <span className="confidence-heat-gradient" aria-hidden="true" />
                <span aria-hidden="true">certain</span>
              </span>
            ) : null}
            <button
              type="button"
              className={showArpeggioFigures ? "secondary-button active" : "secondary-button"}
              onClick={() => setShowArpeggioFigures((current) => !current)}
              aria-pressed={showArpeggioFigures ? "true" : "false"}
              title="Outline runs that cycle through a chord — a fast arpeggio is one musical object, not a pile of large leaps (A)"
            >
              {showArpeggioFigures ? "Arpeggios: on" : "Arpeggios: off"}
            </button>
            <button
              type="button"
              className={showVoiceThreads ? "secondary-button active" : "secondary-button"}
              onClick={() => setShowVoiceThreads((current) => !current)}
              aria-pressed={showVoiceThreads ? "true" : "false"}
              title="Join each voice's notes into a line — a good separation reads as smooth parallel curves, a bad one as a thread that zigzags (T)"
            >
              {showVoiceThreads ? "Voice threads: on" : "Voice threads: off"}
            </button>
            {interactionMode === "range" ? (
              <span id={RANGE_BLOCKS_VOICE_LANES_HINT_ID} className="piano-roll-toolbar-hint">
                {RANGE_BLOCKS_VOICE_LANES_MESSAGE}
              </span>
            ) : null}
            {pianoRollViewMode === "voice-lanes" ? (
              <span id={VOICE_LANES_BLOCK_RANGE_HINT_ID} className="piano-roll-toolbar-hint">
                {VOICE_LANES_BLOCK_RANGE_MESSAGE}
              </span>
            ) : null}
            {interactionMode === "paint" ? (
              <span className="piano-roll-toolbar-hint">
                {(() => {
                  if (!activeVoiceId) {
                    return "Click a voice swatch above or press 1-9 to choose what to paint.";
                  }
                  const voiceLabel =
                    displayedProject.voices.find((voice) => voice.id === activeVoiceId)?.label ??
                    activeVoiceId;
                  if (paintTool === "brush") {
                    return `Drag the brush to paint notes into ${voiceLabel} — hold Alt to remove from the stroke.`;
                  }
                  if (paintTool === "lasso") {
                    return `Draw a loop around notes to paint notes into ${voiceLabel}.`;
                  }
                  if (paintTool === "wand") {
                    return `Click a note to paint its connected phrase into ${voiceLabel} — Reach sets the max pitch jump.`;
                  }
                  if (paintTool === "follow") {
                    return `Drag along one line to paint just that line into ${voiceLabel} — Reach sets the max pitch jump it will follow.`;
                  }
                  return `Click or drag to paint notes into ${voiceLabel}.`;
                })()}
              </span>
            ) : interactionMode === "range" ? (
              <span className="piano-roll-toolbar-hint">
                Drag marker handles in the left piano-roll gutter, then apply the pitch ranges.
              </span>
            ) : null}
          </section>
        ) : null}

        {analysisLabOpen && displayedProject ? (
          <AnalysisLabPanel
            key={
              editorBranch.branchId +
              ":" +
              editorDocument.documentId +
              ":" +
              (analysisLab.model?.input.key ?? "pending")
            }
            lab={analysisLab}
            selectedNotes={selectedNoteIds}
            tick={playback.currentTick}
            selectNotes={setSelectedNoteIds}
          />
        ) : null}
        <section className="editor-grid">
          {isSplitLayout && (comparisonProjection.sideB || comparisonProjection.reference) ? (
            <div
              className="editor-split"
              aria-label={
                comparisonProjection.reference
                  ? "Split comparison of current document and external reference"
                  : "Split comparison of sides A and B"
              }
            >
              {renderComparisonPane(comparisonProjection.sideA)}
              {comparisonProjection.sideB
                ? renderComparisonPane(comparisonProjection.sideB)
                : comparisonProjection.reference
                  ? renderComparisonPane(comparisonProjection.reference)
                  : null}
            </div>
          ) : (
            <PianoRoll
              analysisOverlay={
                singleComparisonPane.kind === "editable" &&
                singleComparisonPane.side === editorActiveSide
                  ? analysisLab.overlay
                  : null
              }
              project={pianoRollProject}
              presentationKeyByVoiceId={singleComparisonPane.presentationKeyByVoiceId}
              selectedNoteIds={
                singleComparisonPane.kind === "reference" ? EMPTY_NOTE_IDS : selectedNoteIds
              }
              onSelectionChange={
                isCompareReadOnly || singleComparisonPane.kind === "reference"
                  ? () => {}
                  : setSelectedNoteIds
              }
              soloVoiceId={pianoRollSoloVoiceId}
              interactionMode={
                singleComparisonPane.kind === "reference" ? "select" : interactionMode
              }
              activeVoiceId={singleComparisonPane.kind === "reference" ? null : activeVoiceId}
              onPaintNotes={singleComparisonPane.kind === "reference" ? () => {} : handlePaintNotes}
              onMoveNotes={singleComparisonPane.kind === "reference" ? () => {} : handleRepairMove}
              onResizeNoteEnds={
                singleComparisonPane.kind === "reference" ? () => {} : handleRepairResize
              }
              onCreateNote={singleComparisonPane.kind === "reference" ? () => {} : handleCreateNote}
              repairTool={repairTool}
              repairGrid={noteRepairGrid}
              paintTool={paintTool}
              brushRadius={brushRadius}
              onBrushRadiusChange={setBrushRadius}
              wandReach={wandReach}
              onAssignNotes={
                singleComparisonPane.kind === "reference" ? () => {} : handleAssignNotesToVoice
              }
              onSelectVoice={
                singleComparisonPane.kind === "reference" ? () => {} : handleSelectVoiceSwatch
              }
              onAuditionNotes={
                singleComparisonPane.kind === "reference" ? () => {} : handleAuditionNotes
              }
              confidenceHeatmap={isConfidenceHeatOn}
              showArpeggioFigures={showArpeggioFigures}
              paintMask={paintMask}
              lockedNoteIds={lockedNoteIdsForPaint}
              showVoiceThreads={showVoiceThreads}
              pitchMarkers={singleComparisonPane.kind === "reference" ? [] : pitchMarkers}
              onPitchMarkersChange={
                singleComparisonPane.kind === "reference" ? () => {} : setPitchMarkers
              }
              currentPlaybackTick={playback.currentTick}
              isPlaying={playback.isPlaying}
              onSeek={singleComparisonPane.kind === "reference" ? () => {} : playback.seek}
              loopRegion={activeLoopRegion}
              onLoopRangeChange={handleLoopRangeDrag}
              changedNoteIds={pianoRollChangedNoteIds}
              previousVoiceId={pianoRollPreviousVoiceId}
              onlyChangedNotes={pianoRollOnlyChangedNotes}
              readOnly={isCompareReadOnly || singleComparisonPane.kind === "reference"}
              voiceDescriptions={pianoRollVoiceDescriptions}
              conflictNoteIds={
                singleComparisonPane.kind === "reference"
                  ? EMPTY_NOTE_IDS
                  : pianoRollConflictNoteIds
              }
              viewMode={pianoRollViewMode}
              accessibleLabelPrefix={
                singleComparisonPane.kind === "reference" ? "External reference" : undefined
              }
              referencePane={singleComparisonPane.kind === "reference"}
            />
          )}
        </section>
      </section>

      {displayedProject ? (
        <section className="selection-details" aria-label="Selected note details">
          <h2>Selected note{selectedNotes.length === 1 ? "" : "s"}</h2>
          {selectedNote ? (
            <dl>
              <div>
                <dt>Pitch</dt>
                <dd>{selectedNote.pitch}</dd>
              </div>
              <div>
                <dt>Voice</dt>
                <dd>{selectedNote.voiceId}</dd>
              </div>
              <div>
                <dt>Channel</dt>
                <dd>{formatMidiChannel(selectedNote.channel)}</dd>
              </div>
              <div>
                <dt>Velocity</dt>
                <dd>{selectedNote.velocity}</dd>
              </div>
              <div>
                <dt>Ticks</dt>
                <dd>
                  {selectedNote.startTick}-{selectedNote.endTick}
                </dd>
              </div>
            </dl>
          ) : selectedNotes.length > 1 ? (
            <p>
              {formatSelectionSummary(selectedNotes)}
              {selectionLadderLevel ? (
                <span className="selection-ladder-level"> · {selectionLadderLevel}</span>
              ) : null}
            </p>
          ) : (
            <p>{formatSelectedNote(null)}</p>
          )}
          {/* Rendered whenever a project exists, not only when something is
              selected. This panel sits *above* the piano roll in the layout,
              so appearing on selection would push the roll down mid-gesture —
              enough that the second click of a double-click lands on a
              different pitch row. The offer text carries the empty case. */}
          {displayedProject ? (
            <div className="scoped-resolve">
              <p className="scoped-resolve-offer">{formatScopedResolveOffer(scopedResolvePlan)}</p>
              <div className="second-opinion-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void handleScopedResolve()}
                  disabled={
                    !canScopedResolve(scopedResolvePlan) || isReassigning || isCompareReadOnly
                  }
                  title="Re-run the separator with everything outside the selection pinned, so it only re-decides these notes"
                >
                  {isReassigning ? "Re-solving..." : "Re-solve selection"}
                </button>
              </div>
              {scopedResolveOutcome ? (
                <p className="scoped-resolve-outcome">
                  {formatScopedResolveOutcome(scopedResolveOutcome)}
                </p>
              ) : null}
            </div>
          ) : null}
          {selectedNote && displayedProject && rankedVoiceEvidence.length > 0 ? (
            <details className="assignment-evidence">
              <summary>Why this voice?</summary>
              <p className="assignment-evidence-reason">
                It {explainAssignmentReason(selectedNote.assignmentReason)} (
                {Math.round(selectedNote.assignmentConfidence * 100)}% confident).
              </p>
              <ul className="assignment-evidence-list">
                {rankedVoiceEvidence.map((entry) => (
                  <li key={entry.voiceId} className={entry.isCurrent ? "is-current" : undefined}>
                    <div>
                      <strong>
                        {voiceLabelFor(entry.voiceId)}
                        {entry.isCurrent ? " (current)" : ""}
                      </strong>
                      <span>{formatVoiceEvidence(entry, displayedProject.ppq)}</span>
                    </div>
                    {entry.isCurrent ? null : (
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => handleAssignNotesToVoice([selectedNote.id], entry.voiceId)}
                        // A monophonic chiptune voice cannot play two notes
                        // at once, so this is a hard objection, not a cost.
                        disabled={entry.wouldOverlap || isCompareReadOnly}
                        title={
                          entry.wouldOverlap
                            ? "That voice is already sounding here"
                            : `Move to ${voiceLabelFor(entry.voiceId)}`
                        }
                      >
                        Move here
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <p className="assignment-evidence-caveat">
                Musical evidence, not the separator&apos;s own scores — it weighs these same
                features internally, but those weights never leave the backend.
              </p>
            </details>
          ) : null}
          {interactionMode === "repair" ? (
            <div className="review-current-actions" aria-label="Selected-note repair actions">
              <label className="repair-velocity-field">
                Velocity
                <input
                  type="number"
                  min={MIN_EDITABLE_VELOCITY}
                  max={MAX_EDITABLE_VELOCITY}
                  step={1}
                  value={velocityFieldValue}
                  placeholder={selectedNoteIds.size > 0 ? "mixed" : ""}
                  onChange={(event) => setVelocityDraft(event.target.value)}
                  onBlur={handleCommitVelocity}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleCommitVelocity();
                    }
                  }}
                  aria-label="Velocity of the selected notes"
                  disabled={selectedNoteIds.size === 0 || pianoRollViewMode !== "piano"}
                />
              </label>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleNoteRepairAction("transposeDown")}
                disabled={selectedNoteIds.size === 0}
              >
                Lower
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleNoteRepairAction("transposeUp")}
                disabled={selectedNoteIds.size === 0}
              >
                Raise
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleNoteRepairAction("nudgeEarlier")}
                disabled={selectedNoteIds.size === 0}
              >
                Earlier
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleNoteRepairAction("nudgeLater")}
                disabled={selectedNoteIds.size === 0}
              >
                Later
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleNoteRepairAction("resizeEarlier")}
                disabled={selectedNoteIds.size === 0}
              >
                Shorten
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleNoteRepairAction("resizeLater")}
                disabled={selectedNoteIds.size === 0}
              >
                Extend
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleNoteRepairAction("delete")}
                disabled={selectedNoteIds.size === 0}
              >
                Delete
              </button>
            </div>
          ) : null}{" "}
          {interactionMode === "repair" ? (
            <p className="keyboard-hint">
              Repair: <kbd>↑</kbd>/<kbd>↓</kbd> transpose a semitone, <kbd>←</kbd>/<kbd>→</kbd>{" "}
              nudge one grid step, <kbd>Shift</kbd>+<kbd>←</kbd>/<kbd>→</kbd> move the right edge,
              and <kbd>Delete</kbd> removes the selection. Drag a selected note to move it or its
              right edge to resize; hold <kbd>Alt</kbd> to ignore snapping for one drag and press{" "}
              <kbd>Esc</kbd> to abandon it. With the Draw tool, drag empty space to create a note in
              the active voice, or click for one grid unit.
            </p>
          ) : null}
          <p className="keyboard-hint">
            Click a note, shift-click to add or remove one, or drag a marquee over many. Press{" "}
            <kbd>1</kbd>-<kbd>9</kbd> to assign the selection to an existing voice. Press{" "}
            <kbd>Tab</kbd> / <kbd>Shift</kbd>+<kbd>Tab</kbd> to step through flagged notes. Press{" "}
            <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> to undo or
            redo a correction. Press <kbd>Esc</kbd> to clear selection. On the piano roll,{" "}
            <kbd>Ctrl</kbd>+wheel zooms horizontally and <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+wheel
            zooms vertically (both anchored at the cursor); plain wheel pans horizontally and{" "}
            <kbd>Shift</kbd>+wheel pans vertically.
          </p>
        </section>
      ) : null}

      {displayedProject ? (
        <section className="voice-legend" aria-label="Voice assignments">
          <div className="voices-heading">
            <h2>Voices</h2>
            <button
              type="button"
              className="secondary-button"
              onClick={handleResetVoiceMix}
              disabled={
                isCompareReadOnly ||
                (soloVoiceId === null && mutedVoiceIds.size === 0 && voiceLevels.size === 0)
              }
              title="Unsolo, unmute, and return every voice to full level"
            >
              Reset mix
            </button>
          </div>
          <ul>
            {displayedProject.voices.map((voice, index) => (
              <li key={voice.id} className={activeVoiceId === voice.id ? "active" : undefined}>
                <button
                  type="button"
                  className="voice-swatch"
                  disabled={isCompareReadOnly}
                  style={{
                    backgroundColor: getVoiceFillColor(
                      displayedPresentationKeyByVoiceId.get(voice.id) ?? `voice-${index + 1}`,
                    ),
                  }}
                  aria-label={`Select notes in ${voice.label}`}
                  onClick={() => handleSelectVoiceSwatch(voice.id)}
                />
                <input
                  className="voice-name-input"
                  disabled={isCompareReadOnly}
                  value={voice.label}
                  onChange={(event) => handleRenameVoice(voice.id, event.target.value)}
                  aria-label={`Rename ${voice.label}`}
                />
                <span>
                  {voice.noteCount} notes, pitches {voice.lowestPitch}-{voice.highestPitch}
                </span>
                <button
                  type="button"
                  className={soloVoiceId === voice.id ? "voice-solo active" : "voice-solo"}
                  onClick={() => handleToggleSolo(voice.id)}
                  disabled={isCompareReadOnly}
                  aria-pressed={soloVoiceId === voice.id ? "true" : "false"}
                >
                  Solo
                </button>
                <button
                  type="button"
                  className={mutedVoiceIds.has(voice.id) ? "voice-mute active" : "voice-mute"}
                  onClick={() => handleToggleMute(voice.id)}
                  disabled={isCompareReadOnly}
                  aria-pressed={mutedVoiceIds.has(voice.id) ? "true" : "false"}
                  aria-label={`Mute ${voice.label}`}
                  title={
                    soloVoiceId !== null && soloVoiceId !== voice.id
                      ? "Another voice is soloed, which overrides mute."
                      : "Silence this voice during playback"
                  }
                >
                  Mute
                </button>
                <label className="voice-level" title={`Playback level for ${voice.label}`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round((voiceLevels.get(voice.id) ?? 1) * 100)}
                    disabled={isCompareReadOnly}
                    aria-label={`Level for ${voice.label}`}
                    onChange={(event) =>
                      handleVoiceLevelChange(voice.id, Number(event.target.value) / 100)
                    }
                  />
                  <span className="voice-level-value">
                    {Math.round((voiceLevels.get(voice.id) ?? 1) * 100)}%
                  </span>
                </label>
                <button
                  type="button"
                  className="voice-reorder"
                  onClick={() => handleReorderVoice(voice.id, -1)}
                  disabled={index === 0 || isCompareReadOnly}
                  aria-label={`Move ${voice.label} up`}
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="voice-reorder"
                  onClick={() => handleReorderVoice(voice.id, 1)}
                  disabled={index === displayedProject.voices.length - 1 || isCompareReadOnly}
                  aria-label={`Move ${voice.label} down`}
                >
                  ▼
                </button>
                <select
                  className="voice-merge-select"
                  disabled={isCompareReadOnly}
                  value=""
                  onChange={(event) => handleMergeVoice(voice.id, event.target.value)}
                  aria-label={`Merge ${voice.label} into another voice`}
                >
                  <option value="">Merge into...</option>
                  {displayedProject.voices
                    .filter((otherVoice) => otherVoice.id !== voice.id)
                    .map((otherVoice) => (
                      <option key={otherVoice.id} value={otherVoice.id}>
                        {otherVoice.label}
                      </option>
                    ))}
                </select>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="secondary-button"
            onClick={handleCreateVoice}
            disabled={isCompareReadOnly}
          >
            + New voice
          </button>
        </section>
      ) : null}

      {recoveryPanel}

      {sessionError ? (
        <section className="inline-error" role="alert">
          <strong>{sessionError.code}</strong>
          <span>{sessionError.message}</span>
        </section>
      ) : null}

      <section className="summary-bar" aria-live="polite">
        {isImporting ? (
          <span>Importing MIDI...</span>
        ) : isExporting ? (
          <span>Exporting corrected MIDI...</span>
        ) : project ? (
          <span>Loaded {project.fileName}</span>
        ) : (
          <span>Select a Standard MIDI File to inspect its notes.</span>
        )}
      </section>

      {!project && recentSessions.length > 0 ? (
        <section className="recent-sessions">
          <h2>Recent sessions</h2>
          <ul>
            {recentSessions.map((entry) => (
              <li key={entry.path}>
                <button
                  type="button"
                  className="recent-session-button"
                  onClick={() => void handleOpenSessionPath(entry.path)}
                  disabled={isOpeningSession || isImporting}
                  title={entry.path}
                >
                  <span className="recent-session-name">{entry.fileName}</span>
                  <span className="recent-session-meta">
                    {entry.summary.fileName || "unknown source"} ·{" "}
                    {entry.summary.noteCount.toLocaleString()} notes · {entry.summary.voiceCount}{" "}
                    voices
                    {entry.summary.hasComparison ? " · A/B" : ""}
                    {entry.savedAt > 0 ? ` · ${new Date(entry.savedAt).toLocaleString()}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {error ? (
        <section className="inline-error" role="alert">
          <strong>{error.code}</strong>
          <span>{error.message}</span>
        </section>
      ) : null}

      {exportError ? (
        <section className="inline-error" role="alert">
          <strong>{exportError.code}</strong>
          <span>{exportError.message}</span>
        </section>
      ) : null}

      {reassignError ? (
        <section className="inline-error" role="alert">
          <strong>{reassignError.code}</strong>
          <span>{reassignError.message}</span>
        </section>
      ) : null}

      {visibleExportResult ? (
        <>
          <section className="export-success" aria-live="polite">
            Exported {visibleExportResult.noteCount} notes across {visibleExportResult.trackCount}{" "}
            tracks to {visibleExportResult.exportPath}.
          </section>
          {exportVerificationPresentation ? (
            <section
              className={
                "export-verification export-verification-" + exportVerificationPresentation.tone
              }
              aria-label="Export round-trip verification"
              aria-live="polite"
            >
              <div className="export-verification-header">
                <div>
                  <h2>{exportVerificationPresentation.heading}</h2>
                  <p>{exportVerificationPresentation.summary}</p>
                </div>
                <span className="export-verification-versions">
                  Verifier v{visibleExportResult.report.verifierVersion} · strict matcher v
                  {visibleExportResult.report.matcherVersion}
                </span>
              </div>
              <ul className="export-verification-facts">
                <li>{exportVerificationPresentation.noteContent}</li>
                <li>{exportVerificationPresentation.voicePartition}</li>
                <li>{exportVerificationPresentation.metadata}</li>
              </ul>
              {exportVerificationPresentation.retryExportSuggestion ? (
                <p className="export-verification-retry">
                  {exportVerificationPresentation.retryExportSuggestion}
                </p>
              ) : null}
              {exportVerificationPresentation.differenceSummary ? (
                <details className="export-verification-differences">
                  <summary>{exportVerificationPresentation.differenceSummary}</summary>
                  <ul>
                    {exportVerificationPresentation.differenceKinds.map((kind) => (
                      <li key={kind}>{kind}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}

      {displayedProject ? (
        <section
          className={`export-readiness export-readiness-${exportReadinessSummary.status}`}
          aria-label="Export readiness summary"
        >
          <div className="export-readiness-header">
            <h2>Export readiness</h2>
            <p>{formatExportReadinessStatus(exportReadinessSummary)}</p>
          </div>
          <ul className="export-readiness-list">
            {exportReadinessSummary.findings.map((finding) => (
              <li key={finding.id} className={`export-readiness-item ${finding.severity}`}>
                <span className="export-readiness-label">{finding.label}</span>
                <span>{finding.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {displayedProject ? (
        <section className="separation-summary" aria-live="polite">
          <span>
            {isReassigning
              ? "Re-running separation..."
              : formatSeparationSummary(
                  displayedProject.separationSummary,
                  displayedProject.notes.length,
                )}
          </span>
          <div className="separation-summary-actions">
            {flaggedNotes.length > 0 ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleReviewStep(1)}
                disabled={isReassigning || isCompareReadOnly}
              >
                Review flagged notes ({flaggedNotes.length})
              </button>
            ) : null}
            {voiceConflicts.length > 0 ? (
              <button
                type="button"
                className="secondary-button conflict-button"
                onClick={() => handleConflictStep(1)}
                disabled={isReassigning || isCompareReadOnly}
              >
                Next overlap ({voiceConflicts.length})
              </button>
            ) : null}
            <label className="max-voice-count-label">
              Max voices
              <input
                type="number"
                className="max-voice-count-input"
                min={1}
                placeholder="auto"
                value={maxVoiceCountInput}
                onChange={(event) => setMaxVoiceCountInput(event.target.value)}
                aria-label="Maximum voice count for re-run separation"
              />
            </label>
            <label className="separation-strategy-label">
              Strategy
              <select
                className="separation-strategy-select"
                value={separationStrategy}
                onChange={(event) =>
                  setSeparationStrategy(event.target.value as SeparationStrategy)
                }
                aria-label="Separation strategy for re-run separation"
              >
                <option value="BALANCED">Balanced</option>
                <option value="CHANNEL_PRIORITY">Channel priority</option>
                <option value="REGISTER_PRIORITY">Register priority</option>
                <option value="STRICT_CHANNEL">Strict channel</option>
              </select>
            </label>
            <label className="assignment-mode-label">
              Search
              <select
                className="assignment-mode-select"
                value={assignmentMode}
                onChange={(event) => setAssignmentMode(event.target.value as AssignmentMode)}
                aria-label="Assignment search mode for re-run separation"
              >
                <option value="GREEDY">Greedy (fast)</option>
                <option value="GLOBAL">Global (lookahead)</option>
                <option value="CONTIG">Contig (structure)</option>
              </select>
            </label>
            <button
              type="button"
              className="secondary-button"
              onClick={() => void handleReassign()}
              disabled={isImporting || isExporting || isReassigning || isCompareReadOnly}
            >
              Re-run separation
            </button>
          </div>
          <p className="strategy-suggestion">
            {formatStrategySuggestion(displayedProject.strategySuggestion)}
          </p>
        </section>
      ) : null}

      {displayedProject ? (
        <section className="voice-diagnostics" aria-label="Voice diagnostics">
          <details open={suspiciousVoiceCount > 0}>
            <summary>
              Voice diagnostics: {suspiciousVoiceCount} suspicious of {voiceDiagnostics.length}
            </summary>
            {separationRecommendation ? (
              <p className="voice-diagnostics-recommendation">{separationRecommendation.message}</p>
            ) : null}{" "}
            {channelSplitVoiceIds.length > 1 || pitchSplitVoiceIds.length > 1 ? (
              <div className="voice-diagnostics-toolbar">
                {channelSplitVoiceIds.length > 1 ? (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleSplitAllMixedChannels}
                    disabled={isReassigning || isCompareReadOnly}
                  >
                    Split all mixed-channel voices ({channelSplitVoiceIds.length})
                  </button>
                ) : null}
                {pitchSplitVoiceIds.length > 1 ? (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleSplitAllWidePitchVoices}
                    disabled={isReassigning || isCompareReadOnly}
                  >
                    Split all wide voices ({pitchSplitVoiceIds.length})
                  </button>
                ) : null}
              </div>
            ) : null}
            {sortedVoiceDiagnostics.length > 0 ? (
              <ul className="voice-diagnostics-list">
                {sortedVoiceDiagnostics.map((diagnostic) => {
                  const splitPreview = voiceSplitPreviews.get(diagnostic.voiceId);
                  const flaggedNoteIds = flaggedNoteIdsByVoice.get(diagnostic.voiceId) ?? [];
                  return (
                    <li
                      key={diagnostic.voiceId}
                      className={diagnostic.suspicious ? "suspicious" : undefined}
                    >
                      <div>
                        <strong>{formatVoiceDiagnosticSummary(diagnostic)}</strong>
                        <span>
                          {diagnostic.suspiciousReasons.length > 0
                            ? `Reasons: ${diagnostic.suspiciousReasons.join(", ")}`
                            : "No obvious sanity flags."}
                        </span>
                        <span>{formatVoiceChannelDistribution(diagnostic)}</span>
                      </div>
                      <div className="voice-diagnostics-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => handleInspectDiagnosticVoice(diagnostic.voiceId)}
                          disabled={isCompareReadOnly}
                        >
                          Focus in roll
                        </button>
                        {flaggedNoteIds.length > 0 ? (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() =>
                              handleInspectDiagnosticNoteIds(diagnostic.voiceId, flaggedNoteIds)
                            }
                            disabled={isCompareReadOnly}
                          >
                            {formatVoiceFlaggedReviewLabel(flaggedNoteIds)}
                          </button>
                        ) : null}
                        {splitPreview?.channelRepair ? (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => handleSplitVoiceByChannel(diagnostic.voiceId)}
                            disabled={isReassigning || isCompareReadOnly}
                          >
                            {formatSplitVoiceByChannelRepairLabel(splitPreview.channelRepair)}
                          </button>
                        ) : null}
                        {splitPreview?.pitchRepair ? (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => handleSplitVoiceByPitch(diagnostic.voiceId)}
                            disabled={isReassigning || isCompareReadOnly}
                          >
                            {formatSplitVoiceByPitchRepairLabel(splitPreview.pitchRepair)}
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="voice-diagnostics-empty">No voices to diagnose.</p>
            )}
          </details>
        </section>
      ) : null}

      {displayedProject ? (
        <section className="smart-fixes" aria-label="Smart fix suggestions">
          <div className="smart-fixes-header">
            <h2>Smart fixes</h2>
            <span>{smartFixSuggestions.length} suggestion(s)</span>
          </div>
          {smartFixSuggestions.length > 0 ? (
            <ul className="smart-fixes-list">
              {smartFixSuggestions.map((suggestion) => (
                <li key={suggestion.id}>
                  <div>
                    <strong>{suggestion.title}</strong>
                    <span>{suggestion.reason}</span>
                    <span>{formatSmartFixActionDetail(suggestion, displayedProject.voices)}</span>
                  </div>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => handleSmartFix(suggestion)}
                    disabled={isReassigning || isCompareReadOnly}
                  >
                    {suggestion.actionLabel}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="smart-fixes-empty">No obvious correction suggestions for this file.</p>
          )}
        </section>
      ) : null}
      {displayedProject ? (
        <section className="repeat-groups" aria-label="Repeated figures">
          <div className="second-opinion-header">
            <h2>Repeats</h2>
            <span>{formatRepeatStructureSummary(repeatGroups, barGrid.length)}</span>
          </div>
          {repeatGroups.length > 0 ? (
            <div className="second-opinion-verdict">
              <span>
                {selectedNoteIds.size === 0
                  ? "Select corrected notes inside a repeated bar to copy their assignment to every other copy."
                  : repeatPropagation
                    ? formatRepeatPropagationOffer(repeatPropagation)
                    : ""}
              </span>
              <div className="second-opinion-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handlePropagateRepeats}
                  disabled={
                    !repeatPropagation ||
                    repeatPropagation.targets.length === 0 ||
                    isCompareReadOnly
                  }
                >
                  Propagate to repeats
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
      {displayedProject ? (
        <section className="second-opinion" aria-label="Second opinion">
          <div className="second-opinion-header">
            <h2>Second opinion</h2>
            <span>
              {disagreementMap
                ? formatDisagreementSummary(disagreementMap)
                : "Run the separator a second way and review only where the two disagree."}
            </span>
          </div>
          <div className="second-opinion-controls">
            <label>
              Strategy
              <select
                value={secondOpinionStrategy}
                onChange={(event) =>
                  setSecondOpinionStrategy(event.target.value as SeparationStrategy)
                }
                disabled={isSecondOpinionRunning}
              >
                {Object.entries(STRATEGY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Search
              <select
                value={secondOpinionMode}
                onChange={(event) => setSecondOpinionMode(event.target.value as AssignmentMode)}
                disabled={isSecondOpinionRunning}
              >
                <option value="GREEDY">Greedy</option>
                <option value="GLOBAL">Global</option>
                <option value="CONTIG">Contig</option>
              </select>
            </label>
            <button
              type="button"
              className="secondary-button"
              onClick={handleRunSecondOpinion}
              disabled={isSecondOpinionRunning || isReassigning}
            >
              {isSecondOpinionRunning ? "Comparing..." : "Compare"}
            </button>
          </div>
          {secondOpinionError ? (
            <p className="second-opinion-error" role="alert">
              {secondOpinionError}
            </p>
          ) : null}
          {disagreementMap && disagreementMap.disagreements.length > 0 ? (
            <>
              <div className="second-opinion-steppers">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleStepDisagreement(-1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => handleStepDisagreement(1)}
                >
                  Next disagreement ({disagreementMap.disagreements.length})
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleSelectAllDisagreements}
                >
                  Select all
                </button>
              </div>
              {currentDisagreement ? (
                <div className="second-opinion-verdict">
                  <span>
                    {formatPitchName(currentDisagreement.pitch)} at tick{" "}
                    {currentDisagreement.startTick} — now in{" "}
                    <strong>{voiceLabelFor(currentDisagreement.currentVoiceId)}</strong>
                    {currentDisagreement.suggestedVoiceId ? (
                      <>
                        , the alternative puts it in{" "}
                        <strong>{voiceLabelFor(currentDisagreement.suggestedVoiceId)}</strong>.
                      </>
                    ) : (
                      // No counterpart voice exists, so there is nothing
                      // honest to offer -- the alternative wants a voice
                      // this side does not have.
                      <>, which the alternative splits into a voice this side has no match for.</>
                    )}
                  </span>
                  <div className="second-opinion-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleResolveDisagreement("alternative")}
                      disabled={!currentDisagreement.suggestedVoiceId || isCompareReadOnly}
                    >
                      Use alternative
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleResolveDisagreement("current")}
                      disabled={isCompareReadOnly}
                    >
                      Keep current (lock)
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}
      {displayedProject ? (
        <section className="file-details" aria-label="Imported file details">
          <div>
            <span className="detail-label">Format</span>
            <strong>{displayedProject.format}</strong>
          </div>
          <div>
            <span className="detail-label">Suggested voices</span>
            <strong>{displayedProject.voices.length}</strong>
          </div>
          <div>
            <span className="detail-label">Tempo changes</span>
            <strong>{displayedProject.tempoChanges.length}</strong>
          </div>
          <div>
            <span className="detail-label">Time signatures</span>
            <strong>{displayedProject.timeSignatures.length}</strong>
          </div>
          <div>
            <span className="detail-label">Recoverable warnings</span>
            <strong>{displayedProject.warnings.length}</strong>
          </div>
        </section>
      ) : null}

      {displayedProject && displayedProject.warnings.length > 0 ? (
        <section className="warnings" aria-label="Import warnings">
          <details>
            <summary>Recoverable import warnings ({displayedProject.warnings.length})</summary>
            <p>The MIDI file was imported, but the parser repaired or ignored these events.</p>
            <ul className="warning-list">
              {displayedProject.warnings.map((warning, index) => (
                <li
                  key={`${warning.code}-${warning.trackIndex ?? "none"}-${warning.tick ?? "none"}-${index}`}
                >
                  <div className="warning-heading">
                    <span>{warning.code}</span>
                    <span>{formatMidiWarningLocation(warning)}</span>
                  </div>
                  <p>{warning.message}</p>
                </li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}

      {displayedProject ? (
        <section className="assignment-rules" aria-label="Assignment rules">
          <div className="second-opinion-header">
            <h2>Rules</h2>
            <span>{formatRuleCascadeSummary(ruleEvaluation, displayedProject.notes.length)}</span>
          </div>
          {assignmentRules.length > 0 ? (
            <ol className="assignment-rules-list">
              {assignmentRules.map((rule, index) => {
                const isShadowed = ruleEvaluation.shadowedRuleIds.includes(rule.id);
                return (
                  <li key={rule.id} className={isShadowed ? "is-shadowed" : undefined}>
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      aria-label={`Rule ${index + 1} enabled`}
                      onChange={(event) => updateRule(rule.id, { enabled: event.target.checked })}
                    />
                    <select
                      value={rule.voiceId}
                      aria-label={`Rule ${index + 1} voice`}
                      onChange={(event) => updateRule(rule.id, { voiceId: event.target.value })}
                    >
                      {displayedProject.voices.map((voice) => (
                        <option key={voice.id} value={voice.id}>
                          {voice.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      className="rule-number"
                      placeholder="ch"
                      aria-label={`Rule ${index + 1} channel`}
                      min={1}
                      max={16}
                      value={rule.channel === null ? "" : rule.channel + 1}
                      onChange={(event) =>
                        updateRule(rule.id, {
                          channel:
                            event.target.value === "" ? null : Number(event.target.value) - 1,
                        })
                      }
                    />
                    <input
                      type="number"
                      className="rule-number"
                      placeholder="min"
                      aria-label={`Rule ${index + 1} lowest pitch`}
                      value={rule.minPitch ?? ""}
                      onChange={(event) =>
                        updateRule(rule.id, {
                          minPitch: event.target.value === "" ? null : Number(event.target.value),
                        })
                      }
                    />
                    <input
                      type="number"
                      className="rule-number"
                      placeholder="max"
                      aria-label={`Rule ${index + 1} highest pitch`}
                      value={rule.maxPitch ?? ""}
                      onChange={(event) =>
                        updateRule(rule.id, {
                          maxPitch: event.target.value === "" ? null : Number(event.target.value),
                        })
                      }
                    />
                    <input
                      type="number"
                      className="rule-number"
                      placeholder="bar"
                      aria-label={`Rule ${index + 1} first bar`}
                      min={1}
                      value={rule.startBar ?? ""}
                      onChange={(event) =>
                        updateRule(rule.id, {
                          startBar: event.target.value === "" ? null : Number(event.target.value),
                        })
                      }
                    />
                    <input
                      type="number"
                      className="rule-number"
                      placeholder="to"
                      aria-label={`Rule ${index + 1} last bar`}
                      min={1}
                      value={rule.endBar ?? ""}
                      onChange={(event) =>
                        updateRule(rule.id, {
                          endBar: event.target.value === "" ? null : Number(event.target.value),
                        })
                      }
                    />
                    <span className="rule-description">{describeRule(rule)}</span>
                    <span className="rule-count">
                      {isShadowed
                        ? "shadowed"
                        : `${ruleEvaluation.matchCountByRuleId[rule.id] ?? 0} notes`}
                    </span>
                    <button
                      type="button"
                      className="secondary-button"
                      aria-label={`Move rule ${index + 1} up`}
                      disabled={index === 0}
                      onClick={() =>
                        setAssignmentRules((current) => moveRule(current, rule.id, -1))
                      }
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      aria-label={`Move rule ${index + 1} down`}
                      disabled={index === assignmentRules.length - 1}
                      onClick={() => setAssignmentRules((current) => moveRule(current, rule.id, 1))}
                    >
                      ▼
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      aria-label={`Delete rule ${index + 1}`}
                      onClick={() =>
                        setAssignmentRules((current) => current.filter((r) => r.id !== rule.id))
                      }
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="smart-fixes-empty">
              Rules describe a separation in a few lines — &quot;channel 2 below C3 is the
              bass&quot; — instead of a few hundred facts about notes. Earlier rules win, and your
              hand corrections always win over both.
            </p>
          )}
          <div className="second-opinion-actions">
            <button type="button" className="secondary-button" onClick={handleAddRule}>
              Add rule
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={handleApplyAssignmentRules}
              disabled={Object.keys(ruleEvaluation.assignments).length === 0 || isCompareReadOnly}
            >
              Apply rules
            </button>
          </div>
        </section>
      ) : null}
      {displayedProject ? (
        <section className="range-rules" aria-label="Pitch range voice rules">
          <div className="range-rules-header">
            <h2>Pitch ranges</h2>
            <button
              type="button"
              className="secondary-button"
              onClick={handleApplyPitchRanges}
              disabled={voiceRangeRules.length === 0 || isCompareReadOnly}
            >
              Apply ranges
            </button>
          </div>
          <div className="pitch-marker-list">
            {pitchMarkers.map((marker) => (
              <label key={marker.id} className="pitch-marker-control">
                {marker.label}
                <input
                  type="number"
                  disabled={isCompareReadOnly}
                  min={0}
                  max={127}
                  value={marker.pitch}
                  onChange={(event) =>
                    handleMarkerPitchChange(marker.id, Number.parseInt(event.target.value, 10))
                  }
                />
              </label>
            ))}
          </div>
          {voiceRangeRules.length > 0 ? (
            <ul className="range-rule-list">
              {voiceRangeRules.map((rule) => {
                const voiceLabel =
                  displayedProject.voices.find((voice) => voice.id === rule.voiceId)?.label ??
                  rule.voiceId;
                return (
                  <li key={rule.id}>
                    <span>{rule.label}</span>
                    <strong>{voiceLabel}</strong>
                    <span>{describePitchRangeRule(rule, pitchMarkers)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="range-rules-empty">Create at least one voice before applying ranges.</p>
          )}
        </section>
      ) : null}

      {displayedProject ? (
        <section className="editor-snapshots" aria-label="Editor snapshots">
          <div className="editor-snapshots-header">
            <h2>Snapshots</h2>
            <div className="editor-snapshots-save">
              <input
                type="text"
                className="snapshot-name-input"
                placeholder="Snapshot name"
                value={snapshotNameDraft}
                onChange={(event) => setSnapshotNameDraft(event.target.value)}
                aria-label="New snapshot name"
                disabled={isCompareReadOnly}
              />
              <button
                type="button"
                className="secondary-button"
                onClick={handleSaveSnapshot}
                disabled={isCompareReadOnly}
              >
                Save snapshot
              </button>
            </div>
          </div>
          <p className="editor-snapshots-hint">
            Restoring a snapshot also restores which notes are locked for re-runs.
          </p>
          {namedSnapshots.length > 0 ? (
            <ul className="snapshot-list">
              {namedSnapshots
                .slice()
                .reverse()
                .map((snapshot) => (
                  <li key={snapshot.id}>
                    <div className="snapshot-meta">
                      <input
                        className="snapshot-name-input"
                        value={snapshot.name}
                        onChange={(event) => handleRenameSnapshot(snapshot.id, event.target.value)}
                        disabled={isCompareReadOnly}
                        aria-label={`Rename snapshot ${snapshot.name}`}
                      />
                      <span>{formatSnapshotSummary(snapshot)}</span>
                    </div>
                    <div className="snapshot-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => handleUseSnapshotSettings(snapshot)}
                        disabled={isCompareReadOnly}
                      >
                        Use these settings
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => handleRestoreSnapshot(snapshot)}
                        disabled={isReassigning || isCompareReadOnly}
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => handleDeleteSnapshot(snapshot.id)}
                        disabled={isCompareReadOnly}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="snapshot-list-empty">No snapshots yet.</p>
          )}
        </section>
      ) : null}

      {displayedProject ? (
        <section className="diff-summary" aria-label="Assignment diff summary">
          <div className="diff-summary-header">
            <h2>What changed?</h2>
            <label className="diff-target-label">
              Compare current to
              <select
                className="diff-target-select"
                value={diffTargetId}
                onChange={(event) => handleDiffTargetChange(event.target.value)}
                aria-label="Snapshot to compare the current state against"
              >
                <option value="">No comparison</option>
                {importSnapshot ? (
                  <option value={importSnapshot.id}>
                    Import ({formatSnapshotTimestamp(importSnapshot.createdAt)})
                  </option>
                ) : null}
                {mostRecentSnapshot && mostRecentSnapshot.id !== importSnapshot?.id ? (
                  <option value={mostRecentSnapshot.id}>
                    Most recent snapshot ({formatSnapshotTimestamp(mostRecentSnapshot.createdAt)})
                  </option>
                ) : null}
                {namedSnapshots
                  .filter(
                    (entry) =>
                      entry.id !== importSnapshot?.id && entry.id !== mostRecentSnapshot?.id,
                  )
                  .slice()
                  .reverse()
                  .map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          {!isExternalComparisonOpen ? (
            <div className="external-reference-controls" aria-label="External MIDI comparison">
              <button
                type="button"
                className="secondary-button"
                onClick={() => void handleStartExternalComparison()}
                disabled={
                  isExternalComparisonLoading ||
                  editorBranchB !== null ||
                  isImporting ||
                  isExporting ||
                  isReassigning
                }
                title={
                  editorBranchB
                    ? "Exit A/B compare before loading an external MIDI reference."
                    : undefined
                }
              >
                {isExternalComparisonLoading
                  ? "Comparing external MIDI…"
                  : crossImportState.reference
                    ? "Replace external MIDI…"
                    : "Compare external MIDI…"}
              </button>
              {crossImportState.status === "idle" && crossImportState.reference ? (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void crossImportComparison.retry()}
                  disabled={editorBranchB !== null || isImporting || isExporting || isReassigning}
                >
                  Reopen external reference
                </button>
              ) : null}
              {isExternalComparisonLoading && externalReferenceName ? (
                <span className="external-reference-status" role="status">
                  Comparing {externalReferenceName}…
                </span>
              ) : null}
            </div>
          ) : null}
          {editorBranchB ? (
            <p className="diff-summary-note">
              Exit A/B compare before loading an external MIDI reference.
            </p>
          ) : null}
          {crossImportState.status === "error" ? (
            <p className="external-reference-error" role="alert">
              External MIDI comparison failed: {crossImportState.message}
              <button
                type="button"
                className="secondary-button"
                onClick={() => void crossImportComparison.retry()}
              >
                Retry external MIDI
              </button>
            </p>
          ) : null}
          {crossImportState.status === "outOfDate" ? (
            <p className="external-reference-status" role="status">
              The external comparison is out of date after an editor change.
              <button
                type="button"
                className="secondary-button"
                onClick={() => void crossImportComparison.retry()}
              >
                Recompute external match
              </button>
            </p>
          ) : null}
          {crossImportState.status === "ready" ? (
            <section className="cross-import-summary" aria-label="External MIDI comparison summary">
              <div className="cross-import-summary-header">
                <div>
                  <h3>External MIDI comparison</h3>
                  <p>{externalReferenceName ?? "External reference"}</p>
                </div>
                <span>
                  Policy {crossImportState.diff.matcher.policy} · matcher v
                  {crossImportState.diff.matcher.matcherVersion}
                </span>
              </div>
              <div className="cross-import-coverage-grid">
                <div>
                  <h4>Reference matcher coverage</h4>
                  <p>{formatMatcherCoverage(crossImportState.diff.matcher.referenceCoverage)}</p>
                </div>
                <div>
                  <h4>Current matcher coverage</h4>
                  <p>{formatMatcherCoverage(crossImportState.diff.matcher.editableCoverage)}</p>
                </div>
                <div>
                  <h4>Reference trusted-pair coverage</h4>
                  <p>
                    {formatTrustedPairCoverage(crossImportState.diff.trustedPairCoverage.reference)}
                  </p>
                </div>
                <div>
                  <h4>Current trusted-pair coverage</h4>
                  <p>
                    {formatTrustedPairCoverage(crossImportState.diff.trustedPairCoverage.editable)}
                  </p>
                </div>
              </div>
              {crossImportState.diff.comparable ? (
                <dl className="cross-import-assignment-stats">
                  <div>
                    <dt>Reassigned paired notes</dt>
                    <dd>{crossImportState.diff.changedPairs.length}</dd>
                  </div>
                  <div>
                    <dt>Matched voices</dt>
                    <dd>{crossImportState.diff.matchedVoices.length}</dd>
                  </div>
                  <div>
                    <dt>Current-only voices</dt>
                    <dd>{crossImportState.diff.addedEditableVoices.length}</dd>
                  </div>
                  <div>
                    <dt>Reference-only voices</dt>
                    <dd>{crossImportState.diff.removedReferenceVoices.length}</dd>
                  </div>
                </dl>
              ) : (
                <p className="cross-import-incomparable">
                  {describeCrossImportIncomparable(crossImportState.diff)}
                </p>
              )}
              <details className="cross-import-diagnostics">
                <summary>
                  Ambiguity and unmatched notes (
                  {crossImportState.response.correspondence.ambiguous.length} groups,{" "}
                  {crossImportState.response.correspondence.unmatchedReference.length} reference,{" "}
                  {crossImportState.response.correspondence.unmatchedEditable.length} current)
                </summary>
                {crossImportState.response.correspondence.ambiguous.length > 0 ? (
                  <ul>
                    {crossImportState.response.correspondence.ambiguous.map((group, index) => (
                      <li key={group.kind + "-" + index}>
                        <strong>{group.kind}</strong>: reference{" "}
                        {group.reference.map(formatCorrespondenceNoteRef).join(", ") || "none"};
                        current{" "}
                        {group.editable.map(formatCorrespondenceNoteRef).join(", ") || "none"}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No ambiguous note groups.</p>
                )}
                <div className="cross-import-unmatched">
                  <div>
                    <h4>Reference-only notes</h4>
                    {crossImportState.response.correspondence.unmatchedReference.length > 0 ? (
                      <ul>
                        {crossImportState.response.correspondence.unmatchedReference.map(
                          (reference) => (
                            <li key={reference.documentId + "-" + reference.noteId}>
                              {formatCorrespondenceNoteRef(reference)}
                            </li>
                          ),
                        )}
                      </ul>
                    ) : (
                      <p>None.</p>
                    )}
                  </div>
                  <div>
                    <h4>Current-only notes</h4>
                    {crossImportState.response.correspondence.unmatchedEditable.length > 0 ? (
                      <ul>
                        {crossImportState.response.correspondence.unmatchedEditable.map(
                          (reference) => (
                            <li key={reference.documentId + "-" + reference.noteId}>
                              {formatCorrespondenceNoteRef(reference)}
                            </li>
                          ),
                        )}
                      </ul>
                    ) : (
                      <p>None.</p>
                    )}
                  </div>
                </div>
              </details>
            </section>
          ) : null}
          {!diffTargetId ? (
            <p className="diff-summary-empty">Choose a snapshot above to see what changed.</p>
          ) : !assignmentDiffResult ? (
            <p className="diff-summary-empty">Nothing to compare yet.</p>
          ) : !assignmentDiffResult.comparable ? (
            <p className="diff-summary-incomparable">{assignmentDiffResult.reason}</p>
          ) : (
            <>
              <dl className="diff-summary-stats">
                <div>
                  <dt>Notes reassigned</dt>
                  <dd>{assignmentDiffResult.changedNoteIds.length}</dd>
                </div>
                <div>
                  <dt>Voices added</dt>
                  <dd>{assignmentDiffResult.addedVoiceIds.length}</dd>
                </div>
                <div>
                  <dt>Voices removed</dt>
                  <dd>{assignmentDiffResult.removedVoiceIds.length}</dd>
                </div>
                <div>
                  <dt>Labels changed</dt>
                  <dd>{assignmentDiffResult.changedVoiceLabels.length}</dd>
                </div>
                <div>
                  <dt>Locks preserved</dt>
                  <dd>{assignmentDiffResult.locksPreservedCount}</dd>
                </div>
                <div>
                  <dt>Confidence</dt>
                  <dd>{formatConfidenceDelta(assignmentDiffResult)}</dd>
                </div>
              </dl>
              {noteContentDiffResult ? (
                <dl className="diff-summary-stats" aria-label="Note content changes">
                  <div>
                    <dt>Notes content-edited</dt>
                    <dd>{noteContentDiffResult.changed.length}</dd>
                  </div>
                  <div>
                    <dt>Notes added</dt>
                    <dd>{noteContentDiffResult.addedNoteIds.length}</dd>
                  </div>
                  <div>
                    <dt>Notes deleted</dt>
                    <dd>{noteContentDiffResult.deletedNoteIds.length}</dd>
                  </div>
                </dl>
              ) : null}{" "}
              {assignmentDiffResult.percussionDelta ? (
                <p className="diff-summary-note">
                  {formatPercussionDelta(assignmentDiffResult.percussionDelta)}
                </p>
              ) : null}
              {formatOnlyInOneSideSummary(assignmentDiffResult) ? (
                <p className="diff-summary-note">
                  {formatOnlyInOneSideSummary(assignmentDiffResult)}
                </p>
              ) : null}
              <AssignmentMetricPanel
                state={assignmentMetric.state}
                targetLabel={diffTarget?.name ?? "Target"}
                onRetry={assignmentMetric.retry}
              />
              <div className="diff-visual-controls" aria-label="Piano-roll change display">
                <label>
                  <input
                    type="checkbox"
                    checked={showChangedNotes}
                    onChange={(event) => {
                      setShowChangedNotes(event.target.checked);
                      if (!event.target.checked) {
                        setOnlyChangedNotes(false);
                      }
                    }}
                    disabled={!canShowChangedNotes}
                  />
                  Show changes in piano roll
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={onlyChangedNotes}
                    onChange={(event) => setOnlyChangedNotes(event.target.checked)}
                    disabled={!canShowChangedNotes || !showChangedNotes}
                  />
                  Only changed notes
                </label>
              </div>
              <div className="compare-controls" aria-label="A/B compare preview controls">
                {compareState?.kind === "editableSnapshot" ? (
                  <p className="compare-active-hint">
                    A/B compare active — use the A / B / Diff toggle above the piano roll to switch
                    views.
                  </p>
                ) : isExternalComparisonOpen ? (
                  <p className="compare-active-hint">
                    An external reference is active — close it above the piano roll before starting
                    A/B compare.
                  </p>
                ) : (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleStartCompare}
                    disabled={
                      !diffTargetId || !assignmentDiffResult || !assignmentDiffResult.comparable
                    }
                  >
                    Start A/B compare
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      ) : null}

      {displayedProject && flaggedNotes.length > 0 ? (
        <section className="review-queue-panel" aria-label="Guided flagged-note review">
          <div className="review-queue-header">
            <div>
              <h2>Flagged note review</h2>
              <p>
                {reviewProgress.reviewedCount} of {reviewProgress.flaggedCount} reviewed. Re-run
                updated the flagged list after assignments last changed.
              </p>
            </div>
            <div className="review-queue-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleReviewStep(-1)}
                disabled={isCompareReadOnly}
              >
                Previous
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleReviewStep(1)}
                disabled={isCompareReadOnly}
              >
                Next
              </button>
            </div>
          </div>
          {currentFlaggedNote ? (
            <div className="review-current-note">
              <dl>
                <div>
                  <dt>Pitch</dt>
                  <dd>{currentFlaggedNote.pitch}</dd>
                </div>
                <div>
                  <dt>Voice</dt>
                  <dd>{currentFlaggedNote.voiceId}</dd>
                </div>
                <div>
                  <dt>Confidence</dt>
                  <dd>{Math.round(currentFlaggedNote.assignmentConfidence * 100)}%</dd>
                </div>
                <div>
                  <dt>Ticks</dt>
                  <dd>
                    {currentFlaggedNote.startTick}-{currentFlaggedNote.endTick}
                  </dd>
                </div>
              </dl>
              <div className="review-current-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleAcceptCurrentReviewNote}
                  disabled={isCompareReadOnly}
                >
                  Accept & lock
                </button>
                <label>
                  Assign to
                  <select
                    className="review-assign-select"
                    value=""
                    onChange={(event) => handleAssignCurrentReviewNote(event.target.value)}
                    disabled={isCompareReadOnly}
                  >
                    <option value="">Choose voice...</option>
                    {displayedProject.voices.map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleSkipCurrentReviewNote}
                  disabled={isCompareReadOnly}
                >
                  Skip
                </button>
              </div>
            </div>
          ) : (
            <p className="review-queue-empty">
              Select a flagged note or use Next to start reviewing.
            </p>
          )}
        </section>
      ) : null}
      {compareState ? (
        <section
          className={
            isCompareReadOnly
              ? "compare-readonly-banner"
              : "compare-readonly-banner compare-readonly-banner-placeholder"
          }
          aria-live="polite"
          aria-hidden={isCompareReadOnly ? undefined : "true"}
        >
          {compareState?.kind === "externalReference"
            ? compareState.viewing === "reference"
              ? "Read-only reference: editing, snapshots, export, and playback stay on the current document."
              : "Read-only diff preview: select Current to resume editing."
            : "Read-only preview: editing is disabled in the diff view. Switch to A or B to edit."}
        </section>
      ) : null}

      <footer className="metrics-bar">{formatProjectSummary(displayedProject)}</footer>

      {keyboardOverlays}
    </main>
  );
}
