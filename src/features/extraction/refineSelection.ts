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
