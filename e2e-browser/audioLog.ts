import type { Page } from "@playwright/test";
import type { Material, MaterialNote } from "../src/features/extraction/extractionTestMaterial";

// What the browser was actually told to sound: every oscillator with its pitch,
// start and stop on the audio clock, compared with times worked out here from the
// score. Nothing is taken from the application's own scheduling code.

export interface Sounded {
  readonly pitch: number;
  readonly start: number;
  readonly stop: number;
}

export async function installAudioLog(page: Page) {
  await page.addInitScript(() => {
    const entries: { hz: number; start: number; stop: number }[] = [];
    const known = new WeakMap<AudioScheduledSourceNode, { stop: number }>();
    let clock: BaseAudioContext | null = null;
    let live = 0;
    const { start, stop } = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function (when = 0) {
      clock = this.context;
      const entry = { hz: this.frequency.value, start: when, stop: Infinity };
      entries.push(entry);
      known.set(this, entry);
      live += 1;
      this.addEventListener("ended", () => (live -= 1));
      return start.call(this, when);
    };
    OscillatorNode.prototype.stop = function (when = 0) {
      const entry = known.get(this);
      if (entry) entry.stop = when;
      return stop.call(this, when);
    };
    Object.assign(window, {
      audioLog: { entries, now: () => clock?.currentTime ?? 0, live: () => live },
    });
  });
}

/** Everything that sounded or is scheduled to, without nodes cancelled before their start. */
export async function audio(page: Page) {
  return page.evaluate(() => {
    const { audioLog } = window as unknown as {
      audioLog: {
        entries: { hz: number; start: number; stop: number }[];
        now: () => number;
        live: () => number;
      };
    };
    return {
      now: audioLog.now(),
      live: audioLog.live(),
      created: audioLog.entries.length,
      sounded: audioLog.entries
        .filter(({ start, stop }) => stop > start)
        .map(({ hz, start, stop }) => ({
          pitch: Math.round(69 + 12 * Math.log2(hz / 440)),
          start,
          stop,
        })),
    };
  });
}

/** Score seconds of a tick, summed tempo by tempo. */
export function secondsAt(material: Material, tick: number): number {
  let seconds = 0;
  material.tempoChanges.forEach(({ tick: from, microsecondsPerQuarter }, index) => {
    const to = Math.min(tick, material.tempoChanges[index + 1]?.tick ?? Infinity);
    if (to > from) seconds += ((to - from) / material.ppq) * (microsecondsPerQuarter / 1e6);
  });
  return seconds;
}

/**
 * The attacks passes `from` to `to` should make, as "pitch@start-stop" from the first
 * attack of the run. A stop is the note's end or the loop's, whichever is first.
 */
export function expectedPasses(
  material: Material,
  notes: readonly MaterialNote[],
  [loopStart, loopEnd]: readonly [number, number],
  passes: number,
  rate = 1,
): string[] {
  const at = (tick: number) => secondsAt(material, tick);
  const period = at(loopEnd) - at(loopStart);
  return Array.from({ length: passes }, (_, pass) => pass)
    .flatMap((pass) =>
      notes
        .filter((note) => note.startTick < loopEnd && note.endTick > loopStart)
        .map((note) => ({
          pitch: note.pitch,
          start: (pass * period + at(Math.max(note.startTick, loopStart)) - at(loopStart)) / rate,
          stop: (pass * period + at(Math.min(note.endTick, loopEnd)) - at(loopStart)) / rate,
        })),
    )
    .map(key)
    .sort();
}

const key = ({ pitch, start, stop }: Sounded) => `${pitch}@${start.toFixed(2)}-${stop.toFixed(2)}`;

/** The attacks of a run between two times, relative to `origin`, in the same form. */
export function attacksOf(
  sounded: readonly Sounded[],
  origin: number,
  before = Infinity,
): string[] {
  return sounded
    .filter(({ start }) => start >= origin - 1e-3 && start < before - 1e-3)
    .map(({ pitch, start, stop }) => key({ pitch, start: start - origin, stop: stop - origin }))
    .sort();
}

/** Pitches sounding at an audio time. */
export const pitchesAt = (sounded: readonly Sounded[], time: number) =>
  [...new Set(sounded.filter((s) => s.start <= time && s.stop > time).map((s) => s.pitch))].sort(
    (a, b) => a - b,
  );
