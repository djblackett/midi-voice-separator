import { audioAt, scoreAt } from "../../domain/audio/referenceAlignment";
import type { SourceLevels } from "../playback/playbackEngine";
import type { ReferenceSource } from "./referenceVoice";

/**
 * Which of the two sources is heard. Which _notes_ the MIDI consists of is another
 * matter, and stays with Listen to, mute, solo and the selection audition.
 */
export type Monitor = "midi" | "both" | "recording";

/** 0 to 1 each. */
export interface MonitorVolumes {
  readonly midi: number;
  readonly recording: number;
}

export const FULL_VOLUMES: MonitorVolumes = { midi: 1, recording: 1 };

/**
 * Alone, a source plays at its own level. Together each gives half, so that neither can
 * push the other beyond full scale. The step in loudness is the price for never altering
 * the sound with a limiter while it is being compared.
 */
export function sourceLevels(monitor: Monitor, volumes: MonitorVolumes): SourceLevels {
  const share = monitor === "both" ? 0.5 : 1;
  return {
    midi: monitor === "recording" ? 0 : volumes.midi * share,
    reference: monitor === "midi" ? 0 : volumes.recording * share,
  };
}

/** Why the recording has nothing to sound here, or `null`. */
export function silentRecordingReason(
  { map, recording }: Pick<ReferenceSource, "map"> & { readonly recording: { duration: number } },
  scoreSeconds: number,
  loop: { readonly startSeconds: number; readonly endSeconds: number } | null,
): string | null {
  if (loop) {
    if (scoreAt(map, 0) >= loop.endSeconds || scoreAt(map, recording.duration) <= loop.startSeconds)
      return "The recording does not reach the loop";
    return null;
  }
  const at = audioAt(map, scoreSeconds);
  if (at < 0) return "The recording has not begun here";
  return at >= recording.duration ? "The recording is over here" : null;
}
