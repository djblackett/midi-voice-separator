import {
  createEditorBranch,
  type BranchId,
  type EditorBranch,
} from "../../app/editor/editorBranch";
import type { EditorDocumentState } from "../../app/editor/editorDocument";
import type { NamedSnapshot, RerunSettings, SnapshotSource } from "../../app/editorSnapshots";
import type { AssignmentProvenance } from "../../domain/midi/assignmentProvenance";
import type { MidiProject, SeparationStrategy } from "../../domain/midi/midiProject";
import {
  emptyNoteEdits,
  normalizeNoteEdits,
  type EditorCreatedNote,
  type NoteContentPatch,
  type NoteEdits,
} from "../../domain/midi/noteEdits";
import { EMPTY_OWNERSHIP, noteIdsOwnedBy, withOwner } from "../../domain/midi/noteOwnership";
import {
  EMPTY_EXTRACTION,
  isTrackColor,
  normalizeTrackName,
  TRACK_COLORS,
  type DestinationTrack,
  type ExtractionState,
} from "../../domain/midi/partExtraction";
import type { PitchMarker } from "../../domain/midi/rangeRules";
import {
  clampWaveformHeight,
  DEFAULT_EXTRACTION_WORKSPACE,
  isVisibilityMode,
  type ExtractionWorkspaceSettings,
  type RecordingSettings,
  type ScaleGuidance,
} from "../extraction/extractionSettings";
import {
  linkForSaving,
  readReferenceLink,
  type ReferenceLink,
} from "../reference-audio/referenceLink";
import { readHarmony, serializeHarmony, type SerializedHarmony } from "./harmonyPersistence";
import type { AssignmentRule } from "../../domain/midi/assignmentRules";
import type { AssignmentMode } from "../../lib/tauri/commands";
import type { Instrument } from "../playback/playbackEngine";
import type { LoopRegion } from "../playback/scheduledNotes";
import {
  applyProjectDelta,
  deriveProject,
  type DerivedProjectEntry,
  type SerializedProjectEntry,
} from "./projectDelta";

/**
 * On-disk session persistence (`.cvsproj`).
 *
 * The editor's whole correction layer is already one atomic serializable value
 * per branch (`EditorDocumentState`), so a saved session is that value for each
 * branch plus the named snapshots and the setup-shaped preferences. The file is
 * deliberately *self-contained*: it embeds the imported `MidiProject` rather
 * than a path to the source `.mid`, so moving, renaming, or losing the original
 * file never orphans a session, and loading never has to re-parse or re-run the
 * heuristic (which could produce different ids than the corrections reference).
 *
 * Undo/redo history is intentionally **not** persisted. Named snapshots are the
 * durable restore mechanism; undo stacks hold up to 50 full documents per
 * branch, and persisting them would multiply file size by two orders of
 * magnitude to preserve something every comparable editor drops on close.
 *
 * Projects are stored once in a `projects` table and referenced by key. Every
 * snapshot normally shares the one imported project by object identity, so the
 * table collapses a dozen snapshots down to a single embedded note list; only
 * a "Re-run separation" (which replaces `project` wholesale) adds an entry, and
 * those extra entries are delta-encoded against the first (see `projectDelta`).
 */
export const SESSION_FILE_KIND = "chiptune-voice-separator/session";

/**
 * Incremented only for a change a previous version could not read correctly.
 * Additive fields are handled by per-field coercion on load instead, so an
 * older file stays loadable without a version bump.
 *
 * - 1: initial format; `projects` entries were bare `MidiProject` values.
 * - 2: `projects` entries are tagged `full` or `derived`, so a re-run's project
 *   is stored as a delta against the base rather than another full note list.
 *   Version 1 files remain readable; see `readProjects`.
 * - 3: documents may carry destination tracks (`extraction`). Written only when
 *   some document has them: an older build would open such a file, ignore the
 *   tracks and drop them on its next save, so it must refuse instead. Sessions
 *   without extraction work are still written as version 2.
 * - 4: documents may carry declared tonalities, intentional notes and chord names
 *   (`harmony`). Written only when some document has them, for the same reason.
 * - 5: the session may name a reference recording and its alignment
 *   (`referenceAudio`). Written only when it does, for the same reason.
 */
