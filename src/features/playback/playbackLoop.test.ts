import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { buildTempoMap, tickToSeconds } from "../../domain/midi/tempoMap";
import { FakeContext, scheduledNote as note, type FakeOscillator } from "./fakeAudioContext";
import { MIN_PASS_SECONDS, PlaybackEngine } from "./playbackEngine";
import { buildScheduledNotes, type ScheduledNote } from "./scheduledNotes";

// Passes, live changes and long runs, on a clock the test controls. "Heard" is
// what the oscillators would sound: started, and not cancelled before starting.

const original = (globalThis as { window?: unknown }).window;
beforeEach(() => {
  (globalThis as { window?: unknown }).window = { AudioContext: FakeContext };
  vi.useFakeTimers();
});
afterEach(() => {
  (globalThis as { window?: unknown }).window = original;
  vi.useRealTimers();
});

const hz = (pitch: number) => 440 * Math.pow(2, (pitch - 69) / 12);
const pitchOf = (oscillator: FakeOscillator) =>
  Math.round(69 + 12 * Math.log2(oscillator.frequency.value / 440));
const everything = () => true;

/** Moves the audio clock and the timers together, in timer-sized steps. */
function run(context: FakeContext, seconds: number, step = 0.25) {
  const steps = Math.round(seconds / step);
  for (let index = 0; index < steps; index += 1) {
    context.advance(step);
    vi.advanceTimersByTime(step * 1000);
  }
}

