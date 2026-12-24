import {
  EMPTY_HARMONY,
  isEmptyHarmony,
  MAX_REGIONS,
  normalizeChordLabel,
  type ChordAnnotation,
  type HarmonyState,
  type TickRange,
  type TonalRegion,
} from "../../domain/midi/harmonyState";
import { readTonality, type Tonality } from "../../domain/midi/tonality";

/** The harmony layer in a saved session. Absent when the musician declared nothing. */
export interface SerializedHarmony {
  readonly global: Tonality | null;
  readonly regions: readonly TonalRegion[];
  /** `[note id, pitch class it was marked at]`. */
  readonly intentional: readonly (readonly [string, number])[];
  readonly chords: readonly ChordAnnotation[];
  readonly nextNumber: number;
}

export function serializeHarmony(state: HarmonyState): SerializedHarmony | undefined {
  return isEmptyHarmony(state) ? undefined : { ...state, intentional: [...state.intentional] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Valid spans in time order. One that is damaged or overlaps an earlier one is left out. */
function readSpans<T extends TickRange & { readonly id: string }>(
  value: unknown,
  prefix: string,
  read: (entry: Record<string, unknown>, range: TickRange & { readonly id: string }) => T | null,
): T[] {
  const spans: T[] = [];
  const entries = (Array.isArray(value) ? value.filter(isRecord) : [])
    .filter(
      ({ id, startTick, endTick }) =>
        typeof id === "string" &&
        new RegExp(`^${prefix}-\\d+$`).test(id) &&
        Number.isSafeInteger(Number(id.split("-")[1]) + 1) &&
        Number.isSafeInteger(startTick) &&
        Number.isSafeInteger(endTick) &&
        (startTick as number) >= 0 &&
        (endTick as number) > (startTick as number),
    )
    .sort((left, right) => (left.startTick as number) - (right.startTick as number));
  const ids = new Set<string>();
  for (const entry of entries) {
    const range = {
      id: entry.id as string,
      startTick: entry.startTick as number,
      endTick: entry.endTick as number,
    };
    if (ids.has(range.id) || range.startTick < (spans[spans.length - 1]?.endTick ?? 0)) continue;
    const span = read(entry, range);
    if (!span) continue;
    ids.add(range.id);
    spans.push(span);
  }
  return spans;
}

/**
 * Sessions from before harmonic guidance have no such record and open with nothing
 * declared. A damaged entry costs itself only, and never becomes a declaration.
 */
export function readHarmony(value: unknown, noteExists: (noteId: string) => boolean): HarmonyState {
  if (!isRecord(value)) return EMPTY_HARMONY;
  const regions = readSpans<TonalRegion>(value.regions, "region", (entry, range) => {
    const tonality = readTonality(entry.tonality);
    return tonality === null && entry.tonality !== null ? null : { ...range, tonality };
  }).slice(0, MAX_REGIONS);
  const chords = readSpans<ChordAnnotation>(value.chords, "chord", (entry, range) => {
    const label = typeof entry.label === "string" ? normalizeChordLabel(entry.label) : "";
    return label === "" ? null : { ...range, label };
  });
  const intentional = new Map<string, number>();
  for (const entry of Array.isArray(value.intentional) ? value.intentional : []) {
    if (!Array.isArray(entry)) continue;
    const [noteId, pitchClass] = entry as unknown[];
    if (
      typeof noteId === "string" &&
      noteExists(noteId) &&
      Number.isInteger(pitchClass) &&
      (pitchClass as number) >= 0 &&
      (pitchClass as number) < 12
    ) {
      intentional.set(noteId, pitchClass as number);
    }
  }
  const used = [...regions, ...chords].map(({ id }) => Number(id.split("-")[1]));
  const next = Number.isSafeInteger(value.nextNumber) ? (value.nextNumber as number) : 1;
  const state: HarmonyState = {
    global: readTonality(value.global),
    regions,
    intentional,
    chords,
    nextNumber: Math.max(1, next, ...used.map((number) => number + 1)),
  };
  return isEmptyHarmony(state) ? EMPTY_HARMONY : state;
}
