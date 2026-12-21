import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { seededRandom } from "../extraction/extractionTestMaterial";
import { FakeContext, scheduledNote } from "./fakeAudioContext";
import { PlaybackEngine } from "./playbackEngine";
import type { ScheduledNote } from "./scheduledNotes";

// Random editing sessions against an independent model of what should be heard.
// The model knows only the score, the loop, the speed and what is audible, and
// steps its own position; it shares no code with the engine.

const original = (globalThis as { window?: unknown }).window;
beforeEach(() => {
  (globalThis as { window?: unknown }).window = { AudioContext: FakeContext };
  vi.useFakeTimers();
});
afterEach(() => {
  (globalThis as { window?: unknown }).window = original;
  vi.useRealTimers();
});

const LENGTH = 12;
/** Samples this close to an edge are skipped: fades, attacks and slivers live there. */
const EDGE = 0.045;

interface Model {
  notes: ScheduledNote[];
  loop: { startSeconds: number; endSeconds: number } | null;
  rate: number;
  audible: Set<string>;
  position: number;
}

function wrap(model: Model, position: number): number {
  const { loop } = model;
  if (!loop || position < loop.endSeconds) return position;
  const length = loop.endSeconds - loop.startSeconds;
  return loop.startSeconds + ((position - loop.startSeconds) % length);
}

/** The pitches at `ahead` seconds from now, or `null` too near an edge to say. */
function expectedAt(model: Model, ahead: number): number[] | null {
  const at = wrap(model, model.position + ahead * model.rate);
  const margin = EDGE * model.rate;
  const edges = model.loop ? [model.loop.startSeconds, model.loop.endSeconds] : [];
  for (const { startSeconds, endSeconds } of model.notes) edges.push(startSeconds, endSeconds);
  if (edges.some((edge) => Math.abs(edge - at) < margin)) return null;
  return model.notes
    .filter((n) => model.audible.has(n.id) && n.startSeconds <= at && n.endSeconds > at)
    .map((n) => n.pitch)
    .sort((a, b) => a - b);
}

it("sounds exactly what the score says after any sequence of changes", () => {
  let compared = 0;
  for (let seed = 1; seed <= 150; seed += 1) {
    const random = seededRandom(seed);
    const pick = (count: number) => Math.floor(random() * count);
    let nextId = 0;
    const newNote = () => {
      const start = random() * LENGTH;
      nextId += 1;
      return scheduledNote(`n${nextId}`, 30 + nextId, start, start + 0.1 + random() ** 3 * 8);
    };
    const newLoop = () => {
      const startSeconds = random() * (LENGTH - 1);
      return { startSeconds, endSeconds: startSeconds + 0.2 + random() * 4 };
    };
    const notes = Array.from({ length: 12 }, newNote);
    const model: Model = {
      notes,
      loop: random() < 0.6 ? newLoop() : null,
      rate: 1,
      audible: new Set(notes.map((n) => n.id)),
      position: 0,
    };
    model.position = model.loop?.startSeconds ?? 0;
    const engine = new PlaybackEngine();
    const isAudible = (id: string) => model.audible.has(id);
    engine.play(model.notes, "chiptune", isAudible, {
      fromSeconds: model.position,
      loop: model.loop,
    });
    const context = FakeContext.current;

    for (let step = 0; step < 14; step += 1) {
      const elapsed = 0.02 + random() * 0.7;
      context.advance(elapsed);
      vi.advanceTimersByTime(elapsed * 1000);
      model.position = wrap(model, model.position + elapsed * model.rate);
      const index = pick(model.notes.length);
      const target = model.notes[index];
      switch (pick(8)) {
        case 0:
          model.notes = model.notes.filter((n) => n !== target);
          if (model.notes.length === 0) model.notes = [newNote()];
          break;
        case 1: {
          const added = newNote();
          model.notes = [...model.notes, added];
          model.audible.add(added.id);
          break;
        }
        case 2: {
          const endSeconds = target.startSeconds + 0.1 + random() * 3;
          model.notes = model.notes.map((n) => (n === target ? { ...n, endSeconds } : n));
          break;
        }
        case 3: {
          const moved = scheduledNote(target.id, target.pitch + 40, 0, 0);
          const { startSeconds, endSeconds } = target;
          model.notes = model.notes.map((n) =>
            n === target ? { ...moved, startSeconds, endSeconds } : n,
          );
          break;
        }
        case 4:
          if (!model.audible.delete(target.id)) model.audible.add(target.id);
          break;
        case 5:
          model.rate = [0.5, 0.75, 1, 1.25][pick(4)];
          break;
        case 6:
          model.loop = model.loop && random() < 0.5 ? null : newLoop();
          break;
        case 7:
          model.audible = new Set(model.notes.filter(() => random() < 0.6).map((n) => n.id));
          break;
      }
      const { loop } = model;
      if (loop && (model.position < loop.startSeconds || model.position >= loop.endSeconds)) {
        model.position = loop.startSeconds;
      }
      engine.update({ notes: model.notes, loop: model.loop, rate: model.rate, isAudible });
      const now = context.currentTime;
      expect(engine.getPositionSeconds()).toBeCloseTo(model.position, 6);
      for (const ahead of [0.05, 0.3, 0.8, 1.4, 2.1, 2.8]) {
        const expected = expectedAt(model, ahead);
        if (expected === null) continue;
        const heard = context.oscillators
          .filter((o) => o.startedAt! <= now + ahead && o.stoppedAt! > now + ahead)
          .map((o) => Math.round(69 + 12 * Math.log2(o.frequency.value / 440)))
          .sort((a, b) => a - b);
        // Equal lists also mean no note is doubled.
        expect(heard, `seed ${seed}, step ${step}, ${ahead} s ahead`).toEqual(expected);
        compared += 1;
      }
    }
    engine.stop();
    expect(vi.getTimerCount()).toBe(0);
    const over = context.currentTime + 0.05;
    expect(context.oscillators.every((o) => o.stoppedAt! <= over)).toBe(true);
  }
  expect(compared).toBeGreaterThan(3000);
});
