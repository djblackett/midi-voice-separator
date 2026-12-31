import type { MidiNote } from "../../domain/midi/midiProject";
import {
  buildTempoMap,
  secondsToTick,
  tickToSeconds,
  type TempoMap,
} from "../../domain/midi/tempoMap";
import {
  AUDIO_UNAVAILABLE_MESSAGE,
  PlaybackEngine,
  type Instrument,
  type LoopSeconds,
} from "./playbackEngine";
import {
  applyAudition,
  isNoteAudible,
  NORMAL_AUDITION,
  silentAuditionReason,
  silentLoopReason,
  type AuditionState,
} from "./auditionMode";
import {
  FULL_VOLUMES,
  silentRecordingReason,
  sourceLevels,
  type Monitor,
  type MonitorVolumes,
} from "../reference-audio/monitor";
import { needsStretch, type ReferenceSource } from "../reference-audio/referenceVoice";
import {
  buildAuditionNotes,
  buildScheduledNotes,
  filterNotesForPlaybackScope,
  resolveLoopedStartTick,
  type LoopRegion,
  type PlaybackScope,
  type ScheduledNote,
  type VoiceMix,
} from "./scheduledNotes";

const PLAYHEAD_UPDATE_INTERVAL_MS = 50; // ~20fps, enough to look smooth without flooding re-renders

/**
 * One transport, one replaceable source (M12). Everything the transport needs
 * travels inside the source, so it never reaches back into per-side state.
 * `sourceId` is the side + branch-revision identity; `lineageId` is the
 * imported-file identity used to decide when to reset (a genuinely new piece),
 * so switching between same-lineage sides never resets the playhead.
 */
export interface PlaybackSource {
  readonly sourceId: string;
  readonly lineageId: string;
  readonly notes: readonly MidiNote[];
  readonly ppq: number;
  readonly tempoChanges: readonly {
    readonly tick: number;
    readonly microsecondsPerQuarter: number;
  }[];
  readonly durationTicks: number;
  readonly mix: VoiceMix;
  readonly scope: PlaybackScope;
  readonly presentationKeyByVoiceId: ReadonlyMap<string, string>;
  /** When set, playback repeats this range instead of running to the end. */
  readonly loop: LoopRegion | null;
}

/** Why the transport is silent although it runs or was asked to, or `null`. */
export function transportSilence(
  source: PlaybackSource,
  audition: AuditionState,
  tick: number,
): string | null {
  const { notes, mix, scope, loop } = source;
  const ahead = filterNotesForPlaybackScope(notes, loop?.startTick ?? tick, mix, scope).notes;
  const audible = applyAudition(ahead, audition);
  if (loop === null) {
    if (audition.mode === "normal" || audible.length > 0) return null;
    const anywhere = filterNotesForPlaybackScope(notes, 0, mix, scope).notes;
    return silentAuditionReason(audition, applyAudition(anywhere, audition).length, 0);
  }
  return silentLoopReason(audition, audible, loop);
}

/** The tempo map and the whole piece in score seconds, rebuilt only when they change. */
interface PreparedScore {
  readonly notes: PlaybackSource["notes"];
  readonly tempoChanges: PlaybackSource["tempoChanges"];
  readonly ppq: number;
  readonly mix: VoiceMix;
  readonly scope: PlaybackScope;
  readonly presentationKeyByVoiceId: ReadonlyMap<string, string>;
  readonly tempoMap: TempoMap;
  readonly scheduled: readonly ScheduledNote[];
}

function prepareScore(source: PlaybackSource, previous: PreparedScore | null): PreparedScore {
  const { notes, tempoChanges, ppq, mix, scope, presentationKeyByVoiceId } = source;
  const sameTempo = previous?.tempoChanges === tempoChanges && previous.ppq === ppq;
  if (
    sameTempo &&
    previous.notes === notes &&
    previous.mix === mix &&
    previous.scope === scope &&
    previous.presentationKeyByVoiceId === presentationKeyByVoiceId
  ) {
    return previous;
  }
  const tempoMap = sameTempo ? previous.tempoMap : buildTempoMap(tempoChanges, ppq);
  return {
    notes,
    tempoChanges,
    ppq,
    mix,
    scope,
    presentationKeyByVoiceId,
    tempoMap,
    // Every note of N; the audition filter is applied by the engine, which is
    // what lets it change mid-run without rebuilding the schedule.
    scheduled: buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      mix,
      scope,
      presentationKeyByVoiceId,
    }),
  };
}

