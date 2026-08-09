import type { MidiNote, MidiProject } from "./midiProject";

/**
 * Why a note might belong to a voice — the observable musical evidence,
 * for the voice it is in and for every voice it could move to.
 *
 * **This is not the separator's own arithmetic.** The Rust heuristic scores
 * candidates with weighted terms that never cross the IPC boundary; only a
 * reason code and a confidence number do. What this module computes is the
 * same five *features* that scoring is built from, reported as plain facts
 * with no weighting applied:
 *
 * | Feature            | Rust cost term                              |
 * | ------------------ | ------------------------------------------- |
 * | `pitchDistance`    | `pitch_distance`                            |
 * | `registerDistance` | `register_distance * register_drift_weight` |
 * | `gapTicks`         | `normalized_gap * gap_weight`                |
 * | `channelMatches`   | `- channel_bonus`                           |
 * | `crossingCount`    | `crossing_count * crossing_weight`          |
 *
 * Sharing the feature set means the evidence is about the right things,
 * and reporting it unweighted means it cannot misstate a decision the
 * backend actually made. Presenting these as the algorithm's scores would
 * be a lie; presenting them as evidence a musician can check is not.
 *
 * Mirrors `voice_assignment.rs`'s constants so the numbers line up with
 * what the backend was looking at.
 */

/** `REGISTER_ESTABLISHED_NOTE_COUNT` in `voice_assignment.rs`. */
export const REGISTER_ESTABLISHED_NOTE_COUNT = 2;

export interface VoiceEvidence {
  readonly voiceId: string;
  readonly isCurrent: boolean;
  /** The voice's most recent note starting before the subject. */
  readonly previousNoteId: string | null;
  /** Semitones from that note. `null` when the voice has nothing earlier. */
  readonly pitchDistance: number | null;
  /** Ticks of silence since that note. Negative means they overlap. */
  readonly gapTicks: number | null;
  readonly channelMatches: boolean | null;
  /**
   * Semitones the subject falls outside the voice's established range.
   * Zero when inside it, or when the voice is too new to have one.
   */
  readonly registerDistance: number;
  /** Voices sounding at the subject's start that this move would leap over. */
  readonly crossingCount: number;
  /**
   * The voice is still sounding when the subject starts. A monophonic
   * chiptune voice cannot play both, so this is a hard objection rather
   * than a cost — the UI disables the move.
   */
  readonly wouldOverlap: boolean;
}

function lastNoteBefore(
  notes: readonly MidiNote[],
  voiceId: string,
  subject: MidiNote,
): MidiNote | null {
  let best: MidiNote | null = null;
  for (const note of notes) {
    if (note.voiceId !== voiceId || note.id === subject.id) {
      continue;
    }
    if (note.startTick > subject.startTick) {
      continue;
    }
    // A tie on start tick is broken by the later end, matching the
    // backend's "the voice's most recent state" rather than picking
    // arbitrarily.
    if (
      best === null ||
      note.startTick > best.startTick ||
      (note.startTick === best.startTick && note.endTick > best.endTick)
    ) {
      best = note;
    }
  }
  return best;
}

function voiceRange(
  notes: readonly MidiNote[],
  voiceId: string,
  subject: MidiNote,
): { lowest: number; highest: number; count: number } {
  let lowest = Number.POSITIVE_INFINITY;
  let highest = Number.NEGATIVE_INFINITY;
  let count = 0;
  for (const note of notes) {
    if (note.voiceId !== voiceId || note.id === subject.id || note.startTick > subject.startTick) {
      continue;
    }
    lowest = Math.min(lowest, note.pitch);
    highest = Math.max(highest, note.pitch);
    count += 1;
  }
  return { lowest, highest, count };
}

/** Voices whose last note is still sounding when the subject starts. */
function soundingPitches(
  notes: readonly MidiNote[],
  voiceIds: readonly string[],
  subject: MidiNote,
): number[] {
  const pitches: number[] = [];
  for (const voiceId of voiceIds) {
    const previous = lastNoteBefore(notes, voiceId, subject);
    if (previous && previous.endTick > subject.startTick) {
      pitches.push(previous.pitch);
    }
  }
  return pitches;
}

