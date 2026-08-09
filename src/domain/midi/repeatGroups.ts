import type { Bar } from "./barGrid";
import type { MidiNote } from "./midiProject";

/**
 * Repeat groups: bars whose note content is literally identical, so a
 * correction made in one has a home in every other.
 *
 * Chiptune is loop-based, which makes this the largest labour multiplier
 * available on a real file: it turns "correct 3,000 notes" into "correct
 * 400 notes and confirm seven propagations".
 *
 * The content hash deliberately excludes `voiceId`. Voice assignment is
 * precisely what differs between two copies of the same figure — including
 * it would mean two bars stopped being a repeat the moment you corrected
 * one of them, which is exactly backwards.
 */

/** A note's identity within its bar, independent of where the bar sits. */
interface BarLocalNote {
  readonly noteId: string;
  readonly offsetTick: number;
  readonly pitch: number;
  readonly durationTicks: number;
  readonly channel: number;
}

export interface RepeatGroup {
  readonly id: string;
  /** Ascending. Always length >= 2 — a bar occurring once is not a repeat. */
  readonly barIndices: readonly number[];
  /**
   * Note ids per bar in canonical order. Because equal hashes mean equal
   * canonical tuple lists, index `i` refers to the same musical note in
   * every bar of the group — that positional correspondence is what makes
   * propagation exact rather than a nearest-match guess.
   */
  readonly noteIdsByBar: readonly (readonly string[])[];
  readonly notesPerBar: number;
  readonly startTick: number;
}

function canonicalNotes(notes: readonly MidiNote[], bar: Bar): BarLocalNote[] {
  return notes
    .filter((note) => note.startTick >= bar.startTick && note.startTick < bar.endTick)
    .map((note) => ({
      noteId: note.id,
      offsetTick: note.startTick - bar.startTick,
      pitch: note.pitch,
      durationTicks: note.endTick - note.startTick,
      channel: note.channel,
    }))
    .sort(
      (left, right) =>
        left.offsetTick - right.offsetTick ||
        left.pitch - right.pitch ||
        left.channel - right.channel ||
        left.durationTicks - right.durationTicks ||
        left.noteId.localeCompare(right.noteId),
    );
}

function contentHash(local: readonly BarLocalNote[]): string {
  return local
    .map((note) => `${note.offsetTick}:${note.pitch}:${note.durationTicks}:${note.channel}`)
    .join("|");
}

export interface RepeatGroupOptions {
  /**
   * Bars with fewer notes than this never form a group. A bar holding one
   * sustained pad note matches every other such bar, which is true and
   * useless — it would offer to propagate across unrelated sections.
   */
  readonly minNotesPerBar?: number;
}

/**
 * Every group of two or more bars with identical content, ordered by first
 * occurrence. Bars are assigned to at most one group.
 */
export function detectRepeatGroups(
  notes: readonly MidiNote[],
  bars: readonly Bar[],
  options: RepeatGroupOptions = {},
): RepeatGroup[] {
  const minNotesPerBar = options.minNotesPerBar ?? 2;
  const byHash = new Map<string, { barIndices: number[]; noteIdsByBar: string[][] }>();

  for (const bar of bars) {
    const local = canonicalNotes(notes, bar);
    if (local.length < minNotesPerBar) {
      continue;
    }
    const hash = contentHash(local);
    const bucket = byHash.get(hash) ?? { barIndices: [], noteIdsByBar: [] };
    bucket.barIndices.push(bar.index);
    bucket.noteIdsByBar.push(local.map((note) => note.noteId));
    byHash.set(hash, bucket);
  }

  const groups: RepeatGroup[] = [];
  for (const [hash, bucket] of byHash) {
    if (bucket.barIndices.length < 2) {
      continue;
    }
    groups.push({
      id: `repeat-${bucket.barIndices[0]}-${hash.length}`,
      barIndices: bucket.barIndices,
      noteIdsByBar: bucket.noteIdsByBar,
      notesPerBar: bucket.noteIdsByBar[0].length,
      startTick: bars[bucket.barIndices[0]].startTick,
    });
  }

  return groups.sort((left, right) => left.barIndices[0] - right.barIndices[0]);
}

export interface RepeatSite {
  readonly group: RepeatGroup;
  /** Position within `group.barIndices`, not the bar index itself. */
  readonly barPosition: number;
  /** Position within the bar's canonical note order. */
  readonly noteIndex: number;
}

