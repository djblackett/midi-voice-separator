import { useEffect, useRef, useState } from "react";
import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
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

export interface PlaybackControls {
  isPlaying: boolean;
  currentTick: number;
  play: () => void;
  playFrom: (tick: number) => void;
  /** Plays from the loop start or, without a loop, from where Play last began. */
  restart: () => void;
  pause: () => void;
  stop: () => void;
  seek: (tick: number) => void;
  /** Plays short preview blips for `notes` (paint/click audition). */
  audition: (notes: readonly MidiNote[]) => void;
  blockedReason: string | null;
}

/**
 * One transport, one replaceable source (M12). Everything the transport needs
 * travels inside the source, so it never reaches back into per-side state.
 * `sourceId` is the side + branch-revision identity used to decide when to
 * reschedule; `lineageId` is the imported-file identity used to decide when to
 * reset (a genuinely new piece), so switching between same-lineage sides never
 * resets the playhead.
 */
export interface PlaybackSource {
  readonly sourceId: string;
  readonly lineageId: string;
  readonly notes: readonly MidiNote[];
  readonly ppq: number;
  readonly tempoChanges: MidiProject["tempoChanges"];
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

/**
 * The transport. The engine owns time: this reads the playhead from it and hands it
 * every change of the source, loop, speed, instrument or audition while it runs, which
 * it applies in place. Only starting, seeking and a new piece begin a new run.
 *
 * `auditionFilter` is a transient listening filter over `source.notes`.
 * `speed` is 1 at the written tempo. It changes how fast ticks go by, never the ticks.
 */
export function usePlaybackEngine(
  source: PlaybackSource | null,
  instrument: Instrument = "chiptune",
  auditionFilter: AuditionState = NORMAL_AUDITION,
  speed = 1,
): PlaybackControls {
  const engineRef = useRef<PlaybackEngine | null>(null);
  const scoreRef = useRef<PreparedScore | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playRequestIdRef = useRef(0);
  const startedAtTickRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTick, setCurrentTick] = useState(0);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  // Latest values for effects, timers and slow sample loads to read.
  const isPlayingRef = useRef(false);
  isPlayingRef.current = isPlaying;
  const currentTickRef = useRef(0);
  currentTickRef.current = currentTick;
  const latest = useRef({ source, instrument, speed });
  latest.current = { source, instrument, speed };
  const previousLineageRef = useRef<string | null>(null);
  const auditionRef = useRef(auditionFilter);
  auditionRef.current = auditionFilter;
  // One stable predicate for the engine: it always answers for the latest state.
  const isAudibleRef = useRef((noteId: string) => isNoteAudible(auditionRef.current, noteId));

  function getEngine(): PlaybackEngine {
    if (!engineRef.current) {
      engineRef.current = new PlaybackEngine();
    }
    return engineRef.current;
  }

  function stopTickPolling() {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }

  function halt() {
    playRequestIdRef.current++;
    getEngine().stop();
    stopTickPolling();
    setIsPlaying(false);
  }

  /** The playhead as the engine has it now, or as last shown when nothing runs. */
  function playheadTick(): number {
    const seconds = engineRef.current?.getPositionSeconds() ?? null;
    return isPlayingRef.current && seconds !== null && scoreRef.current
      ? secondsToTick(scoreRef.current.tempoMap, seconds)
      : currentTickRef.current;
  }

  function followPlayhead() {
    stopTickPolling();
    intervalRef.current = setInterval(() => {
      const { source: current } = latest.current;
      const seconds = engineRef.current?.getPositionSeconds() ?? null;
      if (!current || !scoreRef.current || seconds === null) {
        return;
      }
      const tick = secondsToTick(scoreRef.current.tempoMap, seconds);
      if (current.loop === null && tick >= current.durationTicks) {
        halt();
        setCurrentTick(current.durationTicks);
        return;
      }
      setCurrentTick(tick);
    }, PLAYHEAD_UPDATE_INTERVAL_MS);
  }

  async function startFrom(requestedTick: number) {
    if (!latest.current.source) {
      return;
    }
    const engine = getEngine();
    engine.stop();
    stopTickPolling();

    // Piano samples load (once, then cached) before scheduling; a pause/
    // stop/newer-play issued while loading supersedes this request, so a
    // slow first load can't start stale playback after the user moved on.
    const requestId = ++playRequestIdRef.current;
    try {
      await engine.prepare(latest.current.instrument);
    } catch {
      // Sample loading failed (e.g. offline dev server); the engine falls
      // back to chiptune synthesis rather than playing nothing.
    }
    const { source: current, instrument: sound, speed: rate } = latest.current;
    if (playRequestIdRef.current !== requestId || !current) {
      return;
    }
    // With a loop engaged the transport only ever plays inside it, so a resume
    // (or a seek) landing outside is pulled to the loop start rather than
    // playing material the user has excluded.
    const tick = resolveLoopedStartTick(requestedTick, current.loop);
    const { emptyReason } = filterNotesForPlaybackScope(
      current.notes,
      current.loop?.startTick ?? tick,
      current.mix,
      current.scope,
    );
    const silence = emptyReason ?? transportSilence(current, auditionRef.current, tick);
    // An empty passage of the plain mix may still be played: it is music with
    // nothing in it yet. An audition with nothing to hear is a mistake to report.
    if (emptyReason || (silence && auditionRef.current.mode !== "normal")) {
      setBlockedReason(silence);
      setIsPlaying(false);
      return;
    }
    const score = prepareScore(current, scoreRef.current);
    scoreRef.current = score;
    try {
      engine.play(score.scheduled, sound, isAudibleRef.current, {
        fromSeconds: tickToSeconds(score.tempoMap, tick),
        loop: loopSeconds(score.tempoMap, current.loop),
        rate,
      });
    } catch {
      // No usable audio output. Report it next to the transport and stay
      // stopped; nothing else in the editor depends on audio.
      setBlockedReason(AUDIO_UNAVAILABLE_MESSAGE);
      setIsPlaying(false);
      return;
    }
    setBlockedReason(silence);
    startedAtTickRef.current = tick;
    setCurrentTick(tick);
    setIsPlaying(true);
    followPlayhead();
  }

