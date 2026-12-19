import type { AnalysisInput } from "./analysisSnapshot";
import { IntervalIndex } from "./intervalIndex";
import type {
  ChordSegment,
  Figure,
  KeyCentre,
  Modulation,
  MusicReport,
  Occurrence,
  Resolution,
} from "./analysisTypes";

/** The optional visualization layers, in the order the panel lists them. */
export type LabLayerId = "harmony" | "keys" | "motifs" | "ostinatos" | "resolutions" | "uncertain";

export interface LabLayerDefinition {
  readonly id: LabLayerId;
  readonly label: string;
  readonly description: string;
  readonly engine: "harmony" | "figures";
}

export const LAB_LAYERS: readonly LabLayerDefinition[] = [
  {
    id: "harmony",
    label: "Chords",
    description: "Harmonic spans, chord labels and rival readings",
    engine: "harmony",
  },
  {
    id: "keys",
    label: "Keys",
    description: "Local key centres, possible modulations and harmonic functions",
    engine: "harmony",
  },
  {
    id: "motifs",
    label: "Motifs",
    description: "Melodic and rhythmic motif occurrences, including transposed ones",
    engine: "figures",
  },
  {
    id: "ostinatos",
    label: "Ostinatos",
    description: "Ostinatos and arpeggiated figures",
    engine: "figures",
  },
  {
    id: "resolutions",
    label: "Resolutions",
    description: "Melodic resolutions the engine supports",
    engine: "harmony",
  },
  {
    id: "uncertain",
    label: "Uncertain",
    description: "Ambiguous, contested and unexplained passages",
    engine: "harmony",
  },
];

export type StructureRef =
  | { readonly kind: "chord"; readonly index: number }
  | { readonly kind: "centre"; readonly index: number }
  | { readonly kind: "modulation"; readonly index: number }
  | { readonly kind: "figure"; readonly index: number; readonly occurrence: number }
  | { readonly kind: "resolution"; readonly index: number }
  | { readonly kind: "rejection"; readonly index: number };

export function structureId(ref: StructureRef): string {
  return ref.kind === "figure"
    ? `figure:${ref.index}:${ref.occurrence}`
    : `${ref.kind}:${ref.index}`;
}

export function sameStructure(a: StructureRef | null, b: StructureRef | null): boolean {
  return a === b || (a !== null && b !== null && structureId(a) === structureId(b));
}

export interface ChordItem {
  readonly start: number;
  readonly end: number;
  readonly index: number;
  readonly segment: ChordSegment;
}
export interface CentreItem {
  readonly start: number;
  readonly end: number;
  readonly index: number;
  readonly centre: KeyCentre;
}
export interface ModulationItem {
  readonly tick: number;
  readonly index: number;
  readonly modulation: Modulation;
}
export interface FigureItem {
  readonly start: number;
  readonly end: number;
  readonly figureIndex: number;
  readonly occurrenceIndex: number;
  readonly figure: Figure;
  readonly occurrence: Occurrence;
  readonly layer: "motifs" | "ostinatos";
  readonly lowestPitch: number;
  readonly highestPitch: number;
}
export interface ResolutionItem {
  readonly start: number;
  readonly end: number;
  readonly index: number;
  readonly resolution: Resolution;
}
export type UncertaintyReason =
  | "ambiguousChord"
  | "unexplainedTexture"
  | "ambiguousKey"
  | "contestedResolution"
  | "rejectedFigure";
export interface UncertainItem {
  readonly start: number;
  readonly end: number;
  readonly reason: UncertaintyReason;
  readonly ref: StructureRef;
}

export const UNCERTAINTY_NAMES: Record<UncertaintyReason, string> = {
  ambiguousChord: "a rival chord reading is within the ambiguity margin",
  unexplainedTexture: "notes sound but no chord explains them",
  ambiguousKey: "a rival key reading is within the ambiguity margin",
  contestedResolution: "the link has a competing explanation and was withheld",
  rejectedFigure: "the detector withheld a figure hypothesis",
};

export interface AnalysisModel {
  readonly input: AnalysisInput;
  readonly report: MusicReport;
  readonly chords: IntervalIndex<ChordItem>;
  readonly centres: IntervalIndex<CentreItem>;
  readonly modulations: readonly ModulationItem[];
  readonly figureOccurrences: {
    readonly motifs: IntervalIndex<FigureItem>;
    readonly ostinatos: IntervalIndex<FigureItem>;
  };
  readonly resolutions: IntervalIndex<ResolutionItem>;
  readonly uncertain: IntervalIndex<UncertainItem>;
  /** Note position in the snapshot -> the figure occurrences it belongs to. */
  readonly figuresByNote: ReadonlyMap<number, readonly FigureItem[]>;
  readonly counts: {
    readonly chords: number;
    readonly ambiguousChords: number;
    readonly centres: number;
    readonly modulations: number;
    readonly motifs: number;
    readonly ostinatos: number;
    readonly resolutionsAccepted: number;
    readonly resolutionsContested: number;
    readonly uncertain: number;
  };
}

