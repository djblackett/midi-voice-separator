import { PITCH_CLASS_NAMES, type MidiNote } from "./midiProject";

/**
 * Arpeggio-figure detection: the chiptune idiom where a *single* hardware
 * channel alternates between 2-4 pitches faster than the ear separates
 * them, faking a chord the hardware cannot actually play.
 *
 * This matters to voice separation because a separator that doesn't know
 * the idiom shreds one figure into three voices, and every downstream
 * "suspicious voice" signal then fires for the wrong reason —
 * `voiceDiagnostics.countLargeLeaps` reads the sawtooth as a pile of large
 * leaps when it is in fact the most idiomatic thing in the file.
 *
 * The detector is deliberately conservative. A missed arpeggio costs a
 * user one manual selection; a hallucinated one invites them to merge
 * unrelated notes into a single voice, which is a real corruption of their
 * work. Every threshold here is therefore set to prefer false negatives.
 */

export interface ArpeggioFigure {
  /** Stable across re-detection: derived from the first note's id. */
  readonly id: string;
  readonly noteIds: readonly string[];
  readonly startTick: number;
  readonly endTick: number;
  /** How many notes before the pitch sequence repeats — 2, 3, or 4. */
  readonly period: number;
  /** Complete plus partial cycles, i.e. `noteIds.length / period`, floored. */
  readonly cycleCount: number;
  /** The distinct pitches it cycles through, ascending. */
  readonly pitches: readonly number[];
  readonly channel: number;
  /** Voices the figure is *currently* split across — length > 1 means the separator shredded it. */
  readonly voiceIds: readonly string[];
  /** The implied harmony, e.g. "C major", "Cm7", or the listed pitch classes. */
  readonly label: string;
}

export interface ArpeggioDetectionOptions {
  readonly ppq: number;
  /** Longest a single note may be and still read as figuration rather than melody. */
  readonly maxNoteDurationTicks?: number;
  /** Longest gap between successive onsets — the "fast enough to fuse" test. */
  readonly maxOnsetIntervalTicks?: number;
  /**
   * How far two inter-onset intervals may differ and still count as one
   * pulse, as a fraction of the pulse itself. Must be relative: a 40-tick
   * discrepancy separates sixteenths from triplet eighths but is
   * meaningless jitter on a half-note pulse.
   */
  readonly onsetIntervalToleranceRatio?: number;
  /** Absolute floor under the ratio, so quantization jitter on a fast pulse still fuses. */
  readonly onsetIntervalToleranceFloorTicks?: number;
  /** Most distinct pitches a cycle may visit and still read as one chord. */
  readonly maxDistinctPitches?: number;
  /** Overlap forgiven between successive notes before the run stops being monophonic. */
  readonly overlapSlackTicks?: number;
  /** Widest the pitch set may span and still read as one chord. */
  readonly maxPitchSpanSemitones?: number;
  /** Fewest notes a figure may have, whatever its period. */
  readonly minNoteCount?: number;
  /** Fewest times the pitch sequence must repeat. */
  readonly minCycles?: number;
}

const CANDIDATE_PERIODS = [2, 3, 4] as const;

interface ResolvedOptions {
  maxNoteDurationTicks: number;
  maxOnsetIntervalTicks: number;
  onsetIntervalToleranceRatio: number;
  onsetIntervalToleranceFloorTicks: number;
  overlapSlackTicks: number;
  maxPitchSpanSemitones: number;
  maxDistinctPitches: number;
  minNoteCount: number;
  minCycles: number;
}

function resolveOptions(options: ArpeggioDetectionOptions): ResolvedOptions {
  const ppq = Math.max(1, options.ppq);
  return {
    // An eighth note. Generous on purpose: a slow broken-chord
    // accompaniment (Alberti bass is period 4) is the same object as a
    // fast NES arp and wants the same treatment.
    maxNoteDurationTicks: options.maxNoteDurationTicks ?? ppq / 2,
    maxOnsetIntervalTicks: options.maxOnsetIntervalTicks ?? ppq / 2,
    onsetIntervalToleranceRatio: options.onsetIntervalToleranceRatio ?? 0.15,
    onsetIntervalToleranceFloorTicks: options.onsetIntervalToleranceFloorTicks ?? 2,
    overlapSlackTicks: options.overlapSlackTicks ?? Math.max(1, ppq / 16),
    maxPitchSpanSemitones: options.maxPitchSpanSemitones ?? 24,
    maxDistinctPitches: options.maxDistinctPitches ?? 4,
    minNoteCount: options.minNoteCount ?? 6,
    minCycles: options.minCycles ?? 2,
  };
}

/**
 * Chiptune assigns one hardware voice per channel, so a figure lives
 * entirely inside one (track, channel) pair. Grouping on it first is what
 * lets the monophony test mean anything: the file as a whole is
 * polyphonic, and only within a channel is "these notes never overlap"
 * evidence of a single line.
 *
 * The cost is a real blind spot — a file that puts every part on channel 0
 * yields groups that are polyphonic soup, and no figures are found. That
 * is the intended failure direction.
 */
