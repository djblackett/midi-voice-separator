/**
 * Carries the per-voice mix (mute set + levels) from the side it was authored
 * on to the side actually being monitored.
 *
 * Voice ids are side-local, so the frozen fork correspondence is the only safe
 * lookup. `mapVoiceIdAcrossSides` (used by solo) consults only 1:1 `matched`
 * pairs, which is right for "solo exactly this voice" but loses material for a
 * mix: B is often forked from an older snapshot, so its correspondence
 * genuinely contains splits and merges, and a mute that consulted only
 * `matched` would silently fail to apply.
 *
 * Two rules make the carry safe rather than merely complete:
 *
 * - A split (one source voice, several target voices) applies to all of them.
 *   The user silenced that musical line; it is still that line on the other
 *   side, just distributed differently.
 * - A merge (several source voices feeding one target voice) applies only when
 *   *every* contributor agrees. Muting one contributor must not silence a
 *   target that also carries material the user left audible -- over-muting is
 *   a worse failure than under-muting, because it hides notes the user is
 *   trying to judge.
 *
 * Whatever cannot be carried is reported, so the UI can say so instead of
 * letting the two sides diverge silently.
 */
import type { BranchId } from "./editorBranch";
import type { VoiceCorrespondence } from "../../domain/midi/voiceCorrespondence";
import { DEFAULT_VOICE_LEVEL } from "../../features/playback/scheduledNotes";

/**
 * Solo is deliberately absent. It is an exclusive "hear exactly this one
 * voice" gesture, so the caller resolves it through the strict 1:1 `matched`
 * lookup (`mapVoiceIdAcrossSides`) and falls back to no-solo when there is no
 * exact counterpart. Following a split here would solo a target voice that
 * also carries material the user did not ask to hear -- the same
 * over-application the merge rule below exists to prevent.
 */
export interface AuthoredVoiceMix {
  readonly mutedVoiceIds: ReadonlySet<string>;
  readonly levelByVoiceId: ReadonlyMap<string, number>;
}

export interface ProjectedVoiceMix {
  readonly mutedVoiceIds: ReadonlySet<string>;
  readonly levelByVoiceId: ReadonlyMap<string, number>;
  /**
   * Authored voice ids whose mute or level could not be carried across --
   * either no counterpart exists, or the counterpart is shared with a voice
   * the user left at a different setting.
   */
  readonly unmappedVoiceIds: readonly string[];
}

/**
 * Every voice on `toSide` that carries material from `voiceId` on `fromSide`.
 * Empty when the voice has no counterpart at all.
 */
export function correspondingVoiceIds(
  voiceId: string,
  fromSide: BranchId,
  toSide: BranchId,
  correspondence: VoiceCorrespondence | null,
): readonly string[] {
  if (fromSide === toSide) {
    return [voiceId];
  }
  if (!correspondence) {
    return [];
  }
  const targets = new Set<string>();
  for (const pair of correspondence.matched) {
    if (fromSide === "A" ? pair.aVoiceId === voiceId : pair.bVoiceId === voiceId) {
      targets.add(fromSide === "A" ? pair.bVoiceId : pair.aVoiceId);
    }
  }
  for (const split of correspondence.splits) {
    // A split is authored A-side: one A voice became several B voices.
    if (fromSide === "A") {
      if (split.aVoiceId === voiceId) {
        for (const bVoiceId of split.bVoiceIds) {
          targets.add(bVoiceId);
        }
      }
    } else if (split.bVoiceIds.includes(voiceId)) {
      targets.add(split.aVoiceId);
    }
  }
  for (const merge of correspondence.merges) {
    // A merge is authored B-side: several A voices became one B voice.
    if (fromSide === "A") {
      if (merge.aVoiceIds.includes(voiceId)) {
        targets.add(merge.bVoiceId);
      }
    } else if (merge.bVoiceId === voiceId) {
      for (const aVoiceId of merge.aVoiceIds) {
        targets.add(aVoiceId);
      }
    }
  }
  return [...targets];
}

/** Every `fromSide` voice that feeds `targetVoiceId` on `toSide`. */
function contributorsTo(
  targetVoiceId: string,
  fromSide: BranchId,
  toSide: BranchId,
  correspondence: VoiceCorrespondence | null,
  candidateVoiceIds: Iterable<string>,
): readonly string[] {
  const contributors: string[] = [];
  for (const candidate of candidateVoiceIds) {
    if (
      correspondingVoiceIds(candidate, fromSide, toSide, correspondence).includes(targetVoiceId)
    ) {
      contributors.push(candidate);
    }
  }
  return contributors;
}

export function projectVoiceMixAcrossSides(
  authored: AuthoredVoiceMix,
  fromSide: BranchId,
  toSide: BranchId,
  correspondence: VoiceCorrespondence | null,
  /**
   * Every voice on the authoring side. Needed to tell "this target is shared
   * with a voice the user left alone" from "this target is exclusively mine".
   */
  authoringSideVoiceIds: readonly string[] = [],
): ProjectedVoiceMix {
  if (fromSide === toSide) {
    return {
      mutedVoiceIds: authored.mutedVoiceIds,
      levelByVoiceId: authored.levelByVoiceId,
      unmappedVoiceIds: [],
    };
  }

  const unmapped = new Set<string>();
  const candidates = authoringSideVoiceIds.length > 0 ? authoringSideVoiceIds : [];

  const mutedVoiceIds = new Set<string>();
  for (const voiceId of authored.mutedVoiceIds) {
    const targets = correspondingVoiceIds(voiceId, fromSide, toSide, correspondence);
    if (targets.length === 0) {
      unmapped.add(voiceId);
      continue;
    }
    for (const target of targets) {
      const contributors = contributorsTo(target, fromSide, toSide, correspondence, candidates);
      const shared = contributors.filter((candidate) => !authored.mutedVoiceIds.has(candidate));
      if (shared.length > 0) {
        // Muting this target would also silence material the user left audible.
        unmapped.add(voiceId);
        continue;
      }
      mutedVoiceIds.add(target);
    }
  }

  const levelByVoiceId = new Map<string, number>();
  for (const [voiceId, level] of authored.levelByVoiceId) {
    const targets = correspondingVoiceIds(voiceId, fromSide, toSide, correspondence);
    if (targets.length === 0) {
      unmapped.add(voiceId);
      continue;
    }
    for (const target of targets) {
      const contributors = contributorsTo(target, fromSide, toSide, correspondence, candidates);
      const disagreeing = contributors.filter(
        (candidate) => (authored.levelByVoiceId.get(candidate) ?? DEFAULT_VOICE_LEVEL) !== level,
      );
      if (disagreeing.length > 0) {
        unmapped.add(voiceId);
        continue;
      }
      levelByVoiceId.set(target, level);
    }
  }

  return { mutedVoiceIds, levelByVoiceId, unmappedVoiceIds: [...unmapped] };
}