export class AnalysisMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnalysisMismatchError";
  }
}

/**
 * Indexes one report against the snapshot it was computed from. Throws if the
 * report does not belong to that snapshot, so a late or foreign result can never
 * be drawn over different notes.
 */
export function buildAnalysisModel(input: AnalysisInput, report: MusicReport): AnalysisModel {
  const noteCount = input.notes.length;
  if (
    report.schemaVersion !== 1 ||
    report.supportScale !== "ordinal-diagnostic-v1" ||
    report.ppq !== input.snapshot.ppq ||
    report.snapshotKey !== input.key ||
    report.noteCount !== noteCount
  ) {
    throw new AnalysisMismatchError("The analysis result does not belong to this snapshot.");
  }
  const inRange = (index: number) => Number.isInteger(index) && index >= 0 && index < noteCount;

  const chords: ChordItem[] = [];
  const centres: CentreItem[] = [];
  const modulations: ModulationItem[] = [];
  const resolutions: ResolutionItem[] = [];
  const uncertain: UncertainItem[] = [];
  let resolutionsAccepted = 0;
  let resolutionsContested = 0;
  let ambiguousChords = 0;

  if (report.harmony.status === "complete") {
    const harmony = report.harmony.value;
    harmony.segments.forEach((segment, index) => {
      chords.push({ start: segment.start, end: segment.end, index, segment });
      if (segment.ambiguous && segment.selected.chord) {
        ambiguousChords += 1;
        uncertain.push({
          start: segment.start,
          end: segment.end,
          reason: "ambiguousChord",
          ref: { kind: "chord", index },
        });
      } else if (!segment.selected.chord && segment.heard !== 0) {
        uncertain.push({
          start: segment.start,
          end: segment.end,
          reason: "unexplainedTexture",
          ref: { kind: "chord", index },
        });
      }
    });
    harmony.centres.forEach((centre, index) => {
      centres.push({ start: centre.start, end: centre.end, index, centre });
      if (centre.ambiguous && centre.selected.key) {
        uncertain.push({
          start: centre.start,
          end: centre.end,
          reason: "ambiguousKey",
          ref: { kind: "centre", index },
        });
      }
    });
    harmony.modulations.forEach((modulation, index) => {
      modulations.push({ tick: modulation.tick, index, modulation });
    });
    harmony.resolutions.forEach((resolution, index) => {
      if (!inRange(resolution.from) || !inRange(resolution.to)) {
        return;
      }
      const from = input.notes[resolution.from];
      const to = input.notes[resolution.to];
      const item: ResolutionItem = {
        start: from.startTick,
        end: Math.max(to.endTick, to.startTick + 1),
        index,
        resolution,
      };
      resolutions.push(item);
      if (resolution.accepted) {
        resolutionsAccepted += 1;
      } else if (resolution.competing) {
        resolutionsContested += 1;
        uncertain.push({
          start: item.start,
          end: item.end,
          reason: "contestedResolution",
          ref: { kind: "resolution", index },
        });
      }
    });
  }

  const motifs: FigureItem[] = [];
  const ostinatos: FigureItem[] = [];
  const figuresByNote = new Map<number, FigureItem[]>();
  if (report.figures.status === "complete") {
    report.figures.value.diagnostics.rejected.forEach((rejection, index) => {
      const example = rejection.example.filter(inRange).map((position) => input.notes[position]);
      if (!example.length) return;
      const start = Math.min(...example.map((note) => note.startTick));
      const end = Math.max(start + 1, ...example.map((note) => note.endTick));
      uncertain.push({ start, end, reason: "rejectedFigure", ref: { kind: "rejection", index } });
    });
    report.figures.value.figures.forEach((figure, figureIndex) => {
      const layer = figure.kind === "melody" || figure.kind === "rhythm" ? "motifs" : "ostinatos";
      figure.occurrences.forEach((occurrence, occurrenceIndex) => {
        const valid = occurrence.notes.filter(inRange);
        if (valid.length === 0) {
          return;
        }
        let lowestPitch = 127;
        let highestPitch = 0;
        for (const noteIndex of valid) {
          const pitch = input.notes[noteIndex].pitch;
          lowestPitch = Math.min(lowestPitch, pitch);
          highestPitch = Math.max(highestPitch, pitch);
        }
        const item: FigureItem = {
          start: occurrence.start,
          end: Math.max(occurrence.end, occurrence.start + 1),
          figureIndex,
          occurrenceIndex,
          figure,
          occurrence,
          layer,
          lowestPitch,
          highestPitch,
        };
        (layer === "motifs" ? motifs : ostinatos).push(item);
        for (const noteIndex of valid) {
          const list = figuresByNote.get(noteIndex);
          if (list) {
            list.push(item);
          } else {
            figuresByNote.set(noteIndex, [item]);
          }
        }
      });
    });
  }

  return {
    input,
    report,
    chords: new IntervalIndex(chords),
    centres: new IntervalIndex(centres),
    modulations: modulations.sort((a, b) => a.tick - b.tick),
    figureOccurrences: {
      motifs: new IntervalIndex(motifs),
      ostinatos: new IntervalIndex(ostinatos),
    },
    resolutions: new IntervalIndex(resolutions),
    uncertain: new IntervalIndex(uncertain),
    figuresByNote,
    counts: {
      chords: chords.length,
      ambiguousChords,
      centres: centres.length,
      modulations: modulations.length,
      motifs: motifs.length,
      ostinatos: ostinatos.length,
      resolutionsAccepted,
      resolutionsContested,
      uncertain: uncertain.length,
    },
  };
}

