import type { MidiNote } from "../../domain/midi/midiProject";
import { tickToSeconds, type TempoMap } from "../../domain/midi/tempoMap";
import { voiceColorIndex } from "../piano-roll/drawPianoRoll";
import { midiPitchToFrequency } from "./frequency";

export type Waveform = "square" | "triangle" | "sawtooth";

const WAVEFORMS: Waveform[] = ["square", "triangle", "sawtooth"];

/** A small fixed per-note gain keeps overlapping notes from clipping. */
const NOTE_GAIN = 0.12;

/** Audition blips are short and quieter than real playback. */
export const AUDITION_SECONDS = 0.18;
const AUDITION_GAIN = 0.08;
const MAX_AUDITION_NOTES = 6;

export interface ScheduledNote {
  id: string;
  startSeconds: number;
  endSeconds: number;
  /** MIDI pitch, kept alongside frequency so the piano sampler can pick the nearest sample. */
  pitch: number;
  frequency: number;
  gain: number;
  waveform: Waveform;
}

export type PlaybackScope =
  | { type: "all" }
  | { type: "selected"; noteIds: ReadonlySet<string> }
  | { type: "voice"; voiceId: string | null }
  | { type: "changed"; noteIds: ReadonlySet<string> }
  | { type: "around-note"; noteId: string | null; beforeTicks: number; afterTicks: number };

export interface PlaybackScopeFilterResult {
  notes: readonly MidiNote[];
  scopeMatchedCount: number;
  emptyReason: string | null;
}

/**
 * The per-voice monitoring state: which voice is soloed, which are muted, and
 * how loud each one is. Solo is exclusive and outranks mute, as in every DAW --
 * soloing a muted voice hears it rather than silence, which is what "solo this"
 * is asking for.
 */
export interface VoiceMix {
  readonly soloVoiceId: string | null;
  readonly mutedVoiceIds: ReadonlySet<string>;
  /** 0..1 gain multiplier per voice; a missing entry means unity. */
  readonly levelByVoiceId: ReadonlyMap<string, number>;
}

export const DEFAULT_VOICE_LEVEL = 1;

/** Everything audible at unity gain: the mix before the user touches anything. */
export const FULL_VOICE_MIX: VoiceMix = {
  soloVoiceId: null,
  mutedVoiceIds: new Set(),
  levelByVoiceId: new Map(),
};

/** A half-open tick range `[startTick, endTick)` to repeat. */
export interface LoopRegion {
  readonly startTick: number;
  readonly endTick: number;
}

/**
 * Normalizes a dragged range into a loop, or `null` when the drag was too
 * short to mean anything. Accepts the ticks in either order so dragging
 * right-to-left across the ruler sets the same region as left-to-right.
 */
export function toLoopRegion(
  anchorTick: number,
  releaseTick: number,
  minimumTicks = 1,
): LoopRegion | null {
  const startTick = Math.max(0, Math.min(anchorTick, releaseTick));
  const endTick = Math.max(anchorTick, releaseTick);
  return endTick - startTick < minimumTicks ? null : { startTick, endTick };
}

/**
 * Where a `play()` from `tick` should actually begin. With a loop engaged the
 * playhead is pulled to the loop start whenever it sits outside, so Play always
 * plays the loop rather than material the user has excluded.
 */
export function resolveLoopedStartTick(tick: number, loop: LoopRegion | null): number {
  if (!loop) {
    return tick;
  }
  return tick < loop.startTick || tick >= loop.endTick ? loop.startTick : tick;
}

export interface ScheduleRequest {
  readonly startTick: number;
  /**
   * Hard upper bound, used by looping: notes are cut here rather than ringing
   * on past the loop end while the playhead has already jumped back.
   */
  readonly endTick?: number;
  readonly mix?: VoiceMix;
  readonly scope?: PlaybackScope;
  readonly presentationKeyByVoiceId?: ReadonlyMap<string, string>;
}

export function isVoiceAudible(mix: VoiceMix, voiceId: string): boolean {
  if (mix.soloVoiceId !== null) {
    return voiceId === mix.soloVoiceId;
  }
  return !mix.mutedVoiceIds.has(voiceId);
}

export function voiceLevel(mix: VoiceMix, voiceId: string): number {
  const level = mix.levelByVoiceId.get(voiceId);
  if (level === undefined || Number.isNaN(level)) {
    return DEFAULT_VOICE_LEVEL;
  }
  return Math.max(0, Math.min(1, level));
}

export function waveformForVoice(voiceId: string): Waveform {
  return WAVEFORMS[voiceColorIndex(voiceId) % WAVEFORMS.length];
}

/**
 * The waveform a note should sound as, resolved through its voice's presentation
 * key (M10): a matched B voice shares its A partner's key, so it sounds -- like
 * it looks -- the same. An empty map is identity, i.e. today's per-voice-id
 * waveform.
 */
