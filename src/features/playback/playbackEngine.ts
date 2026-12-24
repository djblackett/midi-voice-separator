import {
  ReferenceVoice,
  type ReferenceClock,
  type ReferenceSource,
} from "../reference-audio/referenceVoice";
import { WorkerStretchRenderer, type StretchRenderer } from "../reference-audio/stretchRenderer";
import { nearestSamplePitch, PianoSampler } from "./pianoSampler";
import type { ScheduledNote } from "./scheduledNotes";

export type Instrument = "chiptune" | "piano";

const ATTACK_SECONDS = 0.005;
const RELEASE_SECONDS = 0.02;

// Piano-sample notes are mixed hotter than the raw oscillators (a recorded
// piano decays naturally instead of holding at full amplitude), with a
// longer release so cutting a sample off at note-end doesn't click.
const PIANO_GAIN_MULTIPLIER = 2.5;
const PIANO_RELEASE_SECONDS = 0.1;

/**
 * Thrown when Web Audio cannot be used at all: no `AudioContext` in this
 * browser, or the context could not be created (for example no audio output
 * device). Playback reports it; editing, analysis, import and export never
 * depend on audio and keep working.
 */
export class AudioUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AudioUnavailableError";
  }
}

export const AUDIO_UNAVAILABLE_MESSAGE =
  "Audio playback is unavailable on this machine (no usable audio output). Editing, analysis, import and export still work.";

/** One audio node pair, sounding or scheduled to sound one note. */
interface ActiveNode {
  readonly source: AudioScheduledSourceNode;
  readonly gain: GainNode;
  /** The note this node sounds, so a live change can find it again. */
  readonly note: ScheduledNote;
  readonly usePiano: boolean;
  /** Audio-clock time the node starts sounding. */
  readonly startTime: number;
  /** Audio-clock time the note is released. A live change may move it. */
  endTime: number;
  /** The gain it holds until then. */
  level: number;
  /**
   * The source ran out before the note's end (a piano sample decays to nothing).
   * The node is remembered until the end, so a live change does not strike a note
   * again that has already died away.
   */
  spent: boolean;
}

/** A half-open range of the score, in seconds, to repeat. */
export interface LoopSeconds {
  readonly startSeconds: number;
  readonly endSeconds: number;
}

/** A note as one pass plays it: cut to the loop, if there is one. */
interface PassNote {
  readonly note: ScheduledNote;
  readonly startSeconds: number;
  readonly endSeconds: number;
}

/**
 * The current transport run. Score positions are seconds of the tempo map at
 * normal speed. One anchor ties them to the audio clock, and the time of every
 * event is worked out from it, so repeating never accumulates rounding.
 */
interface Run {
  /** The audio-clock time at which the score is at `anchorSeconds`. */
  anchorTime: number;
  anchorSeconds: number;
  rate: number;
  loop: LoopSeconds | null;
  /** Score seconds from the start of one pass to the next; `Infinity` without a loop. */
  period: number;
  scheduledNotes: readonly ScheduledNote[];
  /** The notes of one pass in start order, derived from the notes, the loop and the speed. */
  passNotes: readonly PassNote[];
  usePiano: boolean;
  /** The audibility in force; notes not yet scheduled read it when their turn comes. */
  isAudible: (noteId: string) => boolean;
  /** The recording sounding along, on the same anchor. */
  reference: ReferenceSource | null;
  /** Everything before this place has been handed to the audio graph (or skipped as inaudible). */
  nextPass: number;
  nextIndex: number;
}

/** What of a run may change while it plays; an omitted field stays as it is. */
export interface RunChange {
  readonly notes?: readonly ScheduledNote[];
  readonly loop?: LoopSeconds | null;
  readonly rate?: number;
  readonly instrument?: Instrument;
  readonly isAudible?: (noteId: string) => boolean;
  readonly reference?: ReferenceSource | null;
}

/** How loud the two sources are, 0 to 1. A silent one goes on, so it can come back at any moment. */
export interface SourceLevels {
  readonly midi: number;
  readonly reference: number;
}

export interface RunOptions {
  /** The score position to start from. */
  readonly fromSeconds?: number;
  readonly loop?: LoopSeconds | null;
  /** 1 is the written tempo, 0.5 half speed. Pitch is unaffected. */
  readonly rate?: number;
  /** A recording to sound along with the notes. */
  readonly reference?: ReferenceSource | null;
}

