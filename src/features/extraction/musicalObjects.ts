import {
  buildArpeggioNoteIndex,
  detectArpeggioFigures,
  type ArpeggioFigure,
} from "../../domain/midi/arpeggioFigures";
import type { Bar } from "../../domain/midi/barGrid";
import type { MidiNote } from "../../domain/midi/midiProject";
import { timeIndexOf } from "../../domain/midi/noteTimeIndex";
import { followLineWithin } from "../piano-roll/followLine";
import { selectConnected, type PhraseOptions } from "../piano-roll/smartSelect";

/**
 * "Which notes belong with these?" Every answer is an observation about pitch and time
 * that can be checked by eye. None of them claims to be a phrase or a part.
 */
export type MusicalObjectId =
  | "chord"
  | "onset"
  | "release"
  | "connected"
  | "line"
  | "arpeggio"
  | "bar"
  | "repeats";

export interface MusicalObjectKind {
  readonly id: MusicalObjectId;
  readonly label: string;
  /** For the status line: "Selected 4 notes: <what>". */
  readonly what: string;
  readonly hint: string;
  /** Its letter in the Select menu. */
  readonly key: string;
}

export const MUSICAL_OBJECTS: readonly MusicalObjectKind[] = [
  {
    id: "chord",
    label: "Chord",
    what: "starting and ending together",
    hint: "Notes that start and end together",
    key: "C",
  },
  {
    id: "onset",
    label: "Starting together",
    what: "starting together",
    hint: "Notes that start together, whatever their length",
    key: "O",
  },
  {
    id: "release",
    label: "Ending together",
    what: "ending together",
    hint: "Notes that end together, such as a rolled chord",
    key: "R",
  },
  {
    id: "connected",
    label: "Connected notes",
    what: "connected by small steps",
    hint: "Everything reachable through close pitches and short gaps. It can span several parts",
    key: "P",
  },
  {
    id: "line",
    label: "Line through here",
    what: "along one line",
    hint: "One note after another, always the nearest pitch",
    key: "N",
  },
  {
    id: "arpeggio",
    label: "Arpeggio",
    what: "in one arpeggio",
    hint: "An even figure cycling through two to four pitches",
    key: "A",
  },
  {
    id: "bar",
    label: "Bar",
    what: "starting in the bar",
    hint: "Every shown note that starts in the same bar",
    key: "G",
  },
  {
    id: "repeats",
    label: "Same notes in other bars",
    what: "at the same place in other bars",
    hint: "The same pitches at the same place in other bars. Find similar also finds transposed ones",
    key: "E",
  },
];

/** What counts as together, near and connected. */
export interface ObjectSettings {
  /** Two times this close count as one, as a fraction of a whole note (32 = 1/32). */
  readonly toleranceDenominator: number;
  readonly maxPitchJump: number;
  /** The longest silence bridged, in quarter notes. */
  readonly maxGapQuarters: number;
}

export const DEFAULT_OBJECT_SETTINGS: ObjectSettings = {
  toleranceDenominator: 32,
  maxPitchJump: 5,
  maxGapQuarters: 1,
};

export const TOLERANCES = [128, 64, 32, 16, 8] as const;
export const GAPS: readonly { readonly quarters: number; readonly label: string }[] = [
  { quarters: 0, label: "none" },
  { quarters: 0.25, label: "1/16" },
  { quarters: 0.5, label: "1/8" },
  { quarters: 1, label: "1/4" },
  { quarters: 2, label: "1/2" },
  { quarters: 4, label: "1/1" },
];

export interface ObjectContext {
  /** Exactly the notes that may be selected. */
  readonly notes: readonly MidiNote[];
  readonly bars: readonly Bar[];
  readonly ppq: number;
  readonly settings: ObjectSettings;
}

export function toleranceTicks(ppq: number, settings: ObjectSettings): number {
  return Math.max(1, Math.round((ppq * 4) / settings.toleranceDenominator));
}

