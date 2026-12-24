import { classifyControl } from "../../app/keyboard/focusPolicy";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { ExtractionCommandId } from "../../app/keyboard/keyboardCommands";
import type { HistoryEntryMeta, SelectionMemento } from "../../app/editorHistory";
import type { EditorCommand } from "../../app/editor/editorCommand";
import { describeEditorCommand } from "../../app/editor/describeEditorCommand";
import {
  allocateCreatedNoteId,
  FALLBACK_CREATED_NOTE_DEFAULTS,
  planCreatedNote,
} from "../../domain/midi/noteCreation";
import { formatPitchName, type MidiNote, type MidiProject } from "../../domain/midi/midiProject";
import { ownerOf } from "../../domain/midi/noteOwnership";
import {
  buildChromaticReview,
  findOutsideNotes,
  type OutsideNotes,
} from "../../domain/midi/chromaticReview";
import { leadingSuggestion } from "../../domain/midi/harmonyReading";
import {
  applyHarmonyCommand,
  hasTonalPitch,
  isIntentional,
  isOutside,
  segmentAt,
  tonalSegments,
  type HarmonyCommand,
  type HarmonyState,
  type TickRange,
} from "../../domain/midi/harmonyState";
import { pitchClassName, tonalityLabel, type Tonality } from "../../domain/midi/tonality";
import {
  matchNotes,
  patternWriteTargets,
  proposalIsCurrent,
  type PatternProposalSet,
  type PatternVariation,
} from "../../domain/midi/patternProposals";
import { cancelMusicAnalysis, searchPatterns } from "../../lib/tauri/commands";
import {
  findTrack,
  nextTrackId,
  notesOfTrack,
  partitionNotes,
  type ExtractionCommand,
  type ExtractionState,
  type PartitionedNotes,
} from "../../domain/midi/partExtraction";
import { buildTempoMap, tickToSeconds } from "../../domain/midi/tempoMap";
import { yToPitch } from "../piano-roll/coordinates";
import { scrollPitchBy } from "../piano-roll/pitchScrollbar";
import {
  defaultPitchViewportWindow,
  panPitchToReveal,
  visiblePitchRange,
  zoomPitchAt,
  type PitchRange,
  type PitchViewportWindow,
} from "../piano-roll/pitchViewportWindow";
import { formatPlaybackTime } from "../playback/formatPlaybackTime";
import {
  loadStopBehaviour,
  saveStopBehaviour,
  otherStopBehaviour,
  stopBehaviourOf,
  type StopBehaviour,
} from "../playback/transportPreference";
import type { Instrument } from "../playback/playbackEngine";
import {
  applyAudition,
  AUDITION_MODES,
  NORMAL_AUDITION,
  audibleAheadCount,
  isNoteAudible,
  silentAuditionReason,
  type AuditionMode,
  type AuditionState,
} from "../playback/auditionMode";
import {
  FULL_VOICE_MIX,
  resolveLoopedStartTick,
  type LoopRegion,
  type PlaybackScope,
} from "../playback/scheduledNotes";
import {
  transportSilence,
  usePlaybackEngine,
  type PlaybackSource,
} from "../playback/usePlaybackEngine";
import {
  ArrangementPane,
  fitArrangementHeight,
  OVERVIEW_STRIP_HEIGHT,
  TIME_STRIP_HEIGHT,
} from "./ArrangementPane";
import { COMPACT_RULER_HEIGHT, PassageRuler, RULER_HEIGHT } from "./PassageRuler";
import { ROLL_GUTTER, type ScaleDrawing } from "./drawExtraction";
import { ExtractionRoll, type RollEdit } from "./ExtractionRoll";
import { ChordDetails } from "./ChordDetails";
import { MIN_WAVEFORM_HEIGHT } from "./extractionSettings";
import { ALIGN_STRIP_HEIGHT, AlignStrip } from "../reference-audio/AlignStrip";
import { MonitorControl, RecordingPanel } from "../reference-audio/RecordingControls";
import { WaveformLane, WaveformResizer } from "../reference-audio/WaveformLane";
import { useRecordingWorkspace } from "../reference-audio/useRecordingWorkspace";
import type { ReferenceAudio } from "../reference-audio/useReferenceAudio";
import { ChromaticReviewPanel, type ReviewActions, type ReviewScope } from "./ChromaticReviewPanel";
import { HARMONY_LANE_HEIGHT, HarmonyLane, type OwnedSpan } from "./HarmonyLane";
import { readingUnder, spellingAt, type LaneChord, type LaneTonality } from "./harmonyLaneItems";
import { TonalityPanel, type AnalysisScope, type TonalityTarget } from "./TonalityPanel";
import { useHarmonyReading } from "./useHarmonyReading";
import { NoteInspector } from "./NoteInspector";
import { RefineStrip, type RefineRequest } from "./RefineStrip";
import {
  countPitchClasses,
  invertSelection,
  keepPitchClass,
  keepInRange,
  keepOuterNotes,
  keepSamePitchOverlaps,
  notesOfPitch,
  REFINE_KINDS,
  selectSamePitch,
  selectSamePitchClass,
  type RefineKind,
} from "./refineSelection";
import {
  DEFAULT_SNAP,
  findOverlaps,
  planJoin,
  planMove,
  planResize,
  planSplit,
  snapStepTicks,
  summarizeNotes,
  type SnapSettings,
} from "./noteEditing";
import { PatternPanel } from "./PatternPanel";
import { ReconstructionEditorControls, type ScaleSelection } from "./ReconstructionEditorControls";
import {
  UNASSIGNED_LANE_ID,
  VISIBILITY_MODES,
  type ExtractionWorkspaceSettings,
} from "./extractionSettings";
import {
  applySelectionGesture,
  GHOST_SOURCES,
  LISTENING_MODES,
  listeningHonoursMuteAndSolo,
  resolvePlaybackNotes,
  scheduleNotes,
  resolveFocusContents,
  resolveRollContents,
  silencedLanes,
  silentSourceReason,
  stepNote,
  UNASSIGNED_COLOR,
  type GhostSource,
  type ListeningMode,
  type SelectionGesture,
  type StepDirection,
} from "./extractionView";
import {
  barIndexAt,
  buildMusicalGrid,
  clampWindow,
  formatMusicalPosition,
  openingWindow,
  revealInWindow,
  tickToPixel,
  zoomWindow,
  type TimelineWindow,
} from "./timeline";
import { planAuditionStart, windowForAuditionStart } from "./auditionStart";
import { splitByLength, suggestLengthThreshold } from "./lengthSplit";
import { LengthSplitStrip } from "./LengthSplitStrip";
import { LoopControls } from "./LoopControls";
import {
  DEFAULT_LOOP_FIT,
  formatLoop,
  formatSpeed,
  isInsideLoop,
  loopAroundNotes,
  LOOP_FITS,
  PLAYBACK_SPEEDS,
  stepSpeed,
  type LoopFit,
  type PlaybackSpeed,
} from "./passageLoop";
import { createTrackLabel, ownershipMoveLabel, patternAcceptLabel } from "./historyLabels";
import type { MoveTarget } from "./MoveToMenu";
import {
  enterFocus,
  homeSelection,
  leaveFocus,
  NO_TRACK_FOCUS,
  pitchWindowForNotes,
  type TrackFocusState,
} from "./trackFocus";
import { PITCH_SCROLLBAR_WIDTH, PitchScrollbar } from "./PitchScrollbar";
import { useElementSize, useWheel } from "./useCanvas";
import { arrangementPanPixels, interpretRollWheel } from "./wheelNavigation";

/** Track headers above; the roll's tool panel plus its pitch gutter below. */
const HEAD_WIDTH = 200;
const WHEEL_ZOOM = 1.2;
const BUTTON_ZOOM = 1.6;
const MIN_ARRANGEMENT = 128;
const MIN_ROLL = 255;
/** A roll lower than this keeps its whole height for notes. */
const MIN_ROLL_WITH_RULER = 140;
/** What the waveform always leaves to the notes under it. */
const MIN_NOTES_HEIGHT = 96;
/** The coloured line across the top of a focused track. */
const FOCUS_LINE_HEIGHT = 3;

/** What a key may still do while a pointer gesture is under way. */
const DURING_GESTURE: ReadonlySet<ExtractionCommandId> = new Set([
  "toggleExtractionPlayback",
  "restartPassage",
  "playSlower",
  "playFaster",
  "switchMonitor",
  "hearBothSources",
  "zoomTimeIn",
  "zoomTimeOut",
  "previousTimelinePage",
  "nextTimelinePage",
]);

const EVERYTHING: PlaybackScope = { type: "all" };
const NO_PRESENTATION_KEYS: ReadonlyMap<string, string> = new Map();
const NO_IDS: ReadonlySet<string> = new Set();
const NO_NOTES: readonly MidiNote[] = [];
const NO_SEED: readonly string[] = [];
const NO_NOTE_MAP: ReadonlyMap<string, MidiNote> = new Map();

export interface ReconstructionViewport {
  readonly key: number;
  readonly time: TimelineWindow;
  readonly pitch: PitchViewportWindow;
  readonly playheadTick: number;
  /** So a visit to the separation editor comes back to the same focused track. */
  readonly focus: TrackFocusState;
  readonly ghosts: GhostSource;
  /** Audition preferences: they last while the file is open and are not saved. */
  readonly speed: PlaybackSpeed;
  readonly loopFit: LoopFit;
}

/** The application's one passage loop, shared with the separation editor and saved sessions. */
export interface PassageLoop {
  readonly region: LoopRegion | null;
  readonly enabled: boolean;
}

interface ExtractionWorkspaceProps {
  readonly viewportKey: number;
  readonly viewportRef: RefObject<ReconstructionViewport | null>;
  readonly project: MidiProject;
  /**
   * The transcription as imported, before any note repair. Only the "Imported
   * reference" listening source plays it; omitted, it is the same as `project`.
   */
  readonly importedNotes?: readonly MidiNote[];
  readonly extraction: ExtractionState;
  /** Declared tonalities, intentional notes and named chords. */
  readonly harmony: HarmonyState;
  readonly settings: ExtractionWorkspaceSettings;
  readonly onSettingsChange: (change: Partial<ExtractionWorkspaceSettings>) => void;
  /** Every document change, with the history label and selection around it. */
  readonly dispatch: (command: ExtractionCommand, meta: HistoryEntryMeta) => void;
  /** W2 note-content edits, through the same editor command boundary. */
  readonly dispatchNotes: (command: EditorCommand, meta: HistoryEntryMeta) => void;
  /** Scopes the ids of notes drawn here. */
  readonly documentId: string;
  readonly instrument: Instrument;
  readonly onInstrumentChange: (instrument: Instrument) => void;
  readonly loop: PassageLoop;
  readonly onLoopChange: (loop: PassageLoop) => void;
  /** The original recording, if one is attached. */
  readonly reference: ReferenceAudio;
  readonly isExporting: boolean;
  readonly onExport: () => void;
  /** The app's keyboard handler and palette run commands through this. */
  /** `fromKey` is true for a key press, false for the command palette. */
  readonly commandRef: RefObject<((command: ExtractionCommandId, fromKey: boolean) => void) | null>;
  /** Undo and redo put the selection back through this. */
  readonly selectionRef?: RefObject<ExtractionSelectionHandle | null>;
}

export interface ExtractionSelectionHandle {
  /**
   * Replaces the selection after undo or redo. `selection` undefined leaves it
   * as it is; `message` goes to the status line either way.
   */
  readonly restore: (selection: SelectionMemento | undefined, message: string) => void;
  /**
   * A drag on the roll is under way. Undoing then would change the notes, and
   * possibly the focused track, that the drag is about to act on.
   */
  readonly gestureActive: () => boolean;
}

const EMPTY_SELECTION: SelectionMemento = { noteIds: [], anchorId: null };

function plural(count: number, noun: string): string {
  return `${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"}`;
}

function idsOf(notes: readonly MidiNote[]): string[] {
  return notes.map((note) => note.id);
}

/** A stable number per object, so playback can tell when a note group changed. */
function useIdentityKeys(): (value: object) => number {
  const keys = useRef(new WeakMap<object, number>());
  const next = useRef(1);
  return useCallback((value) => {
    const known = keys.current.get(value);
    if (known !== undefined) {
      return known;
    }
    keys.current.set(value, next.current);
    return next.current++;
  }, []);
}

