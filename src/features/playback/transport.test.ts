import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { NORMAL_AUDITION } from "./auditionMode";
import { FakeContext } from "./fakeAudioContext";
import { PlaybackEngine, type Instrument } from "./playbackEngine";
import { FULL_VOICE_MIX, type LoopRegion } from "./scheduledNotes";
import { Transport, type PlaybackSource, type TransportInputs } from "./transport";

// The transport on a clock the test controls. 480 ticks are half a second, so a
// beat is 0.5 s and a bar of four beats 2 s. There is one note on every beat.

const BEAT = 480;
const BAR = 4 * BEAT;
const TEMPO = [{ tick: 0, microsecondsPerQuarter: 500_000 }];
const EVERYTHING = { type: "all" } as const;
const NO_KEYS: ReadonlyMap<string, string> = new Map();
const NOTES: readonly MidiNote[] = Array.from({ length: 32 }, (_, index) => ({
  id: `n${index}`,
  voiceId: "voice-1",
  sourceTrackIndex: 0,
  channel: 0,
  pitch: 40 + index,
  velocity: 100,
  startTick: index * BEAT,
  endTick: index * BEAT + BEAT / 2,
  durationTicks: BEAT / 2,
  assignmentConfidence: 1,
  assignmentReason: "USER_LOCKED",
}));

/** An engine whose piano is ready only when the test says so. */
class SlowPiano extends PlaybackEngine {
  ready = false;
  private waiting: { resolve: () => void; reject: (reason: Error) => void }[] = [];
  override isReady(instrument: Instrument) {
    return instrument !== "piano" || this.ready;
  }
  override prepare(instrument: Instrument) {
    return this.isReady(instrument)
      ? Promise.resolve()
      : new Promise<void>((resolve, reject) => this.waiting.push({ resolve, reject }));
  }
  async load() {
    this.ready = true;
    for (const { resolve } of this.waiting.splice(0)) resolve();
    await settle();
  }
  async fail() {
    for (const { reject } of this.waiting.splice(0)) reject(new Error("offline"));
    await settle();
  }
}
const settle = async () => {
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
};

const original = (globalThis as { window?: unknown }).window;
let contexts: FakeContext[] = [];
beforeEach(() => {
  contexts = [];
  class Counted extends FakeContext {
    constructor() {
      super();
      contexts.push(this);
    }
  }
  (globalThis as { window?: unknown }).window = { AudioContext: Counted };
  vi.useFakeTimers();
});
afterEach(() => {
  (globalThis as { window?: unknown }).window = original;
  vi.useRealTimers();
});

const source = (loop: LoopRegion | null = null, notes = NOTES): PlaybackSource => ({
  sourceId: "document",
  lineageId: "song.mid",
  notes,
  ppq: BEAT,
  tempoChanges: TEMPO,
  durationTicks: 8 * BAR,
  mix: FULL_VOICE_MIX,
  scope: EVERYTHING,
  presentationKeyByVoiceId: NO_KEYS,
  loop,
});

function setUp(initial: Partial<TransportInputs> = {}) {
  const engine = new SlowPiano();
  const transport = new Transport(engine);
  let inputs: TransportInputs = {
    source: source(),
    instrument: "chiptune",
    audition: NORMAL_AUDITION,
    speed: 1,
    returnAtEnd: false,
    ...initial,
  };
  const change = (next: Partial<TransportInputs>) => {
    inputs = { ...inputs, ...next };
    transport.setInputs(inputs);
    transport.applyInputs();
  };
  change({});
  return {
    engine,
    transport,
    change,
    phase: () => transport.getState().phase,
    tick: () => Math.round(transport.getState().currentTick),
    origin: () => Math.round(transport.getState().originTick),
  };
}

function run(seconds: number, step = 0.05) {
  for (let index = 0; index < Math.round(seconds / step); index += 1) {
    for (const context of contexts) context.advance(step);
    vi.advanceTimersByTime(step * 1000);
  }
}

/** Sound that goes on, or begins, more than a release after now. */
const lingering = () =>
  contexts.flatMap((context) =>
    context.oscillators.filter(
      (o) => o.startedAt! < o.stoppedAt! && o.stoppedAt! > context.currentTime + 0.05,
    ),
  ).length;
const created = () => contexts.reduce((sum, context) => sum + context.oscillators.length, 0);

/** Silent now, and still silent, with nothing new made, after ten more seconds. */
function expectSilence() {
  expect(lingering()).toBe(0);
  const before = created();
  run(10);
  expect(created()).toBe(before);
}