/**
 * How far ahead of the audio clock notes are turned into audio nodes. Building
 * a node per note for the whole piece up front made the start of playback cost
 * time proportional to the piece (about 360 ms of node creation for 20,000
 * notes); a window keeps it proportional to the next few seconds. It is far
 * longer than the top-up interval, and longer than the one-second floor
 * browsers put on timers in a background tab.
 */
export const DEFAULT_LOOKAHEAD_SECONDS = 3;
const TOP_UP_INTERVAL_MS = 250;

export interface PlaybackEngineOptions {
  /** Seconds of the score kept scheduled ahead of the clock; `Infinity` schedules everything at once. */
  readonly lookaheadSeconds?: number;
  readonly stretchRenderer?: StretchRenderer;
}

/**
 * The shortest real time between two passes. A loop shorter than this repeats at
 * this rate with silence after its end, so a tiny region cannot fill the
 * lookahead window with an unbounded number of nodes.
 */
export const MIN_PASS_SECONDS = 0.05;
/** Scheduled times this close are the same event. */
const SAME_TIME_SECONDS = 0.0005;

/** Long enough not to click, short enough to compare one source with the other. */
const LEVEL_RAMP_SECONDS = 0.008;

/** Fade applied to a note cut while it sounds, so removing it does not click. */
const CUT_FADE_SECONDS = 0.015;
/**
 * A note entering mid-way with less than this left is not worth a new attack:
 * it would be a click-length blip rather than music.
 */
const MIN_ENTRY_SECONDS = 0.03;

function levelOf(note: ScheduledNote, usePiano: boolean): number {
  return usePiano ? note.gain * PIANO_GAIN_MULTIPLIER : note.gain;
}

function playableRate(rate: number): number {
  return Number.isFinite(rate) && rate > 0 ? rate : 1;
}

function playableLoop(loop: LoopSeconds | null): LoopSeconds | null {
  return loop !== null && loop.endSeconds > loop.startSeconds ? loop : null;
}

function sameLoop(left: LoopSeconds | null, right: LoopSeconds | null): boolean {
  return left?.startSeconds === right?.startSeconds && left?.endSeconds === right?.endSeconds;
}

/** With a loop only its inside is ever played: anywhere else means its start. */
function insideLoop(seconds: number, loop: LoopSeconds | null): number {
  return loop !== null && (seconds < loop.startSeconds || seconds >= loop.endSeconds)
    ? loop.startSeconds
    : seconds;
}

function passPeriod(loop: LoopSeconds | null, rate: number): number {
  return loop === null
    ? Infinity
    : Math.max(loop.endSeconds - loop.startSeconds, MIN_PASS_SECONDS * rate);
}

/**
 * What one pass plays. The loop is half-open: a note starting at its end or
 * ending at its start is not in it. A note already sounding at its start enters
 * there, and one that rings past its end is released there.
 *
 * Transcribed notes rarely sit exactly on the beat, so a loop edge often shaves a
 * few milliseconds off a neighbouring note. Such a sliver would be a click in
 * every pass, so it is left out, unless it fills most of a very short loop.
 */
function notesOfPass(
  notes: readonly ScheduledNote[],
  loop: LoopSeconds | null,
  rate: number,
): readonly PassNote[] {
  const pass: PassNote[] = [];
  const sliver =
    loop === null
      ? 0
      : Math.min(MIN_ENTRY_SECONDS * rate, (loop.endSeconds - loop.startSeconds) / 2);
  for (const note of notes) {
    if (loop === null) {
      if (note.endSeconds > note.startSeconds) {
        pass.push({ note, startSeconds: note.startSeconds, endSeconds: note.endSeconds });
      }
      continue;
    }
    const startSeconds = Math.max(note.startSeconds, loop.startSeconds);
    const endSeconds = Math.min(note.endSeconds, loop.endSeconds);
    const isCut = startSeconds !== note.startSeconds || endSeconds !== note.endSeconds;
    if (endSeconds > startSeconds && (!isCut || endSeconds - startSeconds >= sliver)) {
      pass.push({ note, startSeconds, endSeconds });
    }
  }
  return pass.sort((left, right) => left.startSeconds - right.startSeconds);
}

/** The score position at `time` if the first pass had gone on for ever. */
function unwrappedPosition(run: Run, time: number): number {
  return run.anchorSeconds + (time - run.anchorTime) * run.rate;
}

