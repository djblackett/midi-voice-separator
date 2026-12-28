import type { ArpeggioFigure } from "../../domain/midi/arpeggioFigures";
import type { Bar } from "../../domain/midi/barGrid";
import type { MidiNote } from "../../domain/midi/midiProject";
import type { RepeatSite } from "../../domain/midi/repeatGroups";
import { chordToleranceTicks, selectCluster, selectPhrase } from "./smartSelect";

/**
 * The semantic expand/contract ladder — JetBrains' `Ctrl+W` for music.
 *
 * One key grows the selection to the next larger musical object; another
 * steps back down. It replaces a menu of separate "select the chord",
 * "select the phrase", "select the voice" commands with two keys and a
 * mental model, and it is the natural home for every structure the rest of
 * the editor already knows how to find: clusters, arpeggio figures,
 * phrases, bars, repeat groups.
 *
 * Nothing here computes a new kind of object. Each rung calls a selector
 * that exists for its own sake elsewhere, which is what makes the ladder
 * cheap: it is an ordering over capabilities, not a capability.
 */

export type SelectionLevel =
  | "chord"
  | "onsetCluster"
  | "releaseCluster"
  | "arpeggio"
  | "phrase"
  | "bar"
  | "repeatGroup"
  | "voice"
  | "all";

export interface SelectionLadderContext {
  readonly notes: readonly MidiNote[];
  readonly bars: readonly Bar[];
  readonly ppq: number;
  readonly arpeggioByNoteId: ReadonlyMap<string, ArpeggioFigure>;
  readonly repeatSiteIndex: ReadonlyMap<string, RepeatSite>;
  /** The wand's reach, so a ladder phrase and a wand phrase agree. */
  readonly maxPitchJumpSemitones: number;
}

export interface SelectionStep {
  readonly level: SelectionLevel;
  readonly noteIds: string[];
}

/**
 * The note the ladder grows from: the earliest in the current selection.
 * Deterministic rather than "the last one clicked", so repeating a
 * sequence of presses always produces the same sequence of selections.
 */
function anchorOf(notes: readonly MidiNote[], selected: ReadonlySet<string>): MidiNote | null {
  let anchor: MidiNote | null = null;
  for (const note of notes) {
    if (!selected.has(note.id)) {
      continue;
    }
    if (
      anchor === null ||
      note.startTick < anchor.startTick ||
      (note.startTick === anchor.startTick && note.pitch < anchor.pitch)
    ) {
      anchor = note;
    }
  }
  return anchor;
}

function notesInBarOf(anchor: MidiNote, context: SelectionLadderContext): string[] {
  const bar = context.bars.find(
    (candidate) => anchor.startTick >= candidate.startTick && anchor.startTick < candidate.endTick,
  );
  if (!bar) {
    return [];
  }
  return context.notes
    .filter((note) => note.startTick >= bar.startTick && note.startTick < bar.endTick)
    .map((note) => note.id);
}

function candidatesFor(anchor: MidiNote, context: SelectionLadderContext): SelectionStep[] {
  const tolerance = chordToleranceTicks(context.ppq);
  const ids = (notes: readonly MidiNote[]) => notes.map((note) => note.id);
  const figure = context.arpeggioByNoteId.get(anchor.id);
  const site = context.repeatSiteIndex.get(anchor.id);

  // Declared smallest-first, which is also the tie-break order when two
  // rungs happen to select the same number of notes.
  return [
    { level: "chord", noteIds: ids(selectCluster(anchor, context.notes, tolerance, "chord")) },
    { level: "onsetCluster", noteIds: ids(selectCluster(anchor, context.notes, tolerance, "onset")) }, // prettier-ignore
    { level: "releaseCluster", noteIds: ids(selectCluster(anchor, context.notes, tolerance, "release")) }, // prettier-ignore
    { level: "arpeggio", noteIds: figure ? [...figure.noteIds] : [] },
    {
      level: "phrase",
      noteIds: ids(
        selectPhrase(anchor, context.notes, {
          maxGapTicks: context.ppq,
          maxPitchJumpSemitones: context.maxPitchJumpSemitones,
        }),
      ),
    },
    { level: "bar", noteIds: notesInBarOf(anchor, context) },
    {
      level: "repeatGroup",
      noteIds: site ? site.group.noteIdsByBar.flatMap((barNoteIds) => [...barNoteIds]) : [],
    },
    {
      level: "voice",
      noteIds: context.notes
        .filter((note) => note.voiceId === anchor.voiceId)
        .map((note) => note.id),
    },
    { level: "all", noteIds: context.notes.map((note) => note.id) },
  ];
}

function containsAll(candidate: readonly string[], current: ReadonlySet<string>): boolean {
  const set = new Set(candidate);
  for (const noteId of current) {
    if (!set.has(noteId)) {
      return false;
    }
  }
  return true;
}

/**
 * The next rung up from `current`, or `null` when nothing larger contains
 * it.
 *
 * A candidate only qualifies if it is a strict superset of what is already
 * selected: an expand that dropped notes would make the key unusable to
 * hold down, since you could never predict what you still had. Among the
 * qualifying rungs the smallest wins, so the ladder climbs one meaningful
 * step at a time rather than jumping to whichever level is declared next.
 */
export function expandSelection(
  current: ReadonlySet<string>,
  context: SelectionLadderContext,
): SelectionStep | null {
  const anchor = anchorOf(context.notes, current);
  if (!anchor) {
    return null;
  }

  return smallestStrictSuperset(current, candidatesFor(anchor, context));
}

/** The rung with the fewest notes that keeps every current note and adds at least one. */
export function smallestStrictSuperset<Step extends { readonly noteIds: readonly string[] }>(
  current: ReadonlySet<string>,
  candidates: Iterable<Step>,
): Step | null {
  let best: Step | null = null;
  for (const candidate of candidates) {
    if (candidate.noteIds.length <= current.size || !containsAll(candidate.noteIds, current)) {
      continue;
    }
    if (best === null || candidate.noteIds.length < best.noteIds.length) {
      best = candidate;
    }
  }
  return best;
}

export function describeSelectionLevel(level: SelectionLevel): string {
  switch (level) {
    case "chord":
      return "chord";
    case "onsetCluster":
      return "notes starting together";
    case "releaseCluster":
      return "notes ending together";
    case "arpeggio":
      return "arpeggio figure";
    case "phrase":
      return "phrase";
    case "bar":
      return "bar";
    case "repeatGroup":
      return "every repeat of this bar";
    case "voice":
      return "whole voice";
    case "all":
      return "everything";
  }
}
