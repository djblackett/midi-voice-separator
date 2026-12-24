import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReferenceMap } from "../../domain/audio/referenceAlignment";
import { seededRandom } from "../extraction/extractionTestMaterial";
import { FakeBuffer, FakeContext, FakeGain, scheduledNote } from "../playback/fakeAudioContext";
import { PlaybackEngine } from "../playback/playbackEngine";
import { FakeStretchRenderer } from "./fakeStretchRenderer";
import type { ReferenceSource } from "./referenceVoice";

// What of the recording sounds when, read from the audio graph the engine builds. In
// these recordings every sample holds its own time, so a source's place can be read off.

const original = (globalThis as { window?: unknown }).window;
beforeEach(() => {
  (globalThis as { window?: unknown }).window = { AudioContext: FakeContext };
  vi.useFakeTimers();
});
afterEach(() => {
  (globalThis as { window?: unknown }).window = original;
  vi.useRealTimers();
});

const RATE = 8000;
const LEAD = 0.025;

function recordingOf(seconds: number): AudioBuffer {
  const buffer = new FakeBuffer(1, Math.round(seconds * RATE), RATE);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = index / RATE;
  return buffer as unknown as AudioBuffer;
}

/** The recording's second 0 at score second `offset`, going by `scale` times as fast. */
const mapOf = (offset: number, scale = 1): ReferenceMap => ({
  knots: [{ score: offset, audio: 0 }],
  scales: [scale],
});
const source = (seconds = 60, offset = 0, scale = 1): ReferenceSource => ({
  recording: recordingOf(seconds),
  attacks: new Float64Array(),
  map: mapOf(offset, scale),
});

const settle = async () => {
  for (let turn = 0; turn < 60; turn += 1) await Promise.resolve();
};

interface Heard {
  readonly place: number;
  readonly level: number;
}

/** The places of the recording sounding at `time`, with the level each reaches its bus at. */
function heardAt(context: FakeContext, time: number): Heard[] {
  const heard: Heard[] = [];
  for (const node of context.bufferSources) {
    const place = node.placeAt(time);
    if (place === null || !(node.target instanceof FakeGain)) continue;
    const level = node.target.gain.at(time);
    if (level < 1e-6) continue;
    const buffer = node.buffer!;
    const exact = place * buffer.sampleRate;
    const index = Math.min(buffer.length - 1, Math.floor(exact));
    const data = buffer.getChannelData(0);
    const next = Math.min(buffer.length - 1, index + 1);
    heard.push({ place: data[index] + (data[next] - data[index]) * (exact - index), level });
  }
  return heard;
}

/** Sources that sound, or will, more than a fade after now. */
const playing = (context: FakeContext) =>
  context.bufferSources.filter((node) => {
    const end = node.startedAt! + node.buffer!.duration - node.offset;
    return Math.min(node.stoppedAt ?? Infinity, end) > context.currentTime + 0.05;
  });

function pass(context: FakeContext, seconds: number) {
  context.advance(seconds);
  vi.advanceTimersByTime(seconds * 1000);
}

