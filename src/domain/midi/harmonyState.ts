import type { MidiNote } from "./midiProject";
import { isInTonality, pitchClassOf, sameTonality, type Tonality } from "./tonality";

/**
 * What the musician says about the harmony: declared tonalities, notes they mean to be
 * outside them, and chords they named. Document state, like destination tracks, and
 * like them it never holds note content. Nothing inferred is ever stored here.
 */
export interface TonalRegion {
  readonly id: string;
  /** Half-open: a note starting at `endTick` belongs to what follows. */
  readonly startTick: number;
  readonly endTick: number;
  /** `null` declares that this passage has no tonality. */
  readonly tonality: Tonality | null;
}

export interface ChordAnnotation {
  readonly id: string;
  readonly startTick: number;
  readonly endTick: number;
  /** As the musician wrote it. */
  readonly label: string;
}

export interface HarmonyState {
  readonly global: Tonality | null;
  /** In time order, never overlapping. */
  readonly regions: readonly TonalRegion[];
  /**
   * Notes marked as intentional, with the pitch class they were marked at. The mark
   * counts only while the note has that pitch class.
   */
  readonly intentional: ReadonlyMap<string, number>;
  /** In time order, never overlapping. */
  readonly chords: readonly ChordAnnotation[];
  /** Number of the next region or chord id. */
  readonly nextNumber: number;
}

export const EMPTY_HARMONY: HarmonyState = {
  global: null,
  regions: [],
  intentional: new Map(),
  chords: [],
  nextNumber: 1,
};

export const MAX_CHORD_LABEL = 24;
/** More would be a mistake, and the chord reader accepts no more. */
export const MAX_REGIONS = 64;

export interface TickRange {
  readonly startTick: number;
  readonly endTick: number;
}

export type HarmonyCommand =
  | { readonly kind: "declareGlobal"; readonly tonality: Tonality | null }
  /** Makes a region, over whatever is there. */
  | ({ readonly kind: "addRegion"; readonly tonality: Tonality | null } & TickRange)
  | {
      readonly kind: "changeRegion";
      readonly regionId: string;
      readonly tonality?: Tonality | null;
      readonly range?: TickRange;
    }
  /** The passage goes back to the global declaration. */
  | { readonly kind: "removeRegion"; readonly regionId: string }
  | {
      readonly kind: "markIntentional";
      readonly notes: readonly { readonly id: string; readonly pitch: number }[];
    }
  | { readonly kind: "clearIntentional"; readonly noteIds: readonly string[] }
  | ({ readonly kind: "addChord"; readonly label: string } & TickRange)
  | {
      readonly kind: "changeChord";
      readonly chordId: string;
      readonly label?: string;
      readonly range?: TickRange;
    }
  | { readonly kind: "removeChord"; readonly chordId: string };

export function normalizeChordLabel(label: string): string {
  return label.replace(/\s+/g, " ").trim().slice(0, MAX_CHORD_LABEL).trim();
}

function validRange({ startTick, endTick }: TickRange): boolean {
  return (
    Number.isSafeInteger(startTick) &&
    Number.isSafeInteger(endTick) &&
    startTick >= 0 &&
    endTick > startTick
  );
}

/**
 * Puts `placed` among `others`, which give way: what it covers goes, what it cuts is
 * trimmed, and a span it falls inside becomes two. The last edit always wins.
 */
function place<T extends TickRange & { readonly id: string }>(
  others: readonly T[],
  placed: T,
  mintId: () => string,
): T[] {
  const kept = others.flatMap((other): T[] => {
    if (other.id === placed.id) return [];
    if (other.endTick <= placed.startTick || other.startTick >= placed.endTick) return [other];
    const before = other.startTick < placed.startTick;
    const after = other.endTick > placed.endTick;
    return [
      ...(before ? [{ ...other, endTick: placed.startTick }] : []),
      ...(after ? [{ ...other, id: before ? mintId() : other.id, startTick: placed.endTick }] : []),
    ];
  });
  return [...kept, placed].sort((left, right) => left.startTick - right.startTick);
}