function passAt(run: Run, unwrapped: number): number {
  return run.loop === null
    ? 0
    : Math.max(0, Math.floor((unwrapped - run.loop.startSeconds) / run.period));
}

/**
 * The transport's scheduler over Web Audio. What the score contains is decided
 * elsewhere (`scheduledNotes.ts`); this decides when each note event of each pass
 * happens on the audio clock, and keeps the audio nodes in step with that while
 * the musician changes things. `playbackEngine.test.ts` drives it with a clock
 * under the test's control.
 */
export class PlaybackEngine {
  private audioContext: AudioContext | null = null;
  private activeNodes = new Set<ActiveNode>();
  private pianoSampler = new PianoSampler();
  private pianoBus: DynamicsCompressorNode | null = null;
  private run: Run | null = null;
  private topUpTimer: ReturnType<typeof setInterval> | null = null;
  private readonly lookaheadSeconds: number;
  /** Every note passes through the first bus and the recording through the second. */
  private buses: { readonly midi: GainNode; readonly reference: GainNode } | null = null;
  private levels: SourceLevels = { midi: 1, reference: 1 };
  private referenceVoice: ReferenceVoice | null = null;
  private readonly renderer: StretchRenderer;

  constructor(options: PlaybackEngineOptions = {}) {
    this.lookaheadSeconds = options.lookaheadSeconds ?? DEFAULT_LOOKAHEAD_SECONDS;
    this.renderer = options.stretchRenderer ?? new WorkerStretchRenderer();
  }

  /** Whether the recording cannot be slowed down or sped up here, and is silent instead. */
  get cannotStretch(): boolean {
    return this.renderer.failed;
  }

  set onCannotStretch(listener: (() => void) | null) {
    this.renderer.onFailure = listener;
  }

  /** Starts what slows a recording down, so that the first Play need not wait for it. */
  prepareStretching(): void {
    this.renderer.warm();
  }

  /** Sets how loud the two sources are, at once and without touching what is scheduled. */
  setLevels(levels: SourceLevels): void {
    if (levels.midi === this.levels.midi && levels.reference === this.levels.reference) return;
    this.levels = levels;
    if (!this.buses || !this.audioContext) return;
    const now = this.audioContext.currentTime;
    for (const source of ["midi", "reference"] as const) {
      const { gain } = this.buses[source];
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
      gain.linearRampToValueAtTime(levels[source], now + LEVEL_RAMP_SECONDS);
    }
  }

  private getAudioContext(): AudioContext {
    if (!this.audioContext) {
      const AudioContextConstructor =
        typeof window !== "undefined" ? window.AudioContext : undefined;
      if (typeof AudioContextConstructor !== "function") {
        throw new AudioUnavailableError("Web Audio is not available in this browser.");
      }
      try {
        this.audioContext = new AudioContextConstructor();
      } catch (cause) {
        throw new AudioUnavailableError(
          cause instanceof Error ? cause.message : "The audio context could not be created.",
        );
      }
      const context = this.audioContext;
      const bus = (level: number) => {
        const gain = context.createGain();
        gain.gain.value = level;
        gain.connect(context.destination);
        return gain;
      };
      this.buses = { midi: bus(this.levels.midi), reference: bus(this.levels.reference) };
      this.referenceVoice = new ReferenceVoice(context, this.buses.reference, this.renderer);
    }
    return this.audioContext;
  }

  private midiOutput(context: AudioContext): AudioNode {
    return this.buses?.midi ?? context.destination;
  }

  getCurrentTime(): number {
    return this.audioContext?.currentTime ?? 0;
  }

  /** Whether `instrument` can play now, without waiting for `prepare`. */
  isReady(instrument: Instrument): boolean {
    return instrument !== "piano" || this.pianoSampler.isLoaded();
  }

  /**
   * Resolves once `instrument` is ready to play. Chiptune is always ready;
   * piano fetches and decodes the sample set on first call (cached after).
   */
  async prepare(instrument: Instrument): Promise<void> {
    if (instrument !== "piano") {
      return;
    }
    // `async` so an unavailable audio device surfaces as a rejection the
    // caller already handles, never as a synchronous throw.
    await this.pianoSampler.load(this.getAudioContext());
  }