/** Everything the model knows is sounding or in force at one tick. */
export function activeAtTick(
  model: AnalysisModel,
  tick: number,
): { chord: ChordItem | null; centre: CentreItem | null } {
  return { chord: model.chords.at(tick), centre: model.centres.at(tick) };
}

export function structureRange(
  model: AnalysisModel,
  ref: StructureRef,
): { start: number; end: number } | null {
  switch (ref.kind) {
    case "chord": {
      const item = model.chords.items.find((candidate) => candidate.index === ref.index);
      return item ? { start: item.start, end: item.end } : null;
    }
    case "centre": {
      const item = model.centres.items.find((candidate) => candidate.index === ref.index);
      return item ? { start: item.start, end: item.end } : null;
    }
    case "modulation": {
      const item = model.modulations.find((candidate) => candidate.index === ref.index);
      return item ? { start: item.modulation.interval[0], end: item.modulation.interval[1] } : null;
    }
    case "figure": {
      const item = [
        ...model.figureOccurrences.motifs.items,
        ...model.figureOccurrences.ostinatos.items,
      ].find(
        (candidate) =>
          candidate.figureIndex === ref.index && candidate.occurrenceIndex === ref.occurrence,
      );
      return item ? { start: item.start, end: item.end } : null;
    }
    case "rejection": {
      const item = model.uncertain.items.find(
        (candidate) => candidate.ref.kind === "rejection" && candidate.ref.index === ref.index,
      );
      return item ? { start: item.start, end: item.end } : null;
    }
    case "resolution": {
      const item = model.resolutions.items.find((candidate) => candidate.index === ref.index);
      return item ? { start: item.start, end: item.end } : null;
    }
  }
}

/**
 * Structures that involve any of the given notes, for selection-synchronized
 * inspection. Bounded: a huge selection yields a representative prefix.
 */
export function structuresTouchingNotes(
  model: AnalysisModel,
  noteIds: ReadonlySet<string>,
  limit = 12,
): StructureRef[] {
  if (noteIds.size === 0) {
    return [];
  }
  const positions: number[] = [];
  let first = Number.POSITIVE_INFINITY;
  let last = Number.NEGATIVE_INFINITY;
  model.input.notes.forEach((note, position) => {
    if (noteIds.has(note.id)) {
      positions.push(position);
      first = Math.min(first, note.startTick);
      last = Math.max(last, note.endTick);
    }
  });
  const found: StructureRef[] = [];
  const seen = new Set<string>();
  const add = (ref: StructureRef) => {
    const id = structureId(ref);
    if (!seen.has(id) && found.length < limit) {
      seen.add(id);
      found.push(ref);
    }
  };
  for (const position of positions) {
    for (const item of model.figuresByNote.get(position) ?? []) {
      add({ kind: "figure", index: item.figureIndex, occurrence: item.occurrenceIndex });
    }
  }
  const selected = new Set(positions);
  for (const item of model.resolutions.overlapping(first, last)) {
    if (selected.has(item.resolution.from) || selected.has(item.resolution.to)) {
      add({ kind: "resolution", index: item.index });
    }
  }
  for (const position of positions) {
    if (found.length >= limit) break;
    const note = model.input.notes[position];
    const end = Math.max(note.startTick + 1, note.endTick);
    for (const item of model.chords.overlapping(note.startTick, end, limit)) {
      add({ kind: "chord", index: item.index });
    }
    for (const item of model.centres.overlapping(note.startTick, end, limit)) {
      add({ kind: "centre", index: item.index });
    }
  }
  return found;
}

export function noteIdsAt(model: AnalysisModel, positions: readonly number[]): string[] {
  const ids: string[] = [];
  for (const position of positions) {
    const note = model.input.notes[position];
    if (note) {
      ids.push(note.id);
    }
  }
  return ids;
}
