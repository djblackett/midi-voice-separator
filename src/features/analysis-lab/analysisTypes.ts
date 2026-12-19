/**
 * Wire types for the musical analysis laboratory (M4.5). They mirror
 * `crates/voice-engine/src/analysis/dto.rs`.
 *
 * Every `support`, `fit`, `value`, `margin`, `score` and `gain` here is an
 * ordinal diagnostic from a bounded search over a small hypothesis set. None is
 * a probability or a calibrated confidence, and none is comparable between
 * detectors. Note references are positions in the snapshot that was analyzed.
 */

export interface MusicSnapshot {
  readonly ppq: number;
  readonly startTicks: readonly number[];
  readonly endTicks: readonly number[];
  readonly pitches: readonly number[];
  readonly velocities: readonly number[];
  readonly channels: readonly number[];
  readonly tracks: readonly number[];
  readonly timeSignatures: readonly {
    readonly tick: number;
    readonly numerator: number;
    readonly denominator: number;
  }[];
}

export interface AnalysisLayers {
  readonly harmony: boolean;
  readonly figures: boolean;
}

export interface AnalyzeMusicRequest {
  readonly requestId: string;
  readonly snapshotKey: string;
  readonly snapshot: MusicSnapshot;
  readonly layers: AnalysisLayers;
  readonly deadlineMs?: number;
}

export interface WitnessQuery {
  readonly start: number;
  readonly end: number;
  readonly masks: readonly number[];
}

export interface InspectMusicRequest {
  readonly requestId: string;
  readonly snapshotKey: string;
  readonly snapshot: MusicSnapshot;
  readonly queries: readonly WitnessQuery[];
  readonly deadlineMs?: number;
}

export type LayerResult<T> =
  | { readonly status: "complete"; readonly value: T }
  | { readonly status: "unavailable"; readonly code: string; readonly message: string }
  | { readonly status: "skipped" };

export interface KeyId {
  readonly tonic: number;
  readonly mode: "major" | "minor";
}

export interface KeyFit {
  /** null is the neutral "no tonal centre" reading. */
  readonly key: KeyId | null;
  readonly score: number;
  readonly outside: number;
  readonly tonicTicks: number;
  readonly bassTicks: number;
}

export interface KeyCentre {
  readonly start: number;
  readonly end: number;
  readonly selected: KeyFit;
  readonly ambiguous: boolean;
  readonly alternatives: readonly KeyFit[];
}

export interface Modulation {
  readonly from: KeyId;
  readonly to: KeyId;
  readonly tick: number;
  readonly interval: readonly [number, number];
  readonly gain: number;
}

export type ChordQuality =
  | "major"
  | "minor"
  | "diminished"
  | "augmented"
  | "sus4"
  | "sus2"
  | "dominant7"
  | "major7"
  | "minor7"
  | "halfDiminished7"
  | "diminished7"
  | "sixth"
  | "fifth";

export interface Chord {
  readonly root: number;
  readonly quality: ChordQuality;
}

export type Bass =
  | { readonly kind: "inversion"; readonly index: number }
  | { readonly kind: "pedal" }
  | { readonly kind: "unknown" };

export type HarmonicFunction =
  | { readonly kind: "tonic" }
  | { readonly kind: "predominant" }
  | { readonly kind: "dominant" }
  | { readonly kind: "deceptiveDominant" }
  | { readonly kind: "appliedDominant"; readonly target: number };

export interface ChordCandidate {
  /** null: silence when nothing sounds, otherwise unexplained texture. */
  readonly chord: Chord | null;
  readonly support: number;
  readonly contrary: number;
  readonly missing: number;
  readonly bass: Bass;
  readonly lowestReading: Bass;
  readonly fit: number;
  readonly bassDelta: number;
  readonly keyDelta: number;
  readonly value: number;
}

export interface ChordSegment {
  readonly start: number;
  readonly end: number;
  /** Observed pitch-class mask (bit 0 is C). */
  readonly heard: number;
  readonly lowestClass: number | null;
  readonly pedal: number | null;
  readonly selected: ChordCandidate;
  readonly ambiguous: boolean;
  readonly margin: number | null;
  readonly alternatives: readonly ChordCandidate[];
  readonly function: HarmonicFunction | null;
  readonly delta: number;
  readonly rivalPaths: readonly (Chord | null)[];
}

export type MotionKind = "passing" | "neighbour" | "suspension" | "chromatic" | "membership";