export const SESSION_FORMAT_VERSION = 5;
const FORMAT_VERSION_WITHOUT_REFERENCE_AUDIO = 4;
const FORMAT_VERSION_WITHOUT_HARMONY = 3;
const FORMAT_VERSION_WITHOUT_EXTRACTION = 2;

export const SESSION_FILE_EXTENSION = "cvsproj";

/** Preferences that represent real setup work, not incidental view state. */
export interface SessionPreferences {
  readonly separationStrategy: SeparationStrategy;
  readonly assignmentMode: AssignmentMode;
  readonly maxVoiceCountInput: string;
  readonly instrument: Instrument;
  readonly pitchMarkers: readonly PitchMarker[];
  /**
   * The assignment rule cascade. Setup-shaped in exactly the way pitch
   * markers are -- a description of the separation rather than a result of
   * it -- so it belongs beside them rather than in the document.
   */
  readonly assignmentRules: readonly AssignmentRule[];
  readonly diffTargetId: string;
  /**
   * The monitoring mix and loop. Solo is deliberately absent: it is a momentary
   * "let me hear this one" gesture, while a mute set, a level balance, and the
   * passage you are working on are setup worth reopening into.
   */
  readonly mutedVoiceIds: readonly string[];
  readonly voiceLevels: Readonly<Record<string, number>>;
  readonly loopRegion: LoopRegion | null;
  readonly loopEnabled: boolean;
  readonly extractionWorkspace: ExtractionWorkspaceSettings;
}

export function defaultSessionPreferences(): SessionPreferences {
  return {
    separationStrategy: "BALANCED",
    assignmentMode: "GREEDY",
    maxVoiceCountInput: "",
    instrument: "chiptune",
    pitchMarkers: [],
    assignmentRules: [],
    diffTargetId: "",
    mutedVoiceIds: [],
    voiceLevels: {},
    loopRegion: null,
    loopEnabled: false,
    extractionWorkspace: DEFAULT_EXTRACTION_WORKSPACE,
  };
}

/** Everything the app hands the serializer; mirrors what a load restores. */
export interface SessionState {
  readonly branchA: EditorBranch;
  readonly branchB: EditorBranch | null;
  readonly activeSide: BranchId;
  readonly snapshots: readonly NamedSnapshot[];
  readonly preferences: SessionPreferences;
  /** The recording under the whole session, on either side of a comparison. */
  readonly referenceAudio?: ReferenceLink | null;
}

interface SerializedNoteEdits {
  readonly updatedById: Record<string, NoteContentPatch>;
  readonly deletedNoteIds: readonly string[];
  readonly createdById: Record<string, EditorCreatedNote>;
}

/**
 * Ownership is stored per track as note ids. A note listed nowhere is
 * unassigned; its content always comes from the embedded project, so a damaged
 * list can cost an assignment but never a note.
 */
interface SerializedExtraction {
  readonly tracks: readonly (DestinationTrack & { readonly noteIds: readonly string[] })[];
  readonly nextTrackNumber: number;
}

interface SerializedDocumentState {
  readonly projectRef: string | null;
  readonly noteEdits: SerializedNoteEdits;
  readonly voiceOverrides: Record<string, string>;
  readonly voiceOrder: readonly string[];
  readonly voiceLabels: Record<string, string>;
  readonly rangeAssignedNoteIds: readonly string[];
  readonly assignmentProvenance: AssignmentProvenance;
  readonly extraction?: SerializedExtraction;
  readonly harmony?: SerializedHarmony;
}

interface SerializedBranch {
  readonly branchId: BranchId;
  readonly documentId: string;
  readonly revision: number;
  readonly forkedFrom: string | null;
  readonly state: SerializedDocumentState;
}

interface SerializedSnapshot {
  readonly id: string;
  readonly name: string;
  readonly createdAt: number;
  readonly source: SnapshotSource;
  readonly assignmentProvenance: AssignmentProvenance;
  readonly rerunSettings: RerunSettings;
  readonly state: SerializedDocumentState;
}

/** Human-facing summary written into the file for listings and recovery prompts. */
export interface SessionSummary {
  readonly fileName: string;
  readonly noteCount: number;
  readonly voiceCount: number;
  readonly snapshotCount: number;
  readonly hasComparison: boolean;
}