/** [pitch, start, end] of everything that sounds before `until`, in order. */
function heard(context: FakeContext, until = Infinity) {
  return context.oscillators
    .filter((o) => o.startedAt! < o.stoppedAt! && o.startedAt! < until)
    .map((o) => [pitchOf(o), round(o.startedAt!), round(o.stoppedAt!)] as const)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
/** Nodes that sound at all: one cancelled before its start never does. */
const attacks = (context: FakeContext, pitch: number, until: number) =>
  context.oscillators.filter(
    (o) => pitchOf(o) === pitch && o.startedAt! < o.stoppedAt! && o.startedAt! < until,
  );
const round = (seconds: number) => Math.round(seconds * 1e6) / 1e6;

/** Notes sounding at `time`. */
const soundingAt = (context: FakeContext, time: number) =>
  context.oscillators
    .filter((o) => o.startedAt! <= time && o.stoppedAt! > time)
    .map(pitchOf)
    .sort((a, b) => a - b);

function start(
  notes: readonly ScheduledNote[],
  options: { from?: number; loop?: [number, number] | null; rate?: number } = {},
) {
  const engine = new PlaybackEngine();
  engine.play(notes, "chiptune", everything, {
    fromSeconds: options.from ?? options.loop?.[0] ?? 0,
    loop: options.loop ? { startSeconds: options.loop[0], endSeconds: options.loop[1] } : null,
    rate: options.rate,
  });
  return { engine, context: FakeContext.current };
}
const loopOf = (startSeconds: number, endSeconds: number) => ({ startSeconds, endSeconds });

describe("loop boundaries", () => {
  it("plays each kind of edge note the same way in every pass", () => {
    const { context } = start(
      [
        note("into", 40, 0, 2.5), // sustains into the loop
        note("span", 41, 0, 9), // spans it
        note("inside", 42, 2.5, 3),
        note("out", 43, 3.5, 6), // rings past the end
        note("before", 44, 1, 2), // ends exactly at the start
        note("after", 45, 4, 5), // starts exactly at the end
        note("first", 46, 2, 2.25), // starts exactly at the start
        note("last", 47, 3.75, 4), // ends exactly at the end
      ],
      { loop: [2, 4] },
    );
    run(context, 5);
    const pass = (at: number) => [
      [40, at, at + 0.5],
      [41, at, at + 2],
      [46, at, at + 0.25],
      [42, at + 0.5, at + 1],
      [43, at + 1.5, at + 2],
      [47, at + 1.75, at + 2],
    ];
    expect(heard(context, 16)).toEqual([...pass(10), ...pass(12), ...pass(14)]);
  });

  it("leaves out the sliver of a neighbour that a loop edge shaves off", () => {
    const { context } = start(
      [
        note("tail", 50, 0, 2.01), // 10 ms into the loop
        note("early", 51, 3.99, 5), // 10 ms before its end
        note("grace", 52, 3, 3.01), // short, but whole
      ],
      { loop: [2, 4] },
    );
    run(context, 2);
    expect(heard(context, 12).map(([pitch]) => pitch)).toEqual([52]);
  });

  it("starts part-way through a pass, then repeats the whole loop", () => {
    const { engine, context } = start([note("a", 60, 2, 2.5), note("b", 61, 3, 3.5)], {
      loop: [2, 4],
      from: 2.75,
    });
    expect(engine.getPositionSeconds()).toBeCloseTo(2.75, 9);
    run(context, 3);
    expect(heard(context, 13)).toEqual([
      [61, 10.25, 10.75],
      [60, 11.25, 11.75],
      [61, 12.25, 12.75],
    ]);
  });

  it("enters at its start from anywhere outside, the end included", () => {
    for (const from of [0, 4, 9]) {
      const { engine } = start([note("a", 60, 2, 3)], { loop: [2, 4], from });
      expect(engine.getPositionSeconds()).toBe(2);
      engine.stop();
    }
  });

  it("bounds the work of a tiny loop and still repeats it", () => {
    const { context, engine } = start([note("a", 60, 0, 9)], { loop: [1, 1.001] });
    // At most one node per minimum pass inside the three-second window.
    expect(context.oscillators.length).toBeLessThanOrEqual(Math.ceil(3 / MIN_PASS_SECONDS) + 1);
    const starts = context.oscillators.map((o) => o.startedAt!);
    expect(starts[1] - starts[0]).toBeCloseTo(MIN_PASS_SECONDS, 9);
    context.advance(0.02);
    expect(engine.getPositionSeconds()).toBeLessThanOrEqual(1.001);
  });

  it("keeps running through an empty loop, ready for notes to appear", () => {
    const { engine, context } = start([note("a", 60, 0, 1)], { loop: [2, 4] });
    run(context, 3);
    expect(context.oscillators).toHaveLength(0);
    expect(engine.getPositionSeconds()).toBeCloseTo(3, 9);
    engine.update({ notes: [note("new", 62, 3.5, 3.75)] });
    run(context, 2);
    expect(heard(context, 15)).toEqual([[62, 13.5, 13.75]]);
  });
});

describe("long loops do not drift or grow", () => {
  it("pass 1,000 starts exactly 1,000 periods after pass 0", () => {
    // An awkward period: summing it 1,000 times in floating point would drift.
    const period = 0.7 / 3;
    const { context, engine } = start([note("a", 60, 1, 1.1)], { loop: [1, 1 + period] });
    run(context, 240);
    const starts = context.oscillators.map((o) => o.startedAt!);
    expect(starts.length).toBeGreaterThan(1000);
    for (const pass of [1, 10, 100, 1000]) {
      expect(Math.abs(starts[pass] - (10 + pass * period))).toBeLessThan(1e-9);
    }
    const expected = 1 + ((context.currentTime - 10) % period);
    expect(engine.getPositionSeconds()).toBeCloseTo(expected, 6);
  });

  it("holds a bounded number of live nodes over ten minutes", () => {
    const chord = [60, 64, 67].map((pitch) => note(`n${pitch}`, pitch, 0, 1));
    const { context } = start(chord, { loop: [0, 1] });
    let most = 0;
    for (let minute = 0; minute < 10; minute += 1) {
      run(context, 60);
      const live = context.oscillators.filter((o) => o.stoppedAt! > context.currentTime);
      most = Math.max(most, live.length);
      expect(soundingAt(context, context.currentTime + 0.5)).toEqual([60, 64, 67]);
    }
    expect(most).toBeLessThanOrEqual(3 * 5);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("skips passes missed while the machine slept instead of replaying them", () => {
    const { context } = start([note("a", 60, 0, 0.5)], { loop: [0, 1] });
    const before = context.oscillators.length;
    context.advance(3600.25);
    vi.advanceTimersByTime(250);
    expect(context.oscillators.length - before).toBeLessThanOrEqual(5);
    expect(soundingAt(context, context.currentTime + 1.0)).toEqual([60]);
  });
});

describe("tempo, meter and speed", () => {
  const midi = (id: string, pitch: number, startTick: number, endTick: number) =>
    ({ id, pitch, startTick, endTick, voiceId: "voice-1" }) as MidiNote;
  // 120 bpm, then 60 bpm from tick 960, then 200 bpm from tick 1440.
  const tempoMap = buildTempoMap(
    [
      { tick: 0, microsecondsPerQuarter: 500_000 },
      { tick: 960, microsecondsPerQuarter: 1_000_000 },
      { tick: 1440, microsecondsPerQuarter: 300_000 },
    ],
    480,
  );
  const music = [
    midi("a", 60, 480, 960),
    midi("b", 62, 900, 1500), // crosses both changes
    midi("c", 64, 1440, 1920),
    midi("d", 65, 1920, 2400),
  ];
  const seconds = (tick: number) => tickToSeconds(tempoMap, tick);

  it("repeats a passage with tempo changes in exactly its own length", () => {
    const loop = loopOf(seconds(480), seconds(1920));
    const length = loop.endSeconds - loop.startSeconds;
    expect(length).toBeCloseTo(0.5 + 1 + 0.3, 12);
    const { context } = start(buildScheduledNotes(music, tempoMap, { startTick: 0 }), {
      loop: [loop.startSeconds, loop.endSeconds],
    });
    run(context, 6);
    // Independently, from the tempo of each stretch: beat, slow beat, fast beat.
    const pass = (at: number) =>
      [
        [60, at, at + 0.5],
        [62, at + (420 / 480) * 0.5, at + 0.5 + 1 + (60 / 480) * 0.3],
        [64, at + 1.5, at + 1.8],
      ].map(([pitch, from, to]) => [pitch, round(from), round(to)]);
    expect(heard(context, 15.3)).toEqual([...pass(10), ...pass(11.8), ...pass(13.6)]);
  });

  it("half speed doubles every time between events and changes no pitch", () => {
    const notes = buildScheduledNotes(music, tempoMap, { startTick: 0 });
    const full = start(notes);
    run(full.context, 5);
    const normal = heard(full.context);
    full.engine.stop();
    const half = start(notes, { rate: 0.5 });
    run(half.context, 10);
    expect(heard(half.context)).toEqual(
      normal.map(([pitch, from, to]) => [
        pitch,
        round(10 + (from - 10) * 2),
        round(10 + (to - 10) * 2),
      ]),
    );
  });
});

describe("live changes keep the passage going", () => {
  const passage = [
    note("bass", 36, 0, 4),
    note("m1", 72, 0, 1),
    note("m2", 74, 1, 2),
    note("m3", 76, 2, 3),
    note("m4", 77, 3, 4),
  ];

  it("changes speed at once, from the same place, without striking the held note again", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 1.5);
    engine.update({ rate: 0.5 });
    expect(engine.getPositionSeconds()).toBeCloseTo(1.5, 9);
    run(context, 1); // half a second of score
    expect(engine.getPositionSeconds()).toBeCloseTo(2, 9);
    // One attack for the bass; its end moved from 14 to 11.5 + 2.5 / 0.5.
    const bass = attacks(context, 36, 16);
    expect(bass).toHaveLength(1);
    expect(bass[0].stoppedAt).toBeCloseTo(16.5, 9);
    expect(soundingAt(context, 12.6)).toEqual([36, 76]);
    expect(soundingAt(context, 13.6)).toEqual([36, 76]);
    expect(soundingAt(context, 14.6)).toEqual([36, 77]);
  });

  it("an edited note is replaced and every other note is left alone", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 0.5);
    const before = context.oscillators.length;
    const edited = passage.map((n) => (n.id === "m3" ? note("m3", 79, 2.25, 3) : n));
    engine.update({ notes: edited });
    // Only m3 is new. Its old event never sounds.
    expect(context.oscillators.slice(before).map(pitchOf)).toEqual([79]);
    run(context, 3);
    expect(soundingAt(context, 12.1)).toEqual([36]);
    expect(soundingAt(context, 12.3)).toEqual([36, 79]);
    expect(heard(context).filter(([pitch]) => pitch === 76)).toEqual([]);
  });

  it("a deleted note stops, also when it is the one sounding", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 0.5);
    engine.update({ notes: passage.filter((n) => n.id !== "bass") });
    expect(soundingAt(context, 10.6)).toEqual([72]);
    run(context, 5);
    expect(soundingAt(context, 14.5)).toEqual([72]); // and it is not in the next pass
  });

  it("a resized sounding note is released at its new end without a new attack", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 0.5);
    engine.update({ notes: passage.map((n) => (n.id === "bass" ? note("bass", 36, 0, 2) : n)) });
    const bass = attacks(context, 36, 11);
    expect(bass).toHaveLength(1);
    expect(bass[0].stoppedAt).toBe(12);
  });

  it("a new timbre, as from a move to another track, starts with the next note", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 0.5);
    engine.update({ notes: passage.map((n) => ({ ...n, waveform: "triangle" as const })) });
    run(context, 4);
    const sounded = context.oscillators.filter((o) => o.startedAt! < o.stoppedAt!);
    const old = passage[0].waveform;
    expect(
      sounded
        .filter((o) => o.startedAt! < 14.5)
        .map((o) => [pitchOf(o), o.startedAt, o.type])
        .sort((a, b) => Number(a[1]) - Number(b[1]) || Number(a[0]) - Number(b[0])),
    ).toEqual([
      [36, 10, old], // both were sounding, and ring out as they were
      [72, 10, old],
      [74, 11, "triangle"],
      [76, 12, "triangle"],
      [77, 13, "triangle"],
      [36, 14, "triangle"],
      [72, 14, "triangle"],
    ]);
  });

  it("turning the loop on inside it goes on from the same place", () => {
    const { engine, context } = start(passage);
    run(context, 1.5);
    engine.update({ loop: loopOf(1, 3) });
    expect(engine.getPositionSeconds()).toBeCloseTo(1.5, 9);
    run(context, 1.75);
    expect(engine.getPositionSeconds()).toBeCloseTo(1.25, 9);
    // The held bass now ends with the loop and starts again with the next pass.
    expect(heard(context, 13).filter(([pitch]) => pitch === 36)).toEqual([[36, 10, 13]]);
    expect(soundingAt(context, 13.1)).toEqual([36, 74]);
  });

  it("turning it off plays on past its end, turning it on outside goes to its start", () => {
    const { engine, context } = start(passage, { loop: [0, 1] });
    run(context, 1.5);
    engine.update({ loop: null });
    run(context, 1);
    expect(engine.getPositionSeconds()).toBeCloseTo(1.5, 9);
    expect(soundingAt(context, context.currentTime)).toEqual([36, 74]);
    engine.update({ loop: loopOf(0, 1) });
    expect(engine.getPositionSeconds()).toBe(0);
    expect(soundingAt(context, context.currentTime + 0.1)).toEqual([36, 72]);
  });

  it("rapid toggling ends in one clean schedule", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 0.5);
    for (let index = 0; index < 50; index += 1) {
      engine.update({ loop: index % 2 === 0 ? null : loopOf(0, 4) });
      context.advance(0.001);
    }
    run(context, 6);
    for (const time of [11, 12.5, 13.5, 14.5, 15.5]) {
      const sounding = soundingAt(context, time);
      expect(new Set(sounding).size).toBe(sounding.length);
      expect(sounding).toHaveLength(2);
    }
    // The held note was never struck again.
    expect(context.oscillators.filter((o) => pitchOf(o) === 36 && o.startedAt! < 14)).toHaveLength(
      1,
    );
    expect(vi.getTimerCount()).toBe(1);
  });

  it("moving a boundary past the playhead goes to the new start", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 3.5);
    engine.update({ loop: loopOf(0, 2) });
    expect(engine.getPositionSeconds()).toBe(0);
    engine.update({ loop: loopOf(0, 2.5) }); // still inside: no jump
    context.advance(0.25);
    expect(engine.getPositionSeconds()).toBeCloseTo(0.25, 9);
  });

  it("an audibility change applies now and to every later pass", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 0.5);
    engine.setAudible((id) => id !== "bass");
    expect(soundingAt(context, 10.55)).toEqual([72]);
    run(context, 5);
    expect(soundingAt(context, 14.5)).toEqual([72]);
    engine.setAudible(everything);
    expect(soundingAt(context, context.currentTime)).toEqual([36, 74]);
  });

  it("many edits in a row leave neither stuck nor doubled notes", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    let current: ScheduledNote[] = [...passage];
    for (let index = 0; index < 200; index += 1) {
      const id = `m${(index % 4) + 1}`;
      current = current.map((n) =>
        n.id === id ? note(id, 70 + (index % 9), n.startSeconds, n.endSeconds) : n,
      );
      engine.update({ notes: current });
      run(context, 0.1, 0.1);
      const sounding = soundingAt(context, context.currentTime + 0.03);
      expect(sounding.length).toBeLessThanOrEqual(2);
    }
    engine.stop();
    expect(soundingAt(context, context.currentTime + 0.05)).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("matches a run started fresh, whatever changes led to it", () => {
    const { engine, context } = start(passage, { loop: [0, 4] });
    run(context, 0.5);
    engine.update({ rate: 0.75 });
    engine.update({ loop: loopOf(0, 3) });
    engine.setAudible((id) => id !== "m2");
    run(context, 2);
    engine.update({ loop: loopOf(0, 2), rate: 1 });
    engine.setAudible(everything);
    const position = engine.getPositionSeconds()!;
    const now = context.currentTime;
    run(context, 1);
    const changed = [0.1, 0.4, 0.9, 1.3, 1.7, 2.2].map((t) => soundingAt(context, now + t));

    const fresh = start(passage, { loop: [0, 2], from: position });
    run(fresh.context, 1);
    expect(changed).toEqual(
      [0.1, 0.4, 0.9, 1.3, 1.7, 2.2].map((t) => soundingAt(fresh.context, 10 + t)),
    );
  });
});

describe("stopping", () => {
  it("fades what sounds and cancels what does not, leaving nothing", () => {
    const { engine, context } = start([note("a", 60, 0, 2), note("b", 62, 1, 2)], { loop: [0, 2] });
    context.advance(0.5);
    engine.stop();
    expect(engine.getPositionSeconds()).toBeNull();
    const [a, b] = context.oscillators;
    expect(a.stoppedAt).toBeGreaterThan(10.5);
    expect(a.stoppedAt).toBeLessThan(10.53);
    expect(b.stoppedAt).toBe(10.5);
    const ramp = context.noteGains[0].gain.calls.filter((call) => call.kind === "ramp");
    expect(ramp[ramp.length - 1].value).toBe(0);
    expect(hz(60)).toBeCloseTo(a.frequency.value, 6);
  });
});