function groupByChannel(notes: readonly MidiNote[]): MidiNote[][] {
  const groups = new Map<string, MidiNote[]>();
  for (const note of notes) {
    const key = `${note.sourceTrackIndex}:${note.channel}`;
    const group = groups.get(key) ?? [];
    group.push(note);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) =>
    [...group].sort((left, right) => left.startTick - right.startTick || left.pitch - right.pitch),
  );
}

/**
 * Maximal stretches of a channel where each note starts after the previous
 * one ends (modulo `overlapSlackTicks`) and is short enough to be
 * figuration. A chord anywhere in the channel breaks the chain, which is
 * correct: a figure is by definition a single line.
 */
function monophonicRuns(sorted: readonly MidiNote[], options: ResolvedOptions): MidiNote[][] {
  const runs: MidiNote[][] = [];
  let current: MidiNote[] = [];

  for (const note of sorted) {
    const isShort = note.endTick - note.startTick <= options.maxNoteDurationTicks;
    const previous = current[current.length - 1];
    const followsCleanly =
      previous !== undefined &&
      note.startTick > previous.startTick &&
      note.startTick >= previous.endTick - options.overlapSlackTicks &&
      note.startTick - previous.startTick <= options.maxOnsetIntervalTicks;

    if (!isShort) {
      if (current.length > 0) {
        runs.push(current);
      }
      current = [];
      continue;
    }
    if (followsCleanly) {
      current.push(note);
      continue;
    }
    if (current.length > 0) {
      runs.push(current);
    }
    current = [note];
  }

  if (current.length > 0) {
    runs.push(current);
  }
  return runs;
}

/**
 * Splits a run wherever the pulse changes. A figure has to be *even* —
 * an uneven stream of short notes in a narrow pitch band is a melody, and
 * this is the test that tells the two apart.
 */
function evenlySpacedSegments(run: readonly MidiNote[], options: ResolvedOptions): MidiNote[][] {
  if (run.length < 2) {
    return [];
  }

  const segments: MidiNote[][] = [];
  let current: MidiNote[] = [run[0], run[1]];
  let interval = run[1].startTick - run[0].startTick;

  for (let index = 2; index < run.length; index += 1) {
    const nextInterval = run[index].startTick - run[index - 1].startTick;
    const tolerance = Math.max(
      options.onsetIntervalToleranceFloorTicks,
      interval * options.onsetIntervalToleranceRatio,
    );
    if (Math.abs(nextInterval - interval) <= tolerance) {
      current.push(run[index]);
      continue;
    }
    segments.push(current);
    // The note that broke the pulse still starts the next candidate, so a
    // tempo change between two figures cannot swallow the second's first note.
    current = [run[index - 1], run[index]];
    interval = nextInterval;
  }

  segments.push(current);
  return segments;
}

/**
 * The smallest period at which the pitch sequence repeats exactly, or
 * `null`.
 *
 * Periods are tried in ascending order, so the period returned is minimal
 * by construction — C-G-C-G is period 2, never period 4. The separate
 * distinct-pitch bound is what rejects the degenerate cases: one repeated
 * pitch "repeats" at every period while cycling through nothing, and more
 * than four distinct pitches is a melodic sequence rather than a chord.
 *
 * Note that the period is a count of *positions*, not of pitches, so a
 * pattern may revisit a pitch within one cycle — Alberti bass (C-G-E-G) is
 * period 4 over three pitches, and an earlier version of this that
 * required the two to be equal rejected it outright.
 *
 * Exact equality rather than the "most positions match" of a looser
 * autocorrelation: chiptune pitch data is quantized and exact, and
 * loosening this trades the false negatives we want for false positives
 * we don't.
 */
function detectPeriod(pitches: readonly number[], options: ResolvedOptions): number | null {
  const distinctPitches = new Set(pitches).size;
  if (distinctPitches < 2 || distinctPitches > options.maxDistinctPitches) {
    return null;
  }

  for (const period of CANDIDATE_PERIODS) {
    if (pitches.length < Math.max(options.minNoteCount, period * options.minCycles)) {
      continue;
    }
    let repeats = true;
    for (let index = 0; index + period < pitches.length; index += 1) {
      if (pitches[index] !== pitches[index + period]) {
        repeats = false;
        break;
      }
    }
    if (repeats) {
      return period;
    }
  }
  return null;
}

/**
 * `compact` suffixes attach directly to the root ("Cm7"); the rest read as
 * words ("C major"). Order matters — the first match wins, so the plain
 * triads come before the four-note sets that contain them.
 */
const CHORD_TEMPLATES: ReadonlyArray<{
  intervals: readonly number[];
  name: string;
  compact?: boolean;
}> = [
  { intervals: [0, 4, 7], name: "major" },
  { intervals: [0, 3, 7], name: "minor" },
  { intervals: [0, 3, 6], name: "dim" },
  { intervals: [0, 4, 8], name: "aug" },
  { intervals: [0, 5, 7], name: "sus4" },
  { intervals: [0, 2, 7], name: "sus2" },
  { intervals: [0, 4, 7, 10], name: "7", compact: true },
  { intervals: [0, 4, 7, 11], name: "maj7", compact: true },
  { intervals: [0, 3, 7, 10], name: "m7", compact: true },
  { intervals: [0, 3, 6, 9], name: "dim7", compact: true },
  { intervals: [0, 3, 6, 10], name: "m7b5", compact: true },
  { intervals: [0, 4, 7, 9], name: "6", compact: true },
  { intervals: [0, 3, 7, 9], name: "m6", compact: true },
];