describe("recording and notes on one clock", () => {
  const score = [scheduledNote("a", 60, 1, 2), scheduledNote("b", 62, 4, 5)];

  it("starts both a moment ahead, at the same instant", () => {
    const engine = new PlaybackEngine();
    engine.play(score, "chiptune", undefined, { fromSeconds: 1, reference: source() });
    const context = FakeContext.current;
    const start = 10 + LEAD;
    expect(context.oscillators[0].startedAt).toBeCloseTo(start, 9);
    expect(heardAt(context, start)).toEqual([{ place: expect.closeTo(1, 6), level: 1 }]);
    expect(heardAt(context, start - 0.004)).toEqual([]);
    expect(engine.getPositionSeconds()).toBe(1);
    pass(context, 0.5);
    expect(engine.getPositionSeconds()).toBeCloseTo(1.475, 9);
  });

  it("does not delay anything without a recording", () => {
    const engine = new PlaybackEngine();
    engine.play(score, "chiptune", undefined, { fromSeconds: 1 });
    expect(FakeContext.current.oscillators[0].startedAt).toBe(10);
  });

  it("waits for a recording that begins later, and lets one that ends run out", () => {
    const engine = new PlaybackEngine();
    engine.play(score, "chiptune", undefined, { reference: source(2, 1.5) });
    const context = FakeContext.current;
    const at = (seconds: number) => heardAt(context, 10 + LEAD + seconds);
    expect(at(1.4)).toEqual([]);
    expect(at(1.6)[0].place).toBeCloseTo(0.1, 4);
    expect(at(3.4)[0].place).toBeCloseTo(1.9, 4);
    expect(at(3.6)).toEqual([]);
  });

  it("leaves the recording alone when notes are edited, muted or change their sound", () => {
    const engine = new PlaybackEngine();
    const reference = source();
    engine.play(score, "chiptune", undefined, {
      reference,
      loop: { startSeconds: 0, endSeconds: 4 },
    });
    const context = FakeContext.current;
    pass(context, 1.2);
    const before = [...context.bufferSources];
    const calls = context.gains
      .filter((gain) => before.some((node) => node.target === gain))
      .map((gain) => gain.gain.calls.length);
    for (let edit = 0; edit < 20; edit += 1) {
      engine.update({ notes: [scheduledNote("a", 60 + edit, 1, 2 + edit / 10)] });
      engine.update({ isAudible: () => edit % 2 === 0, reference });
    }
    expect(context.bufferSources).toEqual(before);
    expect(
      context.gains
        .filter((gain) => before.some((node) => node.target === gain))
        .map((gain) => gain.gain.calls.length),
    ).toEqual(calls);
  });

  it("changes levels without scheduling anything", () => {
    const engine = new PlaybackEngine();
    engine.play(score, "chiptune", undefined, { reference: source() });
    const context = FakeContext.current;
    pass(context, 1.2);
    const [nodes, oscillators] = [context.bufferSources.length, context.oscillators.length];
    const [midi, reference] = context.gains;
    engine.setLevels({ midi: 0, reference: 1 });
    expect(midi.gain.at(context.currentTime + 0.004)).toBeCloseTo(0.5, 6);
    expect(midi.gain.at(context.currentTime + 0.01)).toBe(0);
    // Back in the middle of the ramp: on from where it was, without a step.
    context.currentTime += 0.004;
    engine.setLevels({ midi: 1, reference: 0 });
    expect(midi.gain.at(context.currentTime)).toBeCloseTo(0.5, 6);
    expect(midi.gain.at(context.currentTime + 0.01)).toBe(1);
    expect(reference.gain.at(context.currentTime + 0.01)).toBe(0);
    expect([context.bufferSources.length, context.oscillators.length]).toEqual([
      nodes,
      oscillators,
    ]);
  });

  it("starts exactly on the loop start in every pass, without drifting", () => {
    const engine = new PlaybackEngine();
    const loop = { startSeconds: 3, endSeconds: 4.1 };
    engine.play([], "chiptune", undefined, { fromSeconds: 3, loop, reference: source() });
    const context = FakeContext.current;
    let latest = 0;
    for (let step = 0; step < 4000; step += 1) {
      pass(context, 0.25);
      const now = context.currentTime;
      const elapsed = now - 10 - LEAD;
      const index = Math.ceil(elapsed / 1.1);
      const start = 10 + LEAD + index * 1.1;
      const [heard] = heardAt(context, start + 1e-6);
      expect(Math.abs(heard.place - 3)).toBeLessThan(1e-5);
      expect(heard.level).toBeCloseTo(1, 6);
      latest = index;
    }
    expect(latest).toBeGreaterThan(900);
    // Nothing is left behind by those passes.
    expect(playing(context).length).toBeLessThan(6);
    expect(context.bufferSources.filter((node) => node.target !== null).length).toBeLessThan(8);
  });

  it("plays every pass to its end, also when notes are edited just before it", async () => {
    for (const rate of [1, 0.75]) {
      const engine = new PlaybackEngine({ stretchRenderer: new FakeStretchRenderer() });
      const loop = { startSeconds: 3, endSeconds: 3.99 };
      const reference = source();
      engine.play(score, "chiptune", undefined, { fromSeconds: 3, loop, reference, rate });
      const context = FakeContext.current;
      await settle();
      const period = 0.99 / rate;
      const start = context.bufferSources[0].startedAt! + 0.003;
      const silent: number[] = [];
      for (let step = 1; step < 1500; step += 1) {
        pass(context, 0.01);
        await settle();
        if (step % 7 === 0) engine.update({ notes: [scheduledNote("a", 60 + (step % 5), 1, 2)] });
        const time = context.currentTime + 0.002;
        const level = heardAt(context, time).reduce((sum, heard) => sum + heard.level, 0);
        const toEdge = (((time - start) % period) + period) % period;
        if (time > start + 0.01 && toEdge < period - 0.004 && level < 0.9) silent.push(time);
      }
      expect(silent).toEqual([]);
      engine.stop();
    }
  });

  it("goes on sounding while alignment or speed change faster than stretching begins", async () => {
    const recording = recordingOf(60);
    const engine = new PlaybackEngine({ stretchRenderer: new FakeStretchRenderer() });
    const shifted = (offset: number): ReferenceSource => ({
      recording,
      attacks: new Float64Array(),
      map: mapOf(offset),
    });
    engine.play([], "chiptune", undefined, { reference: shifted(0), rate: 0.75, fromSeconds: 5 });
    const context = FakeContext.current;
    await settle();
    pass(context, 0.5);
    for (let step = 1; step <= 40; step += 1) {
      engine.update({ reference: shifted(step / 1000) });
      await settle();
      for (let part = 0; part < 4; part += 1) {
        const levels = heardAt(context, context.currentTime).map(({ level }) => level);
        expect(levels.reduce((sum, level) => sum + level, 0)).toBeGreaterThan(0.9);
        expect(levels.length).toBeLessThan(3);
        pass(context, 0.01);
      }
    }
    // The last change is what stays, alone.
    pass(context, 0.2);
    await settle();
    const [heard, ...others] = heardAt(context, context.currentTime);
    expect(others).toEqual([]);
    expect(heard.place).toBeCloseTo(engine.getPositionSeconds()! - 0.04, 2);
    engine.stop();
    expect(heardAt(context, context.currentTime + 0.05)).toEqual([]);
  });

  it("starts a recording that begins long after the last note", () => {
    const engine = new PlaybackEngine();
    engine.play([scheduledNote("a", 60, 0, 1)], "chiptune", undefined, {
      reference: source(20, 8),
    });
    const context = FakeContext.current;
    for (let step = 0; step < 36; step += 1) pass(context, 0.25);
    expect(heardAt(context, context.currentTime)[0].place).toBeCloseTo(9 - LEAD - 8, 3);
  });

  it("is silent after stop, also when a piece was still being stretched", async () => {
    const renderer = new FakeStretchRenderer();
    renderer.isHeld = true;
    const engine = new PlaybackEngine({ stretchRenderer: renderer });
    engine.play([], "chiptune", undefined, { reference: source(), rate: 0.5 });
    const context = FakeContext.current;
    pass(context, 0.1);
    engine.stop();
    await renderer.release();
    expect(context.bufferSources).toHaveLength(0);
    expect(renderer.openStreams).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("joins where the music is when stretching takes too long", async () => {
    const renderer = new FakeStretchRenderer();
    renderer.isHeld = true;
    const engine = new PlaybackEngine({ stretchRenderer: renderer });
    engine.play([], "chiptune", undefined, { fromSeconds: 5, reference: source(), rate: 0.5 });
    const context = FakeContext.current;
    pass(context, 0.3);
    await renderer.release();
    const now = context.currentTime;
    expect(heardAt(context, now + 0.005)).toEqual([]);
    const [heard] = heardAt(context, now + 0.1);
    expect(heard.level).toBe(1);
    // The start was 0.08 s ahead.
    expect(heard.place).toBeCloseTo(5 + (0.3 - 0.08 + 0.1) * 0.5, 3);
  });

  it("is silent rather than at another pitch when stretching is impossible", async () => {
    const renderer = new FakeStretchRenderer();
    const engine = new PlaybackEngine({ stretchRenderer: renderer });
    const reference = source();
    engine.play([], "chiptune", undefined, { reference });
    renderer.fail();
    expect(engine.cannotStretch).toBe(true);
    const context = FakeContext.current;
    pass(context, 1);
    engine.update({ rate: 0.5 });
    await settle();
    expect(heardAt(context, context.currentTime + 0.5)).toEqual([]);
    engine.update({ rate: 1 });
    expect(heardAt(context, context.currentTime + 0.5)).toHaveLength(1);
  });
});

it("sounds the right place of the recording after any sequence of changes", async () => {
  // The model knows the loop, the speed and the alignment, and steps its own position.
  let compared = 0;
  let worst = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    const random = seededRandom(seed);
    const pick = <T>(...options: T[]) => options[Math.floor(random() * options.length)];
    const newLoop = () => {
      const startSeconds = random() * 20;
      return { startSeconds, endSeconds: startSeconds + 0.3 + random() * 5 };
    };
    const recording = recordingOf(20);
    const newMap = () => ({
      offset: (random() - 0.3) * 8,
      scale: pick(1, 1, 1, 0.8, 1.02, 1.5),
    });
    let loop = random() < 0.6 ? newLoop() : null;
    let rate = pick(1, 1, 0.5, 0.75, 1.25);
    let aligned: { offset: number; scale: number } | null = newMap();
    let position = loop?.startSeconds ?? random() * 10;
    const reference = (): ReferenceSource | null =>
      aligned && {
        recording,
        attacks: new Float64Array(),
        map: mapOf(aligned.offset, aligned.scale),
      };
    const renderer = new FakeStretchRenderer();
    const engine = new PlaybackEngine({ stretchRenderer: renderer });
    engine.play([], "chiptune", undefined, {
      fromSeconds: position,
      loop,
      rate,
      reference: reference(),
    });
    const context = FakeContext.current;
    await settle();
    // Until the anchor time the position waits.
    pass(context, 0.1);
    position = engine.getPositionSeconds()!;
    const wrap = (at: number) =>
      loop && at >= loop.endSeconds
        ? loop.startSeconds + ((at - loop.startSeconds) % (loop.endSeconds - loop.startSeconds))
        : at;
    for (let step = 0; step < 14; step += 1) {
      const elapsed = 0.02 + random() * 0.9;
      pass(context, elapsed);
      await settle();
      position = wrap(position + elapsed * rate);
      switch (pick("loop", "rate", "align", "remove", "nothing", "seek")) {
        case "loop":
          loop = loop && random() < 0.5 ? null : newLoop();
          break;
        case "rate":
          rate = pick(1, 0.5, 0.75, 1.25);
          break;
        case "align":
          aligned = newMap();
          break;
        case "remove":
          aligned = aligned ? null : newMap();
          break;
        case "seek":
          engine.stop();
          position = loop?.startSeconds ?? random() * 15;
          engine.play([], "chiptune", undefined, {
            fromSeconds: position,
            loop,
            rate,
            reference: reference(),
          });
          await settle();
          pass(context, 0.1);
          await settle();
          position = engine.getPositionSeconds()!;
          break;
      }
      if (loop && (position < loop.startSeconds || position >= loop.endSeconds)) {
        position = loop.startSeconds;
      }
      const now = context.currentTime;
      engine.update({ loop, rate, reference: reference() });
      await settle();
      expect(engine.getPositionSeconds()).toBeCloseTo(position, 6);
      for (const ahead of [0.12, 0.3, 0.77, 1.4, 2.2, 2.8]) {
        const at = wrap(position + ahead * rate);
        const label = `seed ${seed}, step ${step}, ${ahead} s ahead`;
        const margin = 0.03 * rate;
        const edges = loop ? [loop.startSeconds, loop.endSeconds] : [];
        if (aligned) edges.push(aligned.offset, aligned.offset + 20 / aligned.scale);
        if (edges.some((edge) => Math.abs(edge - at) < margin)) continue;
        const place = aligned ? (at - aligned.offset) * aligned.scale : -1;
        const heard = heardAt(context, now + ahead);
        if (place < 0 || place > 20) {
          expect(heard, label).toEqual([]);
          continue;
        }
        expect(heard, label).toHaveLength(1);
        expect(heard[0].level, label).toBeCloseTo(1, 6);
        const error = Math.abs(heard[0].place - place);
        expect(error, label).toBeLessThan(0.0005);
        worst = Math.max(worst, error);
        compared += 1;
      }
      // A buffer asked to start in the past would be late for good.
      for (const node of context.bufferSources) {
        expect(node.startedAt! - node.askedAt, label0(seed, step)).toBeGreaterThan(0.002);
      }
    }
    engine.stop();
    await settle();
    expect(vi.getTimerCount()).toBe(0);
    expect(playing(context)).toHaveLength(0);
    expect(renderer.openStreams).toBe(0);
  }
  expect(compared).toBeGreaterThan(1500);
  expect(worst).toBeLessThan(0.0005);
}, 30_000);

const label0 = (seed: number, step: number) => `seed ${seed}, step ${step}`;