export function connection(ppq: number, settings: ObjectSettings): PhraseOptions {
  return {
    maxGapTicks: Math.round(ppq * settings.maxGapQuarters),
    maxPitchJumpSemitones: settings.maxPitchJump,
  };
}

function aligned(
  seeds: readonly MidiNote[],
  notes: readonly MidiNote[],
  tolerance: number,
  object: "chord" | "onset" | "release",
): MidiNote[] {
  const edge = (note: MidiNote) => (object === "release" ? note.endTick : note.startTick);
  const sorted = [...seeds].sort((a, b) => edge(a) - edge(b));
  const edges = sorted.map(edge);
  return notes.filter((note) => {
    const at = edge(note);
    let low = 0;
    let high = edges.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (edges[middle] < at - tolerance) low = middle + 1;
      else high = middle;
    }
    for (let i = low; i < edges.length && edges[i] <= at + tolerance; i += 1) {
      if (object !== "chord" || Math.abs(sorted[i].endTick - note.endTick) <= tolerance) {
        return true;
      }
    }
    return false;
  });
}

const figureIndexes = new WeakMap<
  readonly MidiNote[],
  { readonly ppq: number; readonly index: ReadonlyMap<string, ArpeggioFigure> }
>();

function figureIndex(notes: readonly MidiNote[], ppq: number) {
  const known = figureIndexes.get(notes);
  if (known?.ppq === ppq) return known.index;
  const index = buildArpeggioNoteIndex(detectArpeggioFigures(notes, { ppq }));
  figureIndexes.set(notes, { ppq, index });
  return index;
}

/** The widest step between neighbours that still counts as one figure. */
const MAX_FIGURE_JUMP = 12;

/**
 * Whether a detectable cycle could run through the note at all. A figure has at least six
 * even, short notes and a period of two to four, so this pitch returns one period away,
 * and so does the pitch of a neighbouring note. Most notes fail this, which spares them
 * the search for a line. The slack is what the detector's tolerance can add up to.
 */
export function mayCycle(note: MidiNote, notes: readonly MidiNote[], ppq: number): boolean {
  const longest = ppq / 2;
  if (note.endTick - note.startTick > longest) return false;
  const index = timeIndexOf(notes);
  const overlap = Math.max(1, ppq / 16);
  const near = (tick: number, slack: number) =>
    index
      .startingWithin(tick - slack, tick + slack)
      .filter(
        (other) =>
          other.channel === note.channel &&
          other.sourceTrackIndex === note.sourceTrackIndex &&
          other.endTick - other.startTick <= longest,
      );
  /** Next to each other in one line: one ends before the other begins, within an octave. */
  const adjacent = (a: MidiNote, b: MidiNote) =>
    Math.abs(a.pitch - b.pitch) <= MAX_FIGURE_JUMP &&
    (a.startTick < b.startTick
      ? b.startTick >= a.endTick - overlap
      : a.startTick >= b.endTick - overlap);
  for (const partner of near(note.startTick, longest * 4 * 1.2)) {
    if (partner.pitch !== note.pitch || partner.startTick === note.startTick) continue;
    const distance = partner.startTick - note.startTick;
    for (const period of [2, 3, 4]) {
      const step = Math.abs(distance) / period;
      if (step > longest * 1.2) continue;
      const slack = step * 0.4 + 8;
      for (const side of [step, -step]) {
        for (const neighbour of near(note.startTick + side, slack)) {
          if (neighbour.id === note.id || !adjacent(note, neighbour)) continue;
          const returns = near(neighbour.startTick + distance, slack).some(
            (other) =>
              other.pitch === neighbour.pitch &&
              other.id !== neighbour.id &&
              adjacent(partner, other),
          );
          if (returns) return true;
        }
      }
    }
  }
  return false;
}

