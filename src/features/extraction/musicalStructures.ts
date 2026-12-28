import type { MidiNote } from "../../domain/midi/midiProject";
import {
  chordName,
  FIGURE_KIND_NAMES,
  functionName,
  keyName,
  MOTION_NAMES,
  pitchClassName,
  signedSemitones,
} from "../analysis-lab/analysisFormat";
import {
  structureId,
  UNCERTAINTY_NAMES,
  type AnalysisModel,
  type FigureItem,
  type StructureRef,
} from "../analysis-lab/analysisModel";
import type { AnalysisLayers } from "../analysis-lab/analysisTypes";

/**
 * What an analysis found, arranged for working on parts: one entry per idea, with every
 * place it occurs, and for every place the notes that can become a selection. All of it
 * is hypothesis. Nothing here says which part a note belongs to.
 */
export type StructureKindId =
  | "melody"
  | "rhythm"
  | "ostinato"
  | "arpeggio"
  | "keys"
  | "chords"
  | "resolutions"
  | "uncertain";

export const STRUCTURE_KINDS: readonly {
  readonly id: StructureKindId;
  readonly label: string;
  readonly hint: string;
  readonly engine: keyof AnalysisLayers;
  readonly color: string;
}[] = [
  {
    id: "melody",
    label: "Melodic motifs",
    hint: "A run of intervals that returns, also at another pitch",
    engine: "figures",
    color: "#c4b5fd",
  },
  {
    id: "rhythm",
    label: "Rhythmic motifs",
    hint: "A rhythm that returns with other pitches",
    engine: "figures",
    color: "#f0abfc",
  },
  {
    id: "ostinato",
    label: "Ostinatos",
    hint: "The same figure repeated without a break",
    engine: "figures",
    color: "#7dd3fc",
  },
  {
    id: "arpeggio",
    label: "Arpeggios",
    hint: "Chord tones cycling one after another",
    engine: "figures",
    color: "#5eead4",
  },
  {
    id: "keys",
    label: "Tonal areas",
    hint: "Passages that lean on one key, and where that may change",
    engine: "harmony",
    color: "#fcd34d",
  },
  {
    id: "chords",
    label: "Chords",
    hint: "Harmonic spans, by the chord they are read as",
    engine: "harmony",
    color: "#93c5fd",
  },
  {
    id: "resolutions",
    label: "Resolutions",
    hint: "A tense note that moves by step to a stable one",
    engine: "harmony",
    color: "#fdba74",
  },
  {
    id: "uncertain",
    label: "Uncertain",
    hint: "Where a rival reading is nearly as good, or none was found",
    engine: "harmony",
    color: "#fda4af",
  },
];

export const structureKind = (id: StructureKindId) =>
  STRUCTURE_KINDS.find((kind) => kind.id === id)!;

export function layersFor(kinds: ReadonlySet<StructureKindId>): AnalysisLayers {
  const needs = (engine: keyof AnalysisLayers) =>
    STRUCTURE_KINDS.some((kind) => kind.engine === engine && kinds.has(kind.id));
  // The uncertain list also holds the figures that were withheld.
  return { harmony: needs("harmony"), figures: needs("figures") || kinds.has("uncertain") };
}

export interface StructurePlace {
  readonly ref: StructureRef;
  readonly startTick: number;
  readonly endTick: number;
  readonly noteIds: readonly string[];
  /** How this place differs from the first, or what is particular about it. */
  readonly detail: string;
}

export interface Structure {
  readonly id: string;
  readonly kind: StructureKindId;
  readonly title: string;
  readonly detail: string;
  readonly places: readonly StructurePlace[];
}

/** How far apart two starts may be, as part of a quarter note, before it is worth saying. */
const NOTICEABLE = 1 / 32;

/** What differs from the very first place, and from the statement the engine paired it with. */
function describeOccurrence(item: FigureItem, origin: FigureItem, model: AnalysisModel): string {
  if (item === origin) return "first place";
  const { notes } = model.input;
  const { occurrence, figure } = item;
  const partner = figure.occurrences[0];
  const parts: string[] = [];
  if (occurrence.transposition === null) {
    if (item.occurrenceIndex > 0) parts.push("other pitches");
  } else {
    const shift = notes[occurrence.notes[0]].pitch - notes[origin.occurrence.notes[0]].pitch;
    parts.push(shift === 0 ? "same pitches" : `${signedSemitones(shift)} st`);
  }
  if (occurrence.pairs.length > 0) {
    const late = occurrence.pairs.filter(([from, to]) => {
      const a = notes[from].startTick - partner.start;
      const b = notes[to].startTick - occurrence.start;
      return Math.abs(a - b) > model.report.ppq * NOTICEABLE;
    }).length;
    const unmatched = occurrence.notes.length - occurrence.pairs.length;
    const missing = partner.notes.length - occurrence.pairs.length;
    if (late > 0) parts.push(`${late} at another time`);
    if (missing > 0) parts.push(`${missing} missing`);
    if (unmatched > 0) parts.push(`${unmatched} extra`);
  }
  return parts.join(", ");
}