export interface Resolution {
  readonly before: number | null;
  readonly from: number;
  readonly to: number;
  readonly kind: MotionKind;
  readonly motion: number;
  readonly supportingPaths: number;
  readonly contraryPaths: number;
  readonly accented: boolean;
  readonly long: boolean;
  readonly competing: boolean;
  readonly accepted: boolean;
}

export interface HarmonyWork {
  readonly intervals: number;
  readonly spans: number;
  readonly truncatedStarts: number;
  readonly templates: number;
  readonly prunedTemplates: number;
  readonly transitions: number;
  readonly peakStates: number;
  readonly keyTransitions: number;
  readonly edges: number;
  readonly triples: number;
  readonly skippedPredecessors: number;
}

export interface HarmonyReport {
  readonly global: readonly KeyFit[];
  readonly centres: readonly KeyCentre[];
  readonly modulations: readonly Modulation[];
  readonly pathScores: readonly number[];
  readonly segments: readonly ChordSegment[];
  readonly resolutions: readonly Resolution[];
  readonly resolutionTotal: number;
  readonly resolutionAccepted: number;
  readonly resolutionCompeting: number;
  readonly work: HarmonyWork;
}

export type FigureKind = "arpeggio" | "ostinato" | "melody" | "rhythm";
export type FigureReading =
  | "independentStreams"
  | "commonSubdivision"
  | "sharedRhythm"
  | "repeatedMotif"
  | "brokenChord";

export interface Occurrence {
  readonly notes: readonly number[];
  readonly start: number;
  readonly end: number;
  readonly meter: {
    readonly numerator: number;
    readonly denominator: number;
    readonly beat: number;
    readonly phase: readonly [number, number];
  };
  readonly offset: number;
  readonly transposition: number | null;
  readonly pairs: readonly (readonly [number, number])[];
}

export type FigureEvidence =
  | {
      readonly kind: "cycle";
      readonly period: number;
      readonly classes: readonly number[];
      readonly pairs: readonly (readonly [number, number])[];
      readonly pulse: number;
      readonly maxDeviation: number;
      readonly alternatingRegisters: boolean;
      readonly switches: number;
      readonly simultaneousAttacks: number;
      readonly continuitySupport: number;
    }
  | {
      readonly kind: "recurrence";
      readonly intervals: readonly number[];
      readonly onsetDeltas: readonly number[];
      readonly rests: readonly number[];
      readonly durationMatches: number;
      readonly maxDeviation: number;
      readonly edits: number;
      readonly samePhase: boolean;
      readonly stableLag: number | null;
    };

export interface FigureAlternative {
  readonly kind: FigureKind;
  readonly support: number;
  readonly occurrenceCount: number;
  readonly occurrences: readonly Occurrence[];
}

export interface Figure {
  readonly kind: FigureKind;
  readonly support: number;
  readonly rival: FigureReading;
  readonly overlap: FigureAlternative | null;
  readonly occurrences: readonly Occurrence[];
  readonly evidence: FigureEvidence;
}

export interface FigureRejection {
  readonly reason: string;
  readonly count: number;
  readonly example: readonly number[];
}

export interface FigureDiagnostics {
  readonly extensions: number;
  readonly pathPrunes: number;
  readonly bucketHits: number;
  readonly bucketEvictions: number;
  readonly comparisons: number;
  readonly candidateWindows: number;
  readonly localPrunes: number;
  readonly proposed: number;
  readonly rejected: readonly FigureRejection[];
}

export interface FiguresReport {
  readonly figures: readonly Figure[];
  readonly diagnostics: FigureDiagnostics;
}

export interface MusicReport {
  readonly schemaVersion: number;
  readonly requestId: string;
  readonly snapshotKey: string;
  readonly noteCount: number;
  readonly ppq: number;
  readonly supportScale: string;
  readonly harmonyVersion: number;
  readonly figuresVersion: number;
  readonly harmony: LayerResult<HarmonyReport>;
  readonly figures: LayerResult<FiguresReport>;
  readonly trimmed: readonly string[];
  readonly stats: {
    readonly elapsedMs: number;
    readonly timelineMs: number;
    readonly harmonyMs: number;
    readonly figuresMs: number;
    readonly serializedBytes: number;
  };
}

export interface Witness {
  readonly note: number;
  readonly ticks: number;
}

export interface WitnessList {
  readonly mask: number;
  readonly total: number;
  readonly witnesses: readonly Witness[];
}

export interface MusicInspection {
  readonly schemaVersion: number;
  readonly requestId: string;
  readonly snapshotKey: string;
  readonly noteCount: number;
  readonly results: readonly (readonly WitnessList[])[];
}
