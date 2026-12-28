import type { MidiNote } from "../../domain/midi/midiProject";
import { smallestStrictSuperset } from "../piano-roll/selectionLadder";
import { relatedNotes, type MusicalObjectId, type ObjectContext } from "./musicalObjects";

/**
 * Growing a selection to the next larger musical object, and back. The rungs grow from
 * every selected note, so a step never drops one. Going back restores what was there; it
 * is never computed anew.
 */
export type LadderLevel = Exclude<MusicalObjectId, "line" | "repeats"> | "repeats" | "part" | "all";

const LEVEL_NAMES: Record<LadderLevel, string> = {
  chord: "chord",
  onset: "starting together",
  release: "ending together",
  arpeggio: "arpeggio",
  connected: "connected notes",
  bar: "bar",
  repeats: "bar and its repeats",
  part: "whole part",
  all: "everything shown",
};

export const ladderLevelName = (level: LadderLevel): string => LEVEL_NAMES[level];

export interface LadderContext extends ObjectContext {
  /** The track a note belongs to, or `null` for Unassigned, which counts as one part. */
  readonly ownerOf: (noteId: string) => string | null;
}

export interface LadderStep {
  readonly level: LadderLevel;
  readonly noteIds: readonly string[];
}

const ids = (notes: readonly MidiNote[]) => notes.map(({ id }) => id);

/**
 * Smallest first. Between rungs with equally many notes the earlier one gives the name,
 * so what is certain (a bar) comes before what was inferred (a connection).
 */
function* rungs(seeds: readonly MidiNote[], context: LadderContext): Generator<LadderStep> {
  for (const level of ["chord", "onset", "release", "arpeggio", "bar", "connected"] as const) {
    yield { level, noteIds: ids(relatedNotes(level, seeds, context).notes) };
  }
  const bar = relatedNotes("bar", seeds, context).notes;
  yield { level: "repeats", noteIds: ids(relatedNotes("repeats", bar, context).notes) };
  const owners = new Set(seeds.map(({ id }) => context.ownerOf(id)));
  const part = ids(context.notes.filter(({ id }) => owners.has(context.ownerOf(id))));
  if (part.length < context.notes.length) yield { level: "part", noteIds: part };
  yield { level: "all", noteIds: ids(context.notes) };
}

/** The next larger object, or `null` when everything shown is selected already. */
export function growSelection(
  selected: readonly MidiNote[],
  context: LadderContext,
): LadderStep | null {
  if (selected.length === 0 || selected.length === context.notes.length) return null;
  return smallestStrictSuperset(new Set(ids(selected)), rungs(selected, context));
}

export interface LadderRung<Memento> {
  readonly before: Memento;
  readonly step: LadderStep;
}

/** The steps climbed so far. It ends as soon as the selection changes any other way. */
export function ladderIsCurrent<Memento>(
  rungsClimbed: readonly LadderRung<Memento>[],
  selected: ReadonlySet<string>,
): boolean {
  const top = rungsClimbed[rungsClimbed.length - 1];
  return (
    top !== undefined &&
    top.step.noteIds.length === selected.size &&
    top.step.noteIds.every((id) => selected.has(id))
  );
}