export function buildVoiceEvidence(
  subject: MidiNote,
  project: Pick<MidiProject, "notes" | "voices">,
): VoiceEvidence[] {
  const voiceIds = project.voices.map((voice) => voice.id);
  const sounding = soundingPitches(project.notes, voiceIds, subject);

  return project.voices.map((voice) => {
    const previous = lastNoteBefore(project.notes, voice.id, subject);
    const range = voiceRange(project.notes, voice.id, subject);
    const registerDistance =
      range.count >= REGISTER_ESTABLISHED_NOTE_COUNT
        ? Math.max(0, subject.pitch - range.highest, range.lowest - subject.pitch)
        : 0;

    let crossingCount = 0;
    if (previous) {
      const low = Math.min(previous.pitch, subject.pitch);
      const high = Math.max(previous.pitch, subject.pitch);
      // Strictly between, so the candidate's own pitch never counts.
      crossingCount = sounding.filter((pitch) => pitch > low && pitch < high).length;
    }

    return {
      voiceId: voice.id,
      isCurrent: voice.id === subject.voiceId,
      previousNoteId: previous?.id ?? null,
      pitchDistance: previous ? Math.abs(previous.pitch - subject.pitch) : null,
      gapTicks: previous ? subject.startTick - previous.endTick : null,
      channelMatches: previous ? previous.channel === subject.channel : null,
      registerDistance,
      crossingCount,
      wouldOverlap: previous !== null && previous.endTick > subject.startTick,
    };
  });
}

/**
 * The current voice first, then the alternatives by our own plainly-stated
 * ordering: playable before overlapping, then nearest in pitch, then
 * smallest gap. This ranking is a reading aid of this module's own
 * invention — it is deliberately simple and unweighted, and makes no claim
 * to reproduce the order the separator would have considered them in.
 */
export function rankVoiceEvidence(evidence: readonly VoiceEvidence[]): VoiceEvidence[] {
  return [...evidence].sort((left, right) => {
    if (left.isCurrent !== right.isCurrent) {
      return left.isCurrent ? -1 : 1;
    }
    if (left.wouldOverlap !== right.wouldOverlap) {
      return left.wouldOverlap ? 1 : -1;
    }
    const leftPitch = left.pitchDistance ?? Number.POSITIVE_INFINITY;
    const rightPitch = right.pitchDistance ?? Number.POSITIVE_INFINITY;
    if (leftPitch !== rightPitch) {
      return leftPitch - rightPitch;
    }
    const leftGap = Math.abs(left.gapTicks ?? Number.POSITIVE_INFINITY);
    const rightGap = Math.abs(right.gapTicks ?? Number.POSITIVE_INFINITY);
    if (leftGap !== rightGap) {
      return leftGap - rightGap;
    }
    return left.voiceId.localeCompare(right.voiceId);
  });
}

/** A compact, human phrase for one voice's evidence. */
export function formatVoiceEvidence(evidence: VoiceEvidence, ppq: number): string {
  if (evidence.previousNoteId === null) {
    return "nothing earlier in this voice";
  }

  const parts: string[] = [];
  parts.push(evidence.channelMatches ? "same channel" : "different channel");
  parts.push(
    evidence.pitchDistance === 0
      ? "same pitch as its last note"
      : `${evidence.pitchDistance} semitone${evidence.pitchDistance === 1 ? "" : "s"} from its last note`,
  );

  const gap = evidence.gapTicks ?? 0;
  if (evidence.wouldOverlap) {
    parts.push("still sounding here");
  } else if (gap === 0) {
    parts.push("no gap");
  } else {
    const beats = gap / Math.max(1, ppq);
    parts.push(beats >= 1 ? `${beats.toFixed(1)}-beat gap` : `${gap}-tick gap`);
  }

  if (evidence.registerDistance > 0) {
    parts.push(`${evidence.registerDistance} outside its register`);
  }
  if (evidence.crossingCount > 0) {
    parts.push(
      `would cross ${evidence.crossingCount} sounding voice${evidence.crossingCount === 1 ? "" : "s"}`,
    );
  }
  return parts.join(" · ");
}

const REASON_EXPLANATIONS: Record<string, string> = {
  IMPORTED: "carried in from the file's own track layout",
  CHANNEL_CONTINUITY: "continued the voice already on this channel",
  CLOSEST_PITCH: "was the closest continuation by pitch",
  NEW_VOICE_NO_FIT: "started a new voice — nothing existing could take it",
  USER_LOCKED: "you assigned it, so the separator left it alone",
  VOICE_CAP_REACHED: "was forced into an occupied voice by the voice-count cap",
  PERCUSSION: "is on the percussion channel, isolated before separation",
};

/** Plain-language gloss on a note's `assignmentReason`. */
export function explainAssignmentReason(reason: string): string {
  return REASON_EXPLANATIONS[reason] ?? "was assigned by the separation heuristic";
}