export function ExtractionWorkspace(props: ExtractionWorkspaceProps) {
  const { project, extraction, harmony, settings, onSettingsChange, dispatch, commandRef } = props;
  const { tracks } = extraction;
  const { ppq } = project;
  const savedViewport =
    props.viewportRef.current?.key === props.viewportKey ? props.viewportRef.current : null;
  // W2.5: a focused track is view state. While one is set it *is* the active
  // track, so drawing, pattern acceptance, mute, solo and "Active track"
  // listening all follow it. The saved destination is never touched, so it is
  // simply there again when focus ends.
  const [focus, setFocus] = useState<TrackFocusState>(savedViewport?.focus ?? NO_TRACK_FOCUS);
  const [ghosts, setGhosts] = useState<GhostSource>(savedViewport?.ghosts ?? "tracks");
  const focusedTrack = findTrack(extraction, focus.trackId);
  const focusedTrackId = focusedTrack?.id ?? null;
  // Undo can remove the focused track; a layout effect below then moves on.
  const focusLost = focus.trackId !== null && focusedTrack === null;
  const destinationId = findTrack(extraction, settings.activeTrackId)?.id ?? null;
  const activeTrack = focusedTrack ?? findTrack(extraction, settings.activeTrackId);
  const activeTrackId = activeTrack?.id ?? null;

  const previousPartition = useRef<PartitionedNotes | null>(null);
  const partition = useMemo(
    () => partitionNotes(project.notes, extraction, previousPartition.current),
    [project.notes, extraction],
  );
  previousPartition.current = partition;

  const grid = useMemo(
    () =>
      buildMusicalGrid({
        ppq,
        timeSignatures: project.timeSignatures,
        tempoChanges: project.tempoChanges,
        durationTicks: project.durationTicks,
      }),
    [ppq, project.timeSignatures, project.tempoChanges, project.durationTicks],
  );
  const tempoMap = useMemo(
    () => buildTempoMap(project.tempoChanges, ppq),
    [project.tempoChanges, ppq],
  );
  // From every note, so changing what is shown never moves the pitch axis.
  const fullPitchSpan = useMemo<PitchRange>(() => {
    let lowest = 127;
    let highest = 0;
    for (const { pitch } of project.notes) {
      lowest = Math.min(lowest, pitch);
      highest = Math.max(highest, pitch);
    }
    return lowest > highest
      ? { lowestPitch: 48, highestPitch: 72 }
      : { lowestPitch: Math.max(0, lowest - 2), highestPitch: Math.min(127, highest + 2) };
  }, [project.notes]);

  // --- View state: local, because none of it is the musician's work. ---
  const [timeWindow, setTimeWindow] = useState<TimelineWindow>(
    () => savedViewport?.time ?? openingWindow(grid),
  );
  const view = useMemo(
    () => clampWindow(timeWindow, grid.endTick, ppq),
    [timeWindow, grid.endTick, ppq],
  );
  const [pitchWindow, setPitchWindow] = useState(
    () => savedViewport?.pitch ?? defaultPitchViewportWindow(),
  );
  const resumeTick = useRef(savedViewport?.playheadTick ?? null);
  const { lowestPitch, highestPitch } = visiblePitchRange(fullPitchSpan, pitchWindow);
  const [selection, setSelection] = useState(NO_IDS);
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [rapidRequested, setRapidRequested] = useState(false);
  // W2 edit tool: interaction state, never saved. Rapid extraction and the
  // edit tool are exclusive, since both give the roll's gestures a new meaning.
  const [editTool, setEditTool] = useState(false);
  const [snap, setSnap] = useState<SnapSettings>(DEFAULT_SNAP);
  const editKeyDown = useRef<{ readonly at: number; readonly turnedOn: boolean } | null>(null);
  const velocityRef = useRef<HTMLInputElement>(null);
  const rapid = rapidRequested && activeTrack !== null;
  useEffect(() => {
    if (activeTrack === null && rapidRequested) setRapidRequested(false);
  }, [activeTrack, rapidRequested]);
  const [status, setStatus] = useState("");
  const [listening, setListening] = useState<ListeningMode>("all");
  // A transient listening state, not part of the document: it is never saved,
  // never undoable, and starts at Normal whenever this workspace is opened (a new
  // import, a reopened session or a return from the editor all remount it).
  const [auditionMode, setAuditionMode] = useState<AuditionMode>("normal");
  const [soloed, setSoloed] = useState(NO_IDS);
  // The loop itself belongs to the application; here is only how it is being used.
  const loopRegion = props.loop.region;
  /** Where a drag on the ruler would put the loop. Playback follows on release. */
  const [loopDraft, setLoopDraft] = useState<LoopRegion | null>(null);
  const shownLoop = loopDraft ?? loopRegion;
  const [speed, setSpeed] = useState<PlaybackSpeed>(savedViewport?.speed ?? 1);
  const [loopFit, setLoopFit] = useState<LoopFit>(savedViewport?.loopFit ?? DEFAULT_LOOP_FIT);
  const gestureActive = useRef(false);
  const pitchResidual = useRef(0);
  const hoverRef = useRef<HTMLSpanElement>(null);

  const contents = useMemo(
    () =>
      focusedTrackId === null
        ? resolveRollContents(settings.visibility, partition, tracks, activeTrackId)
        : resolveFocusContents(partition, tracks, focusedTrackId, ghosts),
    [settings.visibility, partition, tracks, activeTrackId, focusedTrackId, ghosts],
  );
  // A selected note that stops being selectable is no longer selected, whether
  // it was extracted, hidden by the visibility mode or removed by undo.
  const selectedNotes = useMemo(
    () =>
      selection.size === 0 ? [] : contents.selectable.filter((note) => selection.has(note.id)),
    [contents, selection],
  );
  const selectedNoteIds = useMemo(
    () => (selectedNotes.length === 0 ? NO_IDS : new Set(idsOf(selectedNotes))),
    [selectedNotes],
  );

  // --- Harmony (H1) ---
  // Declarations are document state; which notes they concern follows from the notes at
  // once. Only the chords need the engine, and they come in the background.
  const { global: globalTonality, regions, intentional } = harmony;
  const segments = useMemo(
    () => tonalSegments({ global: globalTonality, regions }, grid.endTick),
    [globalTonality, regions, grid.endTick],
  );
  const isDeclared = segments.some(({ tonality }) => tonality !== null);
  const outsideNotes = useMemo<OutsideNotes>(
    () => findOutsideNotes(project.notes, segments, { intentional }),
    [project.notes, segments, intentional],
  );
  const scaleDrawing = useMemo<ScaleDrawing | null>(
    () =>
      isDeclared
        ? {
            segments,
            rows: settings.guidance.rows,
            tonic: settings.guidance.tonic,
            outside: settings.guidance.outside ? outsideNotes : null,
          }
        : null,
    [isDeclared, segments, settings.guidance, outsideNotes],
  );
  const [tonalityPanel, setTonalityPanel] = useState<{
    readonly anchor: HTMLElement;
    readonly takeFocus: boolean;
    readonly target: TonalityTarget;
    readonly initial: Tonality | null;
  } | null>(null);
  const [chordDetails, setChordDetails] = useState<{
    readonly anchor: HTMLElement;
    readonly takeFocus: boolean;
    readonly chord: LaneChord;
  } | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewScope, setReviewScope] = useState<ReviewScope>("view");
  /** The selection as it was when it was chosen as the scope; reviewing changes it. */
  const [reviewedIds, setReviewedIds] = useState(NO_IDS);
  const [analysisScope, setAnalysisScope] = useState<AnalysisScope>("all");
  const tonalityButton = useRef<HTMLButtonElement>(null);
  const analysedNotes =
    analysisScope === "track" && activeTrackId !== null
      ? notesOfTrack(partition, activeTrackId)
      : project.notes;
  const wantsReading = settings.harmonyLane || tonalityPanel !== null;
  const harmonyInput = useMemo(
    () => (wantsReading ? { ppq, notes: analysedNotes, segments } : null),
    [wantsReading, ppq, analysedNotes, segments],
  );
  const chordReading = useHarmonyReading(harmonyInput);

  // No invisible selection: a selected note that leaves the view is deselected,
  // and the musician is told, because the next command would otherwise act on
  // fewer notes than they chose. Reselect Previous brings them back.
  useEffect(() => {
    // Without its track the focused view shows nothing for one frame that is
    // never painted. The selection undo restored belongs to the next view.
    if (focusLost || selection.size === selectedNoteIds.size) return;
    const dropped = selection.size - selectedNoteIds.size;
    setSelection(selectedNoteIds);
    setStatus((current) => {
      const notice = `${plural(dropped, "selected note")} left the view and ${
        dropped === 1 ? "was" : "were"
      } deselected (Ctrl+Shift+D reselects)`;
      return current ? `${current}. ${notice}` : notice;
    });
  }, [focusLost, selection, selectedNoteIds]);

  // Reselect Previous: the last non-empty selection that was cleared or replaced.
  const previousSelection = useRef<SelectionMemento | null>(null);
  const lastSelection = useRef<SelectionMemento>(EMPTY_SELECTION);
  useEffect(() => {
    const before = lastSelection.current;
    const same =
      before.noteIds.length === selection.size && before.noteIds.every((id) => selection.has(id));
    if (!same) {
      if (before.noteIds.length > 0) previousSelection.current = before;
      lastSelection.current = { noteIds: [...selection], anchorId };
    } else if (before.anchorId !== anchorId) {
      lastSelection.current = { ...before, anchorId };
    }
  }, [selection, anchorId]);

  function selectionMemento(): SelectionMemento {
    return selectedNotes.length === 0
      ? EMPTY_SELECTION
      : {
          noteIds: idsOf(selectedNotes),
          anchorId: anchorId !== null && selectedNoteIds.has(anchorId) ? anchorId : null,
        };
  }

  /** One undoable document change; selection after it defaults to empty. */
  function commitChange(
    command: ExtractionCommand,
    label: string,
    selectionAfter: SelectionMemento = EMPTY_SELECTION,
  ) {
    dispatch(command, { label, selectionBefore: selectionMemento(), selectionAfter });
  }

  function restoreSelection(memento: SelectionMemento) {
    setSelection(memento.noteIds.length === 0 ? NO_IDS : new Set(memento.noteIds));
    setAnchorId(memento.anchorId);
  }

  function restoreAfterHistory(memento: SelectionMemento | undefined, message: string) {
    // Rapid extraction never holds a selection, so restoring one would be invisible.
    // Undo changes the document and the selection only: an open pattern
    // review, the view and the listening state stay as they are.
    if (memento && !rapid) restoreSelection(memento);
    setStatus(message);
  }

  function reselectPrevious() {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return;
    }
    const previous = previousSelection.current;
    if (!previous) {
      setStatus("No earlier selection to bring back");
      return;
    }
    const selectable = new Set(idsOf(contents.selectable));
    const shown = previous.noteIds.filter((id) => selectable.has(id));
    const hidden = previous.noteIds.length - shown.length;
    if (shown.length === 0) {
      setStatus(
        `The previous selection's ${plural(hidden, "note")} ${
          hidden === 1 ? "is" : "are"
        } not shown in this view; press V to show more`,
      );
      return;
    }
    restoreSelection({
      noteIds: shown,
      anchorId:
        previous.anchorId !== null && selectable.has(previous.anchorId) ? previous.anchorId : null,
    });
    setStatus(
      `Reselected ${plural(shown.length, "note")}` +
        (hidden > 0
          ? `; ${hidden} not shown in this view ${hidden === 1 ? "was" : "were"} left out`
          : ""),
    );
  }

  // Length split: a transient selection aid. A moved divider belongs to the
  // selection it was set on; any new selection gets a fresh suggestion.
  const [splitRequested, setSplitRequested] = useState(false);
  const [refineKind, setRefineKind] = useState<Exclude<RefineKind, "overlaps" | "invert"> | null>(
    null,
  );
  const [thresholdOverride, setThresholdOverride] = useState<{
    readonly ids: ReadonlySet<string>;
    readonly ticks: number;
  } | null>(null);
  const suggestedThreshold = useMemo(() => suggestLengthThreshold(selectedNotes), [selectedNotes]);
  const splitThreshold =
    thresholdOverride !== null && thresholdOverride.ids === selectedNoteIds
      ? thresholdOverride.ticks
      : suggestedThreshold;
  const splitOpen = splitRequested && splitThreshold !== null && !rapid;
  const dimmedNoteIds = useMemo(
    () =>
      splitOpen && splitThreshold !== null
        ? new Set(idsOf(splitByLength(selectedNotes, splitThreshold).short))
        : NO_IDS,
    [splitOpen, splitThreshold, selectedNotes],
  );
  useEffect(() => {
    if (splitRequested && !splitOpen) setSplitRequested(false);
  }, [splitRequested, splitOpen]);

  // Pattern proposals are transient and independent of selection and ownership.
  const [patternOpen, setPatternOpen] = useState(false);
  const [patternSeed, setPatternSeed] = useState<readonly string[]>(NO_SEED);
  const [variation, setVariation] = useState<PatternVariation>("varied");
  const [proposal, setProposal] = useState<PatternProposalSet | null>(null);
  const [searching, setSearching] = useState(false);
  const [patternError, setPatternError] = useState("");
  const [activeMatchIndex, setActiveMatchIndex] = useState<number | null>(null);
  const [rejectedMatches, setRejectedMatches] = useState<ReadonlySet<number>>(new Set());
  const [preview, setPreview] = useState<number | "seed" | null>(null);
  const [auditionNotes, setAuditionNotes] = useState<readonly MidiNote[] | null>(null);
  const requestNumber = useRef(0);
  const pendingPatternRequestId = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (pendingPatternRequestId.current) {
        void cancelMusicAnalysis(pendingPatternRequestId.current);
      }
    },
    [],
  );
  const currentProject = useRef(project);
  currentProject.current = project;
  const currentProposal = proposal && proposalIsCurrent(proposal, project) ? proposal : null;
  const notesById = useMemo(
    () => (patternOpen ? new Map(project.notes.map((note) => [note.id, note])) : NO_NOTE_MAP),
    [project.notes, patternOpen],
  );
  const activeMatch =
    activeMatchIndex === null ? null : currentProposal?.report.matches[activeMatchIndex];
  const writeTargets =
    activeMatch && currentProposal
      ? patternWriteTargets(currentProposal, activeMatch, project, extraction, activeTrackId)
      : null;
  const previewNotes = useMemo(() => {
    if (!currentProposal || preview === null) return NO_NOTES;
    const ids =
      preview === "seed"
        ? currentProposal.report.seedIds
        : currentProposal.report.matches[preview].pairs.map((pair) => pair.targetId);
    return matchNotes(notesById, ids);
  }, [currentProposal, preview, notesById]);
  const excerpt = currentProposal ? auditionNotes : null;
  // A pattern preview plays its own notes once, wherever they are; the loop waits for it.
  const activeLoop = props.loop.enabled && !excerpt ? loopRegion : null;
  const pendingExcerpt = useRef<number | null>(null);
  /** Start playing once the selection or loop just chosen has been rendered; the status to leave. */
  const pendingStart = useRef<string | null>(null);

  // --- Playback ---
  const muted = useMemo(() => new Set(settings.mutedLaneIds), [settings.mutedLaneIds]);
  const silenced = useMemo(
    () => silencedLanes([UNASSIGNED_LANE_ID, ...tracks.map(({ id }) => id)], muted, soloed),
    [tracks, muted, soloed],
  );
  const keyOf = useIdentityKeys();
  const referenceNotes = props.importedNotes ?? project.notes;
  // Apart from the loop, so that changing the loop leaves the notes as they are.
  const scheduledSource = useMemo(
    () => scheduleNotes(listening, project.notes, partition, tracks, referenceNotes),
    [listening, project.notes, partition, tracks, referenceNotes],
  );
  const playbackSource = useMemo<PlaybackSource>(() => {
    if (excerpt) {
      return {
        sourceId: `pattern:${keyOf(excerpt)}`,
        lineageId: project.fileName,
        notes: excerpt.map((note) => ({ ...note, voiceId: "voice-2" })),
        ppq,
        tempoChanges: project.tempoChanges,
        durationTicks: Math.max(...excerpt.map((note) => note.endTick)),
        mix: FULL_VOICE_MIX,
        scope: EVERYTHING,
        presentationKeyByVoiceId: NO_PRESENTATION_KEYS,
        loop: null,
      };
    }
    // The schedule is every note, so it changes only with the notes or the
    // source's timbre. What is audible (source, mute, solo, selection) is decided
    // live by the audition filter and never reschedules.
    return {
      sourceId: [
        listening === "reference" ? "reference" : "document",
        keyOf(project.notes),
        keyOf(referenceNotes),
      ].join(":"),
      lineageId: project.fileName,
      notes: scheduledSource,
      ppq,
      tempoChanges: project.tempoChanges,
      durationTicks: project.durationTicks,
      mix: FULL_VOICE_MIX,
      scope: EVERYTHING,
      presentationKeyByVoiceId: NO_PRESENTATION_KEYS,
      loop: activeLoop,
    };
  }, [scheduledSource, project, ppq, excerpt, activeLoop]);
  // N: what the current source, mute and solo play. Only used as a filter.
  // Changing the active track must not re-decide a mix that does not depend on it.
  const heardTrackId = listening === "active" ? activeTrackId : null;
  const mixNoteIds = useMemo(
    () =>
      new Set(
        resolvePlaybackNotes(
          listening,
          project.notes,
          partition,
          tracks,
          heardTrackId,
          silenced,
          referenceNotes,
        ).map((note) => note.id),
      ),
    [listening, project.notes, partition, tracks, heardTrackId, silenced, referenceNotes],
  );
  // The pattern preview plays its own excerpt, so selection auditioning does not apply to it.
  const audition = useMemo<AuditionState>(
    () =>
      excerpt
        ? NORMAL_AUDITION
        : {
            mode: auditionMode,
            // Normal ignores the selection, so editing it must not re-decide audibility.
            noteIds: auditionMode === "normal" ? NO_IDS : selectedNoteIds,
            eligibleIds: mixNoteIds,
          },
    [excerpt, auditionMode, selectedNoteIds, mixNoteIds],
  );
  // The one filtering path: the same predicate the engine applies to the running schedule.
  const audibleNotes = useMemo(
    () => applyAudition(playbackSource.notes, audition),
    [playbackSource.notes, audition],
  );
  const auditionCounts = { normal: mixNoteIds.size, audible: audibleNotes.length };
  // R03: what will not sound is drawn dimmed. Nothing is dimmed while a pattern
  // excerpt plays its own notes, or when everything is audible.
  const silentNoteIds = useMemo(() => {
    if (excerpt || audibleNotes.length === playbackSource.notes.length) return null;
    const silent = new Set<string>();
    for (const note of project.notes) {
      if (!isNoteAudible(audition, note.id)) silent.add(note.id);
    }
    return silent;
  }, [excerpt, audibleNotes.length, playbackSource.notes.length, project.notes, audition]);
  const [stopBehaviour, setStopBehaviour] = useState<StopBehaviour>(loadStopBehaviour);
  const formatTick = useCallback((tick: number) => formatMusicalPosition(grid, tick), [grid]);
  const firstNoteTick = useMemo(
    () =>
      project.notes.length === 0
        ? null
        : project.notes.reduce((first, { startTick }) => Math.min(first, startTick), Infinity),
    [project.notes],
  );
  const recording = useRecordingWorkspace({
    reference: props.reference,
    settings: settings.recording,
    onSettings: (next) => onSettingsChange({ recording: next }),
    tempoMap,
    firstNoteTick,
    formatTick,
    suspended: excerpt !== null,
    setStatus,
  });
  const [recordingPanel, setRecordingPanel] = useState<{
    readonly anchor: HTMLElement;
    readonly takeFocus: boolean;
  } | null>(null);
  const recordingButton = useRef<HTMLButtonElement>(null);
  const toggleRecordingPanel = (anchor: HTMLElement | null, takeFocus: boolean) =>
    setRecordingPanel((current) => (current || !anchor ? null : { anchor, takeFocus }));
  const playback = usePlaybackEngine(
    playbackSource,
    props.instrument,
    audition,
    speed,
    stopBehaviour === "return",
    recording.transport,
  );
  const { currentTick, isPlaying } = playback;
  useEffect(() => {
    if (resumeTick.current !== null) {
      playback.seek(resumeTick.current);
      resumeTick.current = null;
    }
  }, [playback]);
  useEffect(() => {
    props.viewportRef.current = {
      key: props.viewportKey,
      time: timeWindow,
      pitch: pitchWindow,
      playheadTick: currentTick,
      focus,
      ghosts,
      speed,
      loopFit,
    };
  }, [
    props.viewportKey,
    props.viewportRef,
    timeWindow,
    pitchWindow,
    currentTick,
    focus,
    ghosts,
    speed,
    loopFit,
  ]);
  // A pattern preview borrows the transport. Afterwards the playhead and the
  // starting position are put back where the musician had them.
  const beforeExcerpt = useRef<{ readonly tick: number; readonly originTick: number } | null>(null);
  useEffect(() => {
    if (pendingExcerpt.current !== null) {
      if (!excerpt) return;
      const start = pendingExcerpt.current;
      pendingExcerpt.current = null;
      playback.playFrom(start);
    } else if (!excerpt && beforeExcerpt.current) {
      const { tick, originTick } = beforeExcerpt.current;
      beforeExcerpt.current = null;
      playback.seek(tick, { originTick });
    }
    if (pendingStart.current !== null) {
      const message = pendingStart.current;
      pendingStart.current = null;
      if (!playback.isRunning()) startPlayback();
      // A reason for silence matters more than what was chosen.
      setStatus((current) => current || message);
    }
  });

  // Whether the view turned a page since playback began, so that going back to the
  // start also goes back to where it can be seen.
  const pageTurned = useRef(false);

  function chooseStopBehaviour(next: StopBehaviour) {
    setStopBehaviour(next);
    saveStopBehaviour(next);
    const { label, hint } = stopBehaviourOf(next);
    setStatus(`${label}: ${hint}`);
  }

  function pausePlayback() {
    playback.pause();
  }

  /** Stop: back to the loop start, or to where playback began. Again there: to bar 1. */
  function stopPlayback() {
    const tick = playback.returnToStart();
    if (pageTurned.current || !isPlaying) revealStart(tick);
    pageTurned.current = false;
  }

  // Asked of the transport itself, not of the last render: a second press may come
  // before one, and must end what the first began.
  function togglePlayback() {
    if (!playback.isRunning()) startPlayback();
    else endPlayback();
  }

  /** Ends playback the way the musician chose. */
  function endPlayback() {
    if (stopBehaviour === "return") stopPlayback();
    else pausePlayback();
  }

  /** Plays from the playhead, or from `from`, unless there would be nothing to hear. */
  function startPlayback(from?: number) {
    const tick = from ?? currentTick;
    const play = () => (from === undefined ? playback.play() : playback.playFrom(from));
    pageTurned.current = false;
    if (excerpt) {
      playback.playFrom(Math.min(...excerpt.map((note) => note.startTick)));
      return;
    }
    // Selected only plays the selection whatever the mix, so an empty mix is no reason for silence.
    // Nor is any silence of the notes while the recording is there to be heard.
    if (!recording.isHeard && audition.mode !== "selected" && mixNoteIds.size === 0) {
      setStatus(
        silentSourceReason(
          listening,
          activeTrack !== null,
          tracks.some((track) => notesOfTrack(partition, track.id).length > 0),
        ),
      );
      return;
    }
    const silent = recording.isHeard
      ? null
      : !activeLoop
        ? silentAuditionReason(
            audition,
            audibleNotes.length,
            audibleAheadCount(audition.mode, audibleNotes, tick),
          )
        : // An empty loop of the plain mix still plays, and the transport says it is silent.
          audition.mode === "normal"
          ? null
          : transportSilence(playbackSource, audition, tick);
    if (silent) {
      setStatus(silent);
      return;
    }
    setStatus("");
    if (activeLoop) {
      // The loop says where to play, whatever is selected.
      revealStart(resolveLoopedStartTick(tick, activeLoop));
      play();
      return;
    }
    // Starting Selected only goes to the selection, and brings it into view if
    // its beginning is off screen. Changing mode or selection while playing
    // never reaches this code, so it cannot move the playhead or the view.
    // With the recording alone the selection is not what is listened to.
    const start =
      audition.mode === "selected" && recording.monitor !== "recording"
        ? planAuditionStart(audibleNotes, tick, ppq)
        : null;
    if (start !== null && start.action === "seek") {
      updateTime((current) => windowForAuditionStart(current, start, grid.endTick, ppq));
      playback.playFrom(start.startTick);
      return;
    }
    play();
  }

  /** Brings the place playback starts from into view, if it is off screen. */
  function revealStart(tick: number) {
    const start = { firstOnsetTick: tick, startTick: tick };
    updateTime((current) => windowForAuditionStart(current, start, grid.endTick, ppq));
  }

  // --- Passage loop and speed (W3): listening state, never document history ---
  function commitLoop(region: LoopRegion, isNew: boolean) {
    // Adjusting a loop that is off leaves it off; making one is asking to hear it.
    const enabled = isNew || props.loop.enabled;
    props.onLoopChange({ region, enabled });
    setStatus(`Loop: ${formatLoop(grid, region)}${enabled ? "" : " (off; C turns it on)"}`);
  }

  function toggleLoop() {
    if (!loopRegion) {
      setStatus("Drag across the bar ruler, or select notes and press Shift+C, to set a loop");
      return;
    }
    const enabled = !props.loop.enabled;
    // A new object, so the transport can tell "on again" from the loop it just left.
    props.onLoopChange({ region: { ...loopRegion }, enabled });
    setStatus(`Loop ${enabled ? "on" : "off"}: ${formatLoop(grid, loopRegion)}`);
  }

  function loopSelection(fit: LoopFit) {
    const region = loopAroundNotes(selectedNotes, fit, grid, ppq);
    if (!region) {
      setStatus("Select some notes first, or drag across the bar ruler to set a loop");
      return;
    }
    setLoopFit(fit);
    props.onLoopChange({ region, enabled: true });
    const how = LOOP_FITS.find(({ id }) => id === fit)?.label.toLowerCase();
    setStatus(`Loop around the selection: ${formatLoop(grid, region)} (${how})`);
  }

  function clearLoop() {
    props.onLoopChange({ region: null, enabled: false });
    setStatus("Loop cleared");
  }

  function revealLoop() {
    if (!loopRegion) return;
    const { startTick, endTick } = loopRegion;
    updateTime((current) => revealInWindow(current, startTick, endTick, grid.endTick, ppq));
  }

  function restartPassage() {
    // From nothing playing it is Play, with the same reasons for not starting, but
    // from the starting position even when paused further on.
    if (!playback.isRunning() && !activeLoop) return startPlayback(playback.originTick);
    revealStart(activeLoop?.startTick ?? playback.originTick);
    playback.restart();
  }

  function chooseSpeed(next: PlaybackSpeed) {
    setSpeed(next);
    const edge =
      next === PLAYBACK_SPEEDS[0]
        ? " (slowest)"
        : next === PLAYBACK_SPEEDS[PLAYBACK_SPEEDS.length - 1]
          ? " (fastest)"
          : "";
    setStatus(`Speed ${formatSpeed(next)}${edge}`);
  }

  function seekFromRuler(tick: number) {
    // Pointing outside the loop is asking to hear something else. The loop steps
    // aside, with its region kept, instead of pulling the playhead back.
    const leaveLoop = props.loop.enabled && loopRegion !== null && !isInsideLoop(tick, loopRegion);
    if (leaveLoop) {
      props.onLoopChange({ region: loopRegion, enabled: false });
      setStatus(
        `Loop off: ${formatMusicalPosition(grid, tick)} is outside ${formatLoop(grid, loopRegion)} (C turns it on again)`,
      );
    }
    if (auditionNotes) {
      // The place belongs to the piece, not to the pattern preview, which ends here.
      stopExcerpt();
      beforeExcerpt.current = { tick, originTick: tick };
      return;
    }
    playback.seek(tick, { leaveLoop });
  }

  // Turn the page only as the playhead crosses the right edge: never while the
  // user drags, and not after they have scrolled elsewhere to keep working.
  const lastTick = useRef(0);
  useEffect(() => {
    const previous = lastTick.current;
    lastTick.current = currentTick;
    const end = view.startTick + view.spanTicks;
    // A loop comes round again, so the view stays where the musician is working.
    const follows = isPlaying && !activeLoop && !gestureActive.current;
    if (follows && previous <= end && currentTick > end) {
      pageTurned.current = true;
      setTimeWindow({ ...view, startTick: currentTick - view.spanTicks * 0.05 });
    }
  }, [currentTick, isPlaying, activeLoop, view]);

  // --- Layout ---
  const mainRef = useRef<HTMLDivElement>(null);
  const main = useElementSize(mainRef);
  const [patternWidth, setPatternWidth] = useState<number | null>(null);
  const maxPatternWidth = Math.max(280, Math.min(560, main.width - 560));
  const clampPatternWidth = (width: number) => Math.max(280, Math.min(maxPatternWidth, width));
  const dockWidth = clampPatternWidth(patternWidth ?? main.width * 0.28);
  const bodyRef = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const rollRef = useRef<HTMLDivElement>(null);
  const body = useElementSize(bodyRef);
  const lanes = useElementSize(lanesRef);
  const rollPane = useElementSize(rollRef);
  // One content width for every row. The lanes' scrollbar takes space from
  // their client width, and the roll leaves the same space empty.
  // The roll keeps a column for its own scrollbar. The track list's scrollbar
  // already leaves part of that space empty, so only the shortfall is taken.
  const timeWidth = Math.max(
    1,
    lanes.width - HEAD_WIDTH - Math.max(0, PITCH_SCROLLBAR_WIDTH - lanes.scrollbar),
  );
  const [draftHeight, setDraftHeight] = useState<number | null>(null);
  const clampHeight = (height: number) =>
    Math.max(MIN_ARRANGEMENT, Math.min(body.height - MIN_ROLL - 8, height));
  const arrangementHeight = clampHeight(draftHeight ?? settings.arrangementHeight);
  // Only the shared time axis stays above a focused track; the saved height waits.
  const upperHeight = focusedTrackId === null ? arrangementHeight : OVERVIEW_STRIP_HEIGHT;
  // The ruler belongs next to the notes. With the arrangement showing, its ruler is far
  // from the roll, so the roll has a small one of its own; a focused track has the only
  // one, in full, in the place of the small one.
  const isFocused = focusedTrackId !== null;
  const showRollRuler = isFocused || rollPane.height >= MIN_ROLL_WITH_RULER;
  const rollRulerHeight = !showRollRuler
    ? 0
    : isFocused
      ? RULER_HEIGHT + FOCUS_LINE_HEIGHT
      : COMPACT_RULER_HEIGHT;
  // The harmony lane shares the roll's time axis, so it sits between ruler and notes.
  const showLane =
    settings.harmonyLane && rollPane.height >= MIN_ROLL_WITH_RULER + HARMONY_LANE_HEIGHT;
  const { audio } = props.reference.state;
  const alignHeight = recording.align.isOpen ? ALIGN_STRIP_HEIGHT : 0;
  const waveformRoom =
    rollPane.height -
    rollRulerHeight -
    alignHeight -
    (showLane ? HARMONY_LANE_HEIGHT : 0) -
    MIN_NOTES_HEIGHT;
  const waveformHeight =
    !audio || !settings.recording.waveform
      ? 0
      : recording.align.isOpen || waveformRoom >= MIN_WAVEFORM_HEIGHT
        ? Math.max(MIN_WAVEFORM_HEIGHT, Math.min(settings.recording.waveformHeight, waveformRoom))
        : 0;
  const rollTop =
    rollRulerHeight + alignHeight + waveformHeight + (showLane ? HARMONY_LANE_HEIGHT : 0);
  const rollHeight = Math.max(0, rollPane.height - rollTop);
  // Collapsing keeps the lane headers in reach; the height before is remembered.
  const arrangementCollapsed = arrangementHeight <= MIN_ARRANGEMENT + 1;
  const expandedHeight = useRef<number | null>(null);
  function toggleArrangement() {
    if (arrangementCollapsed) {
      onSettingsChange({
        arrangementHeight: clampHeight(
          expandedHeight.current ?? fitArrangementHeight(tracks.length),
        ),
      });
    } else {
      expandedHeight.current = arrangementHeight;
      onSettingsChange({ arrangementHeight: MIN_ARRANGEMENT });
    }
  }

  // --- Navigation ---
  const updateTime = useCallback(
    (change: (current: TimelineWindow) => TimelineWindow) =>
      setTimeWindow((current) => {
        const next = clampWindow(
          change(clampWindow(current, grid.endTick, ppq)),
          grid.endTick,
          ppq,
        );
        return next.startTick === current.startTick && next.spanTicks === current.spanTicks
          ? current
          : next;
      }),
    [grid.endTick, ppq],
  );
  const zoomTime = useCallback(
    (factor: number, anchorTick?: number) =>
      updateTime((current) =>
        zoomWindow(
          current,
          factor,
          anchorTick ?? current.startTick + current.spanTicks / 2,
          grid.endTick,
          ppq,
        ),
      ),
    [updateTime, grid.endTick, ppq],
  );
  const centreTime = useCallback(
    (tick: number) =>
      updateTime((current) => ({ ...current, startTick: tick - current.spanTicks / 2 })),
    [updateTime],
  );
  const fitTime = useCallback(
    () => setTimeWindow({ startTick: 0, spanTicks: grid.endTick }),
    [grid.endTick],
  );

  function panTime(pixels: number) {
    updateTime((current) => ({
      ...current,
      startTick: current.startTick + (pixels / timeWidth) * current.spanTicks,
    }));
  }

  function zoomTimeAtPointer(direction: "in" | "out", clientX: number, left: number) {
    const x = Math.max(0, clientX - left);
    zoomTime(
      direction === "in" ? WHEEL_ZOOM : 1 / WHEEL_ZOOM,
      view.startTick + (x / timeWidth) * view.spanTicks,
    );
  }

  function pageSizeOf(event: WheelEvent) {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return { width: bounds.width, height: bounds.height };
  }

  function onArrangementWheel(event: WheelEvent) {
    const { left } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      zoomTimeAtPointer(event.deltaY < 0 ? "in" : "out", event.clientX, left + HEAD_WIDTH);
      return;
    }
    const pixels = arrangementPanPixels(event, pageSizeOf(event));
    if (pixels !== null) {
      event.preventDefault();
      panTime(pixels);
    }
    // Otherwise a plain vertical wheel scrolls the track list natively.
  }

  /**
   * Pitch scrolls in whole semitones. A trackpad reports many small deltas, so
   * the fraction left over from each event is carried to the next instead of
   * being rounded away, and a slow, smooth swipe still moves the roll.
   */
  function scrollPitchByPixels(pixels: number, rollHeight: number) {
    const rows = highestPitch - lowestPitch + 1;
    const total = pitchResidual.current + (-pixels / Math.max(1, rollHeight)) * rows;
    const whole = Math.trunc(total);
    pitchResidual.current = total - whole;
    if (whole !== 0) {
      setPitchWindow((current) => scrollPitchBy(current, fullPitchSpan, whole));
    }
  }

  function onRollWheel(event: WheelEvent, gutter: number) {
    // The roll consumes every gesture over it, so the page behind never scrolls.
    event.preventDefault();
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const intent = interpretRollWheel(event, { width: bounds.width, height: bounds.height });
    switch (intent.kind) {
      case "zoom-pitch": {
        const anchorPitch = yToPitch(event.clientY - bounds.top, {
          width: bounds.width,
          height: bounds.height,
          startTick: 0,
          endTick: 1,
          lowestPitch,
          highestPitch,
        });
        setPitchWindow((current) =>
          zoomPitchAt(
            current,
            fullPitchSpan,
            intent.direction === "in" ? WHEEL_ZOOM : 1 / WHEEL_ZOOM,
            anchorPitch,
          ),
        );
        return;
      }
      case "zoom-time":
        return zoomTimeAtPointer(intent.direction, event.clientX, bounds.left + gutter);
      case "pan":
        if (intent.timePixels !== 0) panTime(intent.timePixels);
        if (intent.pitchPixels !== 0) scrollPitchByPixels(intent.pitchPixels, bounds.height);
        return;
      case "none":
        return;
    }
  }

  /** Over the pitch scrollbar: the same scrolling, without zoom anchors. */
  function onPitchBarWheel(event: WheelEvent) {
    event.preventDefault();
    const intent = interpretRollWheel(event, pageSizeOf(event));
    if (intent.kind === "pan") {
      if (intent.timePixels !== 0) panTime(intent.timePixels);
      if (intent.pitchPixels !== 0) {
        scrollPitchByPixels(intent.pitchPixels, rollHeight);
      }
    }
  }

  /** Over the roll's ruler: time as over the roll, pitch by the roll's own height. */
  function onRollRulerWheel(event: WheelEvent) {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const intent = interpretRollWheel(event, { width: bounds.width, height: rollHeight });
    if (intent.kind === "zoom-time") {
      event.preventDefault();
      zoomTimeAtPointer(intent.direction, event.clientX, bounds.left + ROLL_GUTTER);
    } else {
      onPitchBarWheel(event);
    }
  }
  const rollRulerRef = useRef<HTMLDivElement>(null);
  useWheel(rollRulerRef, onRollRulerWheel);

  function zoomPitch(factor: number) {
    setPitchWindow((current) =>
      zoomPitchAt(current, fullPitchSpan, factor, (lowestPitch + highestPitch) / 2),
    );
  }

  function fitPitch() {
    setPitchWindow(
      (focusedTrackId === null
        ? null
        : pitchWindowForNotes(notesOfTrack(partition, focusedTrackId), fullPitchSpan)) ??
        defaultPitchViewportWindow(),
    );
  }

  // --- Focused track (W2.5) ---
  /** The listening source "Hear only" goes back to. */
  const listeningBefore = useRef<ListeningMode | null>(null);
  /** What the reconstruction view was listening to when focus began. */
  const listeningAtHome = useRef<ListeningMode | null>(null);

  function chooseListening(mode: ListeningMode) {
    listeningBefore.current = mode === "active" && listening !== "active" ? listening : null;
    setListening(mode);
  }

  function hearingLabel(mode: ListeningMode): string {
    return LISTENING_MODES.find(({ id }) => id === mode)?.label ?? mode;
  }

  function toggleHearOnly() {
    if (activeTrack === null) {
      setStatus("Choose a destination track to hear it alone");
      return;
    }
    stopExcerpt();
    if (listening === "active") {
      const back = listeningBefore.current ?? "all";
      chooseListening(back);
      setStatus(`Hearing: ${hearingLabel(back)}`);
    } else {
      chooseListening("active");
      setStatus(`Hearing only ${activeTrack.name}`);
    }
  }

  /** Everything that decides what is heard, for the status line. */
  function hearingIn(trackId: string, name: string, selectedCount: number): string {
    if (excerpt) return "pattern preview";
    if (auditionMode === "selected") {
      return selectedCount > 0 ? "selected notes only" : "nothing (Selected only, none selected)";
    }
    return [
      listening === "active" ? `only ${name}` : hearingLabel(listening),
      auditionMode === "exclude" ? " without the selected notes" : "",
      listeningHonoursMuteAndSolo(listening) && silenced.has(trackId)
        ? `; ${name} is ${soloed.size > 0 ? "silent while another track is soloed" : "muted"}`
        : "",
    ].join("");
  }

  /** Shows one track alone in the roll. Changes no note, owner, mute or history. */
  function focusTrack(
    trackId: string,
    options: {
      /** For a track created in this same step, which is not in `extraction` yet. */
      readonly name?: string;
      /** The selection to come back to, if a click on the way here cleared it. */
      readonly homeSelection?: SelectionMemento;
      readonly reason?: string;
    } = {},
  ) {
    const name = options.name ?? findTrack(extraction, trackId)?.name;
    if (name === undefined || trackId === focusedTrackId) return;
    const notes = notesOfTrack(partition, trackId);
    const inTrack = selection.size === 0 ? [] : notes.filter((note) => selection.has(note.id));
    const { state, view: next } = enterFocus(
      focus,
      { id: trackId, notes, selected: inTrack },
      {
        time: timeWindow,
        pitch: pitchWindow,
        selection: options.homeSelection ?? selectionMemento(),
        ownership: extraction.ownership,
        editTool,
      },
      fullPitchSpan,
    );
    if (focus.trackId === null) listeningAtHome.current = listening;
    setFocus(state);
    setTimeWindow(next.time);
    setPitchWindow(next.pitch);
    setEditTool(next.editTool);
    setRapidRequested(false);
    setSplitRequested(false);
    setRefineKind(null);
    setMoveMenuOpen(false);
    setSelection(inTrack.length === 0 ? NO_IDS : new Set(idsOf(inTrack)));
    setStatus(
      `${options.reason ? `${options.reason}. ` : ""}Editing ${name} alone${
        rapid ? "; rapid extraction off" : ""
      }. Hearing: ${hearingIn(trackId, name, inTrack.length)}`,
    );
  }

  function returnToReconstruction(reason = "") {
    const { state, home } = leaveFocus(focus, { time: timeWindow, pitch: pitchWindow, editTool });
    setFocus(state);
    if (home) {
      setTimeWindow(home.time);
      setPitchWindow(home.pitch);
      setEditTool(home.editTool);
      // What this view cannot select any more is deselected with the usual notice.
      restoreSelection(homeSelection(home, project.notes, extraction.ownership));
    }
    setSplitRequested(false);
    setRefineKind(null);
    setMoveMenuOpen(false);
    const destination = findTrack(extraction, settings.activeTrackId);
    let hearing = "";
    if (listening === "active") {
      if (listeningAtHome.current === "active") {
        // Chosen before focusing, so it stays, and follows the destination again.
        if (destination) hearing = `Hearing only ${destination.name}`;
      } else {
        // Chosen for the focused track. It would otherwise turn into "only the
        // destination", which nobody asked for.
        const before = listeningBefore.current ?? listeningAtHome.current ?? "all";
        chooseListening(before);
        hearing = `Hearing: ${hearingLabel(before)}`;
      }
    }
    listeningAtHome.current = null;
    setStatus(
      [
        reason,
        `Back to reconstruction${destination ? `; destination: ${destination.name}` : ""}`,
        hearing,
      ]
        .filter((part) => part !== "")
        .join(". "),
    );
  }

  /** Back to the track focused before the one that is gone, or else out of focus. */
  function leaveLostTrack() {
    const reason = "The focused track no longer exists";
    const previous = findTrack(extraction, focus.previousTrackId);
    if (previous) focusTrack(previous.id, { reason });
    else returnToReconstruction(reason);
  }

  // Before the frame is painted, so no view is ever drawn with another's viewport.
  useLayoutEffect(() => {
    if (focusLost) latest.current.leaveLostTrack();
  }, [focusLost]);

  function toggleFocus() {
    if (focusedTrackId !== null) {
      returnToReconstruction();
    } else if (activeTrack === null) {
      setStatus("Choose a track to focus, or press N to create one");
    } else {
      focusTrack(activeTrack.id);
    }
  }

  /**
   * From a double-click on a lane. Its first click made the track the
   * destination, which in "Active track" also cleared the selection; both were
   * only on the way here, so both are put back.
   */
  function focusLane(trackId: string) {
    const activated = lastActivation.current;
    lastActivation.current = null;
    if (activated?.trackId === trackId && performance.now() - activated.at < 700) {
      onSettingsChange({ activeTrackId: activated.previousId });
      focusTrack(trackId, { homeSelection: activated.selection });
    } else {
      focusTrack(trackId);
    }
  }
  const lastActivation = useRef<{
    readonly trackId: string;
    readonly previousId: string | null;
    readonly selection: SelectionMemento;
    readonly at: number;
  } | null>(null);

  function chooseGhosts(source: GhostSource) {
    if (source !== "off") shownGhosts.current = source;
    setGhosts(source);
    setStatus(
      source === "off"
        ? "Ghost notes hidden"
        : `Ghost notes: ${GHOST_SOURCES.find(({ id }) => id === source)?.label.toLowerCase()} (shown only; what you hear is unchanged)`,
    );
  }
  const shownGhosts = useRef<GhostSource>(ghosts === "off" ? "tracks" : ghosts);

  // --- Extraction ---
  const [moveMenuOpen, setMoveMenuOpen] = useState(false);

  function openMoveMenu() {
    if (selectedNotes.length === 0) {
      setStatus("Select some notes first");
    } else {
      setMoveMenuOpen(true);
    }
  }

  function moveSelectionTo(target: MoveTarget) {
    // Correcting an owner is not choosing where the next extraction goes.
    if (target === "new") createTrack(true, activeTrack !== null);
    else assign(idsOf(selectedNotes), target.trackId);
  }

  function trackName(trackId: string): string {
    return findTrack(extraction, trackId)?.name ?? "a deleted track";
  }

  function assign(
    noteIds: readonly string[],
    trackId: string | null,
    protectExisting = false,
    label?: string,
  ) {
    const name = trackId === null ? "Unassigned" : findTrack(extraction, trackId)?.name;
    if (name === undefined) {
      return;
    }
    const changed = noteIds.filter((id) => ownerOf(extraction.ownership, id) !== trackId);
    if (changed.length === 0) {
      setStatus(noteIds.length === 0 ? "Select some notes first" : `Already in ${name}`);
      return;
    }
    commitChange(
      {
        kind: "assignNotes",
        noteIds: protectExisting ? noteIds : changed,
        trackId,
        protectExisting,
      },
      label ??
        ownershipMoveLabel(
          changed.map((id) => ownerOf(extraction.ownership, id)),
          trackId === null ? null : name,
          trackName,
        ),
    );
    // Cleared, as before: the next gesture starts a new selection. Undo brings
    // this one back, and so does Reselect Previous.
    setSelection(NO_IDS);
    const already = noteIds.length - changed.length;
    setStatus(
      `Moved ${plural(changed.length, "note")} to ${name}` +
        (already > 0 ? `; ${already.toLocaleString()} already there` : ""),
    );
  }

  function stopExcerpt() {
    if (auditionNotes) playback.stop();
    pendingExcerpt.current = null;
    setAuditionNotes(null);
  }

  async function runPatternSearch(seedIds: readonly string[], mode: PatternVariation) {
    const request = ++requestNumber.current;
    const requestId = globalThis.crypto.randomUUID();
    if (pendingPatternRequestId.current) {
      void cancelMusicAnalysis(pendingPatternRequestId.current);
    }
    pendingPatternRequestId.current = requestId;
    const snapshot = project;
    stopExcerpt();
    setRapidRequested(false);
    setReviewOpen(false);
    setPatternOpen(true);
    setPatternSeed(seedIds);
    setProposal(null);
    setSearching(true);
    setPatternError("");
    setActiveMatchIndex(null);
    setRejectedMatches(new Set());
    setPreview(null);
    try {
      const report = await searchPatterns(requestId, snapshot, seedIds, mode);
      if (request !== requestNumber.current) return;
      const next = { project: snapshot, variation: mode, report };
      if (proposalIsCurrent(next, currentProject.current)) {
        setProposal(next);
      } else {
        setPatternError("The musical notes changed. Search again.");
      }
    } catch (error) {
      if (request === requestNumber.current) {
        setPatternError((error as { message?: string })?.message ?? "Pattern search failed.");
      }
    } finally {
      if (request === requestNumber.current) {
        pendingPatternRequestId.current = null;
        setSearching(false);
      }
    }
  }

  function closePatternSearch() {
    requestNumber.current += 1;
    if (pendingPatternRequestId.current) {
      void cancelMusicAnalysis(pendingPatternRequestId.current);
      pendingPatternRequestId.current = null;
    }
    stopExcerpt();
    setPatternOpen(false);
    setSearching(false);
    setProposal(null);
    setPreview(null);
  }

  function showPattern(which: number | "seed", audition: boolean) {
    if (!currentProposal) return;
    const ids =
      which === "seed"
        ? currentProposal.report.seedIds
        : currentProposal.report.matches[which].pairs.map((pair) => pair.targetId);
    const notes = matchNotes(notesById, ids);
    if (!notes.length) return;
    if (audition && !auditionNotes) {
      const returns = playback.isRunning() && stopBehaviour === "return";
      beforeExcerpt.current = {
        tick: returns ? playback.originTick : currentTick,
        originTick: playback.originTick,
      };
    }
    // Only listening to the pattern borrows the transport; looking at it ends playback.
    if (auditionNotes) playback.stop();
    else if (playback.isRunning()) endPlayback();
    setRapidRequested(false);
    setPreview(which);
    if (which !== "seed") setActiveMatchIndex(which);
    const start = Math.min(...notes.map((note) => note.startTick));
    const end = Math.max(...notes.map((note) => note.endTick));
    const span = Math.max(ppq * 4, (end - start) * 1.25);
    setTimeWindow(
      clampWindow({ startTick: (start + end - span) / 2, spanTicks: span }, grid.endTick, ppq),
    );
    const low = Math.min(...notes.map((note) => note.pitch));
    const high = Math.max(...notes.map((note) => note.pitch));
    setPitchWindow((current) =>
      panPitchToReveal(
        high - low > highestPitch - lowestPitch ? defaultPitchViewportWindow() : current,
        fullPitchSpan,
        { lowestPitch: low, highestPitch: high },
      ),
    );
    if (audition) {
      pendingExcerpt.current = start;
      setAuditionNotes(notes);
    } else {
      stopExcerpt();
    }
  }

  function acceptPattern() {
    if (!currentProposal || !activeMatch || !activeTrackId) return;
    const writes = patternWriteTargets(
      currentProposal,
      activeMatch,
      project,
      extraction,
      activeTrackId,
    );
    if (writes.blockedReason) {
      setStatus(writes.blockedReason);
      return;
    }
    // The reducer checks the entire proposed write set atomically as well.
    const targets = activeMatch.pairs.map((pair) => pair.targetId);
    assign(
      targets,
      activeTrackId,
      true,
      patternAcceptLabel(
        targets.filter((id) => ownerOf(extraction.ownership, id) !== activeTrackId).length,
        trackName(activeTrackId),
      ),
    );
    stopExcerpt();
    setPreview(null);
  }

  function extractSelection() {
    // In focus the active track already owns everything selectable, so the
    // extract key asks where the notes should go instead.
    if (focusedTrackId !== null) {
      openMoveMenu();
    } else if (activeTrack === null) {
      setStatus("Choose a destination track first, or press N to create one");
    } else {
      assign(idsOf(selectedNotes), activeTrack.id);
    }
  }

  function createTrack(fromSelection: boolean, keepDestination = false) {
    if (fromSelection && selectedNotes.length === 0) {
      setStatus("Select some notes first");
      return;
    }
    const noteIds = fromSelection ? idsOf(selectedNotes) : [];
    const name = `Track ${extraction.nextTrackNumber}`;
    commitChange({ kind: "createTrack", noteIds }, createTrackLabel(name, noteIds.length));
    // In focus the destination waits unseen, so it must not change there: notes
    // moved out leave the view on its track, and an empty track is focused.
    if (focusedTrackId !== null && !fromSelection) {
      focusTrack(nextTrackId(extraction), { name });
      return;
    }
    const becomesDestination = focusedTrackId === null && !keepDestination;
    if (becomesDestination) onSettingsChange({ activeTrackId: nextTrackId(extraction) });
    setSelection(NO_IDS);
    setStatus(
      `Created ${name}${fromSelection ? ` with ${plural(noteIds.length, "note")}` : ""}` +
        (becomesDestination ? "; it is now the destination" : ""),
    );
  }

  function toggleRapid() {
    if (focusedTrackId !== null) {
      setStatus("Rapid extraction takes unassigned notes; return to reconstruction (F) to use it");
      return;
    }
    if (activeTrack === null) {
      setStatus("Rapid extraction needs a destination track; press N to create one");
      return;
    }
    setRapidRequested(!rapid);
    if (!rapid) setEditTool(false);
    setPreview(null);
    setActiveMatchIndex(null);
    stopExcerpt();
    setSelection(NO_IDS);
    setStatus(
      rapid
        ? "Rapid extraction off"
        : `Rapid extraction on: every gesture moves notes to ${activeTrack.name}`,
    );
  }

  function onGesture(gesture: SelectionGesture) {
    setPreview(null);
    setActiveMatchIndex(null);
    stopExcerpt();
    if (rapid && activeTrack) {
      if (gesture.mode === "remove") {
        // Narrowing a selection must never be read as "extract these".
        if (gesture.noteIds.length > 0) {
          setStatus("Rapid extraction has no selection to remove notes from; nothing was moved");
        }
        return;
      }
      const free = gesture.noteIds.filter((id) => ownerOf(extraction.ownership, id) === null);
      const taken = gesture.noteIds.length - free.length;
      if (free.length > 0) {
        commitChange(
          { kind: "assignNotes", noteIds: free, trackId: activeTrack.id },
          ownershipMoveLabel(
            free.map(() => null),
            activeTrack.name,
            trackName,
          ),
        );
        setStatus(
          `Moved ${plural(free.length, "note")} to ${activeTrack.name}` +
            (taken > 0 ? `; ${taken} already extracted left in place` : ""),
        );
      } else if (taken > 0) {
        setStatus("Already extracted: rapid extraction takes only unassigned notes");
      }
      return;
    }
    setSelection(applySelectionGesture(selectedNoteIds, gesture));
    // Removing other notes leaves the arrow keys where they were.
    if (gesture.mode !== "remove") setAnchorId(gesture.noteIds[0] ?? null);
    else if (anchorId !== null && gesture.noteIds.includes(anchorId)) setAnchorId(null);
    const dropped =
      gesture.mode === "remove"
        ? gesture.noteIds.filter((id) => selectedNoteIds.has(id)).length
        : 0;
    setStatus(
      dropped > 0
        ? `Removed ${plural(dropped, "note")} from the selection; ${(selectedNoteIds.size - dropped).toLocaleString()} still selected`
        : "",
    );
    if (gesture.noteIds.length === 1 && gesture.mode !== "remove") {
      playback.audition(contents.selectable.filter(({ id }) => id === gesture.noteIds[0]));
    }
  }

  /** Where a set of notes lives, for the status line: "Bass", or "Bass and Unassigned". */
  function partNames(owners: Iterable<string | null>): string {
    const names = [...owners].map((id) => (id === null ? "Unassigned" : trackName(id)));
    return names.length > 2
      ? `${names.length} parts`
      : names.length === 0
        ? "this view"
        : names.join(" and ");
  }

  function describePitches(notes: readonly MidiNote[]): string {
    const pitches = new Set(notes.map((note) => note.pitch));
    return pitches.size === 1
      ? formatPitchName([...pitches][0])
      : `note of ${pitches.size} pitches`;
  }

  /** How many of the notes lie outside what is on screen, which a count must not hide. */
  function offscreen(notes: readonly MidiNote[]): string {
    const end = view.startTick + view.spanTicks;
    const hidden = notes.filter(
      (note) =>
        note.endTick <= view.startTick ||
        note.startTick >= end ||
        note.pitch < lowestPitch ||
        note.pitch > highestPitch,
    ).length;
    return hidden > 0 ? `; ${hidden.toLocaleString()} outside the view` : "";
  }

  /** Every note of the selected pitches, each within the part its selected note is in. */
  function selectPitchInPart() {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return;
    }
    if (selectedNotes.length === 0) {
      setStatus("Select a note first, or Ctrl+click a piano key");
      return;
    }
    const owner = (noteId: string) => ownerOf(extraction.ownership, noteId);
    const notes = selectSamePitch(contents.selectable, selectedNotes, owner);
    const what = `${describePitches(notes)} in ${partNames(new Set(selectedNotes.map((note) => owner(note.id))))}`;
    setSelection(new Set(idsOf(notes)));
    const added = notes.length - selectedNotes.length;
    setStatus(
      added === 0
        ? `Already every ${what}: ${plural(notes.length, "note")}`
        : `Selected every ${what}: ${plural(notes.length, "note")} (${added.toLocaleString()} more)${offscreen(notes)}`,
    );
  }

  /**
   * The parts a piano key selects in. Only "All tracks" shows several selectable parts:
   * there it is the parts already selected in, or else the destination, or else
   * Unassigned, and never all of them at once.
   */
  function pitchKeyOwners(): ReadonlySet<string | null> {
    if (focusedTrackId !== null) return new Set([focusedTrackId]);
    if (settings.visibility === "active") return new Set([activeTrackId]);
    if (settings.visibility !== "all") return new Set([null]);
    if (selectedNotes.length > 0) {
      return new Set(selectedNotes.map((note) => ownerOf(extraction.ownership, note.id)));
    }
    return new Set([activeTrackId]);
  }

  function selectPitchKey(pitch: number, add: boolean) {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return;
    }
    const owners = pitchKeyOwners();
    const notes = notesOfPitch(contents.selectable, pitch, owners, (noteId) =>
      ownerOf(extraction.ownership, noteId),
    );
    const where = `${formatPitchName(pitch)} in ${partNames(owners)}`;
    if (notes.length === 0) {
      setStatus(`No ${where}; the selection is unchanged`);
      return;
    }
    setPreview(null);
    setActiveMatchIndex(null);
    setSelection(new Set([...(add ? selectedNoteIds : []), ...idsOf(notes)]));
    if (!add) setAnchorId(notes[0].id);
    setStatus(
      `${add ? "Added" : "Selected"} every ${where}: ${plural(notes.length, "note")}${offscreen(notes)}`,
    );
  }

  // --- Harmony: selection by scale, declarations, review and the lane ---

  /** "E Phrygian", or a general name when several collections are declared. */
  function declaredName(): string {
    const labels = new Set(
      segments.flatMap(({ tonality }) => (tonality ? [tonalityLabel(tonality)] : [])),
    );
    return labels.size === 1 ? [...labels][0] : "the declared scale";
  }

  /** Says why and returns false when selecting by the scale makes no sense now. */
  function canUseScale(): boolean {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return false;
    }
    if (!isDeclared) {
      setStatus("Nothing is declared yet; press Y to declare a key or mode");
      return false;
    }
    return true;
  }

  function selectNotes(notes: readonly MidiNote[], message: string) {
    setPreview(null);
    setActiveMatchIndex(null);
    setSelection(new Set(idsOf(notes)));
    setAnchorId(notes[0]?.id ?? null);
    setStatus(`${message}${offscreen(notes)}`);
  }

  function selectPitchClassInPart() {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return;
    }
    if (selectedNotes.length === 0) {
      setStatus("Select a note first");
      return;
    }
    const notes = selectSamePitchClass(contents.selectable, selectedNotes, ownerOfNote);
    const first = notes[0];
    if (!first) {
      setStatus("Drum notes have no pitch class");
      return;
    }
    const classes = countPitchClasses(selectedNotes);
    const what =
      classes.length === 1
        ? pitchClassName(classes[0].pitchClass, segmentAt(segments, first.startTick).tonality)
        : `note of ${classes.length} pitch classes`;
    const where = partNames(new Set(selectedNotes.map(({ id }) => ownerOfNote(id))));
    selectNotes(
      notes,
      `Selected every ${what} in ${where}, all octaves: ${plural(notes.length, "note")}`,
    );
  }

  function selectByScale(kind: ScaleSelection) {
    if (!canUseScale()) return;
    if (kind === "keep-outside") {
      const kept = selectedNotes.filter(({ id }) => outsideNotes.outside.has(id));
      if (kept.length === 0) {
        setStatus(
          selectedNotes.length === 0
            ? "Select some notes first"
            : `No selected note is outside ${declaredName()}; the selection is unchanged`,
        );
        return;
      }
      selectNotes(
        kept,
        `Kept ${kept.length.toLocaleString()} of ${plural(selectedNotes.length, "note")}: outside ${declaredName()}`,
      );
      return;
    }
    if (kind === "outside-loop" && !loopRegion) {
      setStatus("Set a loop first: drag along the top of the ruler, or press Shift+C");
      return;
    }
    // As for a piano key: the part shown or selected in, never every part at once.
    const owners = pitchKeyOwners();
    const notes = contents.selectable.filter((note) => {
      if (!owners.has(ownerOfNote(note.id))) return false;
      if (kind === "inside") return hasTonalPitch(note) && isOutside(segments, note) === false;
      return (
        outsideNotes.outside.has(note.id) &&
        (kind !== "outside-loop" || isInsideLoop(note.startTick, loopRegion!))
      );
    });
    const where = `${kind === "inside" ? "inside" : "outside"} ${declaredName()} in ${partNames(owners)}${
      kind === "outside-loop" ? ", in the loop" : ""
    }`;
    if (notes.length === 0) setStatus(`No note ${where}; the selection is unchanged`);
    else selectNotes(notes, `Selected ${plural(notes.length, "note")} ${where}`);
  }

  /** A harmony change is undoable like any other and leaves notes and selection alone. */
  function commitHarmony(command: HarmonyCommand, detail = ""): boolean {
    if (applyHarmonyCommand(harmony, command, () => true) === harmony) {
      setStatus(
        command.kind === "addRegion" || command.kind === "changeRegion"
          ? "Nothing changed; a project holds at most 64 tonal regions"
          : "Nothing changed",
      );
      return false;
    }
    setStatus(commitNotes({ kind: "harmony", command }, selectionMemento()) + detail);
    return true;
  }

  function markIntentional(notes: readonly MidiNote[]) {
    commitHarmony(
      { kind: "markIntentional", notes: notes.map(({ id, pitch }) => ({ id, pitch })) },
      ". The notes are unchanged; W reviews them",
    );
  }

  function toggleIntentional() {
    if (!canUseScale()) return;
    const outside = selectedNotes.filter(({ id }) => outsideNotes.outside.has(id));
    if (outside.length === 0) {
      setStatus(
        selectedNotes.length === 0
          ? "Select some notes first"
          : `No selected note is outside ${declaredName()}`,
      );
      return;
    }
    const open = outside.filter(({ id }) => !outsideNotes.intentional.has(id));
    if (open.length > 0) markIntentional(open);
    else commitHarmony({ kind: "clearIntentional", noteIds: idsOf(outside) });
  }

  function openTonality(
    anchor: HTMLElement | null,
    takeFocus: boolean,
    target: TonalityTarget = "project",
    initial: Tonality | null = null,
  ) {
    if (!anchor) return;
    setChordDetails(null);
    setTonalityPanel((current) =>
      current?.anchor === anchor ? null : { anchor, takeFocus, target, initial },
    );
  }

  const selectionRange = () => loopAroundNotes(selectedNotes, loopFit, grid, ppq);

  function declareTonality(target: TonalityTarget, tonality: Tonality | null) {
    const range = target === "loop" ? loopRegion : target === "selection" ? selectionRange() : null;
    const where = range ? `: ${formatLoop(grid, range)}` : "";
    if (target === "project") commitHarmony({ kind: "declareGlobal", tonality });
    else if (typeof target === "object") {
      commitHarmony({ kind: "changeRegion", regionId: target.regionId, tonality });
    } else if (range) {
      const { startTick, endTick } = range;
      commitHarmony({ kind: "addRegion", startTick, endTick, tonality }, where);
    }
    setTonalityPanel(null);
  }

  function changeSpan(span: OwnedSpan, { startTick, endTick }: TickRange) {
    const range = { startTick, endTick };
    commitHarmony(
      span.kind === "region"
        ? { kind: "changeRegion", regionId: span.id, range }
        : { kind: "changeChord", chordId: span.id, range },
      `: ${formatLoop(grid, range)}`,
    );
  }

  function openLaneTonality(item: LaneTonality, anchor: HTMLElement, fromKeyboard: boolean) {
    openTonality(
      anchor,
      fromKeyboard,
      item.regionId === null ? "project" : { regionId: item.regionId },
      item.kind === "suggested" ? item.tonality : null,
    );
  }

  function openChord(chord: LaneChord, anchor: HTMLElement, takeFocus: boolean) {
    setTonalityPanel(null);
    setChordDetails((current) =>
      current?.chord.key === chord.key ? null : { anchor, takeFocus, chord },
    );
  }

  function nameChord(chord: LaneChord, label: string) {
    const { startTick, endTick, annotation } = chord;
    commitHarmony(
      annotation
        ? { kind: "changeChord", chordId: annotation.id, label }
        : { kind: "addChord", startTick, endTick, label },
    );
    setChordDetails(null);
  }

  /** Names a chord where the musician says there is one, whatever is read there. */
  function nameChordHere(anchor: HTMLElement) {
    const bar = grid.bars[barIndexAt(grid, currentTick)];
    const range = selectionRange() ?? activeLoop ?? bar;
    const { startTick, endTick } = range;
    openChord(
      { key: "new", startTick, endTick, label: "", kind: "named", annotation: null, span: null },
      anchor,
      // The next thing to do is to type the name.
      true,
    );
  }

  function loopPassage({ startTick, endTick }: TickRange, play: boolean) {
    const region = { startTick, endTick };
    props.onLoopChange({ region, enabled: true });
    updateTime((current) => revealInWindow(current, startTick, endTick, grid.endTick, ppq));
    const message = `Loop: ${formatLoop(grid, region)}`;
    if (play) pendingStart.current = message;
    setChordDetails(null);
    setStatus(play ? "" : message);
  }

  function toggleLane(shown = !settings.harmonyLane) {
    onSettingsChange({ harmonyLane: shown });
    setChordDetails(null);
    setStatus(
      !shown
        ? "Harmony lane hidden"
        : rollPane.height < MIN_ROLL_WITH_RULER + HARMONY_LANE_HEIGHT
          ? "Harmony lane on; make the piano roll taller to see it"
          : "Harmony lane shown: tonalities above, chords below",
    );
  }

  function toggleReview() {
    if (!reviewOpen && patternOpen) closePatternSearch();
    setReviewOpen(!reviewOpen);
    setReviewScope("view");
    setStatus("");
  }

  function chooseReviewScope(scope: ReviewScope) {
    if (scope === "selection") setReviewedIds(selectedNoteIds);
    setReviewScope(scope);
  }

  /**
   * The review may list notes of parts this view cannot select. Choosing them is the
   * explicit request to go there, and the view says where it went.
   */
  function goToNotes(notes: readonly MidiNote[]): string {
    const selectable = new Set(idsOf(contents.selectable));
    if (notes.every(({ id }) => selectable.has(id))) return "";
    const owners = new Set(notes.map(({ id }) => ownerOfNote(id)));
    const [owner] = owners;
    if (focusedTrackId !== null && owners.size === 1 && owner !== null) {
      focusTrack(owner);
      return `Now editing ${trackName(owner)}. `;
    }
    if (focusedTrackId !== null) returnToReconstruction();
    onSettingsChange({ visibility: "all" });
    return "Showing all tracks. ";
  }

  function reviewSelect(notes: readonly MidiNote[]) {
    if (rapid) toggleRapid();
    const moved = goToNotes(notes);
    selectNotes(notes, `${moved}Selected ${plural(notes.length, "note")}`);
  }

  function reviewHear(notes: readonly MidiNote[]) {
    if (heardIds !== null && notes.length === heardIds.size && heardIds.has(notes[0].id)) {
      chooseAudition("normal");
      return;
    }
    if (rapid) toggleRapid();
    const moved = goToNotes(notes);
    selectNotes(notes, "");
    setAuditionMode("selected");
    setStatus("");
    pendingStart.current = `${moved}Hearing only ${plural(notes.length, "selected note")}; I hears everything again`;
  }

  function reviewShow(note: MidiNote) {
    if (rapid) toggleRapid();
    const moved = goToNotes([note]);
    selectNotes([note], "");
    setStatus(
      `${moved}${formatPitchName(note.pitch)} at ${formatMusicalPosition(grid, note.startTick)} in ${partNames([ownerOfNote(note.id)])}`,
    );
    revealNote(note);
    playback.audition([note]);
  }

  /** Scrolls, and never zooms, until the note is on screen. */
  function revealNote({ startTick, endTick, pitch }: MidiNote) {
    updateTime((current) => revealInWindow(current, startTick, endTick, grid.endTick, ppq));
    setPitchWindow((current) => {
      const shown = visiblePitchRange(fullPitchSpan, current);
      return pitch >= shown.lowestPitch && pitch <= shown.highestPitch
        ? current
        : panPitchToReveal(current, fullPitchSpan, { lowestPitch: pitch, highestPitch: pitch });
    });
  }

  function describePitchKey(pitch: number) {
    if (hoverRef.current && !rapid) {
      hoverRef.current.textContent = `${formatPitchName(pitch)} · Ctrl+click selects it in ${partNames(pitchKeyOwners())}`;
    }
  }

  function selectStep(direction: StepDirection, extend: boolean) {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return;
    }
    const anchor =
      anchorId !== null && selectedNoteIds.has(anchorId)
        ? anchorId
        : (selectedNotes[0]?.id ?? null);
    const note = stepNote(contents.selectable, anchor, direction, view.startTick);
    if (!note) {
      return;
    }
    setSelection(new Set(extend ? [...selectedNoteIds, note.id] : [note.id]));
    setAnchorId(note.id);
    setTimeWindow(revealInWindow(view, note.startTick, note.endTick, grid.endTick, ppq));
    if (note.pitch < lowestPitch || note.pitch > highestPitch) {
      setPitchWindow((current) =>
        panPitchToReveal(current, fullPitchSpan, {
          lowestPitch: note.pitch,
          highestPitch: note.pitch,
        }),
      );
    }
    playback.audition([note]);
  }

  function activate(trackId: string) {
    if (focusedTrackId !== null) return focusTrack(trackId);
    const track = findTrack(extraction, trackId);
    if (track && trackId !== activeTrackId) {
      // In "Active track" visibility the old destination's notes leave the view;
      // the prune above deselects them and says so.
      lastActivation.current = {
        trackId,
        previousId: destinationId,
        selection: selectionMemento(),
        at: performance.now(),
      };
      onSettingsChange({ activeTrackId: trackId });
      setStatus(`Destination: ${track.name}`);
    }
  }

  function stepDestination(offset: -1 | 1) {
    if (tracks.length === 0) {
      return;
    }
    const index = tracks.findIndex(({ id }) => id === activeTrackId);
    const start = index < 0 && offset < 0 ? 0 : index;
    activate(tracks[(start + offset + tracks.length) % tracks.length].id);
  }

  /**
   * Mute and solo shape the mixes, so using one means wanting to hear it: a
   * source that ignores them switches to All notes. Said aloud, never silent.
   */
  function hearMix(control: "mute" | "solo") {
    if (listeningHonoursMuteAndSolo(listening)) return;
    chooseListening("all");
    setStatus(
      `Listening switched from ${hearingLabel(listening)} to All notes so the ${control} is heard`,
    );
  }

  function toggleMute(laneId: string) {
    const known = settings.mutedLaneIds.filter(
      (id) => id === UNASSIGNED_LANE_ID || findTrack(extraction, id) !== null,
    );
    onSettingsChange({
      mutedLaneIds: known.includes(laneId)
        ? known.filter((id) => id !== laneId)
        : [...known, laneId],
    });
    hearMix("mute");
  }

  function toggleSolo(laneId: string) {
    setSoloed((current) => applySelectionGesture(current, { noteIds: [laneId], mode: "toggle" }));
    hearMix("solo");
  }

  /** Rename, recolour or reorder a track; the selection is left alone. */
  function editTrack(
    command: Extract<ExtractionCommand, { kind: "renameTrack" | "recolorTrack" | "moveTrack" }>,
  ) {
    const name = trackName(command.trackId);
    const label =
      command.kind === "renameTrack"
        ? `Rename ${name} to "${command.name}"`
        : command.kind === "recolorTrack"
          ? `Change the colour of ${name}`
          : `Move ${name} ${command.direction < 0 ? "up" : "down"}`;
    const kept = selectionMemento();
    commitChange(command, label, kept);
  }

  function deleteTrack(trackId: string) {
    const track = findTrack(extraction, trackId);
    if (!track) {
      return;
    }
    const count = notesOfTrack(partition, trackId).length;
    commitChange({ kind: "deleteTrack", trackId }, `Delete ${track.name}`, selectionMemento());
    // Otherwise a solo on a track that is gone would silence everything.
    setSoloed((current) => applySelectionGesture(current, { noteIds: [trackId], mode: "remove" }));
    setStatus(
      `Deleted ${track.name}` +
        (count > 0 ? `; ${plural(count, "note")} returned to Unassigned` : ""),
    );
  }

  /** Narrows (or inverts) the selection by a musical property; changes no note. */
  function startRefine(kind: RefineKind) {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return;
    }
    if (kind === "overlaps" || kind === "invert") {
      applyRefine({ kind });
      return;
    }
    if (selectedNotes.length === 0) {
      setStatus("Select some notes first");
      return;
    }
    setSplitRequested(false);
    setRefineKind(kind);
  }

  function applyRefine(request: RefineRequest) {
    const before = selectedNotes.length;
    const label = REFINE_KINDS.find(({ id }) => id === request.kind)?.label ?? request.kind;
    let kept: readonly MidiNote[];
    switch (request.kind) {
      case "invert":
        kept = invertSelection(contents.selectable, selectedNoteIds);
        break;
      case "overlaps":
        kept = keepSamePitchOverlaps(selectedNotes);
        break;
      case "top":
      case "bottom":
        kept = keepOuterNotes(
          selectedNotes,
          request.kind,
          Math.max(1, Math.round((ppq * 4) / (request.toleranceDenominator ?? 32))),
        );
        break;
      case "pitch-class":
        kept = keepPitchClass(selectedNotes, request.pitchClass ?? 0);
        break;
      case "pitch":
      case "velocity":
        kept = keepInRange(selectedNotes, request.kind, request.low ?? 0, request.high ?? 127);
        break;
    }
    setRefineKind(null);
    if (kept.length === 0) {
      // Never clear the selection silently: nothing matched, so nothing changes.
      setStatus(`No note matches "${label}"; the selection is unchanged`);
      return;
    }
    setSelection(new Set(idsOf(kept)));
    setAnchorId(null);
    setStatus(
      request.kind === "invert"
        ? `Inverted: ${plural(kept.length, "note")} selected`
        : `Kept ${kept.length.toLocaleString()} of ${plural(before, "note")}: ${label.toLowerCase()}`,
    );
  }

  /** Narrows the selection to its long or short notes; changes nothing else. */
  function keepByLength(side: "long" | "short", thresholdTicks?: number): void {
    if (rapid) {
      setStatus("Leave rapid extraction to select notes");
      return;
    }
    const threshold = thresholdTicks ?? suggestLengthThreshold(selectedNotes);
    if (threshold === null) {
      setStatus(
        selectedNotes.length === 0
          ? "Select some notes first"
          : "Every selected note has the same length",
      );
      return;
    }
    const kept = splitByLength(selectedNotes, threshold)[side];
    setSplitRequested(false);
    setSelection(new Set(idsOf(kept)));
    setStatus(`Kept ${plural(kept.length, `${side} note`)}`);
  }

  // --- W2: note-content editing ---
  const ownerOfNote = (noteId: string) => ownerOf(extraction.ownership, noteId);

  function toggleEditTool(fromKey = false) {
    const next = !editTool;
    setEditTool(next);
    editKeyDown.current = fromKey ? { at: performance.now(), turnedOn: next } : null;
    if (next) setRapidRequested(false);
    setStatus(
      next
        ? "Edit notes: drag a note to move it, its right edge to resize, empty space to draw. Shift or Ctrl selects, Alt ignores snap"
        : "Edit notes off",
    );
  }

  // Holding E is momentary: released after a moment, the tool switches back.
  // The release must be the same key, outside a text field; leaving the window
  // mid-press (whose key-up never arrives) forgets the press.
  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => {
      const pressed = editKeyDown.current;
      if (!pressed || event.key.toLowerCase() !== "e") return;
      editKeyDown.current = null;
      if (classifyControl(event.target as Element | null) === "text") return;
      if (performance.now() - pressed.at > 400) {
        setEditTool(!pressed.turnedOn);
        setStatus(pressed.turnedOn ? "Edit notes off" : "Edit notes on");
      }
    };
    const forget = () => {
      editKeyDown.current = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") forget();
    };
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", forget);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", forget);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  /** One undoable note edit, labelled from the command unless a label is given. */
  function commitNotes(command: EditorCommand, selectionAfter: SelectionMemento, label?: string) {
    const resolved = label ?? describeEditorCommand(command).label;
    props.dispatchNotes(command, {
      label: resolved,
      selectionBefore: selectionMemento(),
      selectionAfter,
    });
    return resolved;
  }

  function editableSelection(): readonly MidiNote[] | null {
    if (rapid) {
      setStatus("Leave rapid extraction to edit notes");
      return null;
    }
    if (selectedNotes.length === 0) {
      // Never picks a note itself: a held arrow key would then go on to edit it.
      setStatus("Select some notes first (Ctrl+arrow keys step from note to note)");
      return null;
    }
    return selectedNotes;
  }

  function transposeSelection(semitones: number) {
    const notes = editableSelection();
    if (!notes) return;
    const plan = planMove(notes, 0, semitones);
    if (plan.deltaPitch === 0) {
      setStatus("The selection is already at the edge of the MIDI pitch range");
      return;
    }
    const label = commitNotes(
      { kind: "transposeNotes", noteIds: idsOf(notes), semitones: plan.deltaPitch },
      selectionMemento(),
    );
    setStatus(label + (plan.limited ? " (limited by the MIDI pitch range)" : ""));
  }

  function nudgeSelection(direction: -1 | 1) {
    const notes = editableSelection();
    if (!notes) return;
    const plan = planMove(notes, direction * snapStepTicks(ppq, snap), 0);
    if (plan.deltaTicks === 0) {
      setStatus("The selection already starts at the beginning of the piece");
      return;
    }
    const label = commitNotes(
      { kind: "nudgeNotes", noteIds: idsOf(notes), deltaTicks: plan.deltaTicks },
      selectionMemento(),
    );
    setStatus(label + (plan.limited ? " (stopped at the beginning of the piece)" : ""));
  }

  function resizeSelection(direction: -1 | 1) {
    const notes = editableSelection();
    if (!notes) return;
    const plan = planResize(notes, direction * snapStepTicks(ppq, snap));
    if (plan.deltaTicks === 0) {
      setStatus("A note cannot be shorter than one tick");
      return;
    }
    const label = commitNotes(
      { kind: "resizeNoteEnds", noteIds: idsOf(notes), deltaTicks: plan.deltaTicks },
      selectionMemento(),
    );
    setStatus(label + (plan.limited ? " (each note keeps at least one tick)" : ""));
  }

  function deleteSelection() {
    const notes = editableSelection();
    if (!notes) return;
    const label = commitNotes({ kind: "deleteNotes", noteIds: idsOf(notes) }, EMPTY_SELECTION);
    setSelection(NO_IDS);
    setStatus(`${label}. Ctrl+Z restores them`);
  }

  function setSelectionVelocity(velocity: number) {
    const notes = editableSelection();
    if (!notes) return;
    setStatus(
      commitNotes({ kind: "setNoteVelocity", noteIds: idsOf(notes), velocity }, selectionMemento()),
    );
  }

  function joinSelection() {
    const notes = editableSelection();
    if (!notes) return;
    const plan = planJoin(notes, snapStepTicks(ppq, snap), ownerOfNote);
    if (plan.survivors.length === 0) {
      setStatus(
        "Nothing to join: select same-pitch fragments in one track that touch or nearly touch",
      );
      return;
    }
    const byId = new Map(notes.map((note) => [note.id, note]));
    const absorbed = new Set(plan.absorbed);
    const kept = idsOf(notes).filter((id) => !absorbed.has(id));
    const fragments = plan.survivors.length + plan.absorbed.length;
    // A joined note keeps the intentional mark that any of its fragments had; one that
    // counts at this pitch goes before one that rests.
    const marked = plan.survivors.flatMap((survivor) => {
      const note = byId.get(survivor.id);
      const fragments = notes.filter(
        (part) =>
          absorbed.has(part.id) &&
          part.pitch === note?.pitch &&
          part.channel === note.channel &&
          ownerOfNote(part.id) === ownerOfNote(survivor.id) &&
          part.startTick >= note.startTick &&
          part.startTick < survivor.endTick &&
          intentional.has(part.id),
      );
      if (!note || isIntentional(harmony, note)) return [];
      const counting = fragments.find((part) => isIntentional(harmony, part));
      const source = counting ?? (intentional.has(note.id) ? undefined : fragments[0]);
      return source ? markAlike(source, [note]) : [];
    });
    const label = commitNotes(
      {
        kind: "compound",
        commands: [
          ...plan.survivors.map(
            (survivor): EditorCommand => ({
              kind: "resizeNoteEnds",
              noteIds: [survivor.id],
              deltaTicks: survivor.endTick - (byId.get(survivor.id)?.endTick ?? survivor.endTick),
            }),
          ),
          { kind: "deleteNotes", noteIds: plan.absorbed },
          ...marked,
        ],
      },
      { noteIds: kept, anchorId: null },
      `Join ${plural(fragments, "fragment")} into ${plural(plan.survivors.length, "note")}`,
    );
    setSelection(new Set(kept));
    setStatus(label);
  }

  /** Gives `others` the intentional mark of `note`, also one that rests at another pitch. */
  function markAlike(note: MidiNote, others: readonly { readonly id: string }[]): EditorCommand[] {
    const pitch = intentional.get(note.id);
    return pitch === undefined
      ? []
      : [
          {
            kind: "harmony",
            command: { kind: "markIntentional", notes: others.map(({ id }) => ({ id, pitch })) },
          },
        ];
  }

  function splitSelection() {
    const notes = editableSelection();
    if (!notes) return;
    const tick = Math.round(currentTick);
    const plan = planSplit(notes, tick);
    if (plan.shortened.length === 0) {
      setStatus("No selected note sounds across the playhead; move it into a note to split");
      return;
    }
    const halves = plan.shortened.map((note) => ({
      note,
      second: planCreatedNote({
        id: allocateCreatedNoteId(props.documentId),
        voiceId: note.voiceId,
        pitch: note.pitch,
        startTick: tick,
        endTick: note.endTick,
        defaults: { channel: note.channel, velocity: note.velocity },
      }),
    }));
    const created = halves.flatMap(({ second }) => (second ? [second.id] : []));
    const after = [...idsOf(notes), ...created];
    const label = commitNotes(
      {
        kind: "compound",
        commands: halves.flatMap(({ note, second }): EditorCommand[] =>
          second
            ? [
                { kind: "resizeNoteEnds", noteIds: [note.id], deltaTicks: tick - note.endTick },
                // The second half belongs to the same track as the first.
                { kind: "createNote", note: second, ownerTrackId: ownerOfNote(note.id) },
                // What was meant to be there is still meant to be there, in two notes.
                ...markAlike(note, [second]),
              ]
            : [],
        ),
      },
      { noteIds: after, anchorId: null },
      `Split ${plural(plan.shortened.length, "note")} at ${formatMusicalPosition(grid, tick)}`,
    );
    setSelection(new Set(after));
    setStatus(label);
  }

  function trimSelectionOverlaps() {
    const notes = editableSelection();
    if (!notes) return;
    const report = findOverlaps(notes, ownerOfNote);
    const tail =
      report.duplicates > 0
        ? `; ${plural(report.duplicates, "same-start duplicate")} left as ${
            report.duplicates === 1 ? "it is" : "they are"
          }`
        : "";
    if (report.trims.length === 0) {
      setStatus(`No same-pitch overlaps in one track to trim${tail}`);
      return;
    }
    const byId = new Map(notes.map((note) => [note.id, note]));
    const label = commitNotes(
      {
        kind: "compound",
        commands: report.trims.map(
          (trim): EditorCommand => ({
            kind: "resizeNoteEnds",
            noteIds: [trim.id],
            deltaTicks: trim.endTick - (byId.get(trim.id)?.endTick ?? trim.endTick),
          }),
        ),
      },
      selectionMemento(),
      `Trim ${plural(report.trims.length, "overlap")}`,
    );
    setStatus(label + tail);
  }

  /** The note a drawn note takes its voice, channel and velocity from. */
  function drawSource(startTick: number, pitch: number): MidiNote | null {
    const inTrack = activeTrackId
      ? project.notes.filter((note) => ownerOfNote(note.id) === activeTrackId)
      : [];
    const pool = inTrack.length > 0 ? inTrack : project.notes;
    let best: MidiNote | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const note of pool) {
      const score = Math.abs(note.startTick - startTick) + Math.abs(note.pitch - pitch) * ppq;
      if (score < bestScore) {
        best = note;
        bestScore = score;
      }
    }
    return best;
  }

  /** Whether a note with this owner can be selected in the current view. */
  function selectableOwner(owner: string | null): boolean {
    if (focusedTrackId !== null) return owner === focusedTrackId;
    switch (settings.visibility) {
      case "all":
        return true;
      case "active":
        return owner !== null && owner === activeTrackId;
      default:
        return owner === null;
    }
  }

  function applyRollEdit(edit: RollEdit) {
    if (edit.kind === "draw") {
      const source = drawSource(edit.startTick, edit.pitch);
      const planned = planCreatedNote({
        id: allocateCreatedNoteId(props.documentId),
        voiceId: source?.voiceId ?? project.voices[0]?.id ?? "voice-1",
        pitch: edit.pitch,
        startTick: edit.startTick,
        endTick: edit.endTick,
        defaults: source
          ? { channel: source.channel, velocity: source.velocity }
          : FALLBACK_CREATED_NOTE_DEFAULTS,
      });
      if (!planned) return;
      const where = activeTrack?.name ?? "Unassigned";
      const visible = selectableOwner(activeTrackId);
      const label = commitNotes(
        { kind: "createNote", note: planned, ownerTrackId: activeTrackId },
        visible ? { noteIds: [planned.id], anchorId: planned.id } : EMPTY_SELECTION,
        `Draw ${formatPitchName(planned.pitch)} in ${where}`,
      );
      setSelection(visible ? new Set([planned.id]) : NO_IDS);
      setAnchorId(visible ? planned.id : null);
      setStatus(
        label +
          (activeTrack ? "" : " (no destination track)") +
          (visible ? "" : "; it is not selectable in this view, press V to show it"),
      );
      return;
    }
    if (edit.deltaTicks === 0 && (edit.kind === "resize" || edit.deltaPitch === 0)) {
      if (edit.limited) setStatus("Notes cannot move past the beginning or the pitch range");
      return;
    }
    const command: EditorCommand =
      edit.kind === "move"
        ? {
            kind: "moveNotes",
            noteIds: edit.noteIds,
            deltaTicks: edit.deltaTicks,
            deltaPitch: edit.deltaPitch,
          }
        : { kind: "resizeNoteEnds", noteIds: edit.noteIds, deltaTicks: edit.deltaTicks };
    const label = commitNotes(command, { noteIds: edit.noteIds, anchorId });
    setStatus(label + (edit.limited ? " (limited at the edge)" : ""));
  }

  // Alt+Enter opens the inspector (the edit tool) if needed, then focuses velocity.
  const focusVelocityPending = useRef(false);
  useEffect(() => {
    if (focusVelocityPending.current && velocityRef.current) {
      focusVelocityPending.current = false;
      velocityRef.current.focus();
      velocityRef.current.select();
    }
  });

  function focusVelocity() {
    if (selectedNotes.length === 0 || rapid) {
      setStatus("Select some notes first");
      return;
    }
    focusVelocityPending.current = true;
    if (!editTool) {
      setEditTool(true);
      setStatus("Edit notes: type a velocity and press Enter");
    } else {
      velocityRef.current?.focus();
      velocityRef.current?.select();
      focusVelocityPending.current = false;
    }
  }

  function chooseAudition(mode: AuditionMode) {
    if (excerpt) {
      setStatus("Pattern preview plays its own notes; stop it to audition the selection");
      return;
    }
    setAuditionMode(mode);
    setStatus(AUDITION_MODES.find(({ id }) => id === mode)?.label ?? "");
  }

  /** Names the track of a context note that this view cannot select. */
  function explainGhost(note: MidiNote) {
    const owner = findTrack(extraction, ownerOf(extraction.ownership, note.id));
    const where = owner?.name ?? "Unassigned";
    setStatus(
      focusedTrackId === null
        ? `That note is in ${where}. Press V for All tracks to select it, or focus ${where} (⤢)`
        : `That note is in ${where}: context only`,
    );
  }

  function runCommand(command: ExtractionCommandId, fromKey = false): void {
    // A drag acts on the selection and view it started with.
    if (gestureActive.current && !DURING_GESTURE.has(command)) return;
    switch (command) {
      case "extractSelection":
        return extractSelection();
      case "returnToUnassigned":
        return assign(idsOf(selectedNotes), null);
      case "moveSelectionTo":
        return openMoveMenu();
      case "toggleTrackFocus":
        return toggleFocus();
      case "toggleGhostNotes":
        return focusedTrackId === null
          ? setStatus("Ghost notes appear behind a focused track; press F to focus one")
          : chooseGhosts(ghosts === "off" ? shownGhosts.current : "off");
      case "hearActiveTrackOnly":
        return toggleHearOnly();
      case "toggleRapidExtraction":
        return toggleRapid();
      case "cycleVisibility": {
        if (focusedTrackId !== null) {
          const at = GHOST_SOURCES.findIndex(({ id }) => id === ghosts);
          return chooseGhosts(GHOST_SOURCES[(at + 1) % GHOST_SOURCES.length].id);
        }
        const index = VISIBILITY_MODES.findIndex(({ id }) => id === settings.visibility);
        const next = VISIBILITY_MODES[(index + 1) % VISIBILITY_MODES.length];
        onSettingsChange({ visibility: next.id });
        return setStatus(`Showing: ${next.label}`);
      }
      case "newDestinationTrack":
        return createTrack(false);
      case "newTrackFromSelection":
        return createTrack(true);
      case "previousDestination":
        return stepDestination(-1);
      case "nextDestination":
        return stepDestination(1);
      case "muteDestination":
        return activeTrackId === null ? undefined : toggleMute(activeTrackId);
      case "soloDestination":
        return activeTrackId === null ? undefined : toggleSolo(activeTrackId);
      case "toggleExtractionPlayback":
        return togglePlayback();
      case "restartPassage":
        return restartPassage();
      case "toggleLoop":
        return toggleLoop();
      case "loopSelection":
        return loopSelection(loopFit);
      case "playSlower":
        return chooseSpeed(stepSpeed(speed, -1));
      case "playFaster":
        return chooseSpeed(stepSpeed(speed, 1));
      case "auditionSelectedOnly":
        return chooseAudition(auditionMode === "selected" ? "normal" : "selected");
      case "auditionExcludeSelected":
        return chooseAudition(auditionMode === "exclude" ? "normal" : "exclude");
      case "switchMonitor":
        return excerpt ? undefined : recording.switchMonitor();
      case "hearBothSources":
        return excerpt ? undefined : recording.toggleBoth();
      case "toggleWaveform":
        recording.toggleWaveform();
        if (audio && !settings.recording.waveform && waveformRoom < MIN_WAVEFORM_HEIGHT) {
          setStatus("Waveform on; make the piano roll taller to see it");
        }
        return;
      case "selectAllVisible":
        // Rapid mode moves notes only through a gesture on the roll.
        return rapid
          ? setStatus("Leave rapid extraction to select notes")
          : setSelection(new Set(idsOf(contents.selectable)));
      case "selectSamePitch":
        return selectPitchInPart();
      case "selectSamePitchClass":
        return selectPitchClassInPart();
      case "selectOutsideScale":
        return selectByScale("outside");
      case "refineOutsideScale":
        return selectByScale("keep-outside");
      case "toggleIntentional":
        return toggleIntentional();
      case "toggleChromaticReview":
        return toggleReview();
      case "toggleTonalityPanel":
        return tonalityPanel
          ? setTonalityPanel(null)
          : openTonality(tonalityButton.current, fromKey);
      case "toggleHarmonyLane":
        return toggleLane();
      case "stepNoteEarlier":
        return selectStep("earlier", false);
      case "stepNoteLater":
        return selectStep("later", false);
      case "stepNoteHigher":
        return selectStep("higher", false);
      case "stepNoteLower":
        return selectStep("lower", false);
      case "extendNoteEarlier":
        return selectStep("earlier", true);
      case "extendNoteLater":
        return selectStep("later", true);
      case "extendNoteHigher":
        return selectStep("higher", true);
      case "extendNoteLower":
        return selectStep("lower", true);
      case "zoomTimeIn":
        return zoomTime(BUTTON_ZOOM);
      case "zoomTimeOut":
        return zoomTime(1 / BUTTON_ZOOM);
      case "zoomTimeFit":
        return fitTime();
      case "previousTimelinePage":
        return panTime(-timeWidth * 0.8);
      case "nextTimelinePage":
        return panTime(timeWidth * 0.8);
      case "revealPlayhead":
        return centreTime(currentTick);
      case "keepShortNotes":
        return keepByLength("short", splitThreshold ?? undefined);
      case "keepLongNotes":
        return keepByLength("long", splitThreshold ?? undefined);
      case "reselectPrevious":
        return reselectPrevious();
      case "invertSelection":
        return startRefine("invert");
      case "toggleEditTool":
        // Only a real key press can be held; a palette run is a plain toggle.
        return toggleEditTool(fromKey);
      case "transposeSelectionUp":
        return transposeSelection(1);
      case "transposeSelectionDown":
        return transposeSelection(-1);
      case "octaveSelectionUp":
        return transposeSelection(12);
      case "octaveSelectionDown":
        return transposeSelection(-12);
      case "nudgeSelectionEarlier":
        return nudgeSelection(-1);
      case "nudgeSelectionLater":
        return nudgeSelection(1);
      case "shortenSelection":
        return resizeSelection(-1);
      case "lengthenSelection":
        return resizeSelection(1);
      case "deleteSelectedNotes":
        return deleteSelection();
      case "joinSelectedNotes":
        return joinSelection();
      case "splitSelectedNotes":
        return splitSelection();
      case "editNoteProperties":
        return focusVelocity();
      case "leaveSelectionOrRapid":
        if (recording.align.isOpen) {
          recording.align.close();
        } else if (selectedNotes.length > 0) {
          setSelection(NO_IDS);
        } else if (rapid) {
          toggleRapid();
        } else if (editTool) {
          toggleEditTool();
        } else if (focusedTrackId !== null) {
          returnToReconstruction();
        }
        return;
      default: {
        const track = tracks[Number(command.slice("pickDestination".length)) - 1];
        return track ? activate(track.id) : undefined;
      }
    }
  }

  function describeHover(note: MidiNote | null, ghost: boolean) {
    if (!hoverRef.current) {
      return;
    }
    hoverRef.current.textContent =
      note === null
        ? ""
        : [
            formatPitchName(note.pitch),
            `bar ${formatMusicalPosition(grid, note.startTick)}`,
            `${(note.durationTicks / ppq).toFixed(2)} quarter notes`,
            `velocity ${note.velocity}`,
            `channel ${note.channel + 1}`,
            findTrack(extraction, ownerOf(extraction.ownership, note.id))?.name ?? "Unassigned",
            ...(outsideNotes.outside.has(note.id)
              ? [
                  outsideNotes.intentional.has(note.id)
                    ? "outside the scale, intentional"
                    : `outside ${tonalityLabel(segmentAt(segments, note.startTick).tonality!)}`,
                ]
              : []),
            ...(ghost ? ["context only"] : []),
          ].join(" · ");
  }

  const review: ReviewActions = {
    scope: chooseReviewScope,
    select: reviewSelect,
    hear: reviewHear,
    show: reviewShow,
    mark: markIntentional,
    clear: (notes) => commitHarmony({ kind: "clearIntentional", noteIds: idsOf(notes) }),
    declare: (regionId, anchor) =>
      openTonality(anchor, false, regionId === null ? "project" : { regionId }),
    close: toggleReview,
  };

  // The panes are memoised and playback re-renders this component many times a
  // second, so they get handlers with a fixed identity that always run the code
  // of the latest render.
  const latest = useRef({
    runCommand,
    restoreAfterHistory,
    onGesture,
    onRollWheel,
    onPitchBarWheel,
    panTime,
    onArrangementWheel,
    toggleMute,
    toggleSolo,
    deleteTrack,
    activate,
    describeHover,
    sendSelection: (trackId: string | null) => assign(idsOf(selectedNotes), trackId),
    editTrack,
    applyRollEdit,
    focusLane,
    explainGhost,
    focusTrack,
    leaveLostTrack,
    seekFromRuler,
    commitLoop,
    selectPitchKey,
    describePitchKey,
    openChord,
    openLaneTonality,
    loopPassage,
    changeSpan,
    review,
    align: recording.align,
  });
  latest.current = {
    runCommand,
    restoreAfterHistory,
    onGesture,
    onRollWheel,
    onPitchBarWheel,
    panTime,
    onArrangementWheel,
    toggleMute,
    toggleSolo,
    deleteTrack,
    activate,
    describeHover,
    sendSelection: (trackId) => assign(idsOf(selectedNotes), trackId),
    editTrack,
    applyRollEdit,
    focusLane,
    explainGhost,
    focusTrack,
    leaveLostTrack,
    seekFromRuler,
    commitLoop,
    selectPitchKey,
    describePitchKey,
    openChord,
    openLaneTonality,
    loopPassage,
    changeSpan,
    review,
    align: recording.align,
  };
  const ownerCounts = useMemo(() => {
    const counts = new Map<string | null, number>();
    for (const note of selectedNotes) {
      const owner = findTrack(extraction, ownerOf(extraction.ownership, note.id))?.id ?? null;
      counts.set(owner, (counts.get(owner) ?? 0) + 1);
    }
    return counts;
  }, [selectedNotes, extraction]);
  const selectionOwners = useMemo(() => {
    if (ownerCounts.size < 2) return "";
    return [...ownerCounts]
      .map(
        ([owner, count]) =>
          `${count.toLocaleString()} ${owner === null ? "Unassigned" : findTrack(extraction, owner)?.name}`,
      )
      .join(", ");
  }, [ownerCounts, extraction]);
  // The inspector's facts depend on the selection, the split on the playhead.
  const selectionSummary = useMemo(() => summarizeNotes(selectedNotes), [selectedNotes]);
  const editFacts = useMemo(() => {
    const owner = (noteId: string) => ownerOf(extraction.ownership, noteId);
    return {
      overlaps: findOverlaps(selectedNotes, owner).trims.length,
      joinable: planJoin(selectedNotes, snapStepTicks(ppq, snap), owner).absorbed.length,
    };
  }, [selectedNotes, extraction.ownership, ppq, snap]);
  const splittable = useMemo(
    () => planSplit(selectedNotes, Math.round(currentTick)).shortened.length,
    [selectedNotes, currentTick],
  );

  const stable = useMemo(
    () => ({
      onGesture: (gesture: SelectionGesture) => latest.current.onGesture(gesture),
      onRollWheel: (event: WheelEvent, gutter: number) => latest.current.onRollWheel(event, gutter),
      onPitchBarWheel: (event: WheelEvent) => latest.current.onPitchBarWheel(event),
      onPanTime: (pixels: number) => latest.current.panTime(pixels),
      onArrangementWheel: (event: WheelEvent) => latest.current.onArrangementWheel(event),
      onHover: (note: MidiNote | null, ghost: boolean) => latest.current.describeHover(note, ghost),
      onPitchKey: (pitch: number, add: boolean) => latest.current.selectPitchKey(pitch, add),
      onPitchKeyHover: (pitch: number) => latest.current.describePitchKey(pitch),
      onGhostClick: (note: MidiNote) => latest.current.explainGhost(note),
      onFocusTrack: (trackId: string) => latest.current.focusTrack(trackId),
      onFocusLane: (trackId: string) => latest.current.focusLane(trackId),
      onGestureActive: (active: boolean) => {
        gestureActive.current = active;
      },
      onSeek: (tick: number) => latest.current.seekFromRuler(tick),
      onSelectPoint: (tick: number | null) => latest.current.align.selectPoint(tick),
      onAlignDrag: (later: number) => latest.current.align.drag(later),
      onAlignDragEnd: (later: number) => latest.current.align.endDrag(later),
      onAlignDragCancel: () => latest.current.align.cancelDrag(),
      onAlignNudge: (milliseconds: number) => latest.current.align.nudge(milliseconds),
      onLoopCommit: (region: LoopRegion, isNew: boolean) =>
        latest.current.commitLoop(region, isNew),
      onActivate: (trackId: string) => latest.current.activate(trackId),
      onToggleMute: (laneId: string) => latest.current.toggleMute(laneId),
      onToggleSolo: (laneId: string) => latest.current.toggleSolo(laneId),
      onDelete: (trackId: string) => latest.current.deleteTrack(trackId),
      onSendSelection: (trackId: string | null) => latest.current.sendSelection(trackId),
      onEdit: (edit: RollEdit) => latest.current.applyRollEdit(edit),
      onOpenChord: (chord: LaneChord, anchor: HTMLElement, fromKeyboard: boolean) =>
        latest.current.openChord(chord, anchor, fromKeyboard),
      onOpenTonality: (item: LaneTonality, anchor: HTMLElement, fromKeyboard: boolean) =>
        latest.current.openLaneTonality(item, anchor, fromKeyboard),
      onLoopPassage: (range: TickRange) => latest.current.loopPassage(range, false),
      onSpanChange: (span: OwnedSpan, range: TickRange) => latest.current.changeSpan(span, range),
      review: {
        scope: (scope) => latest.current.review.scope(scope),
        select: (notes) => latest.current.review.select(notes),
        hear: (notes) => latest.current.review.hear(notes),
        show: (note) => latest.current.review.show(note),
        mark: (notes) => latest.current.review.mark(notes),
        clear: (notes) => latest.current.review.clear(notes),
        declare: (regionId, anchor) => latest.current.review.declare(regionId, anchor),
        close: () => latest.current.review.close(),
      } satisfies ReviewActions,
    }),
    [],
  );
  const trackEdits = useMemo(
    () => ({
      onRename: (trackId: string, name: string) =>
        latest.current.editTrack({ kind: "renameTrack", trackId, name }),
      onRecolor: (trackId: string, color: string) =>
        latest.current.editTrack({ kind: "recolorTrack", trackId, color }),
      onMove: (trackId: string, direction: -1 | 1) =>
        latest.current.editTrack({ kind: "moveTrack", trackId, direction }),
    }),
    [],
  );

  useEffect(() => {
    commandRef.current = (command, fromKey) => latest.current.runCommand(command, fromKey);
    return () => {
      commandRef.current = null;
    };
  }, [commandRef]);

  const { selectionRef } = props;
  useEffect(() => {
    if (!selectionRef) return;
    selectionRef.current = {
      restore: (memento, message) => latest.current.restoreAfterHistory(memento, message),
      gestureActive: () => gestureActive.current,
    };
    return () => {
      selectionRef.current = null;
    };
  }, [selectionRef]);

  const unassignedLayer = useMemo(
    () => ({
      laneId: UNASSIGNED_LANE_ID,
      color: UNASSIGNED_COLOR,
      notes: partition.unassigned,
    }),
    [partition.unassigned],
  );
  const trackLayers = useMemo(
    () =>
      tracks.map((track) => ({
        laneId: track.id,
        color: track.color,
        notes: notesOfTrack(partition, track.id),
      })),
    [tracks, partition],
  );
  const timeControls = useMemo<ReactNode>(
    () => (
      <>
        <span>Time</span>
        <button
          type="button"
          aria-label="Zoom out on time"
          title="Zoom out (-)"
          onClick={() => zoomTime(1 / BUTTON_ZOOM)}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Zoom in on time"
          title="Zoom in (=)"
          onClick={() => zoomTime(BUTTON_ZOOM)}
        >
          +
        </button>
        <button type="button" title="Show the whole piece (0)" onClick={fitTime}>
          Fit
        </button>
      </>
    ),
    [zoomTime, fitTime],
  );

  // --- The chromatic review: computed only while it is open ---
  const heardIds = auditionMode === "selected" && !excerpt ? selectedNoteIds : null;
  const scopeInUse: ReviewScope =
    (reviewScope === "loop" && !loopRegion) ||
    (reviewScope === "selection" && reviewedIds.size === 0)
      ? "view"
      : reviewScope;
  const reviewedNotes = useMemo(() => {
    if (!reviewOpen) return NO_NOTES;
    switch (scopeInUse) {
      case "view":
        return contents.selectable;
      case "loop":
        return contents.selectable.filter((note) => isInsideLoop(note.startTick, loopRegion!));
      case "selection":
        return project.notes.filter(({ id }) => reviewedIds.has(id));
      case "unassigned":
        return partition.unassigned;
      case "project":
        return project.notes;
    }
  }, [
    reviewOpen,
    scopeInUse,
    contents,
    loopRegion,
    project.notes,
    reviewedIds,
    partition.unassigned,
  ]);
  const chromaticReview = useMemo(
    () =>
      buildChromaticReview(
        reviewedNotes,
        segments,
        { intentional },
        (noteId) => ownerOf(extraction.ownership, noteId),
        [null, ...tracks.map(({ id }) => id)],
      ),
    [reviewedNotes, segments, intentional, extraction.ownership, tracks],
  );
  const viewName = focusedTrack
    ? focusedTrack.name
    : `This view (${VISIBILITY_MODES.find(({ id }) => id === settings.visibility)?.label})`;
  const reviewedCount = scopeInUse === "selection" ? reviewedIds.size : selectedNotes.length;
  const reviewScopes = useMemo<Record<ReviewScope, string | null>>(
    () => ({
      view: viewName,
      loop: loopRegion && `${viewName}, loop ${formatLoop(grid, loopRegion)}`,
      selection: reviewedCount > 0 ? `Selection (${plural(reviewedCount, "note")})` : null,
      unassigned: "Unassigned notes",
      project: "Whole project, every part",
    }),
    [viewName, loopRegion, grid, reviewedCount],
  );
  const reviewNames = useMemo(
    () => ({
      owner: (owner: string | null) =>
        owner === null ? "Unassigned" : (findTrack(extraction, owner)?.name ?? "a deleted track"),
      color: (owner: string | null) => findTrack(extraction, owner)?.color ?? UNASSIGNED_COLOR,
      region: (regionId: string) => {
        const region = regions.find(({ id }) => id === regionId);
        return region ? formatLoop(grid, region) : "";
      },
    }),
    [extraction, regions, grid],
  );
  const laneActiveKey =
    chordDetails?.chord.key ??
    (tonalityPanel && typeof tonalityPanel.target === "object"
      ? tonalityPanel.target.regionId
      : null);
  const tonalityHere = segmentAt(segments, currentTick).tonality;

  const controlEventCount = useMemo(
    () => (project.controlTracks ?? []).reduce((sum, track) => sum + track.events.length, 0),
    [project.controlTracks],
  );
  const playheadX = tickToPixel(currentTick, view, timeWidth);
  const extractedCount = project.notes.length - partition.unassigned.length;
  const extractedPercent =
    project.notes.length === 0 ? 0 : Math.floor((extractedCount / project.notes.length) * 100);

  return (
    <section
      className={[
        "extraction-workspace",
        rapid ? "rapid" : editTool ? "editing" : "",
        focusedTrackId === null ? "" : "focused",
      ]
        .filter(Boolean)
        .join(" ")}
      style={
        {
          "--destination": activeTrack?.color ?? "#475569",
          "--track-head-width": `${HEAD_WIDTH}px`,
          "--roll-rail-width": `${HEAD_WIDTH - ROLL_GUTTER}px`,
        } as React.CSSProperties
      }
      aria-label="Part extraction workspace"
    >
      <div className="extraction-toolbar">
        <span className="reconstruction-transport-label">Transport</span>
        <button
          type="button"
          title={
            isPlaying
              ? `Hold the playhead here${stopBehaviour === "stay" ? " (Space)" : ""}`
              : "Play from the playhead (Space)"
          }
          onClick={() => (playback.isRunning() ? pausePlayback() : startPlayback())}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <span className="stop-control">
          <button
            type="button"
            title={`Stop and go back to ${
              activeLoop
                ? "the loop start"
                : `where playback began, ${formatMusicalPosition(grid, playback.originTick)}; again there, to the beginning`
            }${stopBehaviour === "return" ? " (Space)" : ""}`}
            onClick={() => {
              if (auditionNotes) stopExcerpt();
              else stopPlayback();
            }}
          >
            Stop
          </button>
          <button
            type="button"
            className="stop-behaviour"
            aria-label="Return to start when playback ends"
            aria-pressed={stopBehaviour === "return"}
            title={`${stopBehaviourOf(stopBehaviour).label}: ${stopBehaviourOf(stopBehaviour).hint}. Click for: ${stopBehaviourOf(otherStopBehaviour(stopBehaviour)).label.toLowerCase()}`}
            onClick={() => chooseStopBehaviour(otherStopBehaviour(stopBehaviour))}
          >
            ↩<span> Return</span>
          </button>
        </span>
        <LoopControls
          grid={grid}
          loop={shownLoop}
          enabled={props.loop.enabled}
          waiting={excerpt !== null}
          fit={loopFit}
          speed={speed}
          hasSelection={selectedNotes.length > 0}
          onToggle={toggleLoop}
          onLoopSelection={loopSelection}
          onRestart={restartPassage}
          onReveal={revealLoop}
          onClear={clearLoop}
          onSpeed={chooseSpeed}
        />
        <MonitorControl
          reference={props.reference}
          monitor={recording.monitor}
          disabled={excerpt !== null}
          panelOpen={recordingPanel !== null}
          panelButton={recordingButton}
          onMonitor={recording.choose}
          onPanel={(fromKeyboard) => toggleRecordingPanel(recordingButton.current, fromKeyboard)}
        />
        <select
          className="listening-choice"
          aria-label="Listen to"
          value={excerpt ? "pattern" : listening}
          onChange={(event) => {
            stopExcerpt();
            chooseListening(event.target.value as ListeningMode);
          }}
        >
          {excerpt ? <option value="pattern">Pattern preview</option> : null}
          {LISTENING_MODES.map((mode) => (
            <option key={mode.id} value={mode.id} title={mode.hint}>
              {mode.id === "active" && focusedTrack
                ? `Focused track: ${focusedTrack.name}`
                : mode.label}
            </option>
          ))}
        </select>
        <div
          className="audition-control"
          role="group"
          aria-label="Audition selection"
          title="Audition changes only what you hear. It does not touch tracks, mute or solo, or your notes."
        >
          {AUDITION_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              aria-pressed={audition.mode === mode.id}
              className={audition.mode === mode.id ? "active" : undefined}
              disabled={excerpt !== null}
              title={excerpt ? "Pattern preview plays its own notes" : mode.hint}
              aria-label={mode.label}
              onClick={() => chooseAudition(mode.id)}
            >
              <span className="long">{mode.label}</span>
              <span className="short">{mode.label.split(" ")[0]}</span>
            </button>
          ))}
          {audition.mode === "selected" ? (
            <output
              className="audition-count"
              data-testid="audition-count"
              title="Selected only plays the selection, whatever mute, solo and Listen to say"
              aria-label={`${auditionCounts.audible} selected notes audible`}
            >
              {auditionCounts.audible.toLocaleString()} selected
            </output>
          ) : audition.mode === "exclude" ? (
            <output
              className="audition-count"
              data-testid="audition-count"
              title="Notes audible out of the notes the current mix plays"
              aria-label={`${auditionCounts.audible} of ${auditionCounts.normal} notes audible`}
            >
              {auditionCounts.audible.toLocaleString()}/{auditionCounts.normal.toLocaleString()}
            </output>
          ) : null}
        </div>
        <select
          aria-label="Playback sound"
          value={props.instrument}
          onChange={(event) => props.onInstrumentChange(event.target.value as Instrument)}
        >
          <option value="chiptune">Chiptune</option>
          <option value="piano">Piano</option>
        </select>
        <span className="extraction-position" data-testid="position">
          <strong>{formatMusicalPosition(grid, currentTick)}</strong>{" "}
          {formatPlaybackTime(tickToSeconds(tempoMap, currentTick))} /{" "}
          {formatPlaybackTime(tickToSeconds(tempoMap, project.durationTicks))}
        </span>
        <span className="extraction-export">
          <label>
            <input
              type="checkbox"
              aria-label="Include unassigned"
              checked={settings.exportUnassigned}
              onChange={(event) => onSettingsChange({ exportUnassigned: event.target.checked })}
            />
            <span className="long">Include unassigned</span>
            <span className="short" title="Include unassigned notes in the export">
              Unassigned
            </span>
          </label>
          <button
            type="button"
            disabled={
              props.isExporting ||
              project.notes.length === 0 ||
              (!settings.exportUnassigned && extractedCount === 0)
            }
            onClick={props.onExport}
          >
            {props.isExporting ? "Exporting…" : "Export parts"}
          </button>
        </span>
        {controlEventCount > 0 ? (
          <p
            className="extraction-export-note"
            title="Sustain, pitch bend, program and similar messages act on a whole channel, so they are not divided among your parts. Playback here does not apply them."
          >
            {plural(controlEventCount, "controller event")} will be exported unchanged on a separate
            track.
          </p>
        ) : null}
        {!settings.exportUnassigned && partition.unassigned.length > 0 ? (
          <p className="extraction-export-warning">
            Export will leave out {plural(partition.unassigned.length, "unassigned note")}.
          </p>
        ) : null}
      </div>

      <div
        className={
          patternOpen || reviewOpen ? "reconstruction-main with-patterns" : "reconstruction-main"
        }
        ref={mainRef}
        style={{ "--pattern-width": `${dockWidth}px` } as React.CSSProperties}
      >
        <div
          className="extraction-body"
          ref={bodyRef}
          style={{
            gridTemplateRows: `${upperHeight}px ${focusedTrackId === null ? 8 : 0}px minmax(0, 1fr)`,
          }}
        >
          <ArrangementPane
            scrollRef={lanesRef}
            laneWidth={timeWidth}
            grid={grid}
            window={view}
            unassigned={unassignedLayer}
            trackLayers={trackLayers}
            tracks={tracks}
            activeTrackId={destinationId}
            silenced={silenced}
            muted={muted}
            soloed={soloed}
            hasSelection={selectedNotes.length > 0}
            lowestPitch={fullPitchSpan.lowestPitch}
            highestPitch={fullPitchSpan.highestPitch}
            timeControls={timeControls}
            scrub={!isPlaying}
            onSeek={stable.onSeek}
            ppq={ppq}
            loop={shownLoop}
            loopEnabled={activeLoop !== null || loopDraft !== null}
            onLoopDraft={setLoopDraft}
            onLoopCommit={stable.onLoopCommit}
            onGestureActive={stable.onGestureActive}
            onCenter={centreTime}
            onWheel={stable.onArrangementWheel}
            onActivate={stable.onActivate}
            onToggleMute={stable.onToggleMute}
            onToggleSolo={stable.onToggleSolo}
            onRename={trackEdits.onRename}
            onRecolor={trackEdits.onRecolor}
            onMove={trackEdits.onMove}
            onDelete={stable.onDelete}
            onSendSelection={stable.onSendSelection}
            onFocusTrack={stable.onFocusTrack}
            onFocusLane={stable.onFocusLane}
            lanesHidden={focusedTrackId !== null}
          />
          <div
            className="extraction-splitter"
            style={{ visibility: focusedTrackId === null ? undefined : "hidden" }}
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize the arrangement and piano roll"
            aria-valuenow={Math.round(arrangementHeight)}
            aria-valuemin={MIN_ARRANGEMENT}
            aria-valuemax={Math.max(MIN_ARRANGEMENT, body.height - MIN_ROLL - 8)}
            tabIndex={0}
            onDoubleClick={toggleArrangement}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setDraftHeight(arrangementHeight);
            }}
            onPointerMove={(event) => {
              if (draftHeight !== null) {
                setDraftHeight(event.clientY - (bodyRef.current?.getBoundingClientRect().top ?? 0));
              }
            }}
            onLostPointerCapture={(event) => {
              onSettingsChange({ arrangementHeight });
              setDraftHeight(null);
              // The arrow keys go back to the notes after a drag with the mouse.
              event.currentTarget.blur();
            }}
            onKeyDown={(event) => {
              const change = event.key === "ArrowUp" ? -24 : event.key === "ArrowDown" ? 24 : 0;
              if (change !== 0) {
                event.preventDefault();
                event.stopPropagation();
                onSettingsChange({ arrangementHeight: clampHeight(arrangementHeight + change) });
              }
            }}
          />
          <div
            className={[
              "reconstruction-editor",
              body.width < 1080 ? "snug" : "",
              body.width < 960 ? "tight" : "",
            ].join(" ")}
          >
            <ReconstructionEditorControls
              tracks={tracks}
              activeTrack={activeTrack}
              visibility={settings.visibility}
              rapid={rapid}
              selectionCount={selectedNotes.length}
              searching={searching}
              activate={activate}
              toggleRapid={toggleRapid}
              createTrack={createTrack}
              onVisibility={(visibility) => onSettingsChange({ visibility })}
              onSearch={() => void runPatternSearch(idsOf(selectedNotes), variation)}
              extractSelection={extractSelection}
              onUnassign={() => runCommand("returnToUnassigned")}
              canSplitByLength={suggestedThreshold !== null && !rapid}
              splitOpen={splitOpen}
              toggleSplit={() => {
                setRefineKind(null);
                setSplitRequested((open) => !open);
              }}
              editTool={editTool && !rapid}
              toggleEditTool={() => toggleEditTool()}
              onRefine={startRefine}
              onSelectSamePitch={selectPitchInPart}
              onSelectSamePitchClass={selectPitchClassInPart}
              onSelectByScale={selectByScale}
              hasLoop={loopRegion !== null}
              tonality={{
                label: tonalityHere ? tonalityLabel(tonalityHere) : null,
                declared: isDeclared,
                open: tonalityPanel !== null && tonalityPanel.anchor === tonalityButton.current,
                buttonRef: tonalityButton,
                onOpen: (fromKeyboard) => openTonality(tonalityButton.current, fromKeyboard),
                openCount: outsideNotes.outside.size - outsideNotes.intentional.size,
                reviewOpen,
                onReview: toggleReview,
              }}
              selectionOwners={selectionOwners}
              ownerCounts={ownerCounts}
              moveMenuOpen={moveMenuOpen && selectedNotes.length > 0}
              onMoveMenu={setMoveMenuOpen}
              onMoveTo={moveSelectionTo}
              focus={
                focusedTrackId === null
                  ? null
                  : {
                      noteCount: contents.selectable.length,
                      ghosts,
                      onGhosts: chooseGhosts,
                      hearingOnly: listening === "active",
                      toggleHearOnly,
                      muted: muted.has(focusedTrackId),
                      soloed: soloed.has(focusedTrackId),
                      toggleMute: () => toggleMute(focusedTrackId),
                      toggleSolo: () => toggleSolo(focusedTrackId),
                      leave: () => returnToReconstruction(),
                    }
              }
              refineStrip={
                refineKind && selectedNotes.length > 0 ? (
                  <RefineStrip
                    key={`${refineKind}:${selectedNotes.length}`}
                    kind={refineKind}
                    range={
                      refineKind === "velocity"
                        ? {
                            low: selectionSummary?.minVelocity ?? 1,
                            high: selectionSummary?.maxVelocity ?? 127,
                          }
                        : {
                            low: selectionSummary?.lowestPitch ?? 0,
                            high: selectionSummary?.highestPitch ?? 127,
                          }
                    }
                    pitchClasses={
                      refineKind === "pitch-class" ? countPitchClasses(selectedNotes) : []
                    }
                    tonality={segmentAt(segments, selectedNotes[0].startTick).tonality}
                    onApply={applyRefine}
                    onClose={() => setRefineKind(null)}
                  />
                ) : null
              }
              snap={snap}
              onSnap={(next) => {
                setSnap(next);
                setStatus(
                  next.mode === "off"
                    ? "Snap off: drags move by whole ticks"
                    : `Snap: ${next.mode} 1/${next.denominator}`,
                );
              }}
              inspector={
                // Shown while editing notes: extraction keeps its toolbar short.
                selectionSummary && editTool && !rapid ? (
                  <NoteInspector
                    summary={selectionSummary}
                    ppq={ppq}
                    position={(tick) => formatMusicalPosition(grid, tick)}
                    overlapCount={editFacts.overlaps}
                    joinableCount={editFacts.joinable}
                    splittableCount={splittable}
                    velocityRef={velocityRef}
                    onVelocity={setSelectionVelocity}
                    onJoin={joinSelection}
                    onSplit={splitSelection}
                    onTrimOverlaps={trimSelectionOverlaps}
                    onDelete={deleteSelection}
                  />
                ) : null
              }
              splitStrip={
                splitOpen && splitThreshold !== null ? (
                  <LengthSplitStrip
                    notes={selectedNotes}
                    ppq={ppq}
                    thresholdTicks={splitThreshold}
                    onThreshold={(ticks) => setThresholdOverride({ ids: selectedNoteIds, ticks })}
                    onKeep={(side) => keepByLength(side, splitThreshold)}
                    onClose={() => setSplitRequested(false)}
                  />
                ) : null
              }
            />
            <div className="extraction-roll-pane" ref={rollRef}>
              <aside className="extraction-tools" aria-label="Pitch and time navigation">
                <h2>{focusedTrack ? focusedTrack.name : "Piano roll"}</h2>
                <p>
                  {focusedTrack
                    ? "Only this track can be selected and edited; notes you draw join it"
                    : VISIBILITY_MODES.find((mode) => mode.id === settings.visibility)?.hint}
                </p>
                {previewNotes.length > 0 ? (
                  <p className="pattern-preview-hint">
                    Teal {preview === "seed" ? "seed" : "match"} preview · review in Pattern search.
                  </p>
                ) : null}
                {focusedTrack ? null : (
                  <div className="pitch-pan-controls track-height-controls">
                    <button
                      type="button"
                      title="Fit the arrangement to its current tracks"
                      onClick={() =>
                        onSettingsChange({
                          arrangementHeight: clampHeight(fitArrangementHeight(tracks.length)),
                        })
                      }
                    >
                      Fit tracks
                    </button>
                    <button
                      type="button"
                      aria-pressed={arrangementCollapsed}
                      aria-label={arrangementCollapsed ? "Restore tracks" : "Shrink tracks"}
                      title={
                        arrangementCollapsed
                          ? "Show the track lanes at their earlier height (or double-click the divider)"
                          : "Shrink the track lanes to give the roll the room (or double-click the divider)"
                      }
                      onClick={toggleArrangement}
                    >
                      {arrangementCollapsed ? "▾" : "▴"}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => centreTime(currentTick)}
                  title="Center the time window on the playhead (Home)"
                >
                  Go to playhead
                </button>
                <div className="pitch-pan-controls">
                  <button
                    type="button"
                    aria-label="Previous timeline page"
                    title="Previous timeline page (Page Up)"
                    onClick={() => panTime(-timeWidth * 0.8)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Next timeline page"
                    title="Next timeline page (Page Down)"
                    onClick={() => panTime(timeWidth * 0.8)}
                  >
                    ›
                  </button>
                </div>
                <div className="pitch-range">
                  {formatPitchName(lowestPitch)} – {formatPitchName(highestPitch)}
                </div>
                <div className="extraction-pitch-controls">
                  <span>Pitch</span>
                  <button
                    type="button"
                    aria-label="Zoom out on pitch"
                    onClick={() => zoomPitch(1 / BUTTON_ZOOM)}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in on pitch"
                    onClick={() => zoomPitch(BUTTON_ZOOM)}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    title={focusedTrack ? "Fit the pitch range to this track" : "Show every pitch"}
                    onClick={fitPitch}
                  >
                    Fit
                  </button>
                </div>
                <div className="pitch-pan-controls">
                  <button
                    type="button"
                    aria-label="Scroll pitch down"
                    onClick={() =>
                      setPitchWindow((current) => scrollPitchBy(current, fullPitchSpan, -6))
                    }
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label="Scroll pitch up"
                    onClick={() =>
                      setPitchWindow((current) => scrollPitchBy(current, fullPitchSpan, 6))
                    }
                  >
                    ↑
                  </button>
                </div>
              </aside>
              <div className="extraction-roll-column">
                {/* Always there, so that its wheel listener has something to hold on to. */}
                <div
                  ref={rollRulerRef}
                  className="extraction-roll-ruler"
                  hidden={!showRollRuler}
                  style={{ height: rollRulerHeight, paddingLeft: ROLL_GUTTER }}
                >
                  {showRollRuler ? (
                    <PassageRuler
                      key={isFocused ? "full" : "compact"}
                      compact={!isFocused}
                      width={timeWidth}
                      ppq={ppq}
                      grid={grid}
                      window={view}
                      loop={shownLoop}
                      loopEnabled={activeLoop !== null || loopDraft !== null}
                      scrub={!isPlaying}
                      onSeek={stable.onSeek}
                      onLoopDraft={setLoopDraft}
                      onLoopCommit={stable.onLoopCommit}
                      onGestureActive={stable.onGestureActive}
                    />
                  ) : null}
                </div>
                {recording.align.isOpen ? (
                  <AlignStrip
                    align={recording.align}
                    map={recording.map}
                    playheadTick={currentTick}
                    formatTick={formatTick}
                  />
                ) : null}
                {audio && waveformHeight > 0 ? (
                  <div className="waveform-row" style={{ height: waveformHeight }}>
                    <button
                      type="button"
                      className="harmony-lane-add waveform-button"
                      style={{ width: ROLL_GUTTER }}
                      aria-label="Recording settings, from the waveform"
                      title={`${props.reference.state.fileName ?? "Recording"}: levels, alignment and file`}
                      onClick={(event) =>
                        toggleRecordingPanel(event.currentTarget, event.detail === 0)
                      }
                    >
                      Rec
                    </button>
                    <WaveformLane
                      width={timeWidth}
                      height={waveformHeight}
                      grid={grid}
                      window={view}
                      tempoMap={tempoMap}
                      audio={audio}
                      map={recording.map}
                      points={recording.align.alignment.points}
                      aligning={recording.align.isOpen}
                      pointIndex={recording.align.pointIndex}
                      formatTick={formatTick}
                      onSeek={stable.onSeek}
                      onSelectPoint={stable.onSelectPoint}
                      onDrag={stable.onAlignDrag}
                      onDragEnd={stable.onAlignDragEnd}
                      onDragCancel={stable.onAlignDragCancel}
                      onNudge={stable.onAlignNudge}
                      onGestureActive={stable.onGestureActive}
                    />
                    <WaveformResizer
                      height={waveformHeight}
                      onHeight={(height) =>
                        onSettingsChange({
                          recording: { ...settings.recording, waveformHeight: height },
                        })
                      }
                    />
                  </div>
                ) : null}
                {showLane ? (
                  <div className="harmony-lane-row">
                    <button
                      type="button"
                      className="harmony-lane-add"
                      style={{ width: ROLL_GUTTER }}
                      aria-label="Name a chord"
                      title={`Name a chord yourself, for the selection, the loop, or the bar at the playhead. ${
                        chordReading.error
                          ? `Chords could not be read: ${chordReading.error}`
                          : chordReading.stale
                            ? "Reading the chords…"
                            : "Chords are read from " +
                              (analysisScope === "track" && activeTrack
                                ? activeTrack.name
                                : "all notes")
                      }`}
                      onClick={(event) => nameChordHere(event.currentTarget)}
                    >
                      {chordReading.error ? "!" : chordReading.stale ? "…" : "+"} chord
                    </button>
                    <HarmonyLane
                      width={timeWidth}
                      ppq={ppq}
                      grid={grid}
                      window={view}
                      segments={segments}
                      chords={harmony.chords}
                      reading={chordReading.reading}
                      stale={chordReading.stale}
                      activeKey={laneActiveKey}
                      onOpenChord={stable.onOpenChord}
                      onOpenTonality={stable.onOpenTonality}
                      onLoop={stable.onLoopPassage}
                      onSpanChange={stable.onSpanChange}
                      onGestureActive={stable.onGestureActive}
                    />
                  </div>
                ) : null}
                <ExtractionRoll
                  width={timeWidth + ROLL_GUTTER}
                  height={rollHeight}
                  ppq={ppq}
                  grid={grid}
                  window={view}
                  lowestPitch={lowestPitch}
                  highestPitch={highestPitch}
                  contents={contents}
                  selectedNoteIds={selectedNoteIds}
                  previewNotes={previewNotes}
                  dimmedNoteIds={dimmedNoteIds}
                  silentNoteIds={silentNoteIds}
                  ownership={extraction.ownership}
                  rapid={rapid}
                  onGesture={stable.onGesture}
                  onWheel={stable.onRollWheel}
                  onHover={stable.onHover}
                  onPanTime={stable.onPanTime}
                  onGestureActive={stable.onGestureActive}
                  editTool={editTool && !rapid}
                  snap={snap}
                  onEdit={stable.onEdit}
                  onGhostClick={stable.onGhostClick}
                  onPitchKey={stable.onPitchKey}
                  onPitchKeyHover={stable.onPitchKeyHover}
                  focused={isFocused}
                  scale={scaleDrawing}
                />
              </div>
              <PitchScrollbar
                top={rollTop}
                height={rollHeight}
                fullSpan={fullPitchSpan}
                window={pitchWindow}
                onChange={setPitchWindow}
                onWheel={stable.onPitchBarWheel}
              />
              {contents.selectable.length === 0 && previewNotes.length === 0 ? (
                <p className="extraction-roll-empty">
                  {focusedTrack
                    ? `${focusedTrack.name} has no notes. Turn on Edit notes (E) and drag to draw some.`
                    : settings.visibility === "active"
                      ? activeTrack
                        ? `${activeTrack.name} has no notes yet.`
                        : "Choose a destination track to inspect it."
                      : project.notes.length === 0
                        ? "This file has no notes."
                        : "Every note has been extracted."}
                </p>
              ) : null}
            </div>
          </div>
          {shownLoop && (activeLoop || loopDraft) ? (
            <div
              className="extraction-loop-shade"
              aria-hidden="true"
              style={{
                left: HEAD_WIDTH,
                width: timeWidth,
                top: isFocused ? OVERVIEW_STRIP_HEIGHT : TIME_STRIP_HEIGHT,
              }}
            >
              <div
                data-testid="loop-shade"
                style={{
                  // Whole pixels, or a one-pixel edge fades into the bar line beside it.
                  left: Math.round(tickToPixel(shownLoop.startTick, view, timeWidth)),
                  width:
                    Math.round(tickToPixel(shownLoop.endTick, view, timeWidth)) -
                    Math.round(tickToPixel(shownLoop.startTick, view, timeWidth)) +
                    1,
                }}
              />
            </div>
          ) : null}
          {playheadX >= 0 && playheadX <= timeWidth ? (
            <div
              className="extraction-playhead"
              data-testid="playhead"
              style={{ transform: `translateX(${HEAD_WIDTH + playheadX}px)` }}
            />
          ) : null}
        </div>

        {patternOpen || reviewOpen ? (
          <>
            <div
              className="pattern-dock-splitter"
              role="separator"
              aria-orientation="vertical"
              aria-label={patternOpen ? "Resize pattern search" : "Resize the review"}
              aria-valuemin={280}
              aria-valuemax={Math.round(maxPatternWidth)}
              aria-valuenow={Math.round(dockWidth)}
              tabIndex={0}
              onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
              onLostPointerCapture={(event) => event.currentTarget.blur()}
              onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  setPatternWidth(
                    clampPatternWidth(
                      (mainRef.current?.getBoundingClientRect().right ?? event.clientX) -
                        event.clientX,
                    ),
                  );
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  event.stopPropagation();
                  setPatternWidth(
                    clampPatternWidth(dockWidth + (event.key === "ArrowLeft" ? 24 : -24)),
                  );
                }
              }}
            />
            {patternOpen ? (
              <PatternPanel
                seedCount={patternSeed.length}
                variation={variation}
                proposal={currentProposal}
                searching={searching}
                error={
                  proposal && !currentProposal
                    ? "The musical notes changed. Search again."
                    : patternError
                }
                activeIndex={activeMatchIndex}
                previewing={preview === "seed" ? "Seed" : preview === null ? null : "Match"}
                rejected={rejectedMatches}
                notesById={notesById}
                grid={grid}
                destinationName={activeTrack?.name ?? null}
                writes={writeTargets}
                onVariation={(mode) => {
                  setVariation(mode);
                  void runPatternSearch(patternSeed, mode);
                }}
                onSearch={() => void runPatternSearch(patternSeed, variation)}
                onClose={closePatternSearch}
                onSeed={(audition) => showPattern("seed", audition)}
                onMatch={showPattern}
                onReject={(index) => {
                  setRejectedMatches((previous) => new Set([...previous, index]));
                  setActiveMatchIndex(null);
                  setPreview(null);
                  stopExcerpt();
                }}
                onAccept={acceptPattern}
              />
            ) : (
              <ChromaticReviewPanel
                review={chromaticReview}
                declared={isDeclared}
                grid={grid}
                scope={scopeInUse}
                scopes={reviewScopes}
                ownerName={reviewNames.owner}
                ownerColor={reviewNames.color}
                regionRange={reviewNames.region}
                heardIds={heardIds}
                actions={stable.review}
              />
            )}
          </>
        ) : null}
      </div>
      {recordingPanel ? (
        <RecordingPanel
          anchor={recordingPanel.anchor}
          takeFocus={recordingPanel.takeFocus}
          reference={props.reference}
          settings={settings.recording}
          alignmentText={recording.align.summary}
          waveformFits={waveformRoom >= MIN_WAVEFORM_HEIGHT}
          onSettings={(next) => onSettingsChange({ recording: next })}
          onAlign={recording.align.open}
          onClose={() => setRecordingPanel(null)}
        />
      ) : null}
      {tonalityPanel ? (
        <TonalityPanel
          key={JSON.stringify([tonalityPanel.target, tonalityPanel.initial])}
          anchor={tonalityPanel.anchor}
          takeFocus={tonalityPanel.takeFocus}
          target={tonalityPanel.target}
          initial={tonalityPanel.initial}
          global={globalTonality}
          regions={regions}
          loop={loopRegion}
          selection={selectionRange()}
          formatRange={(range) => formatLoop(grid, range)}
          signature={project.keySignatures?.[0] ?? null}
          signatureCount={project.keySignatures?.length ?? 0}
          signatureStart={
            project.keySignatures?.[0]?.tick
              ? formatMusicalPosition(grid, project.keySignatures[0].tick)
              : null
          }
          suggestion={
            chordReading.reading && !chordReading.stale
              ? leadingSuggestion(chordReading.reading.tonality)
              : null
          }
          reading={chordReading.busy}
          guidance={settings.guidance}
          laneShown={settings.harmonyLane}
          analysisScope={analysisScope}
          activeTrackName={activeTrack?.name ?? null}
          onDeclare={declareTonality}
          onRemoveRegion={(regionId) => {
            commitHarmony({ kind: "removeRegion", regionId });
            setTonalityPanel(null);
          }}
          onRegionToLoop={(regionId) => {
            if (loopRegion) changeSpan({ kind: "region", id: regionId }, loopRegion);
          }}
          onShowRegion={(regionId) => {
            const region = regions.find(({ id }) => id === regionId);
            if (region) {
              const { startTick, endTick } = region;
              updateTime((current) =>
                revealInWindow(current, startTick, endTick, grid.endTick, ppq),
              );
            }
          }}
          onGuidance={(guidance) => onSettingsChange({ guidance })}
          onLane={toggleLane}
          onAnalysisScope={setAnalysisScope}
          onReview={() => {
            setTonalityPanel(null);
            if (!reviewOpen) toggleReview();
          }}
          onClose={() => setTonalityPanel(null)}
        />
      ) : null}
      {chordDetails ? (
        <ChordDetails
          key={chordDetails.chord.key}
          anchor={chordDetails.anchor}
          takeFocus={chordDetails.takeFocus}
          chord={chordDetails.chord}
          readHere={
            chordDetails.chord.span ? null : readingUnder(chordDetails.chord, chordReading.reading)
          }
          tonality={spellingAt(segments, chordReading.reading, chordDetails.chord.startTick)}
          range={formatLoop(grid, chordDetails.chord)}
          stale={
            chordReading.stale ||
            (chordDetails.chord.span !== null &&
              !chordReading.reading?.spans.includes(chordDetails.chord.span))
          }
          onClose={() => setChordDetails(null)}
          onLoop={loopPassage}
          onName={nameChord}
          onRemove={({ annotation }) => {
            if (annotation) commitHarmony({ kind: "removeChord", chordId: annotation.id });
            setChordDetails(null);
          }}
        />
      ) : null}
      <footer className="extraction-status">
        {/* What was just done, then why it is quiet: neither may hide the other. */}
        <span role="status">{[status, playback.blockedReason].filter(Boolean).join(" · ")}</span>
        <span ref={hoverRef} className="extraction-hover" />
        <span data-testid="progress">
          {extractedCount.toLocaleString()} of {project.notes.length.toLocaleString()} notes
          extracted ({extractedPercent}%) · {partition.unassigned.length.toLocaleString()} remaining
        </span>
      </footer>
    </section>
  );
}