export interface SessionFile {
  readonly kind: typeof SESSION_FILE_KIND;
  readonly formatVersion: number;
  readonly savedAt: number;
  readonly summary: SessionSummary;
  readonly projects: Record<string, SerializedProjectEntry>;
  readonly branchA: SerializedBranch;
  readonly branchB: SerializedBranch | null;
  readonly activeSide: BranchId;
  readonly snapshots: readonly SerializedSnapshot[];
  readonly preferences: SessionPreferences;
  readonly referenceAudio?: ReferenceLink;
}

/**
 * Interns projects by object identity, so a project shared by many snapshots is
 * embedded once, and delta-encodes the rest against the first one interned.
 *
 * Only the first entry is ever a delta *base*. Every project in a session comes
 * from the same import lineage, so a single base captures the real case (each
 * re-run's project reassigning the same notes) without needing to search for a
 * best base or admit chains of deltas that would have to be resolved in order.
 */
class ProjectTable {
  private readonly refs = new Map<MidiProject, string>();
  private base: { ref: string; project: MidiProject } | null = null;
  readonly entries: Record<string, SerializedProjectEntry> = {};

  intern(project: MidiProject | null): string | null {
    if (!project) {
      return null;
    }
    const existing = this.refs.get(project);
    if (existing !== undefined) {
      return existing;
    }

    const ref = `project-${this.refs.size}`;
    this.refs.set(project, ref);

    const delta = this.base ? deriveProject(this.base.project, project, this.base.ref) : null;
    this.entries[ref] = delta ?? { kind: "full", project };
    this.base ??= { ref, project };
    return ref;
  }
}

function serializeExtraction(state: ExtractionState): SerializedExtraction | undefined {
  if (state.tracks.length === 0) {
    return undefined;
  }
  return {
    tracks: state.tracks.map((track) => ({
      ...track,
      noteIds: noteIdsOwnedBy(state.ownership, track.id),
    })),
    nextTrackNumber: state.nextTrackNumber,
  };
}

function serializeDocumentState(
  state: EditorDocumentState,
  projects: ProjectTable,
): SerializedDocumentState {
  return {
    projectRef: projects.intern(state.project),
    noteEdits: {
      updatedById: Object.fromEntries(
        Object.entries(state.noteEdits.updatedById).map(([id, patch]) => [id, { ...patch }]),
      ),
      deletedNoteIds: [...state.noteEdits.deletedNoteIds],
      createdById: Object.fromEntries(
        Object.entries(state.noteEdits.createdById).map(([id, note]) => [id, { ...note }]),
      ),
    },
    voiceOverrides: { ...state.voiceOverrides },
    voiceOrder: [...state.voiceOrder],
    voiceLabels: { ...state.voiceLabels },
    rangeAssignedNoteIds: [...state.rangeAssignedNoteIds],
    assignmentProvenance: state.assignmentProvenance,
    extraction: serializeExtraction(state.extraction),
    harmony: serializeHarmony(state.harmony),
  };
}

function serializeBranch(branch: EditorBranch, projects: ProjectTable): SerializedBranch {
  return {
    branchId: branch.branchId,
    documentId: branch.present.documentId,
    revision: branch.present.revision,
    forkedFrom: branch.forkedFrom,
    state: serializeDocumentState(branch.present, projects),
  };
}

export function summarizeSession(state: SessionState): SessionSummary {
  const project = state.branchA.present.project;
  return {
    fileName: project?.fileName ?? "Untitled",
    noteCount: project?.notes.length ?? 0,
    voiceCount: state.branchA.present.voiceOrder.length,
    snapshotCount: state.snapshots.length,
    hasComparison: state.branchB !== null,
  };
}

/**
 * `sessionPath` is where the file will be, as far as that is known: the recording is also
 * remembered as seen from there, so that the two can be moved together.
 */
