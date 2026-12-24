import { tickToSeconds, type TempoMap } from "../midi/tempoMap";

/**
 * Where a reference recording lies against the score.
 *
 * Two kinds of seconds meet here. _Score seconds_ are what the tempo map makes of ticks
 * at normal speed; the transport counts in them. _Recording seconds_ count from the
 * first sample of the file. `ReferenceMap` goes from one to the other, and is the only
 * thing in the application that does: the waveform and the sound cannot disagree.
 */

/** "This place in the music is that place in the recording." */
export interface SyncPoint {
  readonly tick: number;
  readonly audioSeconds: number;
}

export interface ReferenceAlignment {
  /**
   * Score seconds at which the recording starts: positive when it starts after the
   * beginning of the piece. Only used while there are no sync points.
   */
  readonly offsetSeconds: number;
  /** In tick order. */
  readonly points: readonly SyncPoint[];
}

export const UNALIGNED: ReferenceAlignment = { offsetSeconds: 0, points: [] };

/** How fast the recording may go by between two points, in recording seconds per score second. */
export const MIN_SCALE = 0.5;
export const MAX_SCALE = 2;
export const MAX_SYNC_POINTS = 200;
/** Points closer than this say more about the hand that set them than about the tempo. */
export const MIN_POINT_GAP_SECONDS = 0.25;

interface Knot {
  readonly score: number;
  readonly audio: number;
}

/** Continuous and strictly rising, linear between its knots, going on beyond them as it ended. */
export interface ReferenceMap {
  readonly knots: readonly Knot[];
  /** Recording seconds per score second after each knot; the last one also holds beyond it. */
  readonly scales: readonly number[];
}

export function buildReferenceMap(alignment: ReferenceAlignment, tempoMap: TempoMap): ReferenceMap {
  const { points, offsetSeconds } = alignment;
  if (points.length === 0) return { knots: [{ score: offsetSeconds, audio: 0 }], scales: [1] };
  const knots = points.map(({ tick, audioSeconds }) => ({
    score: tickToSeconds(tempoMap, tick),
    audio: audioSeconds,
  }));
  if (knots.length === 1) return { knots, scales: [1] };
  const scales = knots.slice(1).map((knot, index) => {
    const before = knots[index];
    return (knot.audio - before.audio) / (knot.score - before.score);
  });
  return { knots, scales: [...scales, scales[scales.length - 1]] };
}

