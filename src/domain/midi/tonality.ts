/**
 * Tonalities as pitch-class collections: a 12-bit mask (bit 0 is C) and an optional
 * tonic. The name says what the musician chose; every rule uses only the mask and
 * the tonic, so a custom collection is as good as a named mode.
 */
export type ScaleId =
  | "major"
  | "minor"
  | "dorian"
  | "phrygian"
  | "lydian"
  | "mixolydian"
  | "locrian"
  | "harmonicMinor"
  | "melodicMinor"
  | "phrygianDominant"
  | "custom";

export interface Tonality {
  readonly scale: ScaleId;
  /** 0 is C. Always set for a named scale; a custom collection may have none. */
  readonly tonic: number | null;
  readonly mask: number;
}

export interface ScaleDefinition {
  readonly id: Exclude<ScaleId, "custom">;
  readonly label: string;
  /** As it reads after the tonic: "E Phrygian", "A natural minor". */
  readonly shortLabel: string;
  readonly steps: readonly number[];
}

export const SCALES: readonly ScaleDefinition[] = [
  { id: "major", label: "Major (Ionian)", shortLabel: "major", steps: [0, 2, 4, 5, 7, 9, 11] },
  {
    id: "minor",
    label: "Natural minor (Aeolian)",
    shortLabel: "natural minor",
    steps: [0, 2, 3, 5, 7, 8, 10],
  },
  { id: "dorian", label: "Dorian", shortLabel: "Dorian", steps: [0, 2, 3, 5, 7, 9, 10] },
  { id: "phrygian", label: "Phrygian", shortLabel: "Phrygian", steps: [0, 1, 3, 5, 7, 8, 10] },
  { id: "lydian", label: "Lydian", shortLabel: "Lydian", steps: [0, 2, 4, 6, 7, 9, 11] },
  {
    id: "mixolydian",
    label: "Mixolydian",
    shortLabel: "Mixolydian",
    steps: [0, 2, 4, 5, 7, 9, 10],
  },
  { id: "locrian", label: "Locrian", shortLabel: "Locrian", steps: [0, 1, 3, 5, 6, 8, 10] },
  {
    id: "harmonicMinor",
    label: "Harmonic minor",
    shortLabel: "harmonic minor",
    steps: [0, 2, 3, 5, 7, 8, 11],
  },
  {
    id: "melodicMinor",
    // The ascending form in both directions: the raised sixth and seventh are in the
    // collection, the natural ones are not. Tick a custom collection for both.
    label: "Melodic minor (ascending form)",
    shortLabel: "melodic minor",
    steps: [0, 2, 3, 5, 7, 9, 11],
  },
  {
    id: "phrygianDominant",
    label: "Phrygian dominant",
    shortLabel: "Phrygian dominant",
    steps: [0, 1, 4, 5, 7, 8, 10],
  },
];

export const ALL_PITCH_CLASSES = 0xfff;

export function pitchClassOf(pitch: number): number {
  return ((pitch % 12) + 12) % 12;
}

export function maskOf(pitchClasses: Iterable<number>): number {
  let mask = 0;
  for (const pitchClass of pitchClasses) mask |= 1 << pitchClassOf(pitchClass);
  return mask;
}

export function pitchClassesIn(mask: number): number[] {
  return Array.from({ length: 12 }, (_, index) => index).filter((index) => (mask >> index) & 1);
}

export function namedTonality(tonic: number, scale: Exclude<ScaleId, "custom">): Tonality {
  const { steps } = SCALES.find(({ id }) => id === scale)!;
  const root = pitchClassOf(tonic);
  return { scale, tonic: root, mask: maskOf(steps.map((step) => root + step)) };
}

/** A collection of the musician's own. An empty one says nothing, so it is refused. */
export function customTonality(mask: number, tonic: number | null): Tonality | null {
  const kept = mask & ALL_PITCH_CLASSES;
  if (kept === 0) return null;
  return { scale: "custom", tonic: tonic === null ? null : pitchClassOf(tonic), mask: kept };
}

export function sameTonality(left: Tonality | null, right: Tonality | null): boolean {
  if (left === null || right === null) return left === right;
  return left.scale === right.scale && left.tonic === right.tonic && left.mask === right.mask;
}

export function isInTonality(tonality: Tonality, pitch: number): boolean {
  return ((tonality.mask >> pitchClassOf(pitch)) & 1) === 1;
}