export function serializeSession(
  state: SessionState,
  savedAt: number = Date.now(),
  sessionPath: string | null = null,
): SessionFile {
  const projects = new ProjectTable();
  const branchA = serializeBranch(state.branchA, projects);
  const branchB = state.branchB ? serializeBranch(state.branchB, projects) : null;
  const snapshots = state.snapshots.map((snapshot) => ({
    id: snapshot.id,
    name: snapshot.name,
    createdAt: snapshot.createdAt,
    source: snapshot.source,
    assignmentProvenance: snapshot.assignmentProvenance,
    rerunSettings: { ...snapshot.rerunSettings },
    state: serializeDocumentState(snapshot.state, projects),
  }));

  const states = [branchA, branchB, ...snapshots].map((entry) => entry?.state);

  return {
    kind: SESSION_FILE_KIND,
    formatVersion: state.referenceAudio
      ? SESSION_FORMAT_VERSION
      : states.some((state) => state?.harmony !== undefined)
        ? FORMAT_VERSION_WITHOUT_REFERENCE_AUDIO
        : states.some((state) => state?.extraction !== undefined)
          ? FORMAT_VERSION_WITHOUT_HARMONY
          : FORMAT_VERSION_WITHOUT_EXTRACTION,
    savedAt,
    summary: summarizeSession(state),
    projects: projects.entries,
    branchA,
    branchB,
    activeSide: state.activeSide,
    snapshots,
    preferences: state.preferences,
    referenceAudio: state.referenceAudio
      ? linkForSaving(state.referenceAudio, sessionPath)
      : undefined,
  };
}

/**
 * Deliberately not pretty-printed: indentation costs ~40% of the payload, and
 * the string is re-escaped again crossing the Tauri IPC boundary as a command
 * argument. The file is machine-written and machine-read; anyone inspecting one
 * by hand can format it in any editor.
 *
 * Measured payloads, before and after the format 2 delta encoding (see
 * `projectDelta`). Cost is dominated by how many *distinct* projects the
 * snapshot list holds, since a re-run replaces `project` wholesale and so
 * defeats the identity interning in `ProjectTable`:
 *
 * - 1.5k notes, 2 re-runs (typical):                 1.0 MB ->  0.40 MB
 * - 8k notes, 10 auto-snapshots (the pruning cap):  19.6 MB ->  3.34 MB
 * - 8k notes, plus 5 manual snapshots:              28.5 MB ->  4.12 MB
 *
 * Encoding the 8k/10 case went from 116 ms to 51 ms. What remains is mostly the
 * one full note list every delta is measured against -- roughly 1.8 MB at 8k
 * notes, and irreducible, since it is the actual data. Each additional re-run
 * now costs ~150 KB instead of ~1.8 MB.
 *
 * Encoding runs on the renderer's main thread, including on the autosave tick,
 * so it shows up as an editing hitch rather than a slow save (the native write
 * is already off-thread; see `commands/session.rs`).
 */
export function encodeSessionFile(
  state: SessionState,
  savedAt?: number,
  sessionPath: string | null = null,
): string {
  return JSON.stringify(serializeSession(state, savedAt, sessionPath));
}

export type SessionLoadErrorCode =
  | "NOT_A_SESSION_FILE"
  | "UNSUPPORTED_FORMAT_VERSION"
  | "MALFORMED_SESSION"
  | "EMPTY_SESSION";

export interface SessionLoadError {
  readonly code: SessionLoadErrorCode;
  readonly message: string;
}

export interface LoadedSession extends SessionState {
  readonly savedAt: number;
  readonly summary: SessionSummary;
}

export type SessionLoadResult =
  | { readonly ok: true; readonly session: LoadedSession }
  | { readonly ok: false; readonly error: SessionLoadError };

function failure(code: SessionLoadErrorCode, message: string): SessionLoadResult {
  return { ok: false, error: { code, message } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") {
      result[key] = entry;
    }
  }
  return result;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Note edits carry the only entries that can *introduce* notes, so they get the
 * project-aware normalizer that already exists for untrusted correction layers
 * rather than a bespoke shape check here.
 */
function readNoteEdits(value: unknown, project: MidiProject | null): NoteEdits {
  if (!isRecord(value)) {
    return emptyNoteEdits();
  }

  const updatedById: Record<string, NoteContentPatch> = {};
  if (isRecord(value.updatedById)) {
    for (const [noteId, patch] of Object.entries(value.updatedById)) {
      if (isRecord(patch)) {
        updatedById[noteId] = patch as NoteContentPatch;
      }
    }
  }

  const createdById: Record<string, EditorCreatedNote> = {};
  if (isRecord(value.createdById)) {
    for (const [noteId, note] of Object.entries(value.createdById)) {
      if (isRecord(note)) {
        createdById[noteId] = note as unknown as EditorCreatedNote;
      }
    }
  }

  return normalizeNoteEdits(project, {
    updatedById,
    deletedNoteIds: new Set(asStringArray(value.deletedNoteIds)),
    createdById,
  });
}