/**
 * Which figures are one idea. The engine reports a figure as two or three statements, so
 * a motif heard six times arrives as three figures. Those of one shape belong in one
 * entry; a figure that is only similar stays apart, for the musician to judge.
 */
function shapeKey({ kind, evidence, occurrences }: FigureItem["figure"], ppq: number): string {
  if (evidence.kind === "cycle") {
    // A cycle may be entered at any of its notes.
    return `${kind}:${[...evidence.classes].sort((a, b) => a - b).join(",")}`;
  }
  const rhythm = evidence.onsetDeltas.map((delta) => Math.round((delta * 16) / ppq));
  // Statements that differ share a rhythm only; their pitches are no part of the shape.
  const pitches = occurrences.every(({ transposition }) => transposition !== null)
    ? evidence.intervals
    : [];
  return `${kind}:${pitches.join(",")}:${rhythm.join(",")}`;
}

/** Notes starting in a span, for entries about a stretch of time rather than notes. */
function startingIn(notes: readonly MidiNote[], start: number, end: number): string[] {
  return notes.filter(({ startTick }) => startTick >= start && startTick < end).map(({ id }) => id);
}

const places = (count: number) => `${count.toLocaleString()} place${count === 1 ? "" : "s"}`;

/** Collects places under a name, in the order the names first appear. */
class Groups {
  private readonly byKey = new Map<string, { title: string; places: StructurePlace[] }>();
  add(key: string, title: string, place: StructurePlace) {
    const group = this.byKey.get(key) ?? { title, places: [] };
    group.places.push(place);
    this.byKey.set(key, group);
  }
  entries(kind: StructureKindId): Structure[] {
    return [...this.byKey]
      .map(([key, group]) => ({
        id: `${kind}:${key}`,
        kind,
        title: group.title,
        detail: places(group.places.length),
        places: group.places,
      }))
      .sort((a, b) => b.places.length - a.places.length);
  }
}

