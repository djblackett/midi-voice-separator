import {
  chordName,
  spanAt,
  suggestedTonality,
  type ChordReading,
  type HarmonyReading,
  type ReadingSpan,
} from "../../domain/midi/harmonyReading";
import {
  segmentAt,
  type ChordAnnotation,
  type TickRange,
  type TonalSegment,
} from "../../domain/midi/harmonyState";
import { tonalityLabel, type Tonality } from "../../domain/midi/tonality";

/** One chord of the lane: named by the musician, or read by the engine. */
export interface LaneChord extends TickRange {
  readonly key: string;
  readonly label: string;
  /** `named` is the musician's; `unclear` is a best guess with close rivals. */
  readonly kind: "named" | "read" | "unclear";
  readonly annotation: ChordAnnotation | null;
  /** The reading this shows, whole, even where a named chord covers part of it. */
  readonly span: ReadingSpan | null;
}

/** One stretch of the tonal strip. */
export interface LaneTonality extends TickRange {
  readonly key: string;
  readonly label: string;
  readonly kind: "declared" | "none" | "suggested";
  readonly regionId: string | null;
  readonly tonality: Tonality | null;
}

/** What to spell by at a tick: the declaration, or else what the notes suggest. */
export function spellingAt(
  segments: readonly TonalSegment[],
  reading: HarmonyReading | null,
  tick: number,
): Tonality | null {
  const declared = segmentAt(segments, tick).tonality;
  if (declared) return declared;
  const suggestion = reading ? spanAt(reading.tonality, tick) : null;
  return suggestion ? suggestedTonality(suggestion) : null;
}

/** Named chords, and readings in the time between them. A reading never replaces a name. */
export function laneChords(
  reading: HarmonyReading | null,
  annotations: readonly ChordAnnotation[],
  segments: readonly TonalSegment[],
): readonly LaneChord[] {
  const chords: LaneChord[] = annotations.map((annotation) => ({
    key: annotation.id,
    startTick: annotation.startTick,
    endTick: annotation.endTick,
    label: annotation.label,
    kind: "named",
    annotation,
    span: null,
  }));
  if (reading) {
    let next = 0;
    for (const span of reading.spans) {
      const [best] = span.readings;
      if (!best || (span.verdict !== "chord" && span.verdict !== "unclear")) continue;
      const name = chordName(best, span.bass, spellingAt(segments, reading, span.start));
      const add = (startTick: number, endTick: number) => {
        if (endTick <= startTick) return;
        chords.push({
          key: `read-${startTick}`,
          startTick,
          endTick,
          label: span.verdict === "unclear" ? `${name}?` : name,
          kind: span.verdict === "unclear" ? "unclear" : "read",
          annotation: null,
          span,
        });
      };
      while (next < annotations.length && annotations[next].endTick <= span.start) next += 1;
      let from = span.start;
      for (let at = next; at < annotations.length && annotations[at].startTick < span.end; at++) {
        add(from, annotations[at].startTick);
        from = annotations[at].endTick;
      }
      add(from, span.end);
    }
  }
  return chords.sort((left, right) => left.startTick - right.startTick);
}

/** What the engine reads for most of `range`, to compare with a chord named there. */
export function readingUnder(
  { startTick, endTick }: TickRange,
  reading: HarmonyReading | null,
): { readonly reading: ChordReading; readonly bass: number | null } | null {
  let best: ReadingSpan | null = null;
  let longest = 0;
  for (const span of reading?.spans ?? []) {
    const shared = Math.min(endTick, span.end) - Math.max(startTick, span.start);
    if (span.readings.length > 0 && shared > longest) {
      best = span;
      longest = shared;
    }
  }
  return best ? { reading: best.readings[0], bass: best.bass } : null;
}

/** Declarations, and where nothing is declared, what the notes suggest. */
export function laneTonalities(
  segments: readonly TonalSegment[],
  reading: HarmonyReading | null,
): readonly LaneTonality[] {
  return segments.flatMap((segment): LaneTonality[] => {
    const { startTick, endTick, tonality, regionId } = segment;
    if (tonality !== null || regionId !== null) {
      return [
        {
          key: regionId ?? `global-${startTick}`,
          startTick,
          endTick,
          regionId,
          tonality,
          label: tonality ? tonalityLabel(tonality) : "No tonality",
          kind: tonality ? "declared" : "none",
        },
      ];
    }
    return (reading?.tonality ?? []).flatMap((span): LaneTonality[] => {
      const suggestion = suggestedTonality(span);
      const from = Math.max(startTick, span.start);
      const to = Math.min(endTick, span.end);
      if (!suggestion || to <= from) return [];
      return [
        {
          key: `suggested-${from}`,
          startTick: from,
          endTick: to,
          regionId: null,
          tonality: suggestion,
          label: `${tonalityLabel(suggestion)}?`,
          kind: "suggested",
        },
      ];
    });
  });
}