/** The figure a note is in, if one is detected. */
export function arpeggioAt(note: MidiNote, context: ObjectContext): ArpeggioFigure | null {
  const known = figureIndex(context.notes, context.ppq).get(note.id);
  if (known) return known;
  if (!mayCycle(note, context.notes, context.ppq)) return null;
  // The detector wants one note at a time per channel. Where several parts share a
  // channel, as in most transcriptions, it is given the line through the note instead.
  const reach = context.ppq * 16;
  const line = followLineWithin(
    note,
    context.notes,
    { startTick: note.startTick - reach, endTick: note.startTick + reach },
    { maxGapTicks: Math.round(context.ppq / 4), maxPitchJumpSemitones: MAX_FIGURE_JUMP },
  );
  return (
    buildArpeggioNoteIndex(detectArpeggioFigures(line, { ppq: context.ppq })).get(note.id) ?? null
  );
}

function barAt(bars: readonly Bar[], tick: number): Bar | null {
  let low = 0;
  let high = bars.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (bars[middle].startTick <= tick) low = middle;
    else high = middle - 1;
  }
  const bar = bars[low];
  return bar && tick >= bar.startTick && tick < bar.endTick ? bar : null;
}

export interface RepeatedPlace {
  /** How many bars later (or earlier) than the seeds. */
  readonly shift: number;
  readonly firstBar: number;
  /** The counterpart of each seed, in seed order; `null` where there is none. */
  readonly noteIds: readonly (string | null)[];
}

/**
 * Where else the seeds occur at the same pitches and the same place in the bar. The bars
 * need not be alike otherwise, so a bar that also holds another part, or a transcription
 * error, still counts. Durations are not compared.
 */
export function repeatedPlaces(
  seeds: readonly MidiNote[],
  context: Pick<ObjectContext, "notes" | "bars">,
  tolerance: number,
  /** Places lacking more seeds than this are left out, which is quicker than finding them. */
  mostMissing = Number.POSITIVE_INFINITY,
): readonly RepeatedPlace[] {
  const { bars } = context;
  const located = seeds.flatMap((note) => {
    const bar = barAt(bars, note.startTick);
    return bar ? [{ note, bar }] : [];
  });
  if (located.length === 0 || located.length !== seeds.length) return [];
  const first = Math.min(...located.map(({ bar }) => bar.index));
  const last = Math.max(...located.map(({ bar }) => bar.index));
  const span = (bar: Bar) => bar.endTick - bar.startTick;
  const index = timeIndexOf(context.notes);
  const seedIds = new Set(seeds.map(({ id }) => id));
  const places: RepeatedPlace[] = [];
  for (let shift = -first; shift < bars.length - last; shift += 1) {
    if (shift === 0) continue;
    const taken = new Set<string>();
    let missing = 0;
    const counterpart = ({ note, bar }: (typeof located)[number]) => {
      const target = bars[bar.index + shift];
      // Another metre has no "same place".
      if (span(target) !== span(bar)) return null;
      const at = target.startTick + note.startTick - bar.startTick;
      let best: MidiNote | null = null;
      for (const candidate of index.startingWithin(at - tolerance, at + tolerance)) {
        if (candidate.pitch !== note.pitch || candidate.channel !== note.channel) continue;
        if (taken.has(candidate.id) || seedIds.has(candidate.id)) continue;
        if (!best || Math.abs(candidate.startTick - at) < Math.abs(best.startTick - at)) {
          best = candidate;
        }
      }
      if (best) taken.add(best.id);
      return best?.id ?? null;
    };
    const noteIds: (string | null)[] = [];
    for (const seed of located) {
      const id = counterpart(seed);
      if (id === null && ++missing > mostMissing) break;
      noteIds.push(id);
    }
    if (taken.size > 0 && missing <= mostMissing)
      places.push({ shift, firstBar: first + shift, noteIds });
  }
  return places;
}

export interface RelatedNotes {
  /** The seeds and everything found with them, in the order of `context.notes`. */
  readonly notes: readonly MidiNote[];
  /** Something the count does not say. */
  readonly remark: string;
}

