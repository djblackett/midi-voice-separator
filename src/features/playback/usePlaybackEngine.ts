import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Instrument } from "./playbackEngine";
import { NORMAL_AUDITION, type AuditionState } from "./auditionMode";
import { NO_RECORDING, Transport, type PlaybackSource, type TransportRecording } from "./transport";

export { NO_RECORDING, transportSilence } from "./transport";
export type { PlaybackSource, TransportRecording } from "./transport";

export interface PlaybackControls extends Pick<
  Transport,
  | "play"
  | "playFrom"
  | "restart"
  | "pause"
  | "stop"
  | "returnToStart"
  | "seek"
  | "audition"
  | "isRunning"
> {
  /** Playing, or waiting for the instrument to play, as of this render. */
  readonly isPlaying: boolean;
  readonly currentTick: number;
  /** Where playback began, and where "return to start" goes back to without a loop. */
  readonly originTick: number;
  readonly blockedReason: string | null;
}

/**
 * React's view of one `Transport`. It passes on every change of the source, sound,
 * speed or audition and re-renders with the transport's state; it decides nothing.
 *
 * `auditionFilter` is a transient listening filter over `source.notes`.
 */
export function usePlaybackEngine(
  source: PlaybackSource | null,
  instrument: Instrument = "chiptune",
  auditionFilter: AuditionState = NORMAL_AUDITION,
  speed = 1,
  returnAtEnd = false,
  recording: TransportRecording = NO_RECORDING,
): PlaybackControls {
  const ref = useRef<Transport | null>(null);
  ref.current ??= new Transport();
  const transport = ref.current;
  transport.setInputs({
    source,
    instrument,
    audition: auditionFilter,
    speed,
    returnAtEnd,
    recording,
  });
  const state = useSyncExternalStore(transport.subscribe, transport.getState);

  useEffect(() => transport.clearReason(), [transport, source?.scope, source?.mix]);
  useEffect(
    () => transport.applyInputs(),
    [
      transport,
      source,
      speed,
      auditionFilter.mode,
      auditionFilter.noteIds,
      auditionFilter.eligibleIds,
      recording.source,
    ],
  );
  useEffect(
    () => transport.applyLevels(),
    [transport, recording.monitor, recording.volumes.midi, recording.volumes.recording],
  );
  useEffect(() => transport.prepareRecording(), [transport, recording.source, speed]);
  useEffect(() => transport.applyInstrument(), [transport, instrument]);
  useEffect(() => () => transport.dispose(), [transport]);

  return {
    isPlaying: state.phase !== "stopped",
    currentTick: state.currentTick,
    originTick: state.originTick,
    blockedReason: state.blockedReason,
    play: transport.play,
    playFrom: transport.playFrom,
    restart: transport.restart,
    pause: transport.pause,
    stop: transport.stop,
    returnToStart: transport.returnToStart,
    seek: transport.seek,
    audition: transport.audition,
    isRunning: transport.isRunning,
  };
}