  function play() {
    void startFrom(currentTick >= (source?.durationTicks ?? 0) ? 0 : currentTick);
  }

  function pause() {
    const tick = playheadTick();
    halt();
    setCurrentTick(tick);
    setBlockedReason(null);
  }

  function stop() {
    halt();
    setBlockedReason(null);
    // Where Play would begin, so the playhead never waits outside an active loop.
    setCurrentTick(source?.loop?.startTick ?? 0);
  }

  function seek(tick: number) {
    const clamped = Math.max(0, Math.min(source?.durationTicks ?? 0, tick));
    if (isPlaying) {
      void startFrom(clamped);
    } else {
      setCurrentTick(clamped);
    }
  }

  function audition(notes: readonly MidiNote[]) {
    // Blips over running transport playback are just noise — skip. Piano
    // falls back to chiptune synthesis inside the engine if its samples
    // aren't loaded yet, so audition never awaits a sample fetch.
    if (isPlaying || notes.length === 0) {
      return;
    }
    try {
      getEngine().play(
        buildAuditionNotes(notes, source?.presentationKeyByVoiceId ?? new Map()),
        instrument,
      );
    } catch {
      // Audition is a convenience: with no audio output it is silently skipped.
    }
  }

  useEffect(() => {
    setBlockedReason(null);
  }, [source?.scope, source?.mix]);

  // Anything that changes while playing is applied to the running transport: an
  // edited, moved or deleted note, an owner, the mix, the monitored side, the
  // loop, the speed or the audition. The playhead goes on, and what sounds the
  // same before and after is not interrupted. A new lineage is left to the reset
  // effect below.
  useEffect(() => {
    const previousLineage = previousLineageRef.current;
    previousLineageRef.current = source?.lineageId ?? null;
    if (!source || !isPlayingRef.current || previousLineage !== source.lineageId) {
      return;
    }
    const engine = getEngine();
    const before = scoreRef.current;
    const score = prepareScore(source, before);
    scoreRef.current = score;
    if (before && score.tempoMap !== before.tempoMap) {
      // Another clock altogether: the position in ticks is what carries over.
      void startFrom(currentTickRef.current);
      return;
    }
    engine.update({
      notes: score.scheduled,
      loop: loopSeconds(score.tempoMap, source.loop),
      rate: speed,
      isAudible: isAudibleRef.current,
    });
    const tick = playheadTick();
    const { emptyReason } = filterNotesForPlaybackScope(
      source.notes,
      source.loop?.startTick ?? tick,
      source.mix,
      source.scope,
    );
    if (emptyReason) {
      halt();
      setCurrentTick(tick);
      setBlockedReason(emptyReason);
      return;
    }
    // Keep running silently rather than stop mid-comparison, but say why it is quiet.
    setCurrentTick(tick);
    setBlockedReason(transportSilence(source, auditionRef.current, tick));
  }, [source, speed, auditionFilter.mode, auditionFilter.noteIds, auditionFilter.eligibleIds]);

  // Reset to a stopped state whenever a genuinely new piece is loaded (a new
  // lineage). Switching between same-lineage sides keeps the same timeline, so
  // it must not reset the playhead here.
  useEffect(() => {
    halt();
    setBlockedReason(null);
    setCurrentTick(0);
  }, [source?.lineageId, source?.durationTicks]);

  // Warm the sample cache as soon as piano is selected, so the first Play
  // afterwards doesn't stall on a network fetch + decode, and change the sound
  // of a running transport as soon as it can be.
  useEffect(() => {
    const engine = getEngine();
    if (instrument !== "piano") {
      engine.update({ instrument });
      return;
    }
    engine
      .prepare("piano")
      .then(() => engine.update({ instrument: latest.current.instrument }))
      .catch(() => {
        // Preloading is best-effort; startFrom handles failure again.
      });
  }, [instrument]);

  // Tear down the audio context and polling on unmount.
  useEffect(() => {
    return () => {
      stopTickPolling();
      engineRef.current?.dispose();
    };
  }, []);

  return {
    isPlaying,
    currentTick,
    play,
    playFrom: (tick) => void startFrom(tick),
    restart: () => void startFrom(source?.loop?.startTick ?? startedAtTickRef.current),
    pause,
    stop,
    seek,
    audition,
    blockedReason,
  };
}
