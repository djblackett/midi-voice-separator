import { describe, expect, it } from "vitest";
import { buildTempoMap } from "../midi/tempoMap";
import {
  addSyncPoint,
  alignPlaces,
  audioAt,
  buildReferenceMap,
  isUnscaled,
  moveSyncPoint,
  pointsProblem,
  removeSyncPoint,
  scaleAt,
  scoreAt,
  shiftAlignment,
  UNALIGNED,
  usableAlignment,
  type ReferenceAlignment,
} from "./referenceAlignment";

// 480 ticks per quarter: one second per 960 ticks at 120 bpm, per 480 from tick 9600 (60 bpm).
const TEMPO = buildTempoMap(
  [
    { tick: 0, microsecondsPerQuarter: 500_000 },
    { tick: 9_600, microsecondsPerQuarter: 1_000_000 },
  ],
  480,
);
const map = (alignment: ReferenceAlignment) => buildReferenceMap(alignment, TEMPO);
const withPoints = (...points: [number, number][]): ReferenceAlignment => ({
  offsetSeconds: 0,
  points: points.map(([tick, audioSeconds]) => ({ tick, audioSeconds })),
});

describe("offset", () => {
  it("moves the recording later when positive and earlier when negative", () => {
    expect(audioAt(map({ offsetSeconds: 2, points: [] }), 5)).toBe(3);
    expect(audioAt(map({ offsetSeconds: -2, points: [] }), 5)).toBe(7);
    expect(audioAt(map({ offsetSeconds: 2, points: [] }), 1)).toBe(-1);
    expect(isUnscaled(map({ offsetSeconds: -0.123, points: [] }))).toBe(true);
  });

  it("aligns a place in the recording with a place in the score", () => {
    const aligned = alignPlaces({ offsetSeconds: 0.7, points: [] }, 4, 1.5, TEMPO);
    expect(aligned.offsetSeconds).toBeCloseTo(2.5, 12);
    expect(audioAt(map(aligned), 4)).toBeCloseTo(1.5, 12);
  });
});