  // Piano notes share a compressor before the destination: sampled chords
  // stack far more energy than the fixed-gain oscillators, and chaotic
  // passages would clip without it.
  private getPianoBus(context: AudioContext): DynamicsCompressorNode {
    if (!this.pianoBus) {
      this.pianoBus = context.createDynamicsCompressor();
      this.pianoBus.connect(this.midiOutput(context));
    }
    return this.pianoBus;
  }

  /**
   * Plays `scheduledNotes`, whose times are score seconds, from `fromSeconds`.
   * The whole list is remembered as the current run, so any part of it can be
   * changed with `update` without restarting; audio nodes are built only for the
   * notes starting within the lookahead window, which a timer keeps topped up.
   */
  play(
    scheduledNotes: readonly ScheduledNote[],
    instrument: Instrument = "chiptune",
    isAudible: (noteId: string) => boolean = () => true,
    options: RunOptions = {},
  ): void {
    const context = this.getAudioContext();
    // Chrome's autoplay policy can leave a freshly-created AudioContext
    // suspended even when constructed inside a user-gesture handler (the
    // Play button's click); without an explicit resume(), playback would
    // silently produce no sound rather than erroring.
    if (context.state === "suspended") {
      context.resume().catch(() => {
        // A context that cannot resume simply stays silent; nothing to undo.
      });
    }
    const loop = playableLoop(options.loop ?? null);
    const rate = playableRate(options.rate ?? 1);
    const reference = options.reference ?? null;
    this.clearTopUp();
    this.run = {
      // A recording has to be scheduled a moment ahead, and the notes wait for it.
      anchorTime: context.currentTime + ReferenceVoice.leadFor(reference, rate),
      anchorSeconds: insideLoop(options.fromSeconds ?? 0, loop),
      rate,
      loop,
      period: passPeriod(loop, rate),
      scheduledNotes,
      passNotes: notesOfPass(scheduledNotes, loop, rate),
      usePiano: this.canPlayPiano(instrument),
      isAudible,
      reference,
      nextPass: 0,
      nextIndex: 0,
    };
    this.topUp();
    this.keepToppedUp();
  }

  // If the samples somehow aren't loaded (prepare() failed — e.g. a missing
  // file), fall back to chiptune rather than playing silence.
  private canPlayPiano(instrument: Instrument): boolean {
    return instrument === "piano" && this.pianoSampler.isLoaded();
  }

  /** Where the run is in the score, in seconds at normal speed, or `null` when nothing runs. */
  getPositionSeconds(): number | null {
    const { run, audioContext } = this;
    if (!run || !audioContext) {
      return null;
    }
    // Until the first sample is due, the music waits where it will begin.
    const position = Math.max(run.anchorSeconds, unwrappedPosition(run, audioContext.currentTime));
    if (run.loop === null) {
      return position;
    }
    const pass = passAt(run, position);
    // During the silence that pads a very short loop, the position waits at its end.
    return Math.min(run.loop.endSeconds, position - pass * run.period);
  }

  /** The audio-clock time at which pass `pass` reaches `seconds` of the score. */
  private timeOf(run: Run, pass: number, seconds: number): number {
    const offset = pass === 0 ? 0 : pass * run.period;
    return run.anchorTime + (seconds + offset - run.anchorSeconds) / run.rate;
  }

  /**
   * Calls `visit` for every note event of the run from a place in it, in time
   * order, until one starts at or after `horizon`. Returns the place it stopped.
   */
  private walk(
    run: Run,
    from: { readonly pass: number; readonly index: number },
    horizon: number,
    visit: (note: ScheduledNote, startTime: number, endTime: number) => void,
  ): { readonly pass: number; readonly index: number } {
    let { pass, index } = from;
    if (run.passNotes.length === 0) {
      return { pass, index };
    }
    for (;;) {
      if (index >= run.passNotes.length) {
        if (run.loop === null) {
          return { pass, index };
        }
        pass += 1;
        index = 0;
      }
      const entry = run.passNotes[index];
      const startTime = this.timeOf(run, pass, entry.startSeconds);
      if (startTime >= horizon) {
        return { pass, index };
      }
      visit(entry.note, startTime, this.timeOf(run, pass, entry.endSeconds));
      index += 1;
    }
  }