/** The notes an object holds, grown from every seed. Seeds are always in the answer. */
export function relatedNotes(
  object: MusicalObjectId,
  seeds: readonly MidiNote[],
  context: ObjectContext,
): RelatedNotes {
  const { notes, bars, ppq, settings } = context;
  if (seeds.length === 0) return { notes: [], remark: "" };
  const tolerance = toleranceTicks(ppq, settings);
  const found = new Set(seeds.map(({ id }) => id));
  let remark = "";
  switch (object) {
    case "chord":
    case "onset":
    case "release":
      for (const note of aligned(seeds, notes, tolerance, object)) found.add(note.id);
      break;
    case "connected":
      for (const note of selectConnected(seeds, notes, connection(ppq, settings))) {
        found.add(note.id);
      }
      break;
    case "line": {
      const everywhere = {
        startTick: Number.NEGATIVE_INFINITY,
        endTick: Number.POSITIVE_INFINITY,
      };
      // From the seeds outward: a selected line is extended at both ends, never doubled.
      const sorted = timeIndexOf(seeds).sorted;
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const options = connection(ppq, settings);
      for (const note of followLineWithin(
        first,
        notes,
        { ...everywhere, endTick: seeds.length === 1 ? everywhere.endTick : first.startTick },
        options,
      )) {
        found.add(note.id);
      }
      if (last !== first) {
        for (const note of followLineWithin(
          last,
          notes,
          { ...everywhere, startTick: last.startTick },
          options,
        )) {
          found.add(note.id);
        }
      }
      break;
    }
    case "arpeggio": {
      const done = new Set<string>();
      const names = new Set<string>();
      for (const seed of seeds) {
        if (done.has(seed.id)) continue;
        const figure = arpeggioAt(seed, context);
        for (const id of figure?.noteIds ?? []) {
          done.add(id);
          found.add(id);
        }
        if (figure) names.add(figure.label);
      }
      remark = names.size === 0 ? "" : [...names].slice(0, 3).join(", ");
      break;
    }
    case "bar": {
      const wanted = new Set(seeds.map((note) => barAt(bars, note.startTick)));
      const index = timeIndexOf(notes);
      for (const bar of wanted) {
        if (!bar) continue;
        for (const note of index.startingWithin(bar.startTick, bar.endTick - 1)) {
          found.add(note.id);
        }
      }
      break;
    }
    case "repeats": {
      // A long selection has few places to recur in and would cost a pass per bar.
      if (seeds.length > MAX_REPEAT_SEEDS) {
        return { notes: seeds, remark: `works from at most ${MAX_REPEAT_SEEDS} notes` };
      }
      const places = repeatedPlaces(seeds, context, tolerance);
      const whole = places.filter(({ noteIds }) => noteIds.every((id) => id !== null));
      for (const { noteIds } of whole) for (const id of noteIds) if (id) found.add(id);
      // More than half is worth a mention; a single coincidence is not.
      const partial = places.filter(({ noteIds }) => {
        const hits = noteIds.filter((id) => id !== null).length;
        return hits < noteIds.length && hits * 2 >= noteIds.length;
      }).length;
      remark = [
        `${whole.length} other place${whole.length === 1 ? "" : "s"}`,
        ...(partial > 0 ? [`${partial} more only in part`] : []),
      ].join(", ");
      break;
    }
  }
  return { notes: notes.filter((note) => found.has(note.id)), remark };
}

export const MAX_REPEAT_SEEDS = 512;

const arpeggiated = new WeakMap<
  readonly MidiNote[],
  { readonly ppq: number; readonly ids: ReadonlySet<string> }
>();

/** Every note that is in some detected arpeggio. */
export function arpeggioNoteIds(notes: readonly MidiNote[], ppq: number): ReadonlySet<string> {
  const known = arpeggiated.get(notes);
  if (known?.ppq === ppq) return known.ids;
  const context = { notes, bars: [], ppq, settings: DEFAULT_OBJECT_SETTINGS };
  const ids = new Set<string>();
  for (const note of notes) {
    if (ids.has(note.id)) continue;
    for (const id of arpeggioAt(note, context)?.noteIds ?? []) ids.add(id);
  }
  arpeggiated.set(notes, { ppq, ids });
  return ids;
}