/** Index of the last knot at or before a place, or 0 before the first. */
function knotBefore(knots: readonly Knot[], axis: keyof Knot, seconds: number): number {
  let [low, high] = [0, knots.length - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (knots[middle][axis] <= seconds) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** The place in the recording that belongs to a place in the score. It may lie outside the file. */
export function audioAt({ knots, scales }: ReferenceMap, scoreSeconds: number): number {
  const index = knotBefore(knots, "score", scoreSeconds);
  return knots[index].audio + (scoreSeconds - knots[index].score) * scales[index];
}

export function scoreAt({ knots, scales }: ReferenceMap, audioSeconds: number): number {
  const index = knotBefore(knots, "audio", audioSeconds);
  return knots[index].score + (audioSeconds - knots[index].audio) / scales[index];
}

/** Recording seconds per score second at a place in the score. */
export function scaleAt({ knots, scales }: ReferenceMap, scoreSeconds: number): number {
  return scales[knotBefore(knots, "score", scoreSeconds)];
}

/**
 * Whether the recording goes by at its own speed everywhere. The tolerance is worth less
 * than a tenth of a millisecond over ten minutes.
 */
export function isUnscaled({ scales }: ReferenceMap): boolean {
  return scales.every((scale) => Math.abs(scale - 1) < 1e-7);
}

/** Why these points cannot be used, or `null` when they can. */
export function pointsProblem(points: readonly SyncPoint[], tempoMap: TempoMap): string | null {
  if (points.length > MAX_SYNC_POINTS) return `At most ${MAX_SYNC_POINTS} sync points can be set`;
  for (let index = 1; index < points.length; index += 1) {
    const [before, after] = [points[index - 1], points[index]];
    const score = tickToSeconds(tempoMap, after.tick) - tickToSeconds(tempoMap, before.tick);
    const audio = after.audioSeconds - before.audioSeconds;
    if (!(score >= MIN_POINT_GAP_SECONDS)) return "Too close to another sync point";
    if (!(audio > 0)) return "The recording would run backwards between two sync points";
    const scale = audio / score;
    if (scale < MIN_SCALE - 1e-9 || scale > MAX_SCALE + 1e-9) {
      return "The recording would have to run at less than half or more than double speed between two sync points";
    }
  }
  return null;
}

/**
 * The alignment without the points that cannot stand under this tempo map, earlier ones
 * having precedence. Only a damaged or foreign file has any.
 */
export function usableAlignment(
  alignment: ReferenceAlignment,
  tempoMap: TempoMap,
): ReferenceAlignment {
  if (pointsProblem(alignment.points, tempoMap) === null) return alignment;
  const points: SyncPoint[] = [];
  for (const point of alignment.points) {
    if (pointsProblem([...points.slice(-1), point], tempoMap) === null) points.push(point);
  }
  return { ...alignment, points: points.slice(0, MAX_SYNC_POINTS) };
}

/** Moves the whole recording later against the score, by an amount of the recording's own time. */
export function shiftAlignment(
  alignment: ReferenceAlignment,
  laterBySeconds: number,
): ReferenceAlignment {
  return {
    offsetSeconds: alignment.offsetSeconds + laterBySeconds,
    points: alignment.points.map((point) => ({
      ...point,
      audioSeconds: point.audioSeconds - laterBySeconds,
    })),
  };
}

export type PointResult =
  | { readonly ok: true; readonly alignment: ReferenceAlignment; readonly index: number }
  | { readonly ok: false; readonly reason: string };

/** Holds the alignment at `tick` as it is now, so that later changes turn around it. */
export function addSyncPoint(
  alignment: ReferenceAlignment,
  tick: number,
  tempoMap: TempoMap,
  recordingSeconds: number,
): PointResult {
  const whole = Math.round(tick);
  const audioSeconds = audioAt(
    buildReferenceMap(alignment, tempoMap),
    tickToSeconds(tempoMap, whole),
  );
  if (audioSeconds < 0 || audioSeconds > recordingSeconds) {
    return { ok: false, reason: "The recording does not reach this place" };
  }
  const points = [...alignment.points, { tick: whole, audioSeconds }].sort(
    (left, right) => left.tick - right.tick,
  );
  const reason = pointsProblem(points, tempoMap);
  if (reason) return { ok: false, reason };
  return {
    ok: true,
    alignment: { ...alignment, points },
    index: points.findIndex((point) => point.tick === whole),
  };
}

/**
 * Gives a point another place in the recording, as near to the wanted one as its
 * neighbours allow. `limited` tells that they did not allow all of it.
 */
export function moveSyncPoint(
  alignment: ReferenceAlignment,
  index: number,
  audioSeconds: number,
  tempoMap: TempoMap,
  recordingSeconds: number,
): { readonly alignment: ReferenceAlignment; readonly limited: boolean } {
  const { points } = alignment;
  const place = tickToSeconds(tempoMap, points[index].tick);
  // Moving everything can have taken the point out of the recording. It then stays movable
  // from where it is, and does not jump back.
  const present = points[index].audioSeconds;
  let [lowest, highest] = [Math.min(0, present), Math.max(recordingSeconds, present)];
  const before = points[index - 1];
  const after = points[index + 1];
  if (before) {
    const gap = place - tickToSeconds(tempoMap, before.tick);
    lowest = Math.max(lowest, before.audioSeconds + gap * MIN_SCALE);
    highest = Math.min(highest, before.audioSeconds + gap * MAX_SCALE);
  }
  if (after) {
    const gap = tickToSeconds(tempoMap, after.tick) - place;
    lowest = Math.max(lowest, after.audioSeconds - gap * MAX_SCALE);
    highest = Math.min(highest, after.audioSeconds - gap * MIN_SCALE);
  }
  const allowed = Math.min(highest, Math.max(lowest, audioSeconds));
  if (lowest > highest) return { alignment, limited: true };
  return {
    alignment: {
      ...alignment,
      points: points.map((point, at) =>
        at === index ? { ...point, audioSeconds: allowed } : point,
      ),
    },
    limited: Math.abs(allowed - audioSeconds) > 1e-9,
  };
}

/** Lets go of a point. Letting go of the last one leaves the recording where it held it. */
export function removeSyncPoint(
  alignment: ReferenceAlignment,
  index: number,
  tempoMap: TempoMap,
): ReferenceAlignment {
  const removed = alignment.points[index];
  if (!removed) return alignment;
  const points = alignment.points.filter((_, at) => at !== index);
  return {
    offsetSeconds:
      points.length === 0
        ? tickToSeconds(tempoMap, removed.tick) - removed.audioSeconds
        : alignment.offsetSeconds,
    points,
  };
}

/**
 * The alignment under which the recording is at `audioSeconds` when the score is at
 * `scoreSeconds`, by moving it as a whole.
 */
export function alignPlaces(
  alignment: ReferenceAlignment,
  scoreSeconds: number,
  audioSeconds: number,
  tempoMap: TempoMap,
): ReferenceAlignment {
  return shiftAlignment(
    alignment,
    audioAt(buildReferenceMap(alignment, tempoMap), scoreSeconds) - audioSeconds,
  );
}

export function sameAlignment(left: ReferenceAlignment, right: ReferenceAlignment): boolean {
  return (
    left.offsetSeconds === right.offsetSeconds &&
    left.points.length === right.points.length &&
    left.points.every(
      (point, index) =>
        point.tick === right.points[index].tick &&
        point.audioSeconds === right.points[index].audioSeconds,
    )
  );
}

/** Whether nothing has been aligned: the state "Reset" goes to. */
export const isUnaligned = (alignment: ReferenceAlignment): boolean =>
  sameAlignment(alignment, UNALIGNED);
