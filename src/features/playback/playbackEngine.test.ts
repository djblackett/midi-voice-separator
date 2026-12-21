import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlaybackEngine } from "./playbackEngine";
import type { ScheduledNote } from "./scheduledNotes";

// A recording stand-in for Web Audio. It keeps no sound, only the facts the
// engine decides: which oscillators exist, when each starts and stops, and the
// gain automation applied to them.

class FakeParam {
  value = 0;
  readonly calls: { kind: string; value?: number; time: number }[] = [];
  setValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ kind: "set", value, time });
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.calls.push({ kind: "ramp", value, time });
  }
  cancelScheduledValues(time: number) {
    this.calls.push({ kind: "cancel", time });
  }
}

class FakeNode {
  connect() {}
  disconnect() {}
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

class FakeOscillator extends FakeNode {
  type = "square";
  readonly frequency = new FakeParam();
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  private listeners: (() => void)[] = [];
  start(when: number) {
    this.startedAt = when;
  }
  stop(when: number) {
    this.stoppedAt = when;
  }
  addEventListener(_type: string, listener: () => void) {
    this.listeners.push(listener);
  }
  finish() {
    for (const listener of this.listeners) listener();
  }
}

class FakeContext {
  static current: FakeContext;
  currentTime = 10;
  state = "running";
  readonly destination = new FakeNode();
  readonly oscillators: FakeOscillator[] = [];
  readonly gains: FakeGain[] = [];
  constructor() {
    FakeContext.current = this;
  }
  createOscillator() {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  resume() {
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
}

function note(id: string, pitch: number, startSeconds: number, endSeconds: number): ScheduledNote {
  return {
    id,
    startSeconds,
    endSeconds,
    pitch,
    frequency: 440 * Math.pow(2, (pitch - 69) / 12),
    gain: 0.12,
    waveform: "square",
  };
}

/** Oscillators that are still going to sound at or after `time`, by pitch frequency. */
function live(context: FakeContext, time = context.currentTime): number[] {
  return context.oscillators
    .filter((oscillator) => (oscillator.stoppedAt ?? Infinity) > time)
    .map((oscillator) => oscillator.frequency.value)
    .sort((a, b) => a - b);
}

/** An engine that schedules the whole run at once, as these audibility tests assume. */
const wholeRun = () => new PlaybackEngine({ lookaheadSeconds: Infinity });

const hz = (pitch: number) => 440 * Math.pow(2, (pitch - 69) / 12);
const only = (...ids: string[]) => {
  const set = new Set(ids);
  return (id: string) => set.has(id);
};
const except = (...ids: string[]) => {
  const set = new Set(ids);
  return (id: string) => !set.has(id);
};

describe("PlaybackEngine live audibility", () => {
  const original = (globalThis as { window?: unknown }).window;
  beforeEach(() => {
    (globalThis as { window?: unknown }).window = { AudioContext: FakeContext };
  });
  afterEach(() => {
    (globalThis as { window?: unknown }).window = original;
  });

  // bass sounds 0-4s, melody notes tick along inside it, a late note starts at 6s.
  const score = [
    note("bass", 36, 0, 4),
    note("m1", 72, 0, 1),
    note("m2", 74, 1, 2),
    note("m3", 76, 2, 3),
    note("late", 60, 6, 7),
  ];

  it("schedules only the audible notes when the run starts", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune", only("bass", "late"));
    const context = FakeContext.current;
    expect(context.oscillators.map((o) => o.frequency.value)).toEqual([hz(36), hz(60)]);
    expect(context.oscillators[0].startedAt).toBe(10);
    expect(context.oscillators[1].startedAt).toBe(16);
  });

  it("switching to a subset cuts the others without a second attack on the kept note", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune");
    const context = FakeContext.current;
    expect(context.oscillators).toHaveLength(5);
    context.currentTime = 10.5; // bass and m1 sound; m2, m3, late are still ahead

    engine.setAudible(only("bass"));

    // The bass keeps its original oscillator: no new oscillator was created.
    expect(context.oscillators).toHaveLength(5);
    const [bass, m1, m2, m3, late] = context.oscillators;
    expect(bass.stoppedAt).toBe(14); // untouched: 10 + 4
    // The sounding melody note fades out rather than cutting hard.
    expect(m1.stoppedAt).toBeCloseTo(10.5 + 0.02, 5);
    expect(m1.frequency.value).toBe(hz(72));
    // Notes that had not started are cancelled outright.
    expect(m2.stoppedAt).toBe(10.5);
    expect(m3.stoppedAt).toBe(10.5);
    expect(late.stoppedAt).toBe(10.5);
  });

  it("fades a sounding note to zero over a few milliseconds", () => {
    const engine = wholeRun();
    engine.play([note("a", 60, 0, 4)], "chiptune", () => true);
    const context = FakeContext.current;
    context.currentTime = 11;
    engine.setAudible(() => false);
    const calls = context.gains[0].gain.calls;
    const ramps = calls.filter((call) => call.kind === "ramp");
    const ramp = ramps[ramps.length - 1];
    expect(ramp.value).toBe(0);
    expect(ramp.time).toBeGreaterThan(11);
    expect(ramp.time).toBeLessThan(11.05);
    expect(calls.some((call) => call.kind === "cancel" && call.time === 11)).toBe(true);
  });

  it("notes made audible mid-note enter now with only their remaining length", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune", only("bass"));
    const context = FakeContext.current;
    expect(context.oscillators).toHaveLength(1);
    context.currentTime = 11.5; // m2 (1-2s) is half way; m3 and late are ahead

    engine.setAudible(only("bass", "m1", "m2", "m3", "late"));

    const created = context.oscillators.slice(1);
    // m1 is already over (ended at 11): not resurrected.
    expect(created.map((o) => o.frequency.value)).toEqual([hz(74), hz(76), hz(60)]);
    const [m2, m3, late] = created;
    expect(m2.startedAt).toBe(11.5);
    expect(m2.stoppedAt).toBeCloseTo(12, 5);
    expect(m3.startedAt).toBe(12); // original time, not pulled forward
    expect(late.startedAt).toBe(16);
    // And the bass was never re-attacked.
    expect(context.oscillators.filter((o) => o.frequency.value === hz(36))).toHaveLength(1);
  });