/** Validates untrusted data; a named scale's notes always come from its name. */
export function readTonality(value: unknown): Tonality | null {
  if (typeof value !== "object" || value === null) return null;
  const { scale, tonic, mask } = value as Record<string, unknown>;
  const root = Number.isInteger(tonic) && (tonic as number) >= 0 && (tonic as number) < 12;
  if (scale === "custom") {
    return Number.isInteger(mask)
      ? customTonality(mask as number, root ? (tonic as number) : null)
      : null;
  }
  const known = SCALES.find(({ id }) => id === scale);
  return known && root ? namedTonality(tonic as number, known.id) : null;
}

// --- Spelling --------------------------------------------------------------

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const LETTER_PITCH = [0, 2, 4, 5, 7, 9, 11] as const;
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"] as const;

function accidental(offset: number): string {
  return offset >= 0 ? "#".repeat(offset) : "b".repeat(-offset);
}

interface Spelling {
  readonly names: ReadonlyMap<number, string>;
  /** Sharps count up, flats count down: which side notes outside are written on. */
  readonly balance: number;
}

/** One letter per degree, from the tonic letter that needs the fewest accidentals. */
function spellSevenNotes(tonic: number, mask: number): Spelling | null {
  const degrees = pitchClassesIn(mask)
    .map((pitchClass) => (pitchClass - tonic + 12) % 12)
    .sort((a, b) => a - b);
  if (degrees.length !== 7 || degrees[0] !== 0) return null;
  let best: { cost: number; spelling: Spelling } | null = null;
  for (let letter = 0; letter < 7; letter += 1) {
    const names = new Map<number, string>();
    let cost = 0;
    let balance = 0;
    degrees.forEach((degree, index) => {
      const pitchClass = (tonic + degree) % 12;
      const at = (letter + index) % 7;
      const offset = ((pitchClass - LETTER_PITCH[at] + 18) % 12) - 6;
      cost += Math.abs(offset) > 1 ? 10 : Math.abs(offset);
      balance += offset;
      names.set(pitchClass, LETTERS[at] + accidental(offset));
    });
    if (best === null || cost < best.cost) best = { cost, spelling: { names, balance } };
  }
  return best && best.cost < 10 ? best.spelling : null;
}

const spellings = new Map<number, Spelling>();

function spellingOf({ tonic, mask }: Tonality): Spelling {
  const key = mask * 16 + (tonic ?? 15);
  let spelling = spellings.get(key);
  if (!spelling) {
    spelling = (tonic === null ? null : spellSevenNotes(tonic, mask)) ?? {
      names: new Map(),
      balance: 0,
    };
    spellings.set(key, spelling);
  }
  return spelling;
}

/** The name of a pitch class as the declared collection writes it; sharps without one. */
export function pitchClassName(pitchClass: number, tonality: Tonality | null = null): string {
  const at = pitchClassOf(pitchClass);
  if (!tonality) return SHARP_NAMES[at];
  const { names, balance } = spellingOf(tonality);
  return names.get(at) ?? (balance < 0 ? FLAT_NAMES : SHARP_NAMES)[at];
}

/** "E Phrygian", "Custom on D (6 notes)". */
export function tonalityLabel(tonality: Tonality): string {
  const { scale, tonic, mask } = tonality;
  const known = SCALES.find(({ id }) => id === scale);
  if (known && tonic !== null) return `${pitchClassName(tonic, tonality)} ${known.shortLabel}`;
  const count = pitchClassesIn(mask).length;
  return `Custom${tonic === null ? "" : ` on ${pitchClassName(tonic, tonality)}`} (${count} note${count === 1 ? "" : "s"})`;
}

// --- Key signatures ----------------------------------------------------------

/** One key signature event of the imported file, as written. */
export interface KeySignature {
  readonly tick: number;
  /** -7 (flats) to 7 (sharps). */
  readonly sharps: number;
  /** The file's own flag, which many programs leave at major whatever the piece is. */
  readonly minor: boolean;
}

/** The two familiar keys written with this signature. It fits any mode of that collection. */
export function keysOfSignature({ sharps }: Pick<KeySignature, "sharps">): {
  readonly major: Tonality;
  readonly minor: Tonality;
} {
  const major = pitchClassOf(sharps * 7);
  return { major: namedTonality(major, "major"), minor: namedTonality(major + 9, "minor") };
}

export function describeSignature({ sharps }: Pick<KeySignature, "sharps">): string {
  if (sharps === 0) return "no sharps or flats";
  const count = Math.abs(sharps);
  return `${count} ${sharps > 0 ? "sharp" : "flat"}${count === 1 ? "" : "s"}`;
}
