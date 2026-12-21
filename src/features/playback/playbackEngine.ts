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

interface ActiveNode {
  source: AudioScheduledSourceNode;
  gain: GainNode;
  /** The note this node sounds, so a live audition change can find and cut it. */
  noteId: string;
  /** Absolute audio-clock time the node starts sounding. */
  startTime: number;
}

/** The notes of the current transport run, kept so audibility can change mid-run. */
interface Run {
  /** The audio-clock time that `startSeconds` 0 maps to. */
  readonly originTime: number;
  readonly notes: readonly ScheduledNote[];
  readonly usePiano: boolean;
}

/** Fade applied to a note cut while it sounds, so removing it does not click. */
const CUT_FADE_SECONDS = 0.015;
/**
 * A note entering mid-way with less than this left is not worth a new attack:
 * it would be a click-length blip rather than music.
 */
const MIN_ENTRY_SECONDS = 0.03;

/**
 * Thin Web Audio wrapper: makes no decisions about what should play
 * (that's `scheduledNotes.ts`'s job), it just creates and tears down real
 * audio nodes. Kept deliberately small and untested at the unit level —
 * real audio I/O is exercised by the manual verification pass, the same
 * category as `PianoRoll.tsx`'s pointer-event glue.
 */
export class PlaybackEngine {
  private audioContext: AudioContext | null = null;
  private activeNodes: ActiveNode[] = [];
  private pianoSampler = new PianoSampler();
  private pianoBus: DynamicsCompressorNode | null = null;
  private run: Run | null = null;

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
    }
    return this.audioContext;
  }

  getCurrentTime(): number {
    return this.audioContext?.currentTime ?? 0;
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
      this.pianoBus.connect(context.destination);
    }
    return this.pianoBus;
  }

  /**
   * Schedules every audible note in `scheduledNotes`, relative to "now". The
   * whole list is remembered as the current run: `isAudible` can then be
   * changed with `setAudible` without restarting anything.
   */
  play(
    scheduledNotes: readonly ScheduledNote[],
    instrument: Instrument = "chiptune",
    isAudible: (noteId: string) => boolean = () => true,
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
    const now = context.currentTime;
    // If the samples somehow aren't loaded (prepare() failed — e.g. a
    // missing file), fall back to chiptune rather than playing silence.
    const usePiano = instrument === "piano" && this.pianoSampler.isLoaded();
    this.run = { originTime: now, notes: scheduledNotes, usePiano };

    for (const note of scheduledNotes) {
      if (isAudible(note.id)) {
        this.startNote(context, note, now + note.startSeconds, now + note.endSeconds, usePiano);
      }
    }
  }

  /**
   * Changes which notes of the running transport are audible, in place.
   *
   * - A sounding note that is no longer audible fades out; a scheduled note that
   *   is no longer audible is cancelled before it starts.
   * - A note that becomes audible is scheduled at its original time, or, if it is
   *   already sounding in the score, enters now with only its remaining length.
   *   A synthesized or sampled note cannot join part-way through its envelope, so
   *   it gets a fresh attack at that moment.
   * - A note that is audible both before and after is not touched: it gets no
   *   second attack and no gap.
   *
   * Idempotent, so rapid successive changes always converge on the latest
   * predicate. Does nothing when no run is in progress.
   */
  setAudible(isAudible: (noteId: string) => boolean): void {
    const run = this.run;
    const context = this.audioContext;
    if (!run || !context) {
      return;
    }
    const now = context.currentTime;

    const kept: ActiveNode[] = [];
    for (const node of this.activeNodes) {
      if (isAudible(node.noteId)) {
        kept.push(node);
      } else {
        this.cut(node, now);
      }
    }
    this.activeNodes = kept;

    const alreadyScheduled = new Set(kept.map((node) => node.noteId));
    for (const note of run.notes) {
      if (alreadyScheduled.has(note.id) || !isAudible(note.id)) {
        continue;
      }
      const startTime = run.originTime + note.startSeconds;
      const endTime = run.originTime + note.endSeconds;
      if (endTime - Math.max(startTime, now) < MIN_ENTRY_SECONDS) {
        continue; // already over, or about to be
      }
      this.startNote(context, note, Math.max(startTime, now), endTime, run.usePiano);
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

    this.activeNodes.push(scheduled);
    scheduled.source.addEventListener("ended", () => {
      scheduled.source.disconnect();
      scheduled.gain.disconnect();
      this.activeNodes = this.activeNodes.filter((node) => node.source !== scheduled.source);
    });
  }

  /** Silences one node: before its start it is simply cancelled, while sounding it fades. */
  private cut(node: ActiveNode, now: number): void {
    try {
      if (node.startTime > now) {
        node.source.stop(now);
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
    gain.connect(context.destination);
    oscillator.start(startTime);
    oscillator.stop(endTime);

    return { source: oscillator, gain, noteId: note.id, startTime };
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
    const level = note.gain * PIANO_GAIN_MULTIPLIER;
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, startTime);
    gain.gain.setValueAtTime(level, endTime);
    gain.gain.linearRampToValueAtTime(0, endTime + PIANO_RELEASE_SECONDS);

    source.connect(gain);
    gain.connect(this.getPianoBus(context));
    source.start(startTime);
    source.stop(endTime + PIANO_RELEASE_SECONDS);

    return { source, gain, noteId: note.id, startTime };
  }

  /** Immediately silences and disconnects every scheduled note, including ones scheduled in the future. */
  stop(): void {
    const now = this.audioContext?.currentTime ?? 0;
    for (const { source, gain } of this.activeNodes) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(0, now);
        source.stop(now);
      } catch {
        // Already stopped; nothing to do.
      }
    }
    this.activeNodes = [];
    this.run = null;
  }

  dispose(): void {
    this.stop();
    this.audioContext?.close().catch(() => {});
    this.audioContext = null;
    this.pianoBus = null;
  }
}