export function collectStructures(model: AnalysisModel): readonly Structure[] {
  const { notes } = model.input;
  const found: Structure[] = [];

  const shapes = new Map<string, FigureItem[]>();
  for (const item of [
    ...model.figureOccurrences.motifs.items,
    ...model.figureOccurrences.ostinatos.items,
  ]) {
    const key = shapeKey(item.figure, model.report.ppq);
    const group = shapes.get(key);
    if (group) group.push(item);
    else shapes.set(key, [item]);
  }
  for (const [key, items] of shapes) {
    items.sort((a, b) => a.start - b.start || a.figureIndex - b.figureIndex);
    const [origin] = items;
    const { kind, evidence } = origin.figure;
    const listed = items.map((item) => ({
      ref: { kind: "figure" as const, index: item.figureIndex, occurrence: item.occurrenceIndex },
      startTick: item.start,
      endTick: item.end,
      noteIds: item.occurrence.notes.flatMap((position) => notes[position]?.id ?? []),
      detail: describeOccurrence(item, origin, model),
    }));
    found.push({
      id: `figure:${key}`,
      kind,
      title:
        evidence.kind === "cycle"
          ? `Arpeggio ${evidence.classes.map(pitchClassName).join(" ")}`
          : `${FIGURE_KIND_NAMES[kind]} of ${origin.occurrence.notes.length} notes`,
      detail: places(items.length),
      places: listed,
    });
  }
  // What returns most comes first; the panel lists by kind.
  const order = (kind: StructureKindId) => STRUCTURE_KINDS.findIndex(({ id }) => id === kind);
  found.sort((a, b) => order(a.kind) - order(b.kind) || b.places.length - a.places.length);

  const keys = new Groups();
  for (const { start, end, index, centre } of model.centres.items) {
    if (!centre.selected.key) continue;
    const name = keyName(centre.selected.key);
    keys.add(name, name, {
      ref: { kind: "centre", index },
      startTick: start,
      endTick: end,
      noteIds: startingIn(notes, start, end),
      detail: centre.ambiguous ? "a rival key is nearly as good" : "",
    });
  }
  found.push(...keys.entries("keys"));
  for (const { index, modulation } of model.modulations) {
    const [startTick, endTick] = modulation.interval;
    found.push({
      id: `modulation:${index}`,
      kind: "keys",
      title: `${keyName(modulation.from)} → ${keyName(modulation.to)}`,
      detail: "possible change of key",
      places: [
        {
          ref: { kind: "modulation", index },
          startTick,
          endTick,
          noteIds: startingIn(notes, startTick, endTick),
          detail: "the change lies somewhere in here",
        },
      ],
    });
  }

  const chords = new Groups();
  for (const { start, end, index, segment } of model.chords.items) {
    const { chord, support } = segment.selected;
    if (!chord) continue;
    const name = chordName(chord);
    chords.add(name, name, {
      ref: { kind: "chord", index },
      startTick: start,
      endTick: end,
      // The notes that sound its tones; the others are evidence against it.
      noteIds: notes
        .filter(
          (note) =>
            note.startTick < end && note.endTick > start && (support >> (note.pitch % 12)) & 1,
        )
        .map(({ id }) => id),
      detail: [
        ...(segment.function ? [functionName(segment.function)] : []),
        ...(segment.ambiguous ? ["a rival chord is nearly as good"] : []),
      ].join(", "),
    });
  }
  found.push(...chords.entries("chords"));

  const resolutions = new Groups();
  for (const { start, end, index, resolution } of model.resolutions.items) {
    if (!resolution.accepted) continue;
    const name = MOTION_NAMES[resolution.kind];
    resolutions.add(resolution.kind, name[0].toUpperCase() + name.slice(1), {
      ref: { kind: "resolution", index },
      startTick: start,
      endTick: end,
      noteIds: [notes[resolution.from].id, notes[resolution.to].id],
      detail: `${signedSemitones(resolution.motion)} st`,
    });
  }
  found.push(...resolutions.entries("resolutions"));

  const uncertain = new Groups();
  const rejected =
    model.report.figures.status === "complete"
      ? model.report.figures.value.diagnostics.rejected
      : [];
  for (const { start, end, reason, ref } of model.uncertain.items) {
    const name = UNCERTAINTY_NAMES[reason];
    const noteIds =
      ref.kind === "rejection"
        ? (rejected[ref.index]?.example ?? []).flatMap((position) => notes[position]?.id ?? [])
        : ref.kind === "resolution"
          ? model.resolutions.items
              .filter(({ index }) => index === ref.index)
              .flatMap(({ resolution }) => [notes[resolution.from].id, notes[resolution.to].id])
          : startingIn(notes, start, end);
    uncertain.add(reason, name[0].toUpperCase() + name.slice(1), {
      ref,
      startTick: start,
      endTick: end,
      noteIds,
      detail: "",
    });
  }
  found.push(...uncertain.entries("uncertain"));
  return found;
}

/** Which of the results to list. Unlike a scope, it does not change what was analysed. */
export type StructureFilter = "all" | "view" | "loop" | "selection";

export interface FilterContext {
  readonly view: { readonly startTick: number; readonly endTick: number };
  readonly loop: { readonly startTick: number; readonly endTick: number } | null;
  readonly selectedIds: ReadonlySet<string>;
}

/** An entry stays, whole, when one of its places does; the count says how many do. */
export function filterStructures(
  structures: readonly Structure[],
  kinds: ReadonlySet<StructureKindId>,
  filter: StructureFilter,
  context: FilterContext,
): readonly { readonly structure: Structure; readonly matching: readonly number[] }[] {
  const range = filter === "view" ? context.view : filter === "loop" ? context.loop : null;
  return structures.flatMap((structure) => {
    if (!kinds.has(structure.kind)) return [];
    const matching = structure.places.flatMap((place, index) => {
      const keeps =
        filter === "selection"
          ? place.noteIds.some((id) => context.selectedIds.has(id))
          : range === null || (place.startTick < range.endTick && place.endTick > range.startTick);
      return keeps ? [index] : [];
    });
    return matching.length > 0 ? [{ structure, matching }] : [];
  });
}

export const placeKey = (place: StructurePlace) => structureId(place.ref);
