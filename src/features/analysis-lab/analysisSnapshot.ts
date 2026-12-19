import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
import type { MusicSnapshot } from "./analysisTypes";

/**
 * An immutable, assignment-free capture of the note content one analysis ran on.
 *
 * It carries pitch, timing, velocity, channel and source track only. Voices,
 * labels, confidence and reasons are deliberately absent, so reassigning voices
 * never invalidates an analysis and an analysis can never depend on (or leak)
 * assignment state. `key` identifies the content (including note ids, which map
 * a result's note positions back to notes); two inputs with equal keys are
 * interchangeable for display purposes.
 */
export interface AnalysisInput {
  readonly snapshot: MusicSnapshot;
  readonly key: string;
  /** The note at position `i` of the snapshot. Never mutated after creation. */
  readonly notes: readonly MidiNote[];
  readonly durationTicks: number;
}

function mix(hash: number, value: number, prime: number): number {
  return Math.imul(hash ^ (value & 0xffffffff), prime) >>> 0;
}

function mixWord(hash: number, value: number, prime: number): number {
  // Ticks can exceed 32 bits in principle; fold both halves.
  const low = value >>> 0;
  const high = Math.floor(value / 4294967296) >>> 0;
  return mix(mix(hash, low, prime), high, prime);
}

function mixText(hash: number, text: string, prime: number): number {
  let next = hash;
  for (let i = 0; i < text.length; i += 1) {
    next = mix(next, text.charCodeAt(i), prime);
  }
  return mix(next, 0xff, prime);
}

/** Two independent 32-bit FNV-style lanes, so accidental collisions are negligible. */
export function contentKey(project: MidiProject): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  const primeA = 0x01000193;
  const primeB = 0x85ebca6b;
  const fold = (value: number) => {
    a = mixWord(a, value, primeA);
    b = mixWord(b, value + 0x9e37, primeB);
  };
  fold(project.ppq);
  for (const signature of project.timeSignatures) {
    fold(signature.tick);
    fold(signature.numerator);
    fold(signature.denominator);
  }
  for (const note of project.notes) {
    a = mixText(a, note.id, primeA);
    b = mixText(b, note.id, primeB);
    fold(note.startTick);
    fold(note.endTick);
    fold(note.pitch);
    fold(note.velocity);
    fold(note.channel);
    fold(note.sourceTrackIndex);
  }
  const hex = (value: number) => value.toString(16).padStart(8, "0");
  return `n${project.notes.length}-${hex(a)}${hex(b)}`;
}

export function buildAnalysisInput(project: MidiProject): AnalysisInput {
  const notes = project.notes.slice();
  const snapshot: MusicSnapshot = {
    ppq: project.ppq,
    startTicks: notes.map((note) => note.startTick),
    endTicks: notes.map((note) => note.endTick),
    pitches: notes.map((note) => note.pitch),
    velocities: notes.map((note) => note.velocity),
    channels: notes.map((note) => note.channel),
    tracks: notes.map((note) => note.sourceTrackIndex),
    timeSignatures: project.timeSignatures.map(({ tick, numerator, denominator }) => ({
      tick,
      numerator,
      denominator,
    })),
  };
  return {
    snapshot,
    key: contentKey(project),
    notes,
    durationTicks: project.durationTicks,
  };
}