function pitchClassSet(pitches: readonly number[]): number[] {
  return [...new Set(pitches.map((pitch) => ((pitch % 12) + 12) % 12))].sort(
    (left, right) => left - right,
  );
}

function matchesTemplate(classes: readonly number[], root: number): string | null {
  const intervals = classes
    .map((pitchClass) => (pitchClass - root + 12) % 12)
    .sort((a, b) => a - b);
  const template = CHORD_TEMPLATES.find(
    (candidate) =>
      candidate.intervals.length === intervals.length &&
      candidate.intervals.every((interval, index) => interval === intervals[index]),
  );
  if (!template) {
    return null;
  }
  const rootName = PITCH_CLASS_NAMES[root];
  return template.compact ? `${rootName}${template.name}` : `${rootName} ${template.name}`;
}

/**
 * The harmony a pitch set implies, e.g. "C major" or "Cm7".
 *
 * `rootHint` is tried as the root first because chiptune arpeggios
 * overwhelmingly start on their root, and the alternative — picking
 * whichever rotation happens to match a template first — names a first
 * inversion after its third often enough to be actively misleading.
 *
 * Anything that matches no template is listed rather than named. Inventing
 * a plausible-sounding name for an unrecognized set would put a wrong
 * label on a slab the user is about to trust.
 */
export function describeChord(pitches: readonly number[], rootHint?: number): string {
  const classes = pitchClassSet(pitches);
  if (classes.length === 0) {
    return "";
  }

  const hintClass = rootHint === undefined ? null : ((rootHint % 12) + 12) % 12;
  const rootsToTry = [
    ...(hintClass !== null && classes.includes(hintClass) ? [hintClass] : []),
    ...classes,
  ];
  for (const root of rootsToTry) {
    const name = matchesTemplate(classes, root);
    if (name) {
      return name;
    }
  }

  return classes.map((pitchClass) => PITCH_CLASS_NAMES[pitchClass]).join("·");
}

function buildFigure(segment: readonly MidiNote[], period: number): ArpeggioFigure {
  const pitches = [...new Set(segment.map((note) => note.pitch))].sort((a, b) => a - b);
  return {
    id: `arp-${segment[0].id}`,
    noteIds: segment.map((note) => note.id),
    startTick: segment[0].startTick,
    endTick: Math.max(...segment.map((note) => note.endTick)),
    period,
    cycleCount: Math.floor(segment.length / period),
    pitches,
    channel: segment[0].channel,
    voiceIds: [...new Set(segment.map((note) => note.voiceId))],
    label: describeChord(pitches, segment[0].pitch),
  };
}

/**
 * Every arpeggio figure in `notes`, ordered by start tick.
 *
 * Runs over *all* notes regardless of voice, which is the whole point: the
 * figure worth finding is usually the one the separator has already split
 * across three voices, so grouping by current assignment would hide
 * exactly the cases this exists to surface.
 */
export function detectArpeggioFigures(
  notes: readonly MidiNote[],
  options: ArpeggioDetectionOptions,
): ArpeggioFigure[] {
  const resolved = resolveOptions(options);
  const figures: ArpeggioFigure[] = [];

  for (const group of groupByChannel(notes)) {
    for (const run of monophonicRuns(group, resolved)) {
      for (const segment of evenlySpacedSegments(run, resolved)) {
        const period = detectPeriod(
          segment.map((note) => note.pitch),
          resolved,
        );
        if (period === null) {
          continue;
        }
        const segmentPitches = segment.map((note) => note.pitch);
        if (
          Math.max(...segmentPitches) - Math.min(...segmentPitches) >
          resolved.maxPitchSpanSemitones
        ) {
          continue;
        }
        figures.push(buildFigure(segment, period));
      }
    }
  }

  return figures.sort((left, right) => left.startTick - right.startTick);
}

/** Index from note id to the figure containing it, for hit-testing a click. */
export function buildArpeggioNoteIndex(
  figures: readonly ArpeggioFigure[],
): Map<string, ArpeggioFigure> {
  const index = new Map<string, ArpeggioFigure>();
  for (const figure of figures) {
    for (const noteId of figure.noteIds) {
      index.set(noteId, figure);
    }
  }
  return index;
}

export function formatArpeggioFigureSummary(figure: ArpeggioFigure): string {
  const voicePart =
    figure.voiceIds.length > 1 ? `, split across ${figure.voiceIds.length} voices` : "";
  return `${figure.label} · ${figure.noteIds.length} notes, ${figure.cycleCount}× ${figure.period}-note cycle${voicePart}`;
}