export function buildRepeatSiteIndex(groups: readonly RepeatGroup[]): Map<string, RepeatSite> {
  const index = new Map<string, RepeatSite>();
  for (const group of groups) {
    group.noteIdsByBar.forEach((noteIds, barPosition) => {
      noteIds.forEach((noteId, noteIndex) => {
        index.set(noteId, { group, barPosition, noteIndex });
      });
    });
  }
  return index;
}

export interface PropagationTarget {
  readonly noteId: string;
  readonly voiceId: string;
  readonly barIndex: number;
}

export interface RepeatPropagation {
  readonly targets: readonly PropagationTarget[];
  /** Distinct source notes that had at least one counterpart. */
  readonly sourceNoteCount: number;
  /** Distinct other bars the propagation would touch. */
  readonly siteCount: number;
  /**
   * Counterparts left alone because the user had already corrected them.
   * Propagation must never overwrite an explicit manual decision — that
   * would make a bulk action destroy considered work.
   */
  readonly skippedLockedCount: number;
}

export interface PropagationInput {
  readonly sourceNoteIds: readonly string[];
  /** noteId -> voiceId, the assignment to copy outward. */
  readonly assignments: ReadonlyMap<string, string>;
  readonly siteIndex: ReadonlyMap<string, RepeatSite>;
  readonly lockedNoteIds?: ReadonlySet<string>;
}

/**
 * The counterparts of `sourceNoteIds` in every other bar of their repeat
 * groups, each carrying the voice its source now has.
 *
 * Counterparts already in the right voice are still included: assigning
 * records a manual override, which locks the note, and "apply my correction
 * everywhere this repeats" plainly means the other copies should be pinned
 * too rather than left for a future re-run to undo.
 */
export function buildRepeatPropagation(input: PropagationInput): RepeatPropagation {
  const locked = input.lockedNoteIds ?? new Set<string>();
  const targets = new Map<string, PropagationTarget>();
  const touchedBars = new Set<number>();
  const contributingSources = new Set<string>();
  let skippedLockedCount = 0;

  for (const sourceNoteId of input.sourceNoteIds) {
    const site = input.siteIndex.get(sourceNoteId);
    const voiceId = input.assignments.get(sourceNoteId);
    if (!site || voiceId === undefined) {
      continue;
    }

    site.group.noteIdsByBar.forEach((noteIds, barPosition) => {
      if (barPosition === site.barPosition) {
        return;
      }
      const counterpartId = noteIds[site.noteIndex];
      if (counterpartId === undefined || input.sourceNoteIds.includes(counterpartId)) {
        return;
      }
      if (locked.has(counterpartId)) {
        skippedLockedCount += 1;
        return;
      }
      const barIndex = site.group.barIndices[barPosition];
      targets.set(counterpartId, { noteId: counterpartId, voiceId, barIndex });
      touchedBars.add(barIndex);
      contributingSources.add(sourceNoteId);
    });
  }

  return {
    targets: [...targets.values()],
    sourceNoteCount: contributingSources.size,
    siteCount: touchedBars.size,
    skippedLockedCount,
  };
}

/** Groups the targets by voice, since assignment is a per-voice bulk call. */
export function propagationByVoice(
  propagation: RepeatPropagation,
): Array<{ voiceId: string; noteIds: string[] }> {
  const byVoice = new Map<string, string[]>();
  for (const target of propagation.targets) {
    const noteIds = byVoice.get(target.voiceId) ?? [];
    noteIds.push(target.noteId);
    byVoice.set(target.voiceId, noteIds);
  }
  return [...byVoice.entries()].map(([voiceId, noteIds]) => ({ voiceId, noteIds }));
}

export function formatRepeatPropagationOffer(propagation: RepeatPropagation): string {
  if (propagation.targets.length === 0) {
    return "The selection has no counterparts in a repeated bar.";
  }
  const notes = `${propagation.targets.length} note${propagation.targets.length === 1 ? "" : "s"}`;
  const sites = `${propagation.siteCount} other bar${propagation.siteCount === 1 ? "" : "s"}`;
  const skipped =
    propagation.skippedLockedCount > 0
      ? `, ${propagation.skippedLockedCount} already-corrected left alone`
      : "";
  return `Apply to ${notes} across ${sites}${skipped}`;
}

export function formatRepeatStructureSummary(
  groups: readonly RepeatGroup[],
  barCount: number,
): string {
  if (groups.length === 0) {
    return "No repeated bars detected.";
  }
  const coveredBars = groups.reduce((total, group) => total + group.barIndices.length, 0);
  return `${groups.length} repeated figure${groups.length === 1 ? "" : "s"} covering ${coveredBars} of ${barCount} bars.`;
}
