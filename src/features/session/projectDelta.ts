import type {
  AssignmentReason,
  MidiNote,
  MidiProject,
  MidiVoice,
  SeparationSummary,
  StrategySuggestion,
} from "../../domain/midi/midiProject";

/**
 * Delta encoding for the session file's project table.
 *
 * A "Re-run separation" replaces the project wholesale, so every re-run
 * snapshot would otherwise embed its own full note list. Those lists are almost
 * entirely identical: a re-run reassigns notes, it never changes their pitch,
 * timing, channel, or identity. Only three per-note fields move -- `voiceId`,
 * `assignmentConfidence`, `assignmentReason` -- plus the voice list and summary
 * that describe the new grouping.
 *
 * A derived entry therefore stores those three fields columnar (parallel arrays
 * aligned to the base project's note order, with the repeated voice ids and
 * reason codes dictionary-coded) and nothing else. On an 8k-note project that
 * turns a ~1.8 MB embedded copy into roughly 100 KB.
 *
 * The encoding is strictly opportunistic and strictly lossless: a project is
 * only stored as a delta when it matches its base on *every* field the delta
 * does not carry, checked field by field rather than assumed from provenance.
 * Anything else falls back to a full copy, so correctness never depends on the
 * re-run pipeline continuing to behave the way it does today.
 */

/** Per-note fields a delta is allowed to carry. Everything else must match. */
const PATCHED_NOTE_FIELDS = ["voiceId", "assignmentConfidence", "assignmentReason"] as const;

export interface FullProjectEntry {
  readonly kind: "full";
  readonly project: MidiProject;
}

export interface DerivedProjectEntry {
  readonly kind: "derived";
  /** Ref of the entry this delta applies to. */
  readonly from: string;
  /** Distinct voice ids, referenced by index from `voiceIds`. */
  readonly voiceIdTable: readonly string[];
  /** One `voiceIdTable` index per note, in the base project's note order. */
  readonly voiceIds: readonly number[];
  /** One confidence per note, in the base project's note order. */
  readonly confidences: readonly number[];
  /** Distinct reason codes, referenced by index from `reasons`. */
  readonly reasonTable: readonly AssignmentReason[];
  /** One `reasonTable` index per note, in the base project's note order. */
  readonly reasons: readonly number[];
  /** Replaced wholesale: a re-run allocates a fresh set of voices. */
  readonly voices: readonly MidiVoice[];
  readonly separationSummary: SeparationSummary;
  readonly strategySuggestion: StrategySuggestion;
}

export type SerializedProjectEntry = FullProjectEntry | DerivedProjectEntry;

function sameUnpatchedNoteFields(base: MidiNote, target: MidiNote): boolean {
  return (
    base.id === target.id &&
    base.sourceTrackIndex === target.sourceTrackIndex &&
    base.channel === target.channel &&
    base.pitch === target.pitch &&
    base.velocity === target.velocity &&
    base.startTick === target.startTick &&
    base.endTick === target.endTick &&
    base.durationTicks === target.durationTicks
  );
}

/**
 * Timeline metadata a delta does not carry. Compared structurally rather than
 * by identity, since a re-run returns freshly deserialized arrays.
 */
function sameTimeline(base: MidiProject, target: MidiProject): boolean {
  return (
    base.fileName === target.fileName &&
    base.format === target.format &&
    base.ppq === target.ppq &&
    base.durationTicks === target.durationTicks &&
    base.trackCount === target.trackCount &&
    JSON.stringify(base.tempoChanges) === JSON.stringify(target.tempoChanges) &&
    JSON.stringify(base.timeSignatures) === JSON.stringify(target.timeSignatures) &&
    JSON.stringify(base.warnings) === JSON.stringify(target.warnings) &&
    JSON.stringify(base.controlTracks) === JSON.stringify(target.controlTracks) &&
    JSON.stringify(base.keySignatures) === JSON.stringify(target.keySignatures)
  );
}

