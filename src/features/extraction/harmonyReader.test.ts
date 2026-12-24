import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HarmonyReading, ReadHarmonyRequest } from "../../domain/midi/harmonyReading";
import { EMPTY_HARMONY, tonalSegments } from "../../domain/midi/harmonyState";
import type { MidiNote } from "../../domain/midi/midiProject";
import { HarmonyReader, READ_DELAY_MS, type HarmonyInput } from "./harmonyReader";

const segments = tonalSegments(EMPTY_HARMONY, 100);
/** Inputs differ by identity, as the document's do; the pitch tells them apart here. */
const inputOf = (pitch: number): HarmonyInput => ({
  ppq: 480,
  segments,
  notes: [{ startTick: 0, endTick: 10, pitch, channel: 0 } as MidiNote],
});
const readingOf = (pitch: number) => ({ frameTicks: pitch }) as HarmonyReading;

function harness() {
  const calls: {
    request: ReadHarmonyRequest;
    resolve: (reading: HarmonyReading) => void;
    reject: (error: unknown) => void;
  }[] = [];
  const cancelled: string[] = [];
  const states: { frameTicks: number | null; busy: boolean; error: string }[] = [];
  let open = 0;
  let mostOpen = 0;
  const reader = new HarmonyReader({
    read: (request) =>
      new Promise((resolve, reject) => {
        open += 1;
        mostOpen = Math.max(mostOpen, open);
        calls.push({
          request,
          resolve: (reading) => (open--, resolve(reading)),
          reject: (error) => (open--, reject(error)),
        });
      }),
    cancel: (id) => cancelled.push(id),
    newRequestId: () => `r${calls.length + 1}`,
    onChange: ({ reading, busy, error }) =>
      states.push({ frameTicks: reading?.frameTicks ?? null, busy, error }),
  });
  return { reader, calls, cancelled, states, mostOpen: () => mostOpen };
}

const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const pitchOf = (request: ReadHarmonyRequest) => request.notes[0][2];

describe("HarmonyReader", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("reads at once the first time, then waits for a pause in the editing", async () => {
    const { reader, calls, states } = harness();
    reader.want(inputOf(1));
    await settle();
    calls[0].resolve(readingOf(1));
    await settle();
    expect(states[states.length - 1]).toEqual({ frameTicks: 1, busy: false, error: "" });
    for (let pitch = 2; pitch <= 30; pitch += 1) {
      reader.want(inputOf(pitch));
      await settle(READ_DELAY_MS / 2);
    }
    expect(calls).toHaveLength(1);
    await settle(READ_DELAY_MS);
    expect(calls.map(({ request }) => pitchOf(request))).toEqual([1, 30]);
  });

  it("never applies an answer to notes that have changed since", async () => {
    const { reader, calls, cancelled, states, mostOpen } = harness();
    reader.want(inputOf(1));
    await settle();
    reader.want(inputOf(2));
    expect(cancelled).toEqual(["r1"]);
    // The answer was already on its way.
    await settle(READ_DELAY_MS * 4);
    expect(calls).toHaveLength(1);
    calls[0].resolve(readingOf(1));
    await settle();
    expect(states.some(({ frameTicks }) => frameTicks === 1)).toBe(false);
    expect(calls.map(({ request }) => pitchOf(request))).toEqual([1, 2]);
    calls[1].resolve(readingOf(2));
    await settle();
    expect(states[states.length - 1]).toEqual({ frameTicks: 2, busy: false, error: "" });
    expect(mostOpen()).toBe(1);
  });

  it("waits its turn while the engine is busy, and reports a real failure", async () => {
    const { reader, calls, states } = harness();
    reader.want(inputOf(1));
    await settle();
    for (let refusal = 0; refusal < 20; refusal += 1) {
      calls[refusal].reject({ code: "ANALYSIS_BUSY", message: "busy" });
      await settle(5000);
      expect(calls).toHaveLength(refusal + 2);
    }
    calls[20].reject({ code: "INVALID_ANALYSIS_REQUEST", message: "Too long" });
    await settle(5000);
    expect(calls).toHaveLength(21);
    expect(states[states.length - 1]).toEqual({ frameTicks: null, busy: false, error: "Too long" });
    reader.want(inputOf(2));
    await settle(READ_DELAY_MS);
    expect(calls).toHaveLength(22);
  });

  it("reads again when a withdrawn input is wanted before its cancelled answer", async () => {
    const { reader, calls, states } = harness();
    const input = inputOf(1);
    reader.want(input);
    await settle();
    reader.want(null);
    reader.want(input);
    await settle();
    calls[0].reject({ code: "ANALYSIS_CANCELLED", message: "cancelled" });
    await settle();
    expect(calls).toHaveLength(2);
    calls[1].resolve(readingOf(1));
    await settle();
    expect(states[states.length - 1]).toEqual({ frameTicks: 1, busy: false, error: "" });
  });

  it("stops when nobody is looking, and does not read the same input again", async () => {
    const { reader, calls, cancelled } = harness();
    const input = inputOf(1);
    reader.want(input);
    await settle();
    reader.want(null);
    expect(cancelled).toEqual(["r1"]);
    calls[0].resolve(readingOf(1));
    await settle(5000);
    reader.want(input);
    await settle(5000);
    calls[1].resolve(readingOf(1));
    await settle();
    reader.want(null);
    reader.want({ ...input });
    await settle(5000);
    expect(calls).toHaveLength(2);
  });
});