  it("does not start a note with almost nothing left", () => {
    const engine = wholeRun();
    engine.play([note("a", 60, 0, 4)], "chiptune", () => false);
    const context = FakeContext.current;
    context.currentTime = 13.99;
    engine.setAudible(() => true);
    expect(context.oscillators).toHaveLength(0);
  });

  it("is idempotent: asking for the same audibility twice schedules nothing new", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune", only("bass", "late"));
    const context = FakeContext.current;
    context.currentTime = 11;
    engine.setAudible(only("bass", "m3", "late"));
    const after = context.oscillators.length;
    engine.setAudible(only("bass", "m3", "late"));
    engine.setAudible(only("bass", "m3", "late"));
    expect(context.oscillators).toHaveLength(after);
  });

  it("rapid alternation ends in exactly the notes the last request asked for", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune");
    const context = FakeContext.current;
    context.currentTime = 11;
    const requests = [only("bass"), except("bass"), only("m3"), () => true, only("late")];
    for (const request of requests) engine.setAudible(request);

    // Whatever was created and cancelled on the way, only "late" (and nothing
    // sounding now) remains live from here on.
    expect(live(context, 11.1)).toEqual([hz(60)]);
  });

  it("a note that finished stays finished when it becomes audible again", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune", only("m1"));
    const context = FakeContext.current;
    context.oscillators[0].finish(); // m1 ended naturally
    context.currentTime = 12;
    engine.setAudible(only("m1"));
    expect(context.oscillators).toHaveLength(1);
  });

  it("keeps same-pitch overlapping notes independent", () => {
    const engine = wholeRun();
    const twin = [note("first", 60, 0, 3), note("second", 60, 1, 4)];
    engine.play(twin, "chiptune");
    const context = FakeContext.current;
    context.currentTime = 11.5;
    engine.setAudible(only("second"));
    const [first, second] = context.oscillators;
    expect(first.stoppedAt).toBeCloseTo(11.5 + 0.02, 5);
    expect(second.stoppedAt).toBe(14);
    expect(context.oscillators).toHaveLength(2);
  });

  it("does nothing after stop: no run to adjust, nothing left scheduled", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune");
    const context = FakeContext.current;
    engine.stop();
    const stoppedAt = context.oscillators.map((o) => o.stoppedAt);
    engine.setAudible(() => true);
    expect(context.oscillators).toHaveLength(5);
    expect(context.oscillators.map((o) => o.stoppedAt)).toEqual(stoppedAt);
  });

  it("a restarted run is independent of the previous run's audibility", () => {
    const engine = wholeRun();
    engine.play(score, "chiptune", only("bass"));
    engine.stop();
    const context = FakeContext.current;
    context.currentTime = 20;
    engine.play([note("x", 62, 0, 1)], "chiptune");
    engine.setAudible(only("bass")); // "bass" is not in this run
    expect(live(context, 20.1)).toEqual([]);
  });
});

