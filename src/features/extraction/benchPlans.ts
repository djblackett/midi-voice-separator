import type { MidiNote } from "../../domain/midi/midiProject";
import type { PatternMatch } from "../../domain/midi/patternProposals";
import type { LoopRegion } from "../playback/scheduledNotes";

export type Index = ReadonlyMap<string, MidiNote>;
export type BenchListening = {
  scope: readonly MidiNote[];
  ids: ReadonlySet<string>;
  loop: LoopRegion | null;
  snapshot: readonly MidiNote[];
};
export type Write = { id: string; before: number; after: number };

export function compare(a: readonly MidiNote[], b: readonly MidiNote[], ppq: number) {
  const left = new Set(a.map((n) => n.id)),
    right = new Set(b.map((n) => n.id));
  const shared = a.filter((n) => right.has(n.id));
  const onlyA = a.filter((n) => !right.has(n.id));
  const onlyB = b.filter((n) => !left.has(n.id));
  const regions: LoopRegion[] = [];
  for (const note of [...onlyA, ...onlyB].sort((x, y) => x.startTick - y.startTick)) {
    const last = regions[regions.length - 1];
    if (last && note.startTick <= last.endTick + ppq / 2)
      regions[regions.length - 1] = {
        startTick: last.startTick,
        endTick: Math.max(last.endTick, note.endTick),
      };
    else regions.push({ startTick: note.startTick, endTick: note.endTick });
  }
  return { shared, onlyA, onlyB, union: [...a, ...onlyB], regions };
}

export function velocityPlan(notes: readonly MidiNote[], from: number, velocity: number) {
  return notes
    .filter((n) => n.startTick >= from && n.velocity !== velocity)
    .map((n) => ({ id: n.id, before: n.velocity, after: velocity }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function align(match: PatternMatch, seed: readonly MidiNote[], index: Index) {
  const mapping = new Map<string, MidiNote>();
  const targets = new Set<string>();
  for (const pair of match.pairs) {
    const note = index.get(pair.targetId);
    if (!note || mapping.has(pair.sourceId) || targets.has(pair.targetId)) return null;
    mapping.set(pair.sourceId, note);
    targets.add(pair.targetId);
  }
  return seed.map((n) => mapping.get(n.id));
}

export type Row = readonly (MidiNote | undefined)[];
export function correction(
  seed: readonly MidiNote[],
  row: Row,
  column: number,
  anchor: number,
  delta: number,
  interval: boolean,
) {
  const target = row[column];
  if (!target) return { reason: "Missing attack" };
  const base = row[anchor];
  if (interval && !base) return { reason: "Missing anchor" };
  const corrected = seed[column].pitch + delta;
  // Same chromatic shift preserves the local deviation. Corrected interval replaces it.
  const pitch =
    interval && base ? base.pitch + corrected - seed[anchor].pitch : target.pitch + delta;
  if (target.id === base?.id && interval) return { reason: "Anchor" };
  if (
    target.pitch === pitch ||
    (!interval && base && target.pitch - base.pitch === corrected - seed[anchor].pitch)
  )
    return { reason: "Already at corrected interval" };
  if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) return { reason: "Outside MIDI range" };
  return { write: { id: target.id, before: target.pitch, after: pitch } };
}

// Immutable inputs form the read set. Do not silently shrink a reviewed batch.
export interface Snapshot {
  documentId: string;
  notes: readonly MidiNote[];
  ownership: object;
  scope: readonly MidiNote[];
}
export function checkBatch(
  frozen: Snapshot,
  live: Snapshot,
  writes: readonly Write[],
  protectedIds: ReadonlySet<string>,
  index: Index = new Map(live.scope.map((n) => [n.id, n])),
) {
  if (
    frozen.documentId !== live.documentId ||
    frozen.notes !== live.notes ||
    frozen.ownership !== live.ownership ||
    frozen.scope !== live.scope
  )
    return { error: "Stale review. Reopen the alignment." };

  const unique = new Map<string, Write>();
  for (const w of writes) {
    if (protectedIds.has(w.id))
      return { error: "Protected or shared with a protected row: " + w.id };
    if (
      index.get(w.id)?.pitch !== w.before ||
      !Number.isInteger(w.after) ||
      w.after < 0 ||
      w.after > 127 ||
      w.after === w.before
    )
      return { error: "Invalid or unavailable: " + w.id };
    if (unique.has(w.id) && unique.get(w.id)?.after !== w.after)
      return { error: "Conflicting pitches for " + w.id };
    unique.set(w.id, w);
  }
  const moves = new Map<number, string[]>();
  for (const { before, after, id } of unique.values()) {
    const delta = after - before;
    const ids = moves.get(delta) ?? [];
    ids.push(id);
    moves.set(delta, ids);
  }
  return { moves };
}