function loopSeconds(tempoMap: TempoMap, loop: LoopRegion | null): LoopSeconds | null {
  return loop
    ? {
        startSeconds: tickToSeconds(tempoMap, loop.startTick),
        endSeconds: tickToSeconds(tempoMap, loop.endTick),
      }
    : null;
}

/** The recording under the transport, and which of recording and MIDI is heard. */
export interface TransportRecording {
  readonly source: ReferenceSource | null;
  readonly monitor: Monitor;
  readonly volumes: MonitorVolumes;
}

export const NO_RECORDING: TransportRecording = {
  source: null,
  monitor: "midi",
  volumes: FULL_VOLUMES,
};

const CANNOT_STRETCH_MESSAGE =
  "The recording can only be heard at 100% speed and without a time scale here";

export interface TransportInputs {
  readonly source: PlaybackSource | null;
  readonly instrument: Instrument;
  /** A transient listening filter over `source.notes`. */
  readonly audition: AuditionState;
  /** 1 is the written tempo. It changes how fast ticks go by, never the ticks. */
  readonly speed: number;
  /** Where the playhead goes when the piece runs out: back to where it started, or left there. */
  readonly returnAtEnd: boolean;
  readonly recording?: TransportRecording;
}

export interface TransportState {
  /** `starting` waits for the instrument: it has been asked to play and can be told not to. */
  readonly phase: "stopped" | "starting" | "playing";
  readonly currentTick: number;
  /** The playback starting position: where the user last seeked to or began playing from. */
  readonly originTick: number;
  readonly blockedReason: string | null;
}

/**
 * The transport's state and every decision about it, outside React.
 *
 * Whether music is playing used to be React state, true only after a render that
 * followed the start. A command arriving before that render, or while the piano
 * samples were still loading, took a transport that was about to sound for a stopped
 * one, and "pause" became a second "play". Here a command always sees, and changes,
 * the state as it is at that moment.
 *
 * `request` numbers each start. Anything that ends or replaces a run raises it, so a
 * start still waiting for its instrument finds out that it is no longer wanted.
 */
export class Transport {
  private inputs: TransportInputs = {
    source: null,
    instrument: "chiptune",
    audition: NORMAL_AUDITION,
    speed: 1,
    returnAtEnd: false,
  };
  private state: TransportState = {
    phase: "stopped",
    currentTick: 0,
    originTick: 0,
    blockedReason: null,
  };
  private readonly listeners = new Set<() => void>();
  private request = 0;
  private wanted = { tick: 0, resumes: false };
  /** Held by Pause: the next Play goes on, and the starting position stays. */
  private isPaused = false;
  private piece: string | null = null;
  private score: PreparedScore | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** A loop just left by seeking outside it, until the source says so too. */
  private leftLoop: LoopRegion | null = null;
  /** Why no note sounds, as last worked out; the recording may sound all the same. */
  private silentNotes: string | null = null;
  /** One stable predicate for the engine: it always answers for the latest audition. */
  private readonly isAudible = (noteId: string) => isNoteAudible(this.inputs.audition, noteId);