describe("ending playback", () => {
  for (const end of ["pause", "stop", "returnToStart"] as const) {
    it(`${end} cancels everything scheduled and makes nothing new`, () => {
      const { transport, phase } = setUp();
      transport.play();
      run(1);
      expect(lingering()).toBeGreaterThan(0);
      transport[end]();
      expect(phase()).toBe("stopped");
      expectSilence();
    });

    it(`${end} withdraws a start that is still waiting for the piano`, async () => {
      const { engine, transport, phase } = setUp({ instrument: "piano" });
      transport.play();
      expect(phase()).toBe("starting");
      expect(transport.isRunning()).toBe(true);
      transport[end]();
      expect(phase()).toBe("stopped");
      await engine.load();
      expect(phase()).toBe("stopped");
      expectSilence();
    });

    for (const offset of [-0.06, -0.01, 0, 0.01, 0.06]) {
      it(`${end} ${offset * 1000} ms from a loop's turn leaves no later pass`, () => {
        const { transport, phase } = setUp({ source: source({ startTick: 0, endTick: BAR }) });
        transport.play();
        run(4 + offset, 0.01);
        transport[end]();
        expect(phase()).toBe("stopped");
        expectSilence();
      });
    }
  }

  it("also ends a run that leaving the view would otherwise orphan", async () => {
    const { engine, transport } = setUp({ instrument: "piano" });
    transport.play();
    transport.dispose();
    await engine.load();
    expectSilence();
  });

  it("falls back to the synth when the piano fails, unless paused meanwhile", async () => {
    const kept = setUp({ instrument: "piano" });
    kept.transport.play();
    await kept.engine.fail();
    expect(kept.phase()).toBe("playing");
    kept.transport.stop();
    const withdrawn = setUp({ instrument: "piano" });
    withdrawn.transport.play();
    withdrawn.transport.pause();
    await withdrawn.engine.fail();
    expect(withdrawn.phase()).toBe("stopped");
    expectSilence();
  });
});

describe("rapid commands", () => {
  const toggle = (transport: Transport) =>
    transport.isRunning() ? transport.pause() : transport.play();

  it("an even number of toggles with nothing between them is silent", () => {
    const { transport, phase } = setUp();
    for (let count = 0; count < 20; count += 1) toggle(transport);
    expect(phase()).toBe("stopped");
    expectSilence();
    toggle(transport);
    expect(phase()).toBe("playing");
  });

  it("the same while the piano loads: only the last wish counts", async () => {
    const even = setUp({ instrument: "piano" });
    for (let count = 0; count < 6; count += 1) toggle(even.transport);
    await even.engine.load();
    expect(even.phase()).toBe("stopped");
    expectSilence();
    const odd = setUp({ instrument: "piano" });
    for (let count = 0; count < 5; count += 1) toggle(odd.transport);
    await odd.engine.load();
    expect(odd.phase()).toBe("playing");
  });

  it("random commands and changes always end silent after a pause", async () => {
    let seed = 7;
    const random = (limit: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * limit);
    };
    for (let round = 0; round < 60; round += 1) {
      const { engine, transport, change, phase } = setUp();
      const loop = { startTick: BAR, endTick: 2 * BAR };
      for (let step = 0; step < 12; step += 1) {
        switch (random(9)) {
          case 0:
          case 1:
            toggle(transport);
            break;
          case 2:
            transport.seek(random(8 * BAR));
            break;
          case 3:
            transport.restart();
            break;
          case 4:
            change({ source: source(random(2) ? loop : null, NOTES.slice(random(8))) });
            break;
          case 5:
            change({ speed: [0.5, 1, 1.25][random(3)] });
            break;
          case 6:
            change({ instrument: random(2) ? "piano" : "chiptune" });
            transport.applyInstrument();
            break;
          case 7:
            transport.audition(NOTES.slice(0, 2));
            break;
          case 8:
            run(random(10) / 10);
            break;
        }
      }
      transport.pause();
      transport.returnToStart();
      // Nothing that arrives late may bring it back.
      change({ source: source(loop), speed: 0.75 });
      await engine.fail();
      expect(phase(), `round ${round}`).toBe("stopped");
      expectSilence();
    }
  });
});

describe("changes around a pause", () => {
  it("a change of notes, scope, loop, speed or tempo never restarts a paused transport", () => {
    const { transport, change, phase } = setUp();
    transport.play();
    run(1);
    transport.pause();
    change({ source: source(null, NOTES.slice(4)) });
    change({ source: source({ startTick: BAR, endTick: 2 * BAR }), speed: 0.5 });
    change({
      audition: { mode: "selected", noteIds: new Set(["n9"]), eligibleIds: new Set(["n9"]) },
    });
    change({
      source: { ...source(), tempoChanges: [{ tick: 0, microsecondsPerQuarter: 400_000 }] },
    });
    expect(phase()).toBe("stopped");
    expectSilence();
  });

  it("an audible change made in the same moment as the pause does not outlive it", () => {
    for (const pauseFirst of [true, false]) {
      const { transport, change } = setUp({ source: source({ startTick: 0, endTick: BAR }) });
      transport.play();
      run(1.9);
      if (pauseFirst) transport.pause();
      change({
        audition: {
          mode: "exclude",
          noteIds: new Set(["n0"]),
          eligibleIds: new Set(NOTES.map(({ id }) => id)),
        },
      });
      if (!pauseFirst) transport.pause();
      expectSilence();
    }
  });

  it("a preview blip after a pause is short, and is not a run", () => {
    const { transport, phase } = setUp();
    transport.play();
    run(1);
    transport.pause();
    transport.audition(NOTES.slice(0, 1));
    expect(phase()).toBe("stopped");
    run(1);
    expectSilence();
  });

  it("choosing the synth while the piano loads starts at once, and only once", async () => {
    const { engine, transport, change, phase } = setUp({ instrument: "piano" });
    transport.play();
    change({ instrument: "chiptune" });
    transport.applyInstrument();
    expect(phase()).toBe("playing");
    const before = created();
    await engine.load();
    expect(created()).toBe(before);
  });
});

