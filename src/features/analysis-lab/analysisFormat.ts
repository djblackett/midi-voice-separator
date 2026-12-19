import type {
  Bass,
  Chord,
  ChordQuality,
  FigureKind,
  FigureReading,
  HarmonicFunction,
  KeyId,
  MotionKind,
} from "./analysisTypes";

const PITCH_CLASS_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export function pitchClassName(pitchClass: number): string {
  return PITCH_CLASS_NAMES[((pitchClass % 12) + 12) % 12];
}

const QUALITY_SUFFIX: Record<ChordQuality, string> = {
  major: "",
  minor: "m",
  diminished: "dim",
  augmented: "aug",
  sus4: "sus4",
  sus2: "sus2",
  dominant7: "7",
  major7: "maj7",
  minor7: "m7",
  halfDiminished7: "m7b5",
  diminished7: "dim7",
  sixth: "6",
  fifth: "5",
};

const QUALITY_WORDS: Record<ChordQuality, string> = {
  major: "major triad",
  minor: "minor triad",
  diminished: "diminished triad",
  augmented: "augmented triad",
  sus4: "suspended fourth",
  sus2: "suspended second",
  dominant7: "dominant seventh",
  major7: "major seventh",
  minor7: "minor seventh",
  halfDiminished7: "half-diminished seventh",
  diminished7: "diminished seventh",
  sixth: "major sixth",
  fifth: "open fifth",
};

export function chordName(chord: Chord | null): string {
  return chord ? `${pitchClassName(chord.root)}${QUALITY_SUFFIX[chord.quality]}` : "—";
}

export function chordDescription(chord: Chord | null): string {
  return chord
    ? `${pitchClassName(chord.root)} ${QUALITY_WORDS[chord.quality]}`
    : "no chord (silence or unexplained texture)";
}

export function keyName(key: KeyId | null): string {
  return key ? `${pitchClassName(key.tonic)} ${key.mode}` : "no tonal centre";
}

export function keyShortName(key: KeyId | null): string {
  return key ? `${pitchClassName(key.tonic)}${key.mode === "minor" ? "m" : ""}` : "—";
}

/** Names the pitch classes of a mask, lowest class first. */
export function maskNames(mask: number): string {
  const names: string[] = [];
  for (let pitchClass = 0; pitchClass < 12; pitchClass += 1) {
    if (mask & (1 << pitchClass)) {
      names.push(pitchClassName(pitchClass));
    }
  }
  return names.length > 0 ? names.join(" ") : "none";
}

export function bassName(bass: Bass): string {
  switch (bass.kind) {
    case "inversion":
      return bass.index === 0 ? "root position" : `inversion ${bass.index}`;
    case "pedal":
      return "pedal bass";
    case "unknown":
      return "bass unclear";
  }
}

const FUNCTION_NAMES: Record<HarmonicFunction["kind"], string> = {
  tonic: "tonic",
  predominant: "predominant",
  dominant: "dominant",
  deceptiveDominant: "deceptive dominant",
  appliedDominant: "applied dominant",
};

export function functionName(fn: HarmonicFunction): string {
  return fn.kind === "appliedDominant"
    ? `${FUNCTION_NAMES[fn.kind]} of ${pitchClassName(fn.target)}`
    : FUNCTION_NAMES[fn.kind];
}

export function functionShortName(fn: HarmonicFunction): string {
  switch (fn.kind) {
    case "tonic":
      return "T";
    case "predominant":
      return "PD";
    case "dominant":
      return "D";
    case "deceptiveDominant":
      return "D*";
    case "appliedDominant":
      return `V/${pitchClassName(fn.target)}`;
  }
}

export const MOTION_NAMES: Record<MotionKind, string> = {
  passing: "passing tone",
  neighbour: "neighbour tone",
  suspension: "suspension",
  chromatic: "chromatic approach",
  membership: "non-chord tone to chord tone",
};

export const FIGURE_KIND_NAMES: Record<FigureKind, string> = {
  arpeggio: "Arpeggiated figure",
  ostinato: "Ostinato",
  melody: "Melodic motif",
  rhythm: "Rhythmic motif",
};

export const FIGURE_READING_NAMES: Record<FigureReading, string> = {
  independentStreams: "two independent streams",
  commonSubdivision: "a common subdivision",
  sharedRhythm: "a shared rhythm",
  repeatedMotif: "a repeated motif",
  brokenChord: "a broken chord",
};

export const REJECTION_NAMES: Record<string, string> = {
  tooShort: "too short",
  timingMismatch: "timing mismatch",
  commonPulse: "just a common pulse",
  weakShape: "weak shape",
  alternatingSources: "alternating sources",
  wideAlternation: "wide alternation",
  tremolo: "tremolo",
  inconsistentCycle: "inconsistent cycle",
  strongerOverlap: "a stronger figure claimed the notes",
};

export function signedSemitones(semitones: number): string {
  return `${semitones > 0 ? "+" : semitones < 0 ? "−" : "±"}${Math.abs(semitones)}`;
}

export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}
