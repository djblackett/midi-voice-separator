import type { MidiNote } from "../../domain/midi/midiProject";

/**
 * Selection refinement: narrow (or invert) the current selection by a musical
 * property. Like the length split, these are selection aids only. They never
 * change a note or its owner, and they are not separator heuristics.
 */
export type RefineKind = "top" | "bottom" | "pitch" | "velocity" | "overlaps" | "invert";

export const REFINE_KINDS: readonly { readonly id: RefineKind; readonly label: string }[] = [
  { id: "top", label: "Top note of each onset" },
  { id: "bottom", label: "Bottom note of each onset" },
  { id: "pitch", label: "Pitch range" },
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
  const wanted = new Map<string | null, Set<number>>();
  for (const note of selected) {
    const owner = ownerOf(note.id);
    const pitches = wanted.get(owner);
    if (pitches) pitches.add(note.pitch);
    else wanted.set(owner, new Set([note.pitch]));
  }
  return selectable.filter((note) => wanted.get(ownerOf(note.id))?.has(note.pitch) ?? false);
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