describe("where playback rests", () => {
  it("returns to where it began, and pauses where it is", () => {
    const { transport, tick, origin } = setUp();
    transport.seek(2 * BAR);
    transport.play();
    run(1);
    transport.pause();
    expect(tick()).toBe(2 * BAR + 2 * BEAT);
    // Going on from a pause keeps the starting position.
    transport.play();
    run(1);
    expect(origin()).toBe(2 * BAR);
    transport.returnToStart();
    expect(tick()).toBe(2 * BAR);
    // Asked again there: the beginning of the piece.
    transport.returnToStart();
    expect(tick()).toBe(0);
    expect(origin()).toBe(0);
  });

  it("returns to the loop start with a loop, wherever in it playback began", () => {
    const { transport, change, tick } = setUp({
      source: source({ startTick: 2 * BAR, endTick: 4 * BAR }),
    });
    transport.seek(3 * BAR);
    transport.play();
    expect(tick()).toBe(3 * BAR);
    run(0.5);
    transport.returnToStart();
    expect(tick()).toBe(2 * BAR);
    transport.returnToStart();
    expect(tick()).toBe(2 * BAR);
    // With the loop off meanwhile, back to where playback began.
    transport.seek(3 * BAR);
    transport.play();
    change({ source: source() });
    run(0.5);
    transport.returnToStart();
    expect(tick()).toBe(3 * BAR);
  });

  it("a seek is the new starting position, playing, paused or stopped", () => {
    const { transport, tick } = setUp();
    transport.play();
    run(1);
    transport.seek(5 * BAR);
    run(0.5);
    expect(tick()).toBeGreaterThan(5 * BAR);
    transport.returnToStart();
    expect(tick()).toBe(5 * BAR);
    transport.play();
    run(0.5);
    transport.pause();
    transport.seek(BAR);
    transport.play();
    run(0.5);
    transport.returnToStart();
    expect(tick()).toBe(BAR);
  });

  it("a seek that leaves the loop plays there at once, and the loop can come back", () => {
    const loop = { startTick: 2 * BAR, endTick: 3 * BAR };
    const { transport, change, tick } = setUp({ source: source(loop) });
    transport.play();
    transport.seek(5 * BAR, { leaveLoop: true });
    expect(tick()).toBe(5 * BAR);
    run(3);
    expect(tick()).toBeGreaterThan(6 * BAR);
    change({ source: source() });
    change({ source: source(loop) });
    expect(tick()).toBe(2 * BAR);
    // Without it, playback stays in the loop, as the separation editor expects.
    transport.seek(5 * BAR);
    expect(tick()).toBe(2 * BAR);
  });

  it("restart plays from the loop, or from the starting position even after a pause", () => {
    const { transport, change, tick, phase } = setUp();
    transport.seek(BAR);
    transport.play();
    run(1);
    transport.pause();
    transport.restart();
    expect([phase(), tick()]).toEqual(["playing", BAR]);
    change({ source: source({ startTick: 4 * BAR, endTick: 5 * BAR }) });
    run(0.5);
    transport.restart();
    expect(tick()).toBe(4 * BAR);
  });

  it("at the end of the piece rests there, or goes back if asked to", () => {
    for (const returnAtEnd of [false, true]) {
      const { transport, tick, phase } = setUp({ returnAtEnd });
      transport.playFrom(7 * BAR);
      run(3);
      expect(phase()).toBe("stopped");
      expect(tick()).toBe(returnAtEnd ? 7 * BAR : 8 * BAR);
      transport.play();
      expect(tick()).toBe(returnAtEnd ? 7 * BAR : 0);
    }
  });

  it("keeps the running clock when paste extends the piece and undo restores its length", () => {
    const { transport, change, phase, tick, origin } = setUp();
    transport.playFrom(3 * BAR);
    for (const durationTicks of [12 * BAR, 8 * BAR]) {
      change({ source: { ...source(), durationTicks } });
      expect([phase(), tick(), origin()]).toEqual(["playing", 3 * BAR, 3 * BAR]);
    }
  });

  it("another piece starts from the beginning, stopped", () => {
    const { transport, change, tick, origin, phase } = setUp();
    transport.playFrom(3 * BAR);
    change({ source: { ...source(), lineageId: "other.mid" } });
    expect([phase(), tick(), origin()]).toEqual(["stopped", 0, 0]);
    expectSilence();
  });
});