function waveformForNote(
  voiceId: string,
  presentationKeyByVoiceId: ReadonlyMap<string, string>,
): Waveform {
  return waveformForVoice(presentationKeyByVoiceId.get(voiceId) ?? voiceId);
}

/**
 * Short preview blips for painting/clicking notes (DAW-style audition):
 * every note starts immediately, plays briefly and quietly, and keeps its
 * voice's waveform so a note sounds the way its voice sounds in real
 * playback. Capped so double-clicking a dense chord can't blast.
 */
export function buildAuditionNotes(
  notes: readonly MidiNote[],
  presentationKeyByVoiceId: ReadonlyMap<string, string> = new Map(),
): ScheduledNote[] {
  return notes.slice(0, MAX_AUDITION_NOTES).map((note) => ({
    id: `audition-${note.id}`,
    startSeconds: 0,
    endSeconds: AUDITION_SECONDS,
    pitch: note.pitch,
    frequency: midiPitchToFrequency(note.pitch),
    gain: AUDITION_GAIN,
    waveform: waveformForNote(note.voiceId, presentationKeyByVoiceId),
  }));
}

function noteIsInScope(
  note: MidiNote,
  allNotes: readonly MidiNote[],
  scope: PlaybackScope,
): boolean {
  switch (scope.type) {
    case "all":
      return true;
    case "selected":
    case "changed":
      return scope.noteIds.has(note.id);
    case "voice":
      return scope.voiceId !== null && note.voiceId === scope.voiceId;
    case "around-note": {
      if (!scope.noteId) {
        return false;
      }
      const anchor = allNotes.find((candidate) => candidate.id === scope.noteId);
      if (!anchor) {
        return false;
      }
      const windowStart = Math.max(0, anchor.startTick - scope.beforeTicks);
      const windowEnd = anchor.endTick + scope.afterTicks;
      return note.endTick > windowStart && note.startTick < windowEnd;
    }
  }
}

export function filterNotesForPlaybackScope(
  notes: readonly MidiNote[],
  startTick: number,
  mix: VoiceMix = FULL_VOICE_MIX,
  scope: PlaybackScope = { type: "all" },
): PlaybackScopeFilterResult {
  const activeNotes = notes.filter((note) => note.endTick > startTick);
  const scopedNotes = activeNotes.filter((note) => noteIsInScope(note, notes, scope));
  const filteredNotes = scopedNotes.filter((note) => isVoiceAudible(mix, note.voiceId));

  // A voice turned down to zero is deliberately silent, not an error, so it
  // never contributes an "empty" reason -- only scope, solo, and mute do.
  let emptyReason: string | null = null;
  if (scopedNotes.length === 0 && scope.type !== "all") {
    emptyReason = "No notes in playback scope.";
  } else if (filteredNotes.length === 0 && mix.soloVoiceId !== null) {
    emptyReason = "No notes in scope for soloed voice.";
  } else if (filteredNotes.length === 0 && mix.mutedVoiceIds.size > 0) {
    emptyReason = "Every voice in scope is muted.";
  }

  return {
    notes: filteredNotes,
    scopeMatchedCount: scopedNotes.length,
    emptyReason,
  };
}

/**
 * Decides exactly what should play starting from `startTick`: the only
 * function in the playback feature that makes decisions, so it's the only
 * one that needs (or gets) unit tests — `playbackEngine.ts` just iterates
 * the result and issues real Web Audio calls.
 */
export function buildScheduledNotes(
  notes: readonly MidiNote[],
  tempoMap: TempoMap,
  request: ScheduleRequest,
): ScheduledNote[] {
  const {
    startTick,
    endTick,
    mix = FULL_VOICE_MIX,
    scope = { type: "all" },
    presentationKeyByVoiceId = new Map(),
  } = request;
  const scheduled: ScheduledNote[] = [];
  const { notes: scopedNotes } = filterNotesForPlaybackScope(notes, startTick, mix, scope);
  const originSeconds = tickToSeconds(tempoMap, startTick);

  for (const note of scopedNotes) {
    // A note already in progress at the resume point starts immediately
    // with its remaining duration, rather than being skipped or starting
    // late at its original tick.
    const effectiveStartTick = Math.max(note.startTick, startTick);
    // Looping cuts the tail: a note that would ring past the loop end is
    // truncated there, because the playhead has already jumped back and the
    // next pass will re-trigger whatever should sound.
    const effectiveEndTick = endTick === undefined ? note.endTick : Math.min(note.endTick, endTick);
    if (effectiveEndTick <= effectiveStartTick) {
      continue;
    }

    scheduled.push({
      id: note.id,
      startSeconds: tickToSeconds(tempoMap, effectiveStartTick) - originSeconds,
      endSeconds: tickToSeconds(tempoMap, effectiveEndTick) - originSeconds,
      pitch: note.pitch,
      frequency: midiPitchToFrequency(note.pitch),
      gain: NOTE_GAIN * voiceLevel(mix, note.voiceId),
      waveform: waveformForNote(note.voiceId, presentationKeyByVoiceId),
    });
  }

  return scheduled;
}