const SNAPSHOT_SOURCES: readonly SnapshotSource[] = [
  "import",
  "manual",
  "before-rerun",
  "after-rerun",
  "restore",
];

const SEPARATION_STRATEGIES: readonly SeparationStrategy[] = [
  "BALANCED",
  "CHANNEL_PRIORITY",
  "REGISTER_PRIORITY",
  "STRICT_CHANNEL",
];

const ASSIGNMENT_MODES: readonly AssignmentMode[] = ["GREEDY", "GLOBAL", "CONTIG"];

function readEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function readProvenance(value: unknown): AssignmentProvenance {
  if (isRecord(value)) {
    if (value.kind === "appExportedVoiceTracks") {
      return { kind: "appExportedVoiceTracks" };
    }
    if (value.kind === "reassigned") {
      return {
        kind: "reassigned",
        strategy: readEnum(value.strategy, SEPARATION_STRATEGIES, "BALANCED"),
        mode: readEnum(value.mode, ASSIGNMENT_MODES, "GREEDY"),
        maxVoiceCount:
          typeof value.maxVoiceCount === "number" && Number.isFinite(value.maxVoiceCount)
            ? value.maxVoiceCount
            : null,
        algorithmVersion: asFiniteNumber(value.algorithmVersion, 1),
      };
    }
    if (value.kind === "imported") {
      return { kind: "imported", algorithmVersion: asFiniteNumber(value.algorithmVersion, 1) };
    }
  }
  return { kind: "imported", algorithmVersion: 1 };
}

/**
 * `voiceOrder` is the authoritative voice list and legitimately contains voices
 * the user created that hold no notes, so unknown ids are *kept*, not pruned --
 * dropping them would silently delete empty user voices. Only duplicates are
 * removed, and any project voice missing from the list is appended so a
 * hand-edited file can't hide a voice that actually has notes.
 */
function reconcileVoiceOrder(voiceOrder: readonly string[], project: MidiProject | null): string[] {
  const result: string[] = [];
  for (const voiceId of voiceOrder) {
    if (!result.includes(voiceId)) {
      result.push(voiceId);
    }
  }
  for (const voice of project?.voices ?? []) {
    if (!result.includes(voice.id)) {
      result.push(voice.id);
    }
  }
  return result;
}

/**
 * Absent in sessions saved before part extraction existed, which then open with
 * every note unassigned. Unknown note ids and malformed tracks are dropped, and
 * a note listed by two tracks stays with the first.
 */
function readExtraction(
  value: unknown,
  project: MidiProject | null,
  noteEdits: NoteEdits,
): ExtractionState {
  if (!isRecord(value) || !Array.isArray(value.tracks)) {
    return EMPTY_EXTRACTION;
  }
  const available = new Set([
    ...(project?.notes ?? []).map((note) => note.id),
    ...Object.keys(noteEdits.createdById),
  ]);
  const tracks: DestinationTrack[] = [];
  let ownership = EMPTY_OWNERSHIP;
  let highestNumber = 0;
  for (const entry of value.tracks) {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      entry.id === "" ||
      tracks.some((track) => track.id === entry.id)
    ) {
      continue;
    }
    tracks.push({
      id: entry.id,
      name:
        (typeof entry.name === "string" ? normalizeTrackName(entry.name) : "") ||
        `Track ${tracks.length + 1}`,
      color: isTrackColor(entry.color)
        ? entry.color
        : TRACK_COLORS[tracks.length % TRACK_COLORS.length],
    });
    // `delete` answers whether the id was still unclaimed.
    const claimed = asStringArray(entry.noteIds).filter((noteId) => available.delete(noteId));
    ownership = withOwner(ownership, claimed, entry.id);
    const trackNumber = Number(/^track-(\d+)$/.exec(entry.id)?.[1] ?? 0);
    highestNumber = Math.max(highestNumber, trackNumber);
  }
  return {
    tracks,
    ownership,
    nextTrackNumber: Math.max(highestNumber + 1, asFiniteNumber(value.nextTrackNumber, 1)),
  };
}

