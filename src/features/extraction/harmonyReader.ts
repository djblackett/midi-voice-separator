import type { TonalSegment } from "../../domain/midi/harmonyState";
import type { HarmonyReading, ReadHarmonyRequest } from "../../domain/midi/harmonyReading";
import type { MidiNote } from "../../domain/midi/midiProject";

/** Everything a reading depends on. Mute, solo, selection and playback are not among it. */
export interface HarmonyInput {
  readonly ppq: number;
  readonly notes: readonly MidiNote[];
  readonly segments: readonly TonalSegment[];
}

export interface HarmonyReaderState {
  /** The newest finished reading, and what it was read from. */
  readonly reading: HarmonyReading | null;
  readonly input: HarmonyInput | null;
  readonly busy: boolean;
  readonly error: string;
}

export const IDLE_READER: HarmonyReaderState = {
  reading: null,
  input: null,
  busy: false,
  error: "",
};

/** Long enough to sit out a held arrow key, short enough to feel live. */
export const READ_DELAY_MS = 250;
/** While the engine is busy with other work, ever less often. */
const RETRY_DELAY_MS = 600;
const LONGEST_RETRY_DELAY_MS = 5_000;

export interface HarmonyReaderDependencies {
  readonly read: (request: ReadHarmonyRequest) => Promise<HarmonyReading>;
  readonly cancel: (requestId: string) => void;
  readonly newRequestId: () => string;
  readonly onChange: (state: HarmonyReaderState) => void;
}

export function sameHarmonyInput(left: HarmonyInput | null, right: HarmonyInput | null): boolean {
  return (
    left === right ||
    (left !== null &&
      right !== null &&
      left.ppq === right.ppq &&
      left.notes === right.notes &&
      left.segments === right.segments)
  );
}

function requestOf(input: HarmonyInput, requestId: string): ReadHarmonyRequest {
  return {
    requestId,
    ppq: input.ppq,
    notes: input.notes.map(({ startTick, endTick, pitch, channel }) => [
      startTick,
      endTick,
      pitch,
      channel,
    ]),
    declared: input.segments.map(({ startTick, tonality }) => ({
      start: startTick,
      mask: tonality?.mask ?? 0,
      tonic: tonality?.tonic ?? null,
    })),
  };
}

/**
 * Keeps one reading up to date with the newest input: it waits for a pause in the
 * editing, never has more than one request running, and drops every answer whose
 * input is no longer the newest. The last good reading stays available meanwhile,
 * with the input it belongs to, so that the view can show it as out of date.
 */
export class HarmonyReader {
  private state = IDLE_READER;
  private wanted: HarmonyInput | null = null;
  private running: {
    readonly id: string;
    readonly input: HarmonyInput;
    withdrawn: boolean;
  } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private retries = 0;

  constructor(private readonly dependencies: HarmonyReaderDependencies) {}

  /** The input to read, or `null` when nobody is looking. */
  want(input: HarmonyInput | null): void {
    if (input !== null && this.wanted !== null && sameHarmonyInput(input, this.wanted)) return;
    this.wanted = input;
    this.retries = 0;
    this.clearTimer();
    if (this.running && !sameHarmonyInput(this.running.input, input)) {
      this.running.withdrawn = true;
      this.dependencies.cancel(this.running.id);
    }
    if (input === null || sameHarmonyInput(input, this.state.input)) {
      this.publish({ busy: false, error: "" });
      return;
    }
    this.publish({ busy: true, error: "" });
    // The first reading has nothing to wait for.
    this.schedule(this.state.reading === null ? 0 : READ_DELAY_MS);
  }

  dispose(): void {
    this.want(null);
  }

  private publish(change: Partial<HarmonyReaderState>): void {
    const next = { ...this.state, ...change };
    const same = (Object.keys(next) as (keyof HarmonyReaderState)[]).every(
      (key) => next[key] === this.state[key],
    );
    if (same) return;
    this.state = next;
    this.dependencies.onChange(next);
  }

  private clearTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(delay: number): void {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.start();
    }, delay);
  }

  private async start(): Promise<void> {
    const input = this.wanted;
    // A run that was told to stop comes back here when it has.
    if (input === null || this.running) return;
    const id = this.dependencies.newRequestId();
    const run = { id, input, withdrawn: false };
    this.running = run;
    let reading: HarmonyReading | null = null;
    let failure: { readonly code?: string; readonly message?: string } | null = null;
    try {
      reading = await this.dependencies.read(requestOf(input, id));
    } catch (error) {
      failure = (error ?? {}) as { code?: string; message?: string };
    }
    this.running = null;
    if (this.wanted === null) return;
    if (!sameHarmonyInput(input, this.wanted)) {
      if (this.timer === null) this.schedule(0);
      return;
    }
    if (reading) {
      this.retries = 0;
      this.publish({ reading, input, busy: false, error: "" });
    } else if (failure?.code === "ANALYSIS_BUSY") {
      const delay = Math.min(RETRY_DELAY_MS * 2 ** this.retries, LONGEST_RETRY_DELAY_MS);
      this.retries += 1;
      this.schedule(delay);
    } else if (run.withdrawn) {
      // Told to stop for an input that is wanted again by now.
      if (this.timer === null) this.schedule(0);
    } else {
      this.publish({ busy: false, error: failure?.message ?? "The chords could not be read." });
    }
  }
}
