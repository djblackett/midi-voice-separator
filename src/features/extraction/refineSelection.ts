import { hasTonalPitch } from "../../domain/midi/harmonyState";
import type { MidiNote } from "../../domain/midi/midiProject";
import { pitchClassOf } from "../../domain/midi/tonality";
import { soundingLine } from "../piano-roll/smartSelect";

/**
 * Selection refinement: narrow (or invert) the current selection by a musical
 * property. Like the length split, these are selection aids only. They never
 * change a note or its owner, and they are not separator heuristics.
 */
export type RefineKind =
  | "top-line"
  | "bottom-line"
  | "top"
  | "bottom"
  | "pitch"
  | "pitch-class"
  | "velocity"
  | "overlaps"
  | "invert";

export const REFINE_KINDS: readonly { readonly id: RefineKind; readonly label: string }[] = [
  { id: "top-line", label: "Highest sounding line" },
  { id: "bottom-line", label: "Lowest sounding line" },
  { id: "top", label: "Top note of each onset" },
  { id: "bottom", label: "Bottom note of each onset" },
  { id: "pitch", label: "Pitch range" },
  { id: "pitch-class", label: "One pitch class, in every octave" },
  { id: "velocity", label: "Velocity range" },
  { id: "overlaps", label: "Same-pitch overlaps" },
  { id: "invert", label: "Invert (shown notes not selected)" },
];

/**
 * Groups notes whose onsets lie within `toleranceTicks` of the group's first
 * onset (a chord, a strum, a sloppy transcription of one), in time order.
 */