  constructor(private readonly engine: PlaybackEngine = new PlaybackEngine()) {
    engine.onCannotStretch = () => {
      if (this.state.phase === "playing") this.report(this.state.currentTick);
    };
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getState = (): TransportState => this.state;

  private set(change: Partial<TransportState>): void {
    const next = { ...this.state, ...change };
    const { state } = this;
    if (
      next.phase === state.phase &&
      next.currentTick === state.currentTick &&
      next.originTick === state.originTick &&
      next.blockedReason === state.blockedReason
    ) {
      return;
    }
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  /** Remembers what the next command works from. `applyInputs` brings a running transport up to date. */
  setInputs(inputs: TransportInputs): void {
    this.inputs = inputs;
  }

  /** Whether music is sounding or about to, at this very moment. */
  readonly isRunning = (): boolean => this.state.phase !== "stopped";

  private loop(): LoopRegion | null {
    const loop = this.inputs.source?.loop ?? null;
    return loop === this.leftLoop ? null : loop;
  }

  private recording(): TransportRecording {
    return this.inputs.recording ?? NO_RECORDING;
  }

  private levels() {
    const { monitor, volumes } = this.recording();
    return sourceLevels(monitor, volumes);
  }

  private hearsRecording(): boolean {
    return this.recording().source !== null && this.recording().monitor !== "midi";
  }

  /** What to say about silence at a place, from the sources that are meant to be heard. */
  private silence(tick: number): string | null {
    const { source: reference, monitor } = this.recording();
    if (!reference || monitor === "midi" || !this.score) return this.silentNotes;
    const { tempoMap } = this.score;
    const recording =
      this.engine.cannotStretch && needsStretch(reference, this.inputs.speed)
        ? CANNOT_STRETCH_MESSAGE
        : silentRecordingReason(
            reference,
            tickToSeconds(tempoMap, tick),
            loopSeconds(tempoMap, this.loop()),
          );
    return monitor === "recording" ? recording : (recording ?? this.silentNotes);
  }

  private report(tick: number): void {
    this.set({ currentTick: tick, blockedReason: this.silence(tick) });
  }

  /** Ends the run or the pending start: nothing scheduled remains, and nothing can begin later. */
  private halt(): void {
    this.request += 1;
    this.engine.stop();
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** The playhead as the engine has it now, or as last shown when nothing runs. */
  private playheadTick(): number {
    const seconds = this.state.phase === "playing" ? this.engine.getPositionSeconds() : null;
    return seconds !== null && this.score
      ? secondsToTick(this.score.tempoMap, seconds)
      : this.state.currentTick;
  }

  private start(tick: number, resumes = false): void {
    if (!this.inputs.source) return;
    this.halt();
    this.isPaused = false;
    this.wanted = { tick, resumes };
    if (this.engine.isReady(this.inputs.instrument)) {
      this.begin();
      return;
    }
    // Piano samples load once, then stay. Until they have, the transport is
    // `starting`: shown as running, and any other command cancels it.
    const { request } = this;
    this.set({
      phase: "starting",
      currentTick: resolveLoopedStartTick(tick, this.loop()),
      blockedReason: null,
    });
    void this.engine
      .prepare(this.inputs.instrument)
      // Sample loading failed (e.g. offline dev server); the engine falls
      // back to chiptune synthesis rather than playing nothing.
      .catch(() => undefined)
      .then(() => {
        if (request === this.request) this.begin();
      });
  }

  private begin(): void {
    const { source: full, instrument, audition, speed } = this.inputs;
    this.halt();
    if (!full) {
      this.set({ phase: "stopped" });
      return;
    }
    const source = { ...full, loop: this.loop() };
    // With a loop engaged the transport only ever plays inside it, so a start
    // landing outside is pulled to the loop start rather than playing material
    // the user has excluded.
    const tick = resolveLoopedStartTick(this.wanted.tick, source.loop);
    const { emptyReason } = filterNotesForPlaybackScope(
      source.notes,
      source.loop?.startTick ?? tick,
      source.mix,
      source.scope,
    );
    const silence = emptyReason ?? transportSilence(source, audition, tick);
    // An empty passage of the plain mix may still be played: it is music with
    // nothing in it yet. An audition with nothing to hear is a mistake to report.
    const goesOn = this.wanted.resumes && tick === this.wanted.tick;
    const place = { currentTick: tick, originTick: goesOn ? this.state.originTick : tick };
    if (!this.hearsRecording() && (emptyReason || (silence && audition.mode !== "normal"))) {
      this.set({ phase: "stopped", ...place, blockedReason: silence });
      return;
    }
    const score = prepareScore(source, this.score);
    this.score = score;
    this.silentNotes = silence;
    try {
      this.engine.setLevels(this.levels());
      this.engine.play(score.scheduled, instrument, this.isAudible, {
        fromSeconds: tickToSeconds(score.tempoMap, tick),
        loop: loopSeconds(score.tempoMap, source.loop),
        rate: speed,
        reference: this.recording().source,
      });
    } catch {
      // No usable audio output. Report it next to the transport and stay
      // stopped; nothing else in the editor depends on audio.
      this.set({ phase: "stopped", ...place, blockedReason: AUDIO_UNAVAILABLE_MESSAGE });
      return;
    }
    this.set({ phase: "playing", ...place, blockedReason: this.silence(tick) });
    this.timer = setInterval(() => this.followPlayhead(), PLAYHEAD_UPDATE_INTERVAL_MS);
  }

  private followPlayhead(): void {
    const { source, returnAtEnd } = this.inputs;
    if (!source || this.state.phase !== "playing") return;
    const tick = this.playheadTick();
    if (this.loop() !== null || tick < source.durationTicks) {
      // Without a recording the reason stays as it was: only that comes and goes on its own.
      if (this.hearsRecording()) this.report(tick);
      else this.set({ currentTick: tick });
      return;
    }
    this.halt();
    const { originTick } = this.state;
    const origin = originTick < source.durationTicks ? originTick : 0;
    this.set({ phase: "stopped", currentTick: returnAtEnd ? origin : source.durationTicks });
  }

  /** Plays from the playhead: on from a pause, or from a new starting position. */
  readonly play = (): void => {
    if (this.isRunning()) return;
    const { currentTick } = this.state;
    const atEnd = currentTick >= (this.inputs.source?.durationTicks ?? 0);
    this.start(atEnd ? 0 : currentTick, this.isPaused && !atEnd);
  };

  readonly playFrom = (tick: number): void => this.start(tick);

  /** Plays from the loop start or, without a loop, from the starting position. */
  readonly restart = (): void => this.start(this.loop()?.startTick ?? this.state.originTick);

  /** Holds the playhead where it is. The starting position is kept for later. */
  readonly pause = (): void => {
    if (!this.isRunning()) return;
    const tick = this.playheadTick();
    this.halt();
    this.isPaused = true;
    this.set({ phase: "stopped", currentTick: tick, blockedReason: null });
  };

  private comeToRest(tick: number): void {
    this.halt();
    this.isPaused = false;
    this.set({ phase: "stopped", currentTick: tick, blockedReason: null });
  }

  /** Ends playback at the beginning of the loop or, without one, of the piece. */
  readonly stop = (): void => {
    const tick = this.loop()?.startTick ?? 0;
    this.comeToRest(tick);
    this.set({ originTick: tick });
  };

  /**
   * Ends playback and goes back to the loop start or, without a loop, the starting
   * position. Asked again there, it goes on to the beginning of the piece.
   * Returns where the playhead now is.
   */
  readonly returnToStart = (): number => {
    const loop = this.loop();
    const target = loop?.startTick ?? this.state.originTick;
    const alreadyThere = !this.isRunning() && this.state.currentTick === target;
    if (alreadyThere && loop === null) {
      this.stop();
      return 0;
    }
    this.comeToRest(target);
    return target;
  };

  /**
   * Moves the playhead, which becomes the starting position. A running transport
   * goes on from there. `leaveLoop` is for a caller that is switching the loop off
   * because the position lies outside it; it takes effect at once. `originTick`
   * puts back an earlier starting position along with the playhead.
   */
  readonly seek = (
    tick: number,
    options: { readonly leaveLoop?: boolean; readonly originTick?: number } = {},
  ): void => {
    const { source } = this.inputs;
    const clamped = Math.max(0, Math.min(source?.durationTicks ?? 0, tick));
    if (options.leaveLoop) this.leftLoop = source?.loop ?? null;
    if (this.isRunning()) {
      this.start(clamped);
      return;
    }
    this.isPaused = options.originTick !== undefined;
    this.set({ currentTick: clamped, originTick: options.originTick ?? clamped });
  };

  /** Plays short preview blips for `notes` (paint/click audition). */
  readonly audition = (notes: readonly MidiNote[]): void => {
    // Blips over running transport playback are just noise: skip. Piano
    // falls back to chiptune synthesis inside the engine if its samples
    // aren't loaded yet, so audition never awaits a sample fetch.
    if (this.isRunning() || notes.length === 0) return;
    const { source, instrument } = this.inputs;
    try {
      // Retire the previous preview before repeated edits schedule new voices.
      this.engine.stop();
      // What was clicked is heard, even while listening to the recording alone.
      this.engine.setLevels(sourceLevels("midi", this.recording().volumes));
      this.engine.play(
        buildAuditionNotes(notes, source?.presentationKeyByVoiceId ?? new Map()),
        instrument,
      );
    } catch {
      // Audition is a convenience: with no audio output it is silently skipped.
    }
  };

  clearReason(): void {
    this.silentNotes = null;
    this.set({ blockedReason: null });
  }

  /**
   * Applies changed inputs to a running transport: an edited, moved or deleted note,
   * an owner, the mix, the monitored side, the loop, the speed or the audition. The
   * playhead goes on, and what sounds the same before and after is not interrupted.
   * A new piece resets it. A stopped transport is never started from here.
   */
  applyInputs(): void {
    const { source: full, audition, speed, instrument } = this.inputs;
    if ((full?.loop ?? null) !== this.leftLoop) this.leftLoop = null;
    // Extending the timeline by pasting or drawing is a live score update.
    const piece = full?.lineageId ?? null;
    if (piece !== this.piece) {
      this.piece = piece;
      this.comeToRest(0);
      this.set({ originTick: 0 });
      return;
    }
    if (!full || this.state.phase === "stopped") return;
    if (this.state.phase === "starting") {
      // Changed to an instrument that need not be waited for.
      if (this.engine.isReady(instrument)) this.begin();
      return;
    }
    const source = { ...full, loop: this.loop() };
    const before = this.score;
    const score = prepareScore(source, before);
    if (before && score.tempoMap !== before.tempoMap) {
      // Another clock altogether: the position in ticks is what carries over.
      this.start(this.playheadTick(), true);
      return;
    }
    this.score = score;
    this.engine.update({
      notes: score.scheduled,
      loop: loopSeconds(score.tempoMap, source.loop),
      rate: speed,
      isAudible: this.isAudible,
      reference: this.recording().source,
    });
    const tick = this.playheadTick();
    const { emptyReason } = filterNotesForPlaybackScope(
      source.notes,
      source.loop?.startTick ?? tick,
      source.mix,
      source.scope,
    );
    if (emptyReason && this.recording().source === null) {
      this.halt();
      this.isPaused = true;
      this.set({ phase: "stopped", currentTick: tick, blockedReason: emptyReason });
      return;
    }
    // Keep running silently rather than stop mid-comparison, but say why it is quiet.
    this.silentNotes = emptyReason ?? transportSilence(source, audition, tick);
    this.report(tick);
  }

  /** Changes which source is heard and how loud. Nothing is scheduled, cut or moved for it. */
  applyLevels(): void {
    if (this.state.phase !== "playing") return;
    this.engine.setLevels(this.levels());
    this.report(this.playheadTick());
  }

  /** Gets a changed speed ready for a recording while there is time. */
  prepareRecording(): void {
    const { source } = this.recording();
    if (source && needsStretch(source, this.inputs.speed)) this.engine.prepareStretching();
  }

  /**
   * Warms the sample cache as soon as piano is selected, so the first Play
   * afterwards doesn't stall on a network fetch + decode, and changes the sound
   * of a running transport as soon as it can be.
   */
  applyInstrument(): void {
    const { instrument } = this.inputs;
    if (this.engine.isReady(instrument)) {
      this.engine.update({ instrument });
      if (this.state.phase === "starting") this.begin();
      return;
    }
    this.engine
      .prepare(instrument)
      .then(() => this.engine.update({ instrument: this.inputs.instrument }))
      .catch(() => {
        // Preloading is best-effort; a start handles failure again.
      });
  }

  /** Ends everything, a start still waiting for its samples included. */
  dispose(): void {
    this.comeToRest(this.state.currentTick);
    this.engine.dispose();
  }
}
