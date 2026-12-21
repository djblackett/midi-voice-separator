import type { ScheduledNote } from "./scheduledNotes";

// A recording stand-in for Web Audio. It keeps no sound, only the facts the
// engine decides: which oscillators exist, when each starts and stops, and the
// gain automation applied to them.

export class FakeParam {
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

export class FakeNode {
  connect() {}
  disconnect() {}
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

export class FakeOscillator extends FakeNode {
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
    this.listeners = [];
  }
  finishIfOver(time: number) {
    if (this.stoppedAt !== null && this.stoppedAt <= time) this.finish();
  }
}

export class FakeContext {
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
  createDynamicsCompressor() {
    return new FakeNode();
  }
  /** Moves the clock and ends every oscillator whose stop time has passed, as a browser does. */
  advance(seconds: number) {
    this.currentTime += seconds;
    for (const oscillator of this.oscillators) oscillator.finishIfOver(this.currentTime);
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
