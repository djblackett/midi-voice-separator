import type { MidiNote } from "../../domain/midi/midiProject";

/**
 * Pinned time stretching, the pure half: which moments of a passage are held, which
 * were moved, and where every note lands between them.
 *
 * All times are integer ticks. Only note times change; the tempo map and the bars do
 * not. An anchor ties a written time to a new one, and the time between two anchors is
 * spread evenly. Written times are rounded once each, so notes that start together
 * still do, and notes that start apart stay apart and in order.
 */

export interface NoteTime {
  readonly startTick: number;
  readonly endTick: number;
}

export interface Anchor {
  /** The written time of the moment. */
  readonly source: number;
  /** Where it is now. A held anchor is where it was written. */
  readonly target: number;
  /** Held by the musician: it does not move, not even when dragged. */
  readonly held: boolean;
}

/** What note ends do: move with the time around them, or keep each note's length. */
export type LengthRule = "follow" | "keep";

/** The tightest a stretch of time may be squeezed, as a share of its written length. */
export const TIGHTEST = 0.2;
/** With more tempo or meter changes than this inside a passage, none are held at the start. */
export const MAX_STARTING_WALLS = 4;

/** Distinct written times, as blocks that move rigidly. */
interface Timeline {
  readonly base: Float64Array;
  readonly width: Float64Array;
  /** Per note: the block of its start and end (-1 where the end is not mapped). */
  readonly startBlock: Int32Array;
  readonly endBlock: Int32Array;
}

/** The notes a stretch may change, prepared once when the tool starts. */
export interface Passage {
  /** In time order. */
  readonly notes: readonly MidiNote[];
  readonly startTick: number;
  readonly endTick: number;
  readonly timelines: Readonly<Record<LengthRule, Timeline>>;
  /** First starts of each group of notes struck together. */
  readonly moments: readonly number[];
  /** How far after its first note each group still starts notes. */
  readonly spreads: readonly number[];
}

export interface Stretch {
  /** In time order. The first and last are the passage's edges. */
  readonly anchors: readonly Anchor[];
  /** Notes whose end stays where it was written. */
  readonly heldEnds: ReadonlySet<string>;
  readonly lengths: LengthRule;
  /** The notes that change, and nothing else. */
  readonly times: ReadonlyMap<string, NoteTime>;
}

/** Why something cannot be done, and where. */
export interface Problem {
  readonly kind: "neighbour" | "squeezed" | "heldEnd" | "pieceStart" | "held";
  /** The written time of what is in the way. */
  readonly tick: number;
  /** Set while it is between two anchors: the later one. */
  readonly until?: number;
  readonly noteId?: string;
}

export interface Outcome {
  readonly stretch: Stretch;
  /** What limited or refused the request. With a refusal, `stretch` is unchanged. */
  readonly problem: Problem | null;
}

