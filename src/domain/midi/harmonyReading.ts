import type { TimeSignature } from "./midiProject";
import { namedTonality, pitchClassName, pitchClassOf, type Tonality } from "./tonality";

/**
 * What the engine reads from the sounding notes. Inferred, recomputed after every
 * edit and never stored; what the musician says lives in `harmonyState.ts`.
 */
export type ChordQuality =
  | "Major"
  | "Minor"
  | "Diminished"
  | "Augmented"
  | "Sus4"
  | "Sus2"
  | "Dominant7"
  | "Major7"
  | "Minor7"
  | "HalfDiminished7"
  | "Diminished7"
  | "Sixth"
  | "Fifth";

export interface ChordReading {
  readonly chord: { readonly root: number; readonly quality: ChordQuality };
  /** Share of support among the chords the engine knows, in percent. Not a probability. */
  readonly support: number;
  /** Pitch-class masks: chord tones heard, chord tones not heard, other notes heard. */
  readonly sounding: number;
  readonly missing: number;
  readonly other: number;
}

export interface ReadingSpan {
  readonly start: number;
  readonly end: number;
  /** `unclear`: several roots explain the notes about equally well. */
  readonly verdict: "silent" | "sparse" | "unclear" | "chord";
  /** Best first. Empty for silence and for fewer than two pitch classes. */
  readonly readings: readonly ChordReading[];
  readonly rootSupport: number;
  readonly bass: number | null;
}

export interface TonalSpan {
  readonly start: number;
  readonly end: number;
  readonly tonic: number | null;
  /** `null` where the declared collection explains the notes best. */
  readonly mode: "Major" | "Minor" | null;
}

export interface HarmonyReading {
  readonly frameTicks: number;
  readonly spans: readonly ReadingSpan[];
  readonly tonality: readonly TonalSpan[];
}

export interface ReadHarmonyRequest {
  readonly requestId: string;
  readonly ppq: number;
  /** `[start tick, end tick, pitch, channel]`. */
  readonly notes: readonly (readonly [number, number, number, number])[];
  readonly timeSignatures: readonly TimeSignature[];
  /** Mask 0 means that nothing is declared from that tick on. */
  readonly declared: readonly {
    readonly start: number;
    readonly mask: number;
    readonly tonic: number | null;
  }[];
}

const SUFFIX: Readonly<Record<ChordQuality, string>> = {
  Major: "",
  Minor: "m",
  Diminished: "dim",
  Augmented: "aug",
  Sus4: "sus4",
  Sus2: "sus2",
  Dominant7: "7",
  Major7: "maj7",
  Minor7: "m7",
  HalfDiminished7: "m7b5",
  Diminished7: "dim7",
  Sixth: "6",
  Fifth: "5",
};

/** "Am7/G": the bass is named only when it is not the root. */
export function chordName(
  { chord }: Pick<ChordReading, "chord">,
  bass: number | null,
  tonality: Tonality | null,
): string {
  const root = pitchClassName(chord.root, tonality) + SUFFIX[chord.quality];
  return bass === null || pitchClassOf(bass) === chord.root
    ? root
    : `${root}/${pitchClassName(bass, tonality)}`;
}

/** The familiar key an inferred tonal span stands for, for naming and as a suggestion. */
export function suggestedTonality({ tonic, mode }: TonalSpan): Tonality | null {
  return tonic === null || mode === null
    ? null
    : namedTonality(tonic, mode === "Major" ? "major" : "minor");
}

export function spanAt<T extends { readonly start: number; readonly end: number }>(
  spans: readonly T[],
  tick: number,
): T | null {
  let low = 0;
  let high = spans.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const span = spans[middle];
    if (tick < span.start) high = middle - 1;
    else if (tick >= span.end) low = middle + 1;
    else return span;
  }
  return null;
}

/** The suggested key that covers most of the piece, for "the notes suggest…". */
export function leadingSuggestion(spans: readonly TonalSpan[]): Tonality | null {
  const ticks = new Map<string, { span: TonalSpan; total: number }>();
  for (const span of spans) {
    if (span.tonic === null || span.mode === null) continue;
    const key = `${span.tonic}${span.mode}`;
    const entry = ticks.get(key) ?? { span, total: 0 };
    entry.total += span.end - span.start;
    ticks.set(key, entry);
  }
  let best: { span: TonalSpan; total: number } | null = null;
  for (const entry of ticks.values()) if (!best || entry.total > best.total) best = entry;
  return best ? suggestedTonality(best.span) : null;
}
