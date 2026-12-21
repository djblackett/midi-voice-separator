import { useEffect, useRef, useState } from "react";
import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
import {
  buildTempoMap,
  secondsToTick,
  tickToSeconds,
  type TempoMap,
} from "../../domain/midi/tempoMap";
import { AUDIO_UNAVAILABLE_MESSAGE, PlaybackEngine, type Instrument } from "./playbackEngine";
import {
  applyAudition,
  isNoteAudible,
  NORMAL_AUDITION,
  silentAuditionReason,
  type AuditionState,
} from "./auditionMode";
import {
  buildAuditionNotes,
  buildScheduledNotes,
  filterNotesForPlaybackScope,
  resolveLoopedStartTick,
  type LoopRegion,
  type PlaybackScope,
  type VoiceMix,
} from "./scheduledNotes";

const PLAYHEAD_UPDATE_INTERVAL_MS = 50; // ~20fps, enough to look smooth without flooding re-renders

export interface PlaybackControls {
  isPlaying: boolean;
  currentTick: number;
  play: () => void;
  playFrom: (tick: number) => void;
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

/** How many of the notes the transport would normally play pass the audition filter, anywhere. */
function audibleInPiece(source: PlaybackSource, audition: AuditionState): number {
  const normal = filterNotesForPlaybackScope(source.notes, 0, source.mix, source.scope).notes;
  return applyAudition(normal, audition).length;
}

/**
 * `auditionFilter` is a transient listening filter over `source.notes`. It is read
 * through a ref, so changing it (or the selection it carries) while playing
 * adjusts the running notes in place: the transport is neither restarted nor
 * rescheduled, and the playhead keeps moving.
 */
export function usePlaybackEngine(
  source: PlaybackSource | null,
  instrument: Instrument = "chiptune",
  auditionFilter: AuditionState = NORMAL_AUDITION,
): PlaybackControls {
  const engineRef = useRef<PlaybackEngine | null>(null);
  const tempoMapRef = useRef<TempoMap | null>(null);
  const playStartedAtTickRef = useRef(0);
  const playStartedAtAudioTimeRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playRequestIdRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTick, setCurrentTick] = useState(0);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  // Latest values for the reschedule effect to read without re-subscribing.
  const isPlayingRef = useRef(false);
  isPlayingRef.current = isPlaying;
  const currentTickRef = useRef(0);
  currentTickRef.current = currentTick;
  const previousSourceRef = useRef<{ lineageId: string; sourceId: string } | null>(null);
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

  async function startFrom(requestedTick: number) {
    if (!source) {
      return;
    }
    // With a loop engaged the transport only ever plays inside it, so a resume
    // (or a seek) landing outside is pulled to the loop start rather than
    // playing material the user has excluded.
    const tick = resolveLoopedStartTick(requestedTick, source.loop);

    const tempoMap = buildTempoMap(source.tempoChanges, source.ppq);
    tempoMapRef.current = tempoMap;
    const engine = getEngine();
    engine.stop();
    stopTickPolling();

    // Piano samples load (once, then cached) before scheduling; a pause/
    // stop/newer-play issued while loading supersedes this request, so a
    // slow first load can't start stale playback after the user moved on.
    const requestId = ++playRequestIdRef.current;
    try {
      await engine.prepare(instrument);
    } catch {
      // Sample loading failed (e.g. offline dev server); the engine falls
      // back to chiptune synthesis rather than playing nothing.
    }
    if (playRequestIdRef.current !== requestId) {
      return;
    }

    const scopeResult = filterNotesForPlaybackScope(source.notes, tick, source.mix, source.scope);
    if (scopeResult.emptyReason) {
      setBlockedReason(scopeResult.emptyReason);
      setIsPlaying(false);
      return;
    }
    const silent = silentAuditionReason(
      auditionRef.current,
      audibleInPiece(source, auditionRef.current),
      applyAudition(scopeResult.notes, auditionRef.current).length,
    );
    if (silent) {
      setBlockedReason(silent);
      setIsPlaying(false);
      return;
    }
    // The schedule is every note of N; the audition filter is applied by the
    // engine, which is what lets it change mid-run without a reschedule.
    const scheduledNotes = buildScheduledNotes(source.notes, tempoMap, {
      startTick: tick,
      endTick: source.loop?.endTick,
      mix: source.mix,
      scope: source.scope,
      presentationKeyByVoiceId: source.presentationKeyByVoiceId,
    });
    try {
      engine.play(scheduledNotes, instrument, isAudibleRef.current);
    } catch {
      // No usable audio output. Report it next to the transport and stay
      // stopped; nothing else in the editor depends on audio.
      setBlockedReason(AUDIO_UNAVAILABLE_MESSAGE);
      setIsPlaying(false);
      return;
    }
    setBlockedReason(null);

    playStartedAtTickRef.current = tick;
    playStartedAtAudioTimeRef.current = engine.getCurrentTime();
    setCurrentTick(tick);
    setIsPlaying(true);

    // The loop end replaces the end of the piece as the boundary to watch for.
    const loop = source.loop;
    const endSeconds = tickToSeconds(tempoMap, loop ? loop.endTick : source.durationTicks);
    stopTickPolling();
    intervalRef.current = setInterval(() => {
      const elapsed = engine.getCurrentTime() - playStartedAtAudioTimeRef.current;
      const startSeconds = tickToSeconds(tempoMap, playStartedAtTickRef.current);
      const nowTick = secondsToTick(tempoMap, startSeconds + elapsed);

      if (startSeconds + elapsed >= endSeconds) {
        if (loop) {
          // Re-arming on the poll tick means the wrap can land up to one poll
          // interval late, so the seam is audible on a tight loop. Acceptable
          // for a monitoring loop; a seamless wrap would need the next pass
          // pre-scheduled into the audio graph before this one ends.
          void startFrom(loop.startTick);
          return;
        }
        engine.stop();
        stopTickPolling();
        setIsPlaying(false);
        setCurrentTick(source.durationTicks);
        return;
      }

      setCurrentTick(nowTick);
    }, PLAYHEAD_UPDATE_INTERVAL_MS);
  }

