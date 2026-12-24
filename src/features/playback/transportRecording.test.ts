import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { FakeStretchRenderer } from "../reference-audio/fakeStretchRenderer";
import { FULL_VOLUMES, sourceLevels } from "../reference-audio/monitor";
import type { ReferenceSource } from "../reference-audio/referenceVoice";
import { NORMAL_AUDITION } from "./auditionMode";
import { FakeBuffer, FakeContext } from "./fakeAudioContext";
import { PlaybackEngine } from "./playbackEngine";
import { FULL_VOICE_MIX } from "./scheduledNotes";
import { Transport, type TransportInputs } from "./transport";

// The transport with a recording under it: 480 ticks are half a second.

const original = (globalThis as { window?: unknown }).window;
beforeEach(() => {
  (globalThis as { window?: unknown }).window = { AudioContext: FakeContext };
  vi.useFakeTimers();
});
afterEach(() => {
  (globalThis as { window?: unknown }).window = original;
  vi.useRealTimers();
});

const NOTE: MidiNote = {
  id: "n1",
  voiceId: "voice-1",
  sourceTrackIndex: 0,
  channel: 0,
  pitch: 60,
  velocity: 100,
  startTick: 0,
  endTick: 480,
  durationTicks: 480,
  assignmentConfidence: 1,
  assignmentReason: "USER_LOCKED",
};
const reference = (offset = 0): ReferenceSource => ({
  recording: new FakeBuffer(1, 8000 * 3, 8000) as unknown as AudioBuffer,
  attacks: new Float64Array(),
  map: { knots: [{ score: offset, audio: 0 }], scales: [1] },
});

function setUp(initial: Partial<TransportInputs> = {}) {
  const renderer = new FakeStretchRenderer();
  const transport = new Transport(new PlaybackEngine({ stretchRenderer: renderer }));
  let inputs: TransportInputs = {
    source: {
      sourceId: "document",
      lineageId: "song.mid",
      notes: [NOTE],
      ppq: 480,
      tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
      durationTicks: 8 * 480,
      mix: FULL_VOICE_MIX,
      scope: { type: "all" },
      presentationKeyByVoiceId: new Map(),
      loop: null,
    },
    instrument: "chiptune",
    audition: NORMAL_AUDITION,
    speed: 1,
    returnAtEnd: false,
    recording: { source: reference(), monitor: "recording", volumes: FULL_VOLUMES },
    ...initial,
  };
  const change = (next: Partial<TransportInputs>) => {
    inputs = { ...inputs, ...next };
    transport.setInputs(inputs);
    transport.applyInputs();
    transport.applyLevels();
  };
  change({});
  return {
    transport,
    change,
    renderer,
    source: inputs.source!,
    reason: () => transport.getState().blockedReason,
    levels: () =>
      FakeContext.current.gains
        .slice(0, 2)
        .map((gain) => gain.gain.at(FakeContext.current.currentTime + 1)),
  };
}
const run = (seconds: number) => {
  for (let step = 0; step < seconds * 20; step += 1) {
    FakeContext.current.advance(0.05);
    vi.advanceTimersByTime(50);
  }
};
const nothing = { mode: "selected", noteIds: new Set<string>() } as const;

it("plays the recording where the notes alone would refuse", () => {
  const { transport, change, reason, source } = setUp({ audition: nothing });
  transport.play();
  expect(transport.isRunning()).toBe(true);
  expect(reason()).toBeNull();
  change({ source: { ...source, notes: [] } });
  expect(transport.isRunning()).toBe(true);
  transport.stop();
  change({ recording: { source: null, monitor: "midi", volumes: FULL_VOLUMES } });
  transport.play();
  expect(transport.isRunning()).toBe(false);
});

it("goes on when switched to notes that are silent, and back", () => {
  const { transport, change, reason, levels } = setUp({ audition: nothing });
  const recording = { source: reference(), volumes: FULL_VOLUMES };
  change({ recording: { ...recording, monitor: "recording" } });
  transport.play();
  run(0.5);
  const tick = transport.getState().currentTick;
  change({ recording: { ...recording, monitor: "midi" } });
  expect(transport.isRunning()).toBe(true);
  expect(reason()).toBe("Select some notes to hear them");
  expect(levels()).toEqual([1, 0]);
  change({ recording: { ...recording, monitor: "both" } });
  expect(levels()).toEqual([0.5, 0.5]);
  change({ recording: { ...recording, monitor: "recording" } });
  expect(levels()).toEqual([0, 1]);
  expect(reason()).toBeNull();
  expect(transport.getState().currentTick).toBeCloseTo(tick, 6);
  expect(FakeContext.current.bufferSources).toHaveLength(1);
});

it("says when the recording does not reach the playhead or the loop", () => {
  const { transport, change, reason, source } = setUp({
    recording: { source: reference(1), monitor: "recording", volumes: FULL_VOLUMES },
  });
  transport.play();
  expect(reason()).toBe("The recording has not begun here");
  run(1.2);
  expect(reason()).toBeNull();
  change({
    source: { ...source, loop: { startTick: 0, endTick: 480 } },
  });
  expect(reason()).toBe("The recording does not reach the loop");
});

it("says when the recording cannot be slowed down, and plays the notes", () => {
  const { transport, change, reason, renderer } = setUp({
    speed: 0.5,
    recording: { source: reference(), monitor: "both", volumes: FULL_VOLUMES },
  });
  transport.play();
  expect(reason()).toBeNull();
  renderer.fail();
  expect(reason()).toMatch(/only be heard at 100%/);
  expect(transport.isRunning()).toBe(true);
  change({ speed: 1 });
  expect(reason()).toBeNull();
});

it("makes a clicked note audible while listening to the recording", () => {
  const { transport, levels } = setUp();
  transport.audition([NOTE]);
  expect(levels()).toEqual([1, 0]);
  transport.play();
  expect(levels()).toEqual([0, 1]);
});

it("never lets two sources add up to more than one of them", () => {
  for (const monitor of ["midi", "both", "recording"] as const) {
    const { midi, reference } = sourceLevels(monitor, FULL_VOLUMES);
    expect(midi + reference).toBe(1);
  }
});
