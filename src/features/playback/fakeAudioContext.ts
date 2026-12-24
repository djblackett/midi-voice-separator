import type { ScheduledNote } from "./scheduledNotes";

// A recording stand-in for Web Audio. It keeps no sound, only the facts the
// engine decides: which oscillators exist, when each starts and stops, and the
// gain automation applied to them.

interface FakeEvent {
  readonly kind: "set" | "ramp";
  readonly value: number;
  readonly time: number;
}

/** A parameter that follows its automation as Web Audio specifies it. */
export class FakeParam {
  readonly calls: { kind: string; value?: number; time: number }[] = [];
  private events: FakeEvent[] = [];
  constructor(
    private base = 0,
    private readonly clock: () => number = () => 0,
  ) {}
  get value() {
    return this.at(this.clock());
  }
  set value(value: number) {
    this.base = value;
  }
  /** Its value at `time`, as far as is decided now. */
  at(time: number) {
    let [value, since] = [this.base, -Infinity];
    for (const event of this.events) {
      if (event.time > time) {
        if (event.kind === "set" || since === -Infinity) return value;
        return value + ((event.value - value) * (time - since)) / (event.time - since);
      }
      [value, since] = [event.value, event.time];
    }
    return value;
  }
  private add(event: FakeEvent) {
    // In time order; what is added later comes after what has the same time.
    const index = this.events.findIndex(({ time }) => time > event.time);
    this.events.splice(index < 0 ? this.events.length : index, 0, event);
    this.calls.push({ ...event });
  }
  setValueAtTime(value: number, time: number) {
    this.add({ kind: "set", value, time });
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.add({ kind: "ramp", value, time });
  }
  cancelScheduledValues(time: number) {
    this.events = this.events.filter((event) => event.time < time);
    this.calls.push({ kind: "cancel", time });
  }
}

/** Sample values are kept, so a test can tell which part of a recording is played. */
export class FakeBuffer {
  private readonly data: Float32Array[];
  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.data = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  get duration() {
    return this.length / this.sampleRate;
  }
  getChannelData(channel: number) {
    return this.data[channel];
  }
  copyToChannel(source: Float32Array, channel: number, start = 0) {
    this.data[channel].set(source.subarray(0, this.length - start), start);
  }
  copyFromChannel(target: Float32Array, channel: number, start = 0) {
    target.set(this.data[channel].subarray(start, start + target.length));
  }
}

export class FakeNode {
  target: FakeNode | null = null;
  connect(target?: FakeNode) {
    this.target = target ?? null;
  }
  disconnect() {
    this.target = null;
  }
}

export class FakeGain extends FakeNode {
  readonly gain: FakeParam;
  constructor(clock?: () => number) {
    super();
    this.gain = new FakeParam(1, clock);
  }
}

class FakeSource extends FakeNode {
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  private listeners: (() => void)[] = [];
  start(when: number) {
    this.startedAt = when;
  }
  stop(when = 0) {
    this.stoppedAt = when;
  }
  addEventListener(_type: string, listener: () => void) {
    this.listeners.push(listener);
  }
  finish() {
    for (const listener of this.listeners) listener();
    this.listeners = [];
  }
  finishIfOver(time: number) {
    if (this.stoppedAt !== null && this.stoppedAt <= time) this.finish();
  }
}

export class FakeOscillator extends FakeSource {
  type = "square";
  readonly frequency = new FakeParam();
}

export class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer | null = null;
  readonly playbackRate = new FakeParam(1);
  offset = 0;
  /** The audio-clock time at which it was started, which must lie before `startedAt`. */
  askedAt = 0;
  constructor(private readonly clock: () => number) {
    super();
  }
  override start(when: number, offset = 0) {
    super.start(when);
    this.offset = offset;
    this.askedAt = this.clock();
  }
  /** Seconds into the buffer sounding at `time`, or `null`. */
  placeAt(time: number) {
    if (this.startedAt === null || time < this.startedAt || !this.buffer) return null;
    if (this.stoppedAt !== null && time >= this.stoppedAt) return null;
    const place = this.offset + time - this.startedAt;
    return place < this.buffer.duration ? place : null;
  }
}

export class FakeContext {
  static current: FakeContext;
  currentTime = 10;
  state = "running";
  readonly destination = new FakeNode();
  readonly oscillators: FakeOscillator[] = [];
  /** The buses of the two sources come first; the notes' own gains follow. */
  readonly gains: FakeGain[] = [];
  get noteGains() {
    return this.gains.slice(2);
  }
  constructor() {
    FakeContext.current = this;
  }
  createOscillator() {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }
  readonly bufferSources: FakeBufferSource[] = [];
  createBufferSource() {
    const source = new FakeBufferSource(() => this.currentTime);
    this.bufferSources.push(source);
    return source;
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    return new FakeBuffer(channels, length, sampleRate);
  }
  createDynamicsCompressor() {
    return new FakeNode();
  }
  /** Moves the clock and ends every oscillator whose stop time has passed, as a browser does. */
  advance(seconds: number) {
    this.currentTime += seconds;
    for (const oscillator of this.oscillators) oscillator.finishIfOver(this.currentTime);
    for (const source of this.bufferSources) {
      const end = source.startedAt! + (source.buffer!.duration - source.offset);
      if (Math.min(source.stoppedAt ?? Infinity, end) <= this.currentTime) source.finish();
    }
  }
  createGain() {
    const gain = new FakeGain(() => this.currentTime);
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

export function scheduledNote(
  id: string,
  pitch: number,
  startSeconds: number,
  endSeconds: number,
): ScheduledNote {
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