  function play() {
    void startFrom(currentTick >= (source?.durationTicks ?? 0) ? 0 : currentTick);
  }

  function pause() {
    playRequestIdRef.current++;
    getEngine().stop();
    stopTickPolling();
    setIsPlaying(false);
    setBlockedReason(null);
  }

  function stop() {
    playRequestIdRef.current++;
    getEngine().stop();
    stopTickPolling();
    setIsPlaying(false);
    setBlockedReason(null);
    setCurrentTick(0);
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
  // A new audition mode or selection while playing re-decides which notes of the
  // running schedule are audible. The transport itself is left alone, so the
  // playhead does not move and notes audible before and after are not retriggered.
  useEffect(() => {
    if (!isPlayingRef.current || !source) {
      return;
    }
    engineRef.current?.setAudible(isAudibleRef.current);
    // Keep running silently rather than stop mid-comparison, but say why it is quiet.
    const tick = currentTickRef.current;
    const ahead = filterNotesForPlaybackScope(source.notes, tick, source.mix, source.scope).notes;
    setBlockedReason(
      silentAuditionReason(
        auditionRef.current,
        audibleInPiece(source, auditionRef.current),
        applyAudition(ahead, auditionRef.current).length,
      ),
    );
  }, [auditionFilter.mode, auditionFilter.noteIds, auditionFilter.eligibleIds]);
  // Changing the mix or the loop while playing takes effect immediately, from
  // the current position -- muting a voice you are listening to and waiting for
  // the next Play would defeat the point of the control.
  useEffect(() => {
    if (isPlayingRef.current) {
      void startFrom(currentTickRef.current);
    }
  }, [source?.mix, source?.loop]);
  // Switching the monitored side (or editing it) while playing reschedules from
  // the current tick, so the transport keeps rolling and Stop stays available --
  // it never stops to swap sources. A new lineage is left to the reset effect.
  useEffect(() => {
    const previous = previousSourceRef.current;
    previousSourceRef.current = source
      ? { lineageId: source.lineageId, sourceId: source.sourceId }
      : null;
    if (!source || !previous || previous.lineageId !== source.lineageId) {
      return;
    }
    if (previous.sourceId !== source.sourceId && isPlayingRef.current) {
      void startFrom(currentTickRef.current);
    }
  }, [source?.lineageId, source?.sourceId]);
  // Reset to a stopped state whenever a genuinely new piece is loaded (a new
  // lineage). Switching between same-lineage sides keeps the same timeline, so
  // it must not reset the playhead here.
  useEffect(() => {
    playRequestIdRef.current++;
    getEngine().stop();
    stopTickPolling();
    setIsPlaying(false);
    setBlockedReason(null);
    setCurrentTick(0);
  }, [source?.lineageId, source?.durationTicks]);

  // Warm the sample cache as soon as piano is selected, so the first Play
  // afterwards doesn't stall on a network fetch + decode.
  useEffect(() => {
    if (instrument === "piano") {
      getEngine()
        .prepare("piano")
        .catch(() => {
          // Preloading is best-effort; startFrom handles failure again.
        });
    }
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
    pause,
    stop,
    seek,
    audition,
    blockedReason,
  };
}