function readDocumentState(
  value: unknown,
  projects: Record<string, MidiProject>,
): EditorDocumentState {
  const record = isRecord(value) ? value : {};
  const projectRef = typeof record.projectRef === "string" ? record.projectRef : null;
  const project = projectRef !== null ? (projects[projectRef] ?? null) : null;
  const voiceOverrides = asStringRecord(record.voiceOverrides);

  const noteEdits = readNoteEdits(record.noteEdits, project);
  const noteIds = new Set(isRecord(record.harmony) ? project?.notes.map(({ id }) => id) : []);

  return {
    project,
    noteEdits,
    voiceOverrides,
    voiceOrder: reconcileVoiceOrder(asStringArray(record.voiceOrder), project),
    voiceLabels: asStringRecord(record.voiceLabels),
    // Kept a subset of the override keys, matching the invariant
    // `applyEditorCommand` maintains for live documents.
    rangeAssignedNoteIds: new Set(
      asStringArray(record.rangeAssignedNoteIds).filter((noteId) => noteId in voiceOverrides),
    ),
    assignmentProvenance: readProvenance(record.assignmentProvenance),
    extraction: readExtraction(record.extraction, project, noteEdits),
    harmony: readHarmony(
      record.harmony,
      (noteId) =>
        (noteIds.has(noteId) && !noteEdits.deletedNoteIds.has(noteId)) ||
        Object.prototype.hasOwnProperty.call(noteEdits.createdById, noteId),
    ),
  };
}

function readBranch(
  value: unknown,
  branchId: BranchId,
  projects: Record<string, MidiProject>,
): EditorBranch {
  const record = isRecord(value) ? value : {};
  const state = readDocumentState(record.state, projects);
  return createEditorBranch(
    branchId,
    {
      documentId: typeof record.documentId === "string" ? record.documentId : branchId,
      revision: asFiniteNumber(record.revision, 0),
      ...state,
    },
    typeof record.forkedFrom === "string" ? record.forkedFrom : null,
  );
}

function readSnapshot(
  value: unknown,
  index: number,
  projects: Record<string, MidiProject>,
): NamedSnapshot {
  const record = isRecord(value) ? value : {};
  const createdAt = asFiniteNumber(record.createdAt, 0);
  const rerun = isRecord(record.rerunSettings) ? record.rerunSettings : {};
  return {
    id: typeof record.id === "string" ? record.id : `snapshot-restored-${index}`,
    name: typeof record.name === "string" ? record.name : `Snapshot ${index + 1}`,
    createdAt,
    source: readEnum(record.source, SNAPSHOT_SOURCES, "manual"),
    assignmentProvenance: readProvenance(record.assignmentProvenance),
    rerunSettings: {
      strategy: readEnum(rerun.strategy, SEPARATION_STRATEGIES, "BALANCED"),
      assignmentMode: readEnum(rerun.assignmentMode, ASSIGNMENT_MODES, "GREEDY"),
      maxVoiceCount:
        typeof rerun.maxVoiceCount === "number" && Number.isFinite(rerun.maxVoiceCount)
          ? rerun.maxVoiceCount
          : null,
    },
    state: readDocumentState(record.state, projects),
  };
}

function readPitchMarkers(value: unknown): PitchMarker[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      typeof entry.label !== "string" ||
      typeof entry.pitch !== "number" ||
      !Number.isFinite(entry.pitch)
    ) {
      return [];
    }
    return [{ id: entry.id, label: entry.label, pitch: entry.pitch }];
  });
}

/** A nullable numeric bound, dropping anything that is not a real number. */
function readNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Mirrors `readPitchMarkers`: a malformed rule is dropped rather than
 * failing the load, since a half-readable cascade is still worth more than
 * an unopenable session.
 */
function readAssignmentRules(value: unknown): AssignmentRule[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.voiceId !== "string") {
      return [];
    }
    return [
      {
        id: entry.id,
        voiceId: entry.voiceId,
        // An older or hand-edited file that omits `enabled` reads as on,
        // matching how a freshly added rule behaves.
        enabled: entry.enabled !== false,
        channel: readNullableNumber(entry.channel),
        minPitch: readNullableNumber(entry.minPitch),
        maxPitch: readNullableNumber(entry.maxPitch),
        startBar: readNullableNumber(entry.startBar),
        endBar: readNullableNumber(entry.endBar),
      },
    ];
  });
}

