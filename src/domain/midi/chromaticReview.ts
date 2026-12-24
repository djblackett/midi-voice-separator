import {
  hasTonalPitch,
  isIntentional,
  segmentAt,
  type HarmonyState,
  type TonalSegment,
} from "./harmonyState";
import type { MidiNote } from "./midiProject";
import { isInTonality, pitchClassOf, type Tonality } from "./tonality";

/** One pitch class outside the collection, in one part, under one declaration. */
export interface ChromaticGroup {
  readonly key: string;
  readonly pitchClass: number;
  /** In time order: not marked, and marked as intentional. */
  readonly open: readonly MidiNote[];
  readonly intentional: readonly MidiNote[];
}

export interface ChromaticSection {
  readonly key: string;
  /** `null` is the global declaration. */
  readonly regionId: string | null;
  readonly tonality: Tonality;
  /** Destination track id, or `null` for Unassigned. */
  readonly owner: string | null;
  readonly groups: readonly ChromaticGroup[];
  readonly noteCount: number;
}

/** A declaration that a large part of the notes under it do not fit. */
export interface DoubtfulDeclaration {
  readonly regionId: string | null;
  readonly tonality: Tonality;
  readonly outside: number;
  readonly judged: number;
}

export interface ChromaticReview {
  readonly sections: readonly ChromaticSection[];
  readonly openCount: number;
  readonly intentionalCount: number;
  readonly doubtful: readonly DoubtfulDeclaration[];
}

export interface OutsideNotes {
  /** Every note outside its declared collection, marked ones included. */
  readonly outside: ReadonlySet<string>;
  /** Those of them that are marked as intentional. */
  readonly intentional: ReadonlySet<string>;
}

const NONE: ReadonlySet<string> = new Set();
export const NO_OUTSIDE_NOTES: OutsideNotes = { outside: NONE, intentional: NONE };

/**
 * Annotated classical movements have 8 to 14 % of their notes outside the key, and
 * chromatic ones more; a third suggests that the declaration, not the notes, is off.
 */
export const DOUBTFUL_SHARE = 1 / 3;
const DOUBTFUL_MINIMUM = 12;

export function findOutsideNotes(
  notes: readonly MidiNote[],
  segments: readonly TonalSegment[],
  harmony: Pick<HarmonyState, "intentional">,
): OutsideNotes {
  if (segments.every(({ tonality }) => tonality === null)) return NO_OUTSIDE_NOTES;
  const outside = new Set<string>();
  const intentional = new Set<string>();
  for (const note of notes) {
    const { tonality } = segmentAt(segments, note.startTick);
    if (tonality === null || !hasTonalPitch(note) || isInTonality(tonality, note.pitch)) continue;
    outside.add(note.id);
    if (isIntentional(harmony, note)) intentional.add(note.id);
  }
  return { outside, intentional };
}

/** Where a walk through a group stands. The note may have left the group since. */
export interface ReviewPosition {
  readonly id: string;
  readonly startTick: number;
  readonly pitch: number;
}

/**
 * The next or previous note of a group in time order, wrapping round. A corrected or
 * marked note leaves the group; the walk goes on from where it was and skips nothing.
 */
export function stepReview<T extends ReviewPosition>(
  notes: readonly T[],
  at: ReviewPosition | null,
  offset: -1 | 1,
): T | null {
  if (notes.length === 0) return null;
  const forward = offset > 0;
  const wrapped = forward ? notes[0] : notes[notes.length - 1];
  if (at === null) return wrapped;
  const index = notes.findIndex(({ id }) => id === at.id);
  if (index >= 0) return notes[index + offset] ?? wrapped;
  const after = notes.findIndex(
    ({ startTick, pitch }) =>
      startTick > at.startTick || (startTick === at.startTick && pitch >= at.pitch),
  );
  const next = after < 0 ? notes.length : after;
  return notes[forward ? next : next - 1] ?? wrapped;
}

/** Groups the notes outside by declaration, part and pitch class. Judges nothing. */
export function buildChromaticReview(
  notes: readonly MidiNote[],
  segments: readonly TonalSegment[],
  harmony: Pick<HarmonyState, "intentional">,
  ownerOf: (noteId: string) => string | null,
  /** Parts in the order they are shown; others follow. */
  ownerOrder: readonly (string | null)[],
): ChromaticReview {
  interface Draft {
    readonly region: number;
    readonly segment: TonalSegment;
    readonly owner: string | null;
    readonly groups: Map<number, { open: MidiNote[]; intentional: MidiNote[] }>;
  }
  const drafts = new Map<string, Draft>();
  const shares = new Map<string, { segment: TonalSegment; judged: number; outside: number }>();
  const order = new Map(segments.map(({ regionId }, index) => [regionId, index] as const));
  order.set(null, -1);
  let openCount = 0;
  let intentionalCount = 0;
  for (const note of notes) {
    const segment = segmentAt(segments, note.startTick);
    if (segment.tonality === null || !hasTonalPitch(note)) continue;
    const region = segment.regionId ?? "";
    let share = shares.get(region);
    if (!share) shares.set(region, (share = { segment, judged: 0, outside: 0 }));
    share.judged += 1;
    if (isInTonality(segment.tonality, note.pitch)) continue;
    share.outside += 1;
    const owner = ownerOf(note.id);
    const key = `${region}|${owner ?? ""}`;
    let draft = drafts.get(key);
    if (!draft) {
      draft = { region: order.get(segment.regionId) ?? 0, segment, owner, groups: new Map() };
      drafts.set(key, draft);
    }
    const pitchClass = pitchClassOf(note.pitch);
    let group = draft.groups.get(pitchClass);
    if (!group) draft.groups.set(pitchClass, (group = { open: [], intentional: [] }));
    if (isIntentional(harmony, note)) {
      group.intentional.push(note);
      intentionalCount += 1;
    } else {
      group.open.push(note);
      openCount += 1;
    }
  }
  const rank = (owner: string | null) => {
    const index = ownerOrder.indexOf(owner);
    return index < 0 ? ownerOrder.length : index;
  };
  const inTime = (list: MidiNote[]) =>
    list.sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
  const sections = [...drafts]
    .sort(([, a], [, b]) => a.region - b.region || rank(a.owner) - rank(b.owner))
    .map(([key, { segment, owner, groups }]): ChromaticSection => {
      const list = [...groups]
        .map(([pitchClass, group]) => ({
          key: `${key}|${pitchClass}`,
          pitchClass,
          open: inTime(group.open),
          intentional: inTime(group.intentional),
        }))
        // What is still open comes first, the most frequent at the top.
        .sort((a, b) => b.open.length - a.open.length || a.pitchClass - b.pitchClass);
      return {
        key,
        regionId: segment.regionId,
        tonality: segment.tonality!,
        owner,
        groups: list,
        noteCount: list.reduce(
          (sum, { open, intentional }) => sum + open.length + intentional.length,
          0,
        ),
      };
    });
  const doubtful = [...shares.values()]
    .filter(
      ({ judged, outside }) => judged >= DOUBTFUL_MINIMUM && outside / judged >= DOUBTFUL_SHARE,
    )
    .map(({ segment, judged, outside }) => ({
      regionId: segment.regionId,
      tonality: segment.tonality!,
      judged,
      outside,
    }));
  return { sections, openCount, intentionalCount, doubtful };
}
