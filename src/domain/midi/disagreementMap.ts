import type { MidiNote } from "./midiProject";
import { correspondVoices, type VoiceCorrespondence } from "./voiceCorrespondence";

/**
 * The disagreement map: run the separator under a second configuration and
 * report only the notes the two runs assign differently.
 *
 * Why this beats `assignmentConfidence` as a work queue: confidence is the
 * algorithm's *self-report* under one scoring function, so a systematically
 * wrong weighting is confidently wrong. Disagreement is an **independent**
 * signal — it is query-by-committee from active learning, or a second
 * radiologist reading the same scan. The two are complementary, and the
 * ~5% of notes where two strategies part company is a far better-targeted
 * morning's work than the flagged list.
 *
 * The whole difficulty is that voice ids are not comparable across runs: a
 * re-run allocates fresh ids, so "voice-1 here is voice-3 there" is the
 * normal case and a raw id comparison would report every note as changed.
 * `voiceCorrespondence` solves exactly this by matching voices on shared
 * note overlap, and this module is mostly the careful application of it.
 */

export interface DisagreementSide {
  readonly voiceIds: readonly string[];
  /** noteId -> voiceId. */
  readonly assignments: ReadonlyMap<string, string>;
}

export interface Disagreement {
  readonly noteId: string;
  readonly startTick: number;
  readonly pitch: number;
  /** The voice this note is in now. */
  readonly currentVoiceId: string;
  /** The voice the alternative run put it in, in *that run's* id space. */
  readonly alternativeVoiceId: string;
  /**
   * The current-side voice the alternative's choice corresponds to — what
   * "use the alternative" would assign this note to. `null` when the
   * alternative invented a voice with no counterpart on this side, in which
   * case the proposal cannot be expressed as an existing voice and the
   * caller must offer something else (or nothing) rather than guess.
   */
  readonly suggestedVoiceId: string | null;
}

export interface DisagreementMap {
  /** Ordered by musical time, so stepping through them walks the piece. */
  readonly disagreements: readonly Disagreement[];
  /** Notes both runs were free to place, i.e. the denominator worth quoting. */
  readonly comparedNoteCount: number;
  readonly agreedNoteCount: number;
  /** Locked notes, plus any note missing from one side. Never in question. */
  readonly skippedNoteCount: number;
  readonly correspondence: VoiceCorrespondence;
}

export interface DisagreementOptions {
  /**
   * Notes pinned by the user. Both runs receive these as constraints, so
   * they agree by construction; counting them as agreement would inflate
   * the score with work the algorithm never did.
   */
  readonly lockedNoteIds?: ReadonlySet<string>;
}

export function buildDisagreementMap(
  notes: readonly MidiNote[],
  current: DisagreementSide,
  alternative: DisagreementSide,
  options: DisagreementOptions = {},
): DisagreementMap {
  const correspondence = correspondVoices(current, alternative);
  const currentToAlternative = new Map(
    correspondence.matched.map((pair) => [pair.aVoiceId, pair.bVoiceId]),
  );
  const alternativeToCurrent = new Map(
    correspondence.matched.map((pair) => [pair.bVoiceId, pair.aVoiceId]),
  );
  const locked = options.lockedNoteIds ?? new Set<string>();

  const disagreements: Disagreement[] = [];
  let agreedNoteCount = 0;
  let skippedNoteCount = 0;

  const ordered = [...notes].sort(
    (left, right) => left.startTick - right.startTick || left.pitch - right.pitch,
  );

  for (const note of ordered) {
    const currentVoiceId = current.assignments.get(note.id);
    const alternativeVoiceId = alternative.assignments.get(note.id);
    if (currentVoiceId === undefined || alternativeVoiceId === undefined || locked.has(note.id)) {
      skippedNoteCount += 1;
      continue;
    }

    // Agreement is "the alternative put it in the voice that corresponds to
    // the one it is in now" — not "the ids match", which they never do
    // across a re-run.
    if (currentToAlternative.get(currentVoiceId) === alternativeVoiceId) {
      agreedNoteCount += 1;
      continue;
    }

    disagreements.push({
      noteId: note.id,
      startTick: note.startTick,
      pitch: note.pitch,
      currentVoiceId,
      alternativeVoiceId,
      suggestedVoiceId: alternativeToCurrent.get(alternativeVoiceId) ?? null,
    });
  }

  return {
    disagreements,
    comparedNoteCount: agreedNoteCount + disagreements.length,
    agreedNoteCount,
    skippedNoteCount,
    correspondence,
  };
}

export function disagreementNoteIds(map: DisagreementMap): Set<string> {
  return new Set(map.disagreements.map((entry) => entry.noteId));
}

/**
 * The next disagreement after `fromNoteId` in `direction`, wrapping around.
 * Mirrors the flagged-note and overlap steppers so all three review loops
 * behave the same way. Returns `null` only when there is nothing to step to.
 */
export function findNextDisagreement(
  map: DisagreementMap,
  fromNoteId: string | null,
  direction: 1 | -1 = 1,
): Disagreement | null {
  const entries = map.disagreements;
  if (entries.length === 0) {
    return null;
  }
  const index = fromNoteId === null ? -1 : entries.findIndex((e) => e.noteId === fromNoteId);
  if (index === -1) {
    return direction === 1 ? entries[0] : entries[entries.length - 1];
  }
  const next = (index + direction + entries.length) % entries.length;
  return entries[next];
}

/** The share of freely-assigned notes the two runs place identically. */
export function agreementRatio(map: DisagreementMap): number {
  return map.comparedNoteCount === 0 ? 1 : map.agreedNoteCount / map.comparedNoteCount;
}

export function formatDisagreementSummary(map: DisagreementMap): string {
  if (map.comparedNoteCount === 0) {
    return "Nothing to compare — every note is locked.";
  }
  const count = map.disagreements.length;
  if (count === 0) {
    return `Both runs agree on all ${map.comparedNoteCount} unlocked notes.`;
  }
  const percent = Math.round((1 - agreementRatio(map)) * 100);
  return `${count} of ${map.comparedNoteCount} unlocked notes disagree (${percent}%).`;
}