export function onsetGroups(
  notes: readonly MidiNote[],
  toleranceTicks: number,
): readonly (readonly MidiNote[])[] {
  const sorted = [...notes].sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
  const groups: MidiNote[][] = [];
  let current: MidiNote[] = [];
  let groupStart = Number.NEGATIVE_INFINITY;
  for (const note of sorted) {
    if (current.length > 0 && note.startTick - groupStart <= toleranceTicks) {
      current.push(note);
      continue;
    }
    if (current.length > 0) groups.push(current);
    current = [note];
    groupStart = note.startTick;
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

/** The highest (or lowest) note of each onset group. Ties keep every tied note. */
export function keepOuterNotes(
  notes: readonly MidiNote[],
  side: "top" | "bottom",
  toleranceTicks: number,
): MidiNote[] {
  return onsetGroups(notes, toleranceTicks).flatMap((group) => {
    const pitches = group.map((note) => note.pitch);
    const edge = side === "top" ? Math.max(...pitches) : Math.min(...pitches);
    return group.filter((note) => note.pitch === edge);
  });
}

/** How much of its length a note must be the outermost one to belong to a sounding line. */
export const LINE_SHARES: readonly { readonly share: number; readonly label: string }[] = [
  { share: 0, label: "at any moment" },
  { share: 0.25, label: "for a quarter of its length" },
  { share: 0.5, label: "for half of its length" },
  { share: 0.75, label: "for most of its length" },
];
export const DEFAULT_LINE_SHARE = 0.5;

export interface RefineRequest {
  readonly kind: RefineKind;
  readonly low?: number;
  readonly high?: number;
  /** For top/bottom: the onset tolerance as a whole-note fraction (32 = 1/32). */
  readonly toleranceDenominator?: number;
  readonly pitchClass?: number;
  /** For the sounding lines. */
  readonly minShare?: number;
}

/** What a refinement keeps. `invert` looks at every selectable note, the others at the selection. */
export function refineNotes(
  request: RefineRequest,
  selected: readonly MidiNote[],
  selectable: readonly MidiNote[],
  ppq: number,
): readonly MidiNote[] {
  switch (request.kind) {
    case "invert":
      return invertSelection(selectable, new Set(selected.map(({ id }) => id)));
    case "overlaps":
      return keepSamePitchOverlaps(selected);
    case "top-line":
    case "bottom-line":
      return soundingLine(
        selected,
        request.kind === "top-line" ? "top" : "bottom",
        request.minShare ?? DEFAULT_LINE_SHARE,
      );
    case "top":
    case "bottom":
      return keepOuterNotes(
        selected,
        request.kind,
        Math.max(1, Math.round((ppq * 4) / (request.toleranceDenominator ?? 32))),
      );
    case "pitch-class":
      return keepPitchClass(selected, request.pitchClass ?? 0);
    case "pitch":
    case "velocity":
      return keepInRange(selected, request.kind, request.low ?? 0, request.high ?? 127);
  }
}

export function keepInRange(
  notes: readonly MidiNote[],
  property: "pitch" | "velocity",
  low: number,
  high: number,
): MidiNote[] {
  const [from, to] = low <= high ? [low, high] : [high, low];
  return notes.filter((note) => note[property] >= from && note[property] <= to);
}

/** Notes that overlap another selected note of the same pitch and channel. */
export function keepSamePitchOverlaps(notes: readonly MidiNote[]): MidiNote[] {
  const byPitch = new Map<string, MidiNote[]>();
  for (const note of notes) {
    const key = `${note.pitch}|${note.channel}`;
    const list = byPitch.get(key);
    if (list) list.push(note);
    else byPitch.set(key, [note]);
  }
  const kept = new Set<string>();
  for (const list of byPitch.values()) {
    list.sort((a, b) => a.startTick - b.startTick);
    let reach: MidiNote | null = null;
    for (const note of list) {
      if (reach && note.startTick < reach.endTick) {
        kept.add(reach.id);
        kept.add(note.id);
      }
      if (!reach || note.endTick > reach.endTick) reach = note;
    }
  }
  return notes.filter((note) => kept.has(note.id));
}

/** The selectable notes that are not selected. */
export function invertSelection(
  selectable: readonly MidiNote[],
  selectedIds: ReadonlySet<string>,
): MidiNote[] {
  return selectable.filter((note) => !selectedIds.has(note.id));
}

type OwnerOf = (noteId: string) => string | null;

function selectAlike(
  selectable: readonly MidiNote[],
  selected: readonly MidiNote[],
  ownerOf: OwnerOf,
  valueOf: (pitch: number) => number,
): readonly MidiNote[] {
  const wanted = new Map<string | null, Set<number>>();
  for (const note of selected) {
    const owner = ownerOf(note.id);
    const values = wanted.get(owner);
    if (values) values.add(valueOf(note.pitch));
    else wanted.set(owner, new Set([valueOf(note.pitch)]));
  }
  return selectable.filter(
    (note) => wanted.get(ownerOf(note.id))?.has(valueOf(note.pitch)) ?? false,
  );
}

/**
 * Every selectable note with the same pitch and the same owner as one of the
 * `selected` notes. Pitches and owners are matched as pairs: C3 in Bass with E3 in
 * Lead gives every C3 in Bass and every E3 in Lead, never a C3 in Lead. The
 * unassigned notes count as one part. A selected note always matches itself, so
 * the result only ever adds to the selection.
 */
export function selectSamePitch(
  selectable: readonly MidiNote[],
  selected: readonly MidiNote[],
  ownerOf: OwnerOf,
): readonly MidiNote[] {
  return selectAlike(selectable, selected, ownerOf, (pitch) => pitch);
}

/**
 * The same across octaves: a C#4 in Bass gives every C# in Bass. Drum notes have no
 * pitch class, so neither do they match nor are they matched.
 */
export function selectSamePitchClass(
  selectable: readonly MidiNote[],
  selected: readonly MidiNote[],
  ownerOf: OwnerOf,
): readonly MidiNote[] {
  return selectAlike(
    selectable.filter(hasTonalPitch),
    selected.filter(hasTonalPitch),
    ownerOf,
    pitchClassOf,
  );
}

/** How often each pitch class occurs, in pitch-class order. */
export function countPitchClasses(
  notes: readonly MidiNote[],
): readonly { readonly pitchClass: number; readonly count: number }[] {
  const counts = new Array<number>(12).fill(0);
  for (const note of notes) if (hasTonalPitch(note)) counts[pitchClassOf(note.pitch)] += 1;
  return counts.flatMap((count, pitchClass) => (count > 0 ? [{ pitchClass, count }] : []));
}

export function keepPitchClass(notes: readonly MidiNote[], pitchClass: number): MidiNote[] {
  return notes.filter((note) => hasTonalPitch(note) && pitchClassOf(note.pitch) === pitchClass);
}

/** The selectable notes of one pitch in the given parts (`null` is Unassigned). */
export function notesOfPitch(
  selectable: readonly MidiNote[],
  pitch: number,
  owners: ReadonlySet<string | null>,
  ownerOf: OwnerOf,
): readonly MidiNote[] {
  return selectable.filter((note) => note.pitch === pitch && owners.has(ownerOf(note.id)));
}