describe("PlaybackEngine lookahead window", () => {
  const original = (globalThis as { window?: unknown }).window;
  beforeEach(() => {
    (globalThis as { window?: unknown }).window = { AudioContext: FakeContext };
    vi.useFakeTimers();
  });
  afterEach(() => {
    (globalThis as { window?: unknown }).window = original;
    vi.useRealTimers();
  });

  // One note a second for a minute: far more than the window holds.
  const long = Array.from({ length: 60 }, (_, i) => note(`n${i}`, 60 + (i % 12), i, i + 0.5));
  /** Moves the audio clock and lets the top-up timer run. */
  const advance = (context: FakeContext, seconds: number) => {
    context.currentTime += seconds;
    vi.advanceTimersByTime(seconds * 1000);
  };

  it("builds audio nodes only for the notes inside the window", () => {
    const engine = new PlaybackEngine({ lookaheadSeconds: 3 });
    engine.play(long, "chiptune");
    const context = FakeContext.current;
    expect(context.oscillators.map((o) => o.startedAt)).toEqual([10, 11, 12]);
  });

  it("tops the window up at each note's original time as the clock runs", () => {
    const engine = new PlaybackEngine({ lookaheadSeconds: 3 });
    engine.play(long, "chiptune");
    const context = FakeContext.current;
    for (let i = 0; i < 20; i += 1) advance(context, 0.25);
    expect(context.oscillators.map((o) => o.startedAt)).toEqual([10, 11, 12, 13, 14, 15, 16, 17]);
  });

  it("a note reached after an audibility change follows the new audibility", () => {
    const engine = new PlaybackEngine({ lookaheadSeconds: 3 });
    engine.play(long, "chiptune", () => true);
    const context = FakeContext.current;
    engine.setAudible((id) => id !== "n5" && id !== "n6");
    for (let i = 0; i < 20; i += 1) advance(context, 0.25);
    const started = context.oscillators.map((o) => o.startedAt);
    expect(started).not.toContain(15);
    expect(started).not.toContain(16);
    expect(started).toContain(17);
  });

  it("a late top-up enters a sounding note now and drops one that is over", () => {
    const engine = new PlaybackEngine({ lookaheadSeconds: 1 });
    engine.play(
      [note("a", 60, 0, 0.5), note("held", 62, 2, 6), note("gone", 64, 2.5, 3)],
      "chiptune",
    );
    const context = FakeContext.current;
    // The tab was throttled: the clock moved four seconds before the timer ran.
    context.currentTime = 14;
    vi.advanceTimersByTime(250);
    const held = context.oscillators.find((o) => o.frequency.value === hz(62))!;
    expect(held.startedAt).toBe(14);
    expect(held.stoppedAt).toBeCloseTo(16, 5);
    expect(context.oscillators.some((o) => o.frequency.value === hz(64))).toBe(false);
  });

  it("stop ends the top-up: nothing more is scheduled", () => {
    const engine = new PlaybackEngine({ lookaheadSeconds: 3 });
    engine.play(long, "chiptune");
    const context = FakeContext.current;
    engine.stop();
    const count = context.oscillators.length;
    for (let i = 0; i < 20; i += 1) advance(context, 0.25);
    expect(context.oscillators).toHaveLength(count);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a run that fits in the window leaves no timer behind", () => {
    const engine = new PlaybackEngine({ lookaheadSeconds: 3 });
    engine.play([note("a", 60, 0, 1)], "chiptune");
    expect(vi.getTimerCount()).toBe(0);
  });
});