/** Pure, and the same object when nothing changes. */
export function applyHarmonyCommand(
  state: HarmonyState,
  command: HarmonyCommand,
  isLiveNote: (noteId: string) => boolean,
): HarmonyState {
  let nextNumber = state.nextNumber;
  const mint = (kind: string) => () => `${kind}-${nextNumber++}`;
  const mintRegion = mint("region");
  const mintChord = mint("chord");
  switch (command.kind) {
    case "declareGlobal":
      return sameTonality(state.global, command.tonality)
        ? state
        : { ...state, global: command.tonality };

    case "addRegion": {
      const { startTick, endTick, tonality } = command;
      if (!validRange(command)) return state;
      const regions = place(
        state.regions,
        { id: mintRegion(), startTick, endTick, tonality },
        mintRegion,
      );
      return regions.length > MAX_REGIONS ? state : { ...state, regions, nextNumber };
    }

    case "changeRegion": {
      const region = state.regions.find(({ id }) => id === command.regionId);
      const range = command.range ?? region;
      if (!region || !range || !validRange(range)) return state;
      const tonality = command.tonality === undefined ? region.tonality : command.tonality;
      if (
        range.startTick === region.startTick &&
        range.endTick === region.endTick &&
        sameTonality(tonality, region.tonality)
      ) {
        return state;
      }
      const { startTick, endTick } = range;
      const regions = place(
        state.regions,
        { id: region.id, startTick, endTick, tonality },
        mintRegion,
      );
      return regions.length > MAX_REGIONS ? state : { ...state, regions, nextNumber };
    }

    case "removeRegion": {
      const regions = state.regions.filter(({ id }) => id !== command.regionId);
      return regions.length === state.regions.length ? state : { ...state, regions };
    }

    case "markIntentional": {
      const added = command.notes.filter(
        ({ id, pitch }) => isLiveNote(id) && state.intentional.get(id) !== pitchClassOf(pitch),
      );
      if (added.length === 0) return state;
      const intentional = new Map(state.intentional);
      for (const { id, pitch } of added) intentional.set(id, pitchClassOf(pitch));
      return { ...state, intentional };
    }

    case "clearIntentional":
      return withoutNotes(state, command.noteIds);

    case "addChord": {
      const label = normalizeChordLabel(command.label);
      if (label === "" || !validRange(command)) return state;
      const { startTick, endTick } = command;
      const chords = place(state.chords, { id: mintChord(), startTick, endTick, label }, mintChord);
      return { ...state, chords, nextNumber };
    }

    case "changeChord": {
      const chord = state.chords.find(({ id }) => id === command.chordId);
      const range = command.range ?? chord;
      if (!chord || !range || !validRange(range)) return state;
      const label =
        command.label === undefined
          ? chord.label
          : normalizeChordLabel(command.label) || chord.label;
      const { startTick, endTick } = range;
      if (label === chord.label && startTick === chord.startTick && endTick === chord.endTick) {
        return state;
      }
      const chords = place(state.chords, { id: chord.id, startTick, endTick, label }, mintChord);
      return { ...state, chords, nextNumber };
    }

    case "removeChord": {
      const chords = state.chords.filter(({ id }) => id !== command.chordId);
      return chords.length === state.chords.length ? state : { ...state, chords };
    }
  }
}

/** Forgets notes that no longer exist, or whose id is about to name another note. */
export function withoutNotes(state: HarmonyState, noteIds: readonly string[]): HarmonyState {
  if (!noteIds.some((id) => state.intentional.has(id))) return state;
  const intentional = new Map(state.intentional);
  for (const id of noteIds) intentional.delete(id);
  return { ...state, intentional };
}

export function isEmptyHarmony(state: HarmonyState): boolean {
  return (
    state.global === null &&
    state.regions.length === 0 &&
    state.intentional.size === 0 &&
    state.chords.length === 0
  );
}

/** A stretch of time with one declaration (or none), regions and global alike. */
export interface TonalSegment extends TickRange {
  readonly tonality: Tonality | null;
  /** `null` where the global declaration applies. */
  readonly regionId: string | null;
}

/** The whole timeline cut into declared stretches, in order and without gaps. */
export function tonalSegments(
  { global, regions }: Pick<HarmonyState, "global" | "regions">,
  endTick: number,
): readonly TonalSegment[] {
  const segments: TonalSegment[] = [];
  let at = 0;
  const fill = (until: number) => {
    if (until > at) {
      segments.push({ startTick: at, endTick: until, tonality: global, regionId: null });
    }
  };
  for (const { id, startTick, endTick: regionEnd, tonality } of regions) {
    fill(startTick);
    segments.push({ startTick, endTick: regionEnd, tonality, regionId: id });
    at = regionEnd;
  }
  fill(Math.max(endTick, at + 1));
  return segments;
}

export function segmentAt(segments: readonly TonalSegment[], tick: number): TonalSegment {
  let low = 0;
  let high = segments.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (segments[middle].startTick <= tick) low = middle;
    else high = middle - 1;
  }
  return segments[low];
}

/**
 * Whether the note lies outside the collection declared where it starts. `null` when
 * nothing is declared there. A held note keeps the collection of its onset.
 */
export function isOutside(
  segments: readonly TonalSegment[],
  note: Pick<MidiNote, "startTick" | "pitch">,
): boolean | null {
  const { tonality } = segmentAt(segments, note.startTick);
  return tonality === null ? null : !isInTonality(tonality, note.pitch);
}

/** Channel 10 holds drums: its note numbers are not pitches. */
export function hasTonalPitch(note: Pick<MidiNote, "channel">): boolean {
  return note.channel !== 9;
}

export function isIntentional(
  { intentional }: Pick<HarmonyState, "intentional">,
  note: Pick<MidiNote, "id" | "pitch">,
): boolean {
  return intentional.get(note.id) === pitchClassOf(note.pitch);
}