  /** Schedules the note events that start before the end of the lookahead window. */
  private topUp(): void {
    const run = this.run;
    const context = this.audioContext;
    if (!run || !context) {
      return;
    }
    const now = context.currentTime;
    this.forgetSpent(now);
    this.syncReference(run, now);
    // After a long gap between top-ups (a suspended machine), whole passes may
    // have gone by. They are skipped, not worked through.
    const currentPass = run.loop === null ? 0 : passAt(run, unwrappedPosition(run, now));
    const from =
      run.nextPass < currentPass
        ? { pass: currentPass, index: 0 }
        : { pass: run.nextPass, index: run.nextIndex };
    const next = this.walk(run, from, now + this.lookaheadSeconds, (note, startTime, endTime) => {
      // A late top-up (a throttled timer) never schedules into the past: the
      // note enters now with what is left of it, or not at all.
      if (!run.isAudible(note.id) || (startTime < now && endTime - now < MIN_ENTRY_SECONDS)) {
        return;
      }
      this.startNote(context, note, Math.max(startTime, now), endTime, run.usePiano);
    });
    run.nextPass = next.pass;
    run.nextIndex = next.index;
    if (!this.hasMoreToSchedule(run)) {
      this.clearTopUp();
    }
  }

  private hasMoreToSchedule(run: Run): boolean {
    return (
      (run.passNotes.length > 0 && (run.loop !== null || run.nextIndex < run.passNotes.length)) ||
      (run.reference !== null && ReferenceVoice.needsTopUp(run.reference, run))
    );
  }

  /** Brings the recording in line with the run. Nothing that already is gets touched. */
  private syncReference(run: Run, now: number): void {
    const clock: ReferenceClock = {
      rate: run.rate,
      loop: run.loop,
      notBefore: run.anchorTime,
      pass: run.loop === null ? 0 : passAt(run, unwrappedPosition(run, now)),
      timeOf: (pass, seconds) => this.timeOf(run, pass, seconds),
    };
    this.referenceVoice?.sync(run.reference, clock, this.lookaheadSeconds);
  }

  private keepToppedUp(): void {
    if (this.topUpTimer === null && this.run && this.hasMoreToSchedule(this.run)) {
      this.topUpTimer = setInterval(() => this.topUp(), TOP_UP_INTERVAL_MS);
    }
  }

  private clearTopUp(): void {
    if (this.topUpTimer !== null) {
      clearInterval(this.topUpTimer);
      this.topUpTimer = null;
    }
  }

  /** Changes which notes of the running transport are audible, in place; see `update`. */
  setAudible(isAudible: (noteId: string) => boolean): void {
    this.update({ isAudible });
  }

  /**
   * Changes the running transport in place: its notes, loop, speed, instrument or
   * audibility. The position in the score is kept, except that a loop which no
   * longer contains it is entered at its start.
   *
   * What should sound from now to the end of the lookahead window is worked out
   * afresh and compared with the audio nodes that exist:
   *
   * - A node that already does the right thing is not touched: no gap, no second
   *   attack.
   * - A sounding note that should end at another time or level (it was resized, the
   *   loop end moved, the speed changed) keeps sounding and is released then.
   * - A sounding note that should not sound fades out; one that has not started is
   *   cancelled.
   * - A note that should sound and does not is scheduled at its time or, if it is
   *   already under way in the score, enters now with its remaining length. A
   *   synthesized or sampled note cannot join part-way through its envelope, so it
   *   gets a fresh attack at that moment.
   *
   * Idempotent, so rapid successive changes always converge on the latest state.
   * Does nothing when no run is in progress.
   */
  update(change: RunChange): void {
    const run = this.run;
    const context = this.audioContext;
    if (!run || !context) {
      return;
    }
    const now = context.currentTime;
    const loop = change.loop === undefined ? run.loop : playableLoop(change.loop);
    const rate = change.rate === undefined ? run.rate : playableRate(change.rate);
    const mappingChanged = !sameLoop(loop, run.loop) || rate !== run.rate;
    if (mappingChanged) {
      // Only these move the mapping between score and clock, so only they set a
      // new anchor: exactly where the old mapping says the score is now.
      run.anchorSeconds = insideLoop(this.getPositionSeconds() ?? 0, loop);
      // (A run waiting for its first sample goes on waiting.)
      run.anchorTime = Math.max(now, run.anchorTime);
      run.rate = rate;
      run.loop = loop;
      run.period = passPeriod(loop, rate);
    }
    const notes = change.notes ?? run.scheduledNotes;
    if (mappingChanged || notes !== run.scheduledNotes) {
      run.scheduledNotes = notes;
      run.passNotes = notesOfPass(notes, loop, rate);
    }
    if (change.instrument !== undefined) {
      run.usePiano = this.canPlayPiano(change.instrument);
    }
    if (change.isAudible !== undefined) {
      run.isAudible = change.isAudible;
    }
    if (change.reference !== undefined) {
      run.reference = change.reference;
    }
    this.syncReference(run, now);
    this.reconcile(run, context, now);
    this.clearTopUp();
    this.keepToppedUp();
  }