function readPreferences(value: unknown): SessionPreferences {
  const defaults = defaultSessionPreferences();
  if (!isRecord(value)) {
    return defaults;
  }
  return {
    separationStrategy: readEnum(
      value.separationStrategy,
      SEPARATION_STRATEGIES,
      defaults.separationStrategy,
    ),
    assignmentMode: readEnum(value.assignmentMode, ASSIGNMENT_MODES, defaults.assignmentMode),
    maxVoiceCountInput:
      typeof value.maxVoiceCountInput === "string"
        ? value.maxVoiceCountInput
        : defaults.maxVoiceCountInput,
    instrument: readEnum(value.instrument, ["chiptune", "piano"] as const, defaults.instrument),
    pitchMarkers: readPitchMarkers(value.pitchMarkers),
    assignmentRules: readAssignmentRules(value.assignmentRules),
    diffTargetId:
      typeof value.diffTargetId === "string" ? value.diffTargetId : defaults.diffTargetId,
    mutedVoiceIds: asStringArray(value.mutedVoiceIds),
    voiceLevels: readVoiceLevels(value.voiceLevels),
    loopRegion: readLoopRegion(value.loopRegion),
    loopEnabled: value.loopEnabled === true,
    extractionWorkspace: readExtractionWorkspace(value.extractionWorkspace),
  };
}

/** Absent before harmonic guidance existed; each part is on unless it was turned off. */
function readGuidance(value: unknown): ScaleGuidance {
  if (!isRecord(value)) return DEFAULT_EXTRACTION_WORKSPACE.guidance;
  return {
    rows: value.rows !== false,
    tonic: value.tonic !== false,
    outside: value.outside !== false,
  };
}

function readExtractionWorkspace(value: unknown): ExtractionWorkspaceSettings {
  const defaults = DEFAULT_EXTRACTION_WORKSPACE;
  if (!isRecord(value)) {
    return defaults;
  }
  return {
    isOpen: value.isOpen === true,
    visibility: isVisibilityMode(value.visibility) ? value.visibility : defaults.visibility,
    activeTrackId: typeof value.activeTrackId === "string" ? value.activeTrackId : null,
    mutedLaneIds: asStringArray(value.mutedLaneIds),
    arrangementHeight: asFiniteNumber(value.arrangementHeight, defaults.arrangementHeight),
    exportUnassigned: value.exportUnassigned !== false,
    guidance: readGuidance(value.guidance),
    harmonyLane: value.harmonyLane === true,
    recording: readRecordingSettings(value.recording),
  };
}

/** Absent before reference recordings existed. */
function readRecordingSettings(value: unknown): RecordingSettings {
  const defaults = DEFAULT_EXTRACTION_WORKSPACE.recording;
  if (!isRecord(value)) return defaults;
  const volumeOf = (volume: unknown) =>
    typeof volume === "number" && volume >= 0 && volume <= 1 ? volume : 1;
  const volumes = isRecord(value.volumes) ? value.volumes : {};
  return {
    monitor: readEnum(value.monitor, ["midi", "both", "recording"] as const, defaults.monitor),
    volumes: { midi: volumeOf(volumes.midi), recording: volumeOf(volumes.recording) },
    waveform: value.waveform !== false,
    waveformHeight: clampWaveformHeight(
      asFiniteNumber(value.waveformHeight, defaults.waveformHeight),
    ),
  };
}

/** Levels outside 0..1 are dropped rather than clamped: they are corrupt, not stale. */
function readVoiceLevels(value: unknown): Record<string, number> {
  if (!isRecord(value)) {
    return {};
  }
  const levels: Record<string, number> = {};
  for (const [voiceId, level] of Object.entries(value)) {
    if (typeof level === "number" && Number.isFinite(level) && level >= 0 && level <= 1) {
      levels[voiceId] = level;
    }
  }
  return levels;
}

function readLoopRegion(value: unknown): LoopRegion | null {
  if (!isRecord(value)) {
    return null;
  }
  const startTick = asFiniteNumber(value.startTick, -1);
  const endTick = asFiniteNumber(value.endTick, -1);
  return startTick >= 0 && endTick > startTick ? { startTick, endTick } : null;
}

/**
 * Only the fields the editor genuinely depends on are checked; a project that
 * fails this is unusable rather than merely lossy.
 */