/** Dictionary-codes a column, returning the table and the per-note indices. */
function encodeColumn<T>(values: readonly T[]): { table: T[]; indices: number[] } {
  const table: T[] = [];
  const seen = new Map<T, number>();
  const indices = values.map((value) => {
    const existing = seen.get(value);
    if (existing !== undefined) {
      return existing;
    }
    const index = table.length;
    table.push(value);
    seen.set(value, index);
    return index;
  });
  return { table, indices };
}

/**
 * Expresses `target` as a delta against `base`, or returns `null` when it
 * cannot be expressed losslessly and the caller must store a full copy.
 */
export function deriveProject(
  base: MidiProject,
  target: MidiProject,
  baseRef: string,
): DerivedProjectEntry | null {
  if (base.notes.length !== target.notes.length || !sameTimeline(base, target)) {
    return null;
  }

  for (let index = 0; index < base.notes.length; index += 1) {
    if (!sameUnpatchedNoteFields(base.notes[index], target.notes[index])) {
      return null;
    }
  }

  const voiceIds = encodeColumn(target.notes.map((note) => note.voiceId));
  const reasons = encodeColumn(target.notes.map((note) => note.assignmentReason));

  return {
    kind: "derived",
    from: baseRef,
    voiceIdTable: voiceIds.table,
    voiceIds: voiceIds.indices,
    confidences: target.notes.map((note) => note.assignmentConfidence),
    reasonTable: reasons.table,
    reasons: reasons.indices,
    voices: target.voices,
    separationSummary: target.separationSummary,
    strategySuggestion: target.strategySuggestion,
  };
}

/**
 * A delta read back from disk is untrusted, so reason codes are checked against
 * the real set rather than merely being strings -- a hand-edited file must not
 * be able to inject an unknown code into live note data, where it would reach
 * the renderer and the export path.
 */
const ASSIGNMENT_REASONS: readonly AssignmentReason[] = [
  "IMPORTED",
  "CHANNEL_CONTINUITY",
  "CLOSEST_PITCH",
  "NEW_VOICE_NO_FIT",
  "USER_LOCKED",
  "VOICE_CAP_REACHED",
  "PERCUSSION",
];

function isAssignmentReason(value: unknown): value is AssignmentReason {
  return typeof value === "string" && (ASSIGNMENT_REASONS as readonly string[]).includes(value);
}

function isIndexArray(value: unknown, length: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every((entry) => Number.isInteger(entry) && entry >= 0)
  );
}

/**
 * Rebuilds a project from a delta. Returns `null` if the delta is inconsistent
 * with its base in any way -- a malformed delta must never be interpreted into
 * plausible-looking but wrong note data, so it is rejected outright and the
 * caller treats the project as unresolvable.
 */
export function applyProjectDelta(
  base: MidiProject,
  entry: DerivedProjectEntry,
): MidiProject | null {
  const noteCount = base.notes.length;
  if (
    !isIndexArray(entry.voiceIds, noteCount) ||
    !isIndexArray(entry.reasons, noteCount) ||
    !Array.isArray(entry.confidences) ||
    entry.confidences.length !== noteCount ||
    !Array.isArray(entry.voiceIdTable) ||
    !Array.isArray(entry.reasonTable) ||
    !Array.isArray(entry.voices)
  ) {
    return null;
  }

  const notes: MidiNote[] = [];
  for (let index = 0; index < noteCount; index += 1) {
    const voiceId = entry.voiceIdTable[entry.voiceIds[index]];
    const assignmentReason = entry.reasonTable[entry.reasons[index]];
    const assignmentConfidence = entry.confidences[index];
    if (
      typeof voiceId !== "string" ||
      voiceId.length === 0 ||
      !isAssignmentReason(assignmentReason) ||
      typeof assignmentConfidence !== "number" ||
      !Number.isFinite(assignmentConfidence)
    ) {
      return null;
    }
    notes.push({ ...base.notes[index], voiceId, assignmentConfidence, assignmentReason });
  }

  return {
    ...base,
    notes,
    voices: entry.voices as MidiVoice[],
    separationSummary: entry.separationSummary,
    strategySuggestion: entry.strategySuggestion,
  };
}

/** Names the fields a delta carries, for the format documentation and tests. */
export const DELTA_PATCHED_NOTE_FIELDS: readonly string[] = PATCHED_NOTE_FIELDS;