  private reconcile(run: Run, context: AudioContext, now: number): void {
    this.forgetSpent(now);
    const existing = new Map<string, ActiveNode[]>();
    for (const node of this.activeNodes) {
      // A node past its note's end is only ringing out its release.
      if (node.endTime <= now) continue;
      const known = existing.get(node.note.id);
      if (known) known.push(node);
      else existing.set(node.note.id, [node]);
    }
    const wanted: { note: ScheduledNote; startTime: number; endTime: number }[] = [];
    const pass = run.loop === null ? 0 : passAt(run, unwrappedPosition(run, now));
    const next = this.walk(
      run,
      { pass, index: 0 },
      now + this.lookaheadSeconds,
      (note, startTime, endTime) => {
        if (endTime <= now || !run.isAudible(note.id)) return;
        const nodes = existing.get(note.id);
        const at = nodes?.findIndex((node) => this.fits(node, note, startTime, endTime, run, now));
        if (nodes && at !== undefined && at >= 0) {
          this.reshape(nodes[at], note, endTime, now);
          nodes.splice(at, 1);
        } else if (endTime - Math.max(startTime, now) >= MIN_ENTRY_SECONDS || startTime > now) {
          wanted.push({ note, startTime: Math.max(startTime, now), endTime });
        }
      },
    );
    run.nextPass = next.pass;
    run.nextIndex = next.index;
    for (const nodes of existing.values()) {
      for (const node of nodes) {
        this.cut(node, now);
        this.activeNodes.delete(node);
      }
    }
    for (const { note, startTime, endTime } of wanted) {
      this.startNote(context, note, startTime, endTime, run.usePiano);
    }
  }

  /** Whether `node` can go on as this event, at most with another release time or level. */
  private fits(
    node: ActiveNode,
    note: ScheduledNote,
    startTime: number,
    endTime: number,
    run: Run,
    now: number,
  ): boolean {
    if (node.usePiano !== run.usePiano || node.note.pitch !== note.pitch) {
      return false;
    }
    if (node.startTime <= now) {
      // A new owner has a new timbre, but striking a sounding note again for it would
      // be a glitch in every extraction: it rings out, and the next one has the timbre.
      return startTime <= now + SAME_TIME_SECONDS;
    }
    // Not started yet, so replacing it is inaudible: it must match exactly.
    return (
      Math.abs(node.startTime - startTime) < SAME_TIME_SECONDS &&
      Math.abs(node.endTime - endTime) < SAME_TIME_SECONDS &&
      (node.usePiano || node.note.waveform === note.waveform) &&
      node.level === levelOf(note, node.usePiano)
    );
  }

  /** Gives a sounding node another release time or level without a new attack. */
  private reshape(node: ActiveNode, note: ScheduledNote, endTime: number, now: number): void {
    const level = levelOf(note, node.usePiano);
    const sameEnd = Math.abs(node.endTime - endTime) < SAME_TIME_SECONDS;
    if (node.spent || (sameEnd && node.level === level)) {
      node.endTime = endTime;
      return;
    }
    const release = node.usePiano ? PIANO_RELEASE_SECONDS : 0;
    const settled = Math.min(endTime, now + ATTACK_SECONDS);
    const { gain } = node.gain;
    try {
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
      gain.linearRampToValueAtTime(level, settled);
      gain.setValueAtTime(
        level,
        Math.max(settled, node.usePiano ? endTime : endTime - RELEASE_SECONDS),
      );
      gain.linearRampToValueAtTime(0, endTime + release);
      node.source.stop(endTime + release);
    } catch {
      // Already stopped; nothing to do.
    }
    node.endTime = endTime;
    node.level = level;
  }

  private forgetSpent(now: number): void {
    for (const node of this.activeNodes) {
      if (node.spent && node.endTime <= now) this.activeNodes.delete(node);
    }
  }