function readFullProject(value: unknown): MidiProject | null {
  return isRecord(value) && Array.isArray(value.notes) && Array.isArray(value.voices)
    ? (value as unknown as MidiProject)
    : null;
}

/**
 * Resolves the project table, applying deltas against their base.
 *
 * Format 1 wrote each entry as a bare `MidiProject`; format 2 tags every entry
 * as `full` or `derived`. Entries are distinguished by shape rather than by the
 * file's version, since a `MidiProject` has no `kind` field -- that keeps a v1
 * file readable without threading the version down here.
 *
 * Resolution is memoized and guards against a `from` cycle, so a hand-edited
 * file cannot send the reader into infinite recursion; an unresolvable entry
 * simply yields no project, which callers already handle.
 */
function readProjects(value: unknown): Record<string, MidiProject> {
  if (!isRecord(value)) {
    return {};
  }

  const resolved: Record<string, MidiProject> = {};
  const resolving = new Set<string>();

  const resolve = (ref: string): MidiProject | null => {
    if (ref in resolved) {
      return resolved[ref];
    }
    const entry = value[ref];
    if (!isRecord(entry) || resolving.has(ref)) {
      return null;
    }

    resolving.add(ref);
    try {
      if (entry.kind === "derived") {
        const delta = entry as unknown as DerivedProjectEntry;
        const base = typeof delta.from === "string" ? resolve(delta.from) : null;
        const project = base ? applyProjectDelta(base, delta) : null;
        if (project) {
          resolved[ref] = project;
        }
        return project;
      }

      // `{ kind: "full", project }` in format 2, or a bare project in format 1.
      const project = readFullProject(entry.kind === "full" ? entry.project : entry);
      if (project) {
        resolved[ref] = project;
      }
      return project;
    } finally {
      resolving.delete(ref);
    }
  };

  for (const ref of Object.keys(value)) {
    resolve(ref);
  }
  return resolved;
}

/** Parses and validates a `.cvsproj` payload without ever throwing. */
export function decodeSessionFile(contents: string): SessionLoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    return failure("MALFORMED_SESSION", "This file is not valid JSON and cannot be opened.");
  }

  if (!isRecord(parsed) || parsed.kind !== SESSION_FILE_KIND) {
    return failure(
      "NOT_A_SESSION_FILE",
      "This file is not a Chiptune Voice Separator session. Use Import MIDI to open a .mid file.",
    );
  }

  const formatVersion = asFiniteNumber(parsed.formatVersion, 0);
  if (formatVersion > SESSION_FORMAT_VERSION) {
    return failure(
      "UNSUPPORTED_FORMAT_VERSION",
      `This session was saved by a newer version of the app (format ${formatVersion}; this build reads up to ${SESSION_FORMAT_VERSION}).`,
    );
  }
  // A file carrying the right `kind` but no usable version is truncated or
  // hand-mangled, not merely old -- there has never been a version below 1.
  if (formatVersion < 1) {
    return failure(
      "MALFORMED_SESSION",
      "This session file is missing its format version and cannot be read.",
    );
  }

  const projects = readProjects(parsed.projects);
  const branchA = readBranch(parsed.branchA, "A", projects);
  if (!branchA.present.project) {
    return failure("EMPTY_SESSION", "This session has no imported MIDI project to restore.");
  }

  // A side B whose document failed to resolve a project is dropped rather than
  // restored half-formed: the comparison workspace requires two real branches.
  const branchBSource = parsed.branchB;
  const branchB =
    branchBSource === null || branchBSource === undefined
      ? null
      : readBranch(branchBSource, "B", projects);
  const restoredB = branchB?.present.project ? branchB : null;

  const snapshots = Array.isArray(parsed.snapshots)
    ? parsed.snapshots.map((snapshot, index) => readSnapshot(snapshot, index, projects))
    : [];

  const state: SessionState = {
    branchA,
    branchB: restoredB,
    activeSide: restoredB ? readEnum(parsed.activeSide, ["A", "B"] as const, "A") : "A",
    snapshots,
    preferences: readPreferences(parsed.preferences),
    referenceAudio: readReferenceLink(parsed.referenceAudio),
  };

  return {
    ok: true,
    session: {
      ...state,
      savedAt: asFiniteNumber(parsed.savedAt, 0),
      summary: summarizeSession(state),
    },
  };
}