describe("sync points", () => {
  it("one is an offset, two are an offset and a time scale", () => {
    expect(audioAt(map(withPoints([960, 1.25])), 3)).toBeCloseTo(3.25);
    const two = map(withPoints([0, 1], [9_600, 11.5]));
    expect(scaleAt(two, 5)).toBeCloseTo(1.05);
    expect(audioAt(two, 5)).toBeCloseTo(6.25);
    // The same scale goes on beyond the last point and before the first.
    expect(audioAt(two, 20)).toBeCloseTo(22);
    expect(audioAt(two, -2)).toBeCloseTo(-1.1);
  });

  it("goes there and back exactly, over several stretches", () => {
    const several = map(withPoints([960, 0.8], [4_800, 5.3], [9_600, 9.9], [14_400, 20.4]));
    for (let seconds = -3; seconds < 40; seconds += 0.37) {
      expect(scoreAt(several, audioAt(several, seconds))).toBeCloseTo(seconds, 9);
    }
    let before = -Infinity;
    for (let seconds = -3; seconds < 40; seconds += 0.01) {
      const at = audioAt(several, seconds);
      expect(at).toBeGreaterThan(before);
      before = at;
    }
  });

  it("follows the tempo map between points and keeps the points under another one", () => {
    // Bar positions are ticks: 9600 is 10 s here, 14400 is 20 s.
    const points = withPoints([4_800, 5], [14_400, 20]);
    expect(audioAt(map(points), 10)).toBeCloseTo(10);
    const steady = buildTempoMap([], 480);
    const other = buildReferenceMap(points, steady);
    expect(audioAt(other, 5)).toBeCloseTo(5);
    expect(audioAt(other, 15)).toBeCloseTo(20);
    expect(audioAt(other, 10)).toBeCloseTo(12.5);
  });

  it("a new point changes nothing until it is moved", () => {
    const start: ReferenceAlignment = { offsetSeconds: 0.4, points: [] };
    const first = addSyncPoint(start, 960, TEMPO, 60);
    if (!first.ok) throw new Error(first.reason);
    const second = addSyncPoint(first.alignment, 9_600, TEMPO, 60);
    if (!second.ok) throw new Error(second.reason);
    expect(second.index).toBe(1);
    for (const seconds of [0, 3, 12, 30]) {
      expect(audioAt(map(second.alignment), seconds)).toBeCloseTo(seconds - 0.4, 9);
    }
    const moved = moveSyncPoint(second.alignment, 1, 9.9, TEMPO, 60);
    expect(moved.limited).toBe(false);
    expect(audioAt(map(moved.alignment), 1)).toBeCloseTo(0.6);
    expect(audioAt(map(moved.alignment), 10)).toBeCloseTo(9.9);
  });

  it("refuses contradictory points and says why", () => {
    expect(pointsProblem([], TEMPO)).toBeNull();
    const problem = (...points: [number, number][]) =>
      pointsProblem(withPoints(...points).points, TEMPO);
    expect(problem([0, 5], [960, 4])).toMatch(/backwards/);
    expect(problem([0, 0], [960, 3])).toMatch(/double speed/);
    expect(problem([0, 0], [9_600, 3])).toMatch(/half/);
    expect(problem([0, 0], [96, 0.1])).toMatch(/close/);
    expect(problem([960, 1], [960, 1])).toMatch(/close/);
    const near = addSyncPoint(withPoints([960, 1]), 970, TEMPO, 60);
    expect(near).toEqual({ ok: false, reason: expect.stringMatching(/close/) });
    const beyond = addSyncPoint(UNALIGNED, 960 * 5, TEMPO, 3);
    expect(beyond).toEqual({ ok: false, reason: expect.stringMatching(/does not reach/) });
  });

  it("a damaged file keeps the points that agree with the ones before them", () => {
    const damaged = withPoints([960, 1], [1920, 0.5], [2880, 3], [2880, 4]);
    expect(usableAlignment(damaged, TEMPO).points.map(({ tick }) => tick)).toEqual([960, 2880]);
    expect(pointsProblem(usableAlignment(damaged, TEMPO).points, TEMPO)).toBeNull();
    const sound = withPoints([960, 1], [1920, 2]);
    expect(usableAlignment(sound, TEMPO)).toBe(sound);
  });

  it("a moved point stops where its neighbours would no longer allow it", () => {
    const points = withPoints([0, 1], [4_800, 6], [9_600, 11]);
    for (const wanted of [-50, 0, 3.4, 6, 8.6, 50]) {
      const { alignment, limited } = moveSyncPoint(points, 1, wanted, TEMPO, 60);
      expect(pointsProblem(alignment.points, TEMPO)).toBeNull();
      expect(limited).toBe(wanted < 3.5 || wanted > 8.5);
    }
  });

  it("a point moved out of the recording with the rest goes on from where it is", () => {
    const shifted = shiftAlignment(withPoints([960, 1], [9600, 9]), 2);
    expect(shifted.points[0].audioSeconds).toBe(-1);
    for (const change of [0.001, -0.001]) {
      const moved = moveSyncPoint(shifted, 0, -1 + change, TEMPO, 60);
      const at = moved.alignment.points[0].audioSeconds;
      expect(Math.abs(at + 1)).toBeLessThan(0.0011);
    }
    expect(moveSyncPoint(shifted, 0, -0.999, TEMPO, 60).limited).toBe(false);
  });

  it("letting go of the last point leaves the recording where it was", () => {
    const one = withPoints([4_800, 6.2]);
    const free = removeSyncPoint(one, 0, TEMPO);
    expect(free.points).toEqual([]);
    expect(audioAt(map(free), 5)).toBeCloseTo(6.2);
  });

  it("shifting moves everything alike", () => {
    const points = withPoints([0, 1], [9_600, 11.5]);
    const later = shiftAlignment(points, 0.25);
    for (const seconds of [0, 5, 20]) {
      expect(audioAt(map(later), seconds)).toBeCloseTo(audioAt(map(points), seconds) - 0.25, 9);
    }
  });
});