  private startNote(
    context: AudioContext,
    note: ScheduledNote,
    startTime: number,
    rawEndTime: number,
    usePiano: boolean,
  ): void {
    const endTime = Math.max(startTime + ATTACK_SECONDS, rawEndTime);
    const scheduled = usePiano
      ? this.schedulePianoNote(context, note, startTime, endTime)
      : this.scheduleChiptuneNote(context, note, startTime, endTime);

    this.activeNodes.add(scheduled);
    scheduled.source.addEventListener("ended", () => {
      scheduled.source.disconnect();
      scheduled.gain.disconnect();
      if (context.currentTime < scheduled.endTime - SAME_TIME_SECONDS) scheduled.spent = true;
      else this.activeNodes.delete(scheduled);
    });
  }

  /** Silences one node: before its start it is simply cancelled, while sounding it fades. */
  private cut(node: ActiveNode, now: number): void {
    try {
      if (node.startTime > now) {
        node.source.stop(now);
        // It never sounded, so nothing can click; do not wait for `ended`.
        node.source.disconnect();
        node.gain.disconnect();
        return;
      }
      const level = node.gain.gain.value;
      node.gain.gain.cancelScheduledValues(now);
      node.gain.gain.setValueAtTime(level, now);
      node.gain.gain.linearRampToValueAtTime(0, now + CUT_FADE_SECONDS);
      node.source.stop(now + CUT_FADE_SECONDS + 0.005);
    } catch {
      // Already stopped; nothing to do.
    }
  }

  private scheduleChiptuneNote(
    context: AudioContext,
    note: ScheduledNote,
    startTime: number,
    endTime: number,
  ): ActiveNode {
    const oscillator = context.createOscillator();
    oscillator.type = note.waveform;
    oscillator.frequency.value = note.frequency;

    const gain = context.createGain();
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(note.gain, startTime + ATTACK_SECONDS);
    gain.gain.setValueAtTime(
      note.gain,
      Math.max(startTime + ATTACK_SECONDS, endTime - RELEASE_SECONDS),
    );
    gain.gain.linearRampToValueAtTime(0, endTime);

    oscillator.connect(gain);
    gain.connect(this.midiOutput(context));
    oscillator.start(startTime);
    oscillator.stop(endTime);

    return {
      source: oscillator,
      gain,
      note,
      usePiano: false,
      startTime,
      endTime,
      level: note.gain,
      spent: false,
    };
  }

  private schedulePianoNote(
    context: AudioContext,
    note: ScheduledNote,
    startTime: number,
    endTime: number,
  ): ActiveNode {
    const samplePitch = nearestSamplePitch(note.pitch);
    const buffer = this.pianoSampler.getBuffer(samplePitch);
    if (!buffer) {
      // isLoaded() was checked in play(), so this is unreachable in
      // practice; degrade to an oscillator rather than throwing mid-loop.
      return this.scheduleChiptuneNote(context, note, startTime, endTime);
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    // Shift the nearest sample (at most 1.5 semitones away) to the exact pitch.
    source.playbackRate.value = Math.pow(2, (note.pitch - samplePitch) / 12);

    // The sample carries its own attack and natural decay; the envelope
    // only gates the note off at its scheduled end.
    const level = levelOf(note, true);
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, startTime);
    gain.gain.setValueAtTime(level, endTime);
    gain.gain.linearRampToValueAtTime(0, endTime + PIANO_RELEASE_SECONDS);

    source.connect(gain);
    gain.connect(this.getPianoBus(context));
    source.start(startTime);
    source.stop(endTime + PIANO_RELEASE_SECONDS);

    return { source, gain, note, usePiano: true, startTime, endTime, level, spent: false };
  }

  /**
   * Ends the run: sounding notes fade out within a few milliseconds, so stopping
   * does not click, and notes scheduled for the future are cancelled.
   */
  stop(): void {
    this.clearTopUp();
    const now = this.audioContext?.currentTime ?? 0;
    for (const node of this.activeNodes) {
      this.cut(node, now);
    }
    this.activeNodes = new Set();
    this.referenceVoice?.stop(CUT_FADE_SECONDS);
    this.run = null;
  }

  dispose(): void {
    this.stop();
    this.audioContext?.close().catch(() => {});
    this.audioContext = null;
    this.pianoBus = null;
    this.buses = null;
    this.referenceVoice = null;
    this.renderer.dispose();
  }
}