/** Index of the first value not below `value`. */
function lowerBound(values: ArrayLike<number>, value: number): number {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (values[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The last index whose value is at or below `value`. */
const atOrBelow = (values: ArrayLike<number>, value: number) => {
  const index = lowerBound(values, value);
  return index < values.length && values[index] === value ? index : index - 1;
};

/**
 * Notes struck together: they start within a 64th note of the first and then sound
 * together for at least as long as they were apart. Their spread is how the chord was
 * played, so it is kept. A fast arpeggio on one voice hardly overlaps itself, if at all,
 * and is not one of these.
 */
function struckTogether(notes: readonly MidiNote[], ppq: number) {
  const reach = Math.max(0, Math.floor(ppq / 16));
  const moments: number[] = [];
  const spreads: number[] = [];
  let soundsUntil = -Infinity;
  for (const note of notes) {
    const last = moments.length - 1;
    const first = moments[last];
    const joins =
      last >= 0 &&
      (note.startTick === first ||
        (note.startTick - first <= reach &&
          soundsUntil - note.startTick >= note.startTick - first));
    if (joins) {
      spreads[last] = note.startTick - first;
      soundsUntil = Math.min(soundsUntil, note.endTick);
    } else if (last >= 0 && note.startTick <= first + spreads[last]) {
      // The same instant as an earlier member of a group that has since closed.
      continue;
    } else {
      moments.push(note.startTick);
      spreads.push(0);
      soundsUntil = note.endTick;
    }
  }
  return { moments, spreads };
}

function buildTimeline(
  notes: readonly MidiNote[],
  moments: readonly number[],
  spreads: readonly number[],
  withEnds: boolean,
): Timeline {
  const blocks = moments.map((base, index) => ({ base, width: spreads[index] }));
  const inGroup = (tick: number) => {
    const index = atOrBelow(moments, tick);
    return index >= 0 && tick <= moments[index] + spreads[index];
  };
  if (withEnds) {
    for (const tick of new Set(notes.map((note) => note.endTick))) {
      if (!inGroup(tick)) blocks.push({ base: tick, width: 0 });
    }
    blocks.sort((a, b) => a.base - b.base);
  }
  const base = Float64Array.from(blocks, (block) => block.base);
  return {
    base,
    width: Float64Array.from(blocks, (block) => block.width),
    startBlock: Int32Array.from(notes, (note) => atOrBelow(base, note.startTick)),
    endBlock: Int32Array.from(notes, (note) => (withEnds ? atOrBelow(base, note.endTick) : -1)),
  };
}

/** `null` when the notes span no time, so there is nothing to stretch. */
export function createPassage(selected: readonly MidiNote[], ppq: number): Passage | null {
  if (selected.length === 0) return null;
  const notes = [...selected].sort(
    (a, b) => a.startTick - b.startTick || a.endTick - b.endTick || a.pitch - b.pitch,
  );
  const { moments, spreads } = struckTogether(notes, ppq);
  const startTick = moments[0];
  const lastEnd = notes.reduce((last, note) => Math.max(last, note.endTick), 0);
  const lastMoment = moments.length - 1;
  const endTick =
    lastEnd <= moments[lastMoment] + spreads[lastMoment] ? moments[lastMoment] : lastEnd;
  if (endTick <= startTick) return null;
  return {
    notes,
    startTick,
    endTick,
    moments,
    spreads,
    timelines: {
      follow: buildTimeline(notes, moments, spreads, true),
      keep: buildTimeline(notes, moments, spreads, false),
    },
  };
}

/** The moment a tick belongs to: the first note of a chord struck there, or the tick. */
export function momentAt(passage: Passage, tick: number): number {
  const index = atOrBelow(passage.moments, tick);
  return index >= 0 && tick <= passage.moments[index] + passage.spreads[index]
    ? passage.moments[index]
    : tick;
}

/** Where the time `tick` goes, unrounded. Outside the anchors time only shifts. */
export function warp(anchors: readonly Anchor[], tick: number): number {
  const first = anchors[0];
  const last = anchors[anchors.length - 1];
  if (tick <= first.source) return tick - first.source + first.target;
  if (tick >= last.source) return tick - last.source + last.target;
  let index = 0;
  while (anchors[index + 1].source < tick) index += 1;
  const from = anchors[index];
  const to = anchors[index + 1];
  const share = (tick - from.source) / (to.source - from.source);
  return from.target + share * (to.target - from.target);
}

type Plan = Omit<Stretch, "times">;

/** Every note's new time, or the first thing that makes the plan impossible. */
function solve(passage: Passage, plan: Plan): ReadonlyMap<string, NoteTime> | Problem {
  const { anchors, lengths, heldEnds } = plan;
  const { base, width, startBlock, endBlock } = passage.timelines[lengths];
  const landed = new Float64Array(base.length);
  const needed = new Float64Array(base.length);
  if (anchors[0].target < 0) return { kind: "pieceStart", tick: anchors[0].source };
  for (let index = 0; index + 1 < anchors.length; index += 1) {
    const from = anchors[index];
    const to = anchors[index + 1];
    const span = to.target - from.target;
    const written = to.source - from.source;
    const between = { tick: from.source, until: to.source };
    if (span <= 0) return { kind: "neighbour", ...between };
    if (span < written * TIGHTEST) return { kind: "squeezed", ...between };
    const first = lowerBound(base, from.source);
    const end = lowerBound(base, to.source);
    // Room that must be left for everything still to come before the next anchor.
    for (let block = end - 1, room = 0; block >= first; block -= 1) {
      room += width[block] + 1;
      needed[block] = room;
    }
    let earliest = base[first] === from.source ? from.target : from.target + 1;
    for (let block = first; block < end; block += 1) {
      const latest = to.target - needed[block];
      if (earliest > latest) return { kind: "squeezed", ...between };
      const ideal = Math.round(from.target + ((base[block] - from.source) * span) / written);
      landed[block] =
        base[block] === from.source ? from.target : Math.max(earliest, Math.min(latest, ideal));
      earliest = landed[block] + width[block] + 1;
    }
  }
  const last = anchors[anchors.length - 1];
  for (let block = lowerBound(base, last.source); block < base.length; block += 1) {
    landed[block] = last.target + (base[block] - last.source);
  }
  const times = new Map<string, NoteTime>();
  for (let index = 0; index < passage.notes.length; index += 1) {
    const note = passage.notes[index];
    const block = startBlock[index];
    const startTick = landed[block] + (note.startTick - base[block]);
    let endTick = startTick + (note.endTick - note.startTick);
    if (heldEnds.has(note.id)) endTick = note.endTick;
    else if (endBlock[index] >= 0) {
      endTick = landed[endBlock[index]] + (note.endTick - base[endBlock[index]]);
    }
    if (endTick <= startTick && note.endTick > note.startTick) {
      return { kind: "heldEnd", tick: note.endTick, noteId: note.id };
    }
    if (startTick !== note.startTick || endTick !== note.endTick) {
      times.set(note.id, { startTick, endTick });
    }
  }
  return times;
}

const isProblem = (result: ReadonlyMap<string, NoteTime> | Problem): result is Problem =>
  !(result instanceof Map);

/** Names the anchor that is in the way, not the one being acted on. */
function blame(outcome: Outcome, source: number): Outcome {
  const { problem } = outcome;
  return problem?.until !== undefined && problem.tick === source
    ? { ...outcome, problem: { ...problem, tick: problem.until } }
    : outcome;
}

function attempt(passage: Passage, before: Stretch, change: Partial<Plan>): Outcome {
  const plan = {
    anchors: change.anchors ?? before.anchors,
    heldEnds: change.heldEnds ?? before.heldEnds,
    lengths: change.lengths ?? before.lengths,
  };
  const result = solve(passage, plan);
  return isProblem(result)
    ? { stretch: before, problem: result }
    : { stretch: { ...plan, times: result }, problem: null };
}

/** The passage as written, held at its edges and at each of `walls` inside it. */
export function unstretched(passage: Passage, walls: readonly number[] = []): Stretch {
  const { startTick, endTick } = passage;
  const inside = [...new Set(walls.map((tick) => momentAt(passage, tick)))]
    .filter((tick) => tick > startTick && tick < endTick)
    .sort((a, b) => a - b);
  return {
    anchors: [
      { source: startTick, target: startTick, held: false },
      ...inside.map((tick) => ({ source: tick, target: tick, held: true })),
      { source: endTick, target: endTick, held: false },
    ],
    heldEnds: new Set(),
    lengths: "follow",
    times: new Map(),
  };
}

export const anchorAt = (stretch: Stretch, source: number): Anchor | null =>
  stretch.anchors.find((anchor) => anchor.source === source) ?? null;

export const isEdge = (stretch: Stretch, source: number): boolean =>
  source === stretch.anchors[0].source ||
  source === stretch.anchors[stretch.anchors.length - 1].source;

/** Where a moment is now, in whole ticks. */
export const currentTick = (stretch: Stretch, source: number): number =>
  anchorAt(stretch, source)?.target ?? Math.round(warp(stretch.anchors, source));

const withAnchor = (anchors: readonly Anchor[], next: Anchor): readonly Anchor[] =>
  [...anchors.filter(({ source }) => source !== next.source), next].sort(
    (a, b) => a.source - b.source,
  );

/**
 * Takes the moment at `source` to `target`, or as far towards it as everything held
 * allows. The other anchors stay where they are.
 */
export function moveMoment(
  passage: Passage,
  before: Stretch,
  source: number,
  target: number,
): Outcome {
  const anchor = anchorAt(before, source);
  if (anchor?.held) return { stretch: before, problem: { kind: "held", tick: source } };
  const place = (tick: number) =>
    attempt(passage, before, {
      anchors: withAnchor(before.anchors, { source, target: tick, held: false }),
    });
  const wanted = place(target);
  if (!wanted.problem) return wanted;
  // Each limit allows one unbroken range of targets, and the present one is inside it.
  let possible = currentTick(before, source);
  let impossible = target;
  let best = place(possible);
  if (best.problem) return blame({ stretch: before, problem: wanted.problem }, source);
  let { problem } = wanted;
  while (Math.abs(impossible - possible) > 1) {
    const middle = Math.round((possible + impossible) / 2);
    const tried = place(middle);
    if (tried.problem) {
      impossible = middle;
      // The limit met first is the one to name.
      problem = tried.problem;
    } else {
      possible = middle;
      best = tried;
    }
  }
  return blame({ stretch: best.stretch, problem }, source);
}

/** Holds a moment at its written time. Refused if something moved is in the way. */
export function holdMoment(passage: Passage, before: Stretch, source: number): Outcome {
  const held = { source, target: source, held: true };
  return blame(attempt(passage, before, { anchors: withAnchor(before.anchors, held) }), source);
}

/** Takes an anchor away. An edge cannot go, so it returns to its written time. */
export function releaseMoment(passage: Passage, before: Stretch, source: number): Outcome {
  return attempt(passage, before, {
    anchors: isEdge(before, source)
      ? withAnchor(before.anchors, { source, target: source, held: false })
      : before.anchors.filter((anchor) => anchor.source !== source),
  });
}

/** Holds or frees one note's end. A note without length has no end apart from its start. */
export function holdEnd(passage: Passage, before: Stretch, noteId: string, held: boolean): Outcome {
  const note = passage.notes.find(({ id }) => id === noteId);
  if (!note) return { stretch: before, problem: null };
  if (note.endTick === note.startTick) {
    const source = momentAt(passage, note.startTick);
    if (held) return holdMoment(passage, before, source);
    return anchorAt(before, source)?.held
      ? releaseMoment(passage, before, source)
      : { stretch: before, problem: null };
  }
  const heldEnds = new Set(before.heldEnds);
  if (held) heldEnds.add(noteId);
  else heldEnds.delete(noteId);
  return attempt(passage, before, { heldEnds });
}

export const setLengths = (passage: Passage, before: Stretch, lengths: LengthRule): Outcome =>
  attempt(passage, before, { lengths });

/** Ticks inside the passage where the tempo or the meter really changes. */
export function changesInside(
  passage: Passage,
  project: {
    readonly tempoChanges: readonly { tick: number; microsecondsPerQuarter: number }[];
    readonly timeSignatures: readonly { tick: number; numerator: number; denominator: number }[];
  },
): readonly number[] {
  const ticks = new Set<number>();
  const collect = <T extends { tick: number }>(
    events: readonly T[],
    initial: string,
    value: (event: T) => string,
  ) => {
    let now = initial;
    for (const event of [...events].sort((a, b) => a.tick - b.tick)) {
      const next = value(event);
      if (next !== now && event.tick > passage.startTick && event.tick < passage.endTick) {
        ticks.add(event.tick);
      }
      now = next;
    }
  };
  // What MIDI assumes until a file says otherwise.
  collect(project.tempoChanges, "500000", (event) => String(event.microsecondsPerQuarter));
  collect(
    project.timeSignatures,
    "4/4",
    ({ numerator, denominator }) => `${numerator}/${denominator}`,
  );
  return [...ticks].sort((a, b) => a - b);
}

/** From the first to the last sound that differs, before or after. Null when none does. */
export function changedRange(passage: Passage, stretch: Stretch): NoteTime | null {
  let startTick = Infinity;
  let endTick = 0;
  for (const note of passage.notes) {
    const time = stretch.times.get(note.id);
    if (!time) continue;
    startTick = Math.min(startTick, note.startTick, time.startTick);
    endTick = Math.max(endTick, note.endTick, time.endTick);
  }
  return endTick > startTick ? { startTick, endTick } : null;
}

/** The notes with their new times; notes that do not change are the same objects. */
export function applyTimes(
  notes: readonly MidiNote[],
  times: ReadonlyMap<string, NoteTime>,
): readonly MidiNote[] {
  if (times.size === 0) return notes;
  return notes.map((note) => {
    const time = times.get(note.id);
    return time ? { ...note, ...time, durationTicks: time.endTick - time.startTick } : note;
  });
}
