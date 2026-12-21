import type { MidiNote } from "../../domain/midi/midiProject";
import {
  clampMovePreviewDelta,
  resolveDrawNoteSpan,
  snapRepairDeltaTicks,
} from "../piano-roll/noteRepairGeometry";
import type { NoteRepairGridDenominator } from "../piano-roll/noteRepairGrid";

/**
 * W2 note-content editing in the reconstruction roll: the pure planning half.
 * Every function here decides what an edit gesture means; the workspace turns
 * the plan into one editor command, so preview and commit cannot disagree and
 * nothing is quantized, truncated or deduplicated unless the musician asked.
 */

/**
 * - off: deltas move by whole ticks.
 * - relative: deltas move by whole grid steps, so a note keeps its offset from
 *   the grid (micro-timing survives a move). The default.
 * - grid: the dragged note lands on a grid line; the rest keep their spacing.
 */
export type SnapMode = "off" | "relative" | "grid";

export interface SnapSettings {
  readonly mode: SnapMode;
  readonly denominator: NoteRepairGridDenominator;
}

export const DEFAULT_SNAP: SnapSettings = { mode: "relative", denominator: 16 };

export const SNAP_DENOMINATORS: readonly NoteRepairGridDenominator[] = [4, 8, 16, 32];

/** One grid step in ticks, whatever the mode (keyboard nudges use it with snap off too). */
export function snapStepTicks(ppq: number, snap: SnapSettings): number {
  return Math.max(1, Math.round((ppq * 4) / snap.denominator));
}

/** A time delta resolved under the snap setting. `bypass` is Alt held during a drag. */
export function snapDeltaTicks(
  anchorTick: number,
  rawDeltaTicks: number,
  ppq: number,
  snap: SnapSettings,
  bypass = false,
): number {
  if (snap.mode === "off" || bypass) return Math.round(rawDeltaTicks);
  if (snap.mode === "relative") {
    const step = snapStepTicks(ppq, snap);
    return Math.round(rawDeltaTicks / step) * step;
  }
  return snapRepairDeltaTicks(anchorTick, rawDeltaTicks, ppq, {
    denominator: snap.denominator,
    enabled: true,
  });
}

export interface MovePlan {
  readonly deltaTicks: number;
  readonly deltaPitch: number;
  /** The requested move was cut short at tick 0 or the MIDI pitch range. */
  readonly limited: boolean;
}

/** A group move: every note moves by the same amount, limited as a group. */
export function planMove(
  notes: readonly MidiNote[],
  deltaTicks: number,
  deltaPitch: number,
): MovePlan {
  const clamped = clampMovePreviewDelta(notes, { tickDelta: deltaTicks, pitchDelta: deltaPitch });
  return {
    deltaTicks: clamped.tickDelta,
    deltaPitch: clamped.pitchDelta,
    limited: clamped.tickDelta !== deltaTicks || clamped.pitchDelta !== deltaPitch,
  };
}

export interface ResizePlan {
  readonly deltaTicks: number;
  readonly limited: boolean;
}

/**
 * Moves every note's end by one delta. Every note keeps at least one tick: a
 * resize never turns a note into a zero-length event.
 */
export function planResize(notes: readonly MidiNote[], deltaTicks: number): ResizePlan {
  if (notes.length === 0) return { deltaTicks: 0, limited: false };
  const floor = Math.max(...notes.map((note) => Math.min(0, note.startTick + 1 - note.endTick)));
  const resolved = Math.max(floor, deltaTicks);
  return { deltaTicks: resolved, limited: resolved !== deltaTicks };
}

/** The span of a drawn note. Snapping to the grid applies in both snapping modes. */
export function planDraw(
  anchorTick: number,
  pointerTick: number,
  ppq: number,
  snap: SnapSettings,
  bypass = false,
): { readonly startTick: number; readonly endTick: number } {
  return resolveDrawNoteSpan(
    anchorTick,
    pointerTick,
    ppq,
    { denominator: snap.denominator, enabled: snap.mode !== "off" },
    bypass,
  );
}

export type OwnerOf = (noteId: string) => string | null;

export interface JoinPlan {
  /** Each surviving note and the end it is extended to. */
  readonly survivors: readonly { readonly id: string; readonly endTick: number }[];
  /** Notes absorbed into a survivor, deleted by the join. */
  readonly absorbed: readonly string[];
}

/**
 * Explicit join of selected fragments. Within one pitch, channel and owner,
 * consecutive selected notes are joined when the next one starts no later
 * than `maxGapTicks` after the current one ends (overlaps join too). The
 * earliest note of each run survives: its id, owner, velocity and voice are
 * kept, and its end becomes the latest end of the run. Notes of different
 * owners are never joined, so a join cannot change which part a sound is in.
 */
export function planJoin(
  notes: readonly MidiNote[],
  maxGapTicks: number,
  ownerOf: OwnerOf,
): JoinPlan {
  const groups = new Map<string, MidiNote[]>();
  for (const note of notes) {
    const key = `${note.pitch}|${note.channel}|${ownerOf(note.id) ?? ""}`;
    const group = groups.get(key);
    if (group) group.push(note);
    else groups.set(key, [note]);
  }
  const survivors: { id: string; endTick: number }[] = [];
  const absorbed: string[] = [];
  for (const group of groups.values()) {
    group.sort((a, b) => a.startTick - b.startTick || a.endTick - b.endTick);
    let head = group[0];
    let end = head.endTick;
    let joined = false;
    const close = () => {
      if (joined) survivors.push({ id: head.id, endTick: end });
    };
    for (const next of group.slice(1)) {
      if (next.startTick <= end + maxGapTicks) {
        absorbed.push(next.id);
        end = Math.max(end, next.endTick);
        joined = true;
        continue;
      }
      close();
      head = next;
      end = next.endTick;
      joined = false;
    }
    close();
  }
  return { survivors, absorbed };
}

export interface SplitPlan {
  /** Notes cut at the split point: each keeps its id and start and ends at `tick`. */
  readonly shortened: readonly MidiNote[];
  readonly tick: number;
}

/** Notes that sound across `tick` (strictly inside them) are split there. */
export function planSplit(notes: readonly MidiNote[], tick: number): SplitPlan {
  return {
    shortened: notes.filter((note) => note.startTick < tick && tick < note.endTick),
    tick,
  };
}

export interface OverlapReport {
  /** Ends to trim so each earlier note stops where the next one starts. */
  readonly trims: readonly { readonly id: string; readonly endTick: number }[];
  /** Same-start duplicates: trimming would leave nothing, so they are only reported. */
  readonly duplicates: number;
}

/**
 * Same-pitch overlaps within one owner and channel among `notes`. Overlaps are
 * never resolved automatically; this only plans what "Trim overlaps" would do.
 */
export function findOverlaps(notes: readonly MidiNote[], ownerOf: OwnerOf): OverlapReport {
  const groups = new Map<string, MidiNote[]>();
  for (const note of notes) {
    const key = `${note.pitch}|${note.channel}|${ownerOf(note.id) ?? ""}`;
    const group = groups.get(key);
    if (group) group.push(note);
    else groups.set(key, [note]);
  }
  const trims: { id: string; endTick: number }[] = [];
  let duplicates = 0;
  for (const group of groups.values()) {
    group.sort((a, b) => a.startTick - b.startTick || a.endTick - b.endTick);
    for (let index = 0; index + 1 < group.length; index += 1) {
      const current = group[index];
      const next = group[index + 1];
      if (next.startTick >= current.endTick) continue;
      if (next.startTick === current.startTick) duplicates += 1;
      else trims.push({ id: current.id, endTick: next.startTick });
    }
  }
  return { trims, duplicates };
}

export interface SelectionSummary {
  readonly count: number;
  readonly lowestPitch: number;
  readonly highestPitch: number;
  readonly startTick: number;
  readonly endTick: number;
  /** The shared velocity, or null when the notes differ. */
  readonly velocity: number | null;
  readonly minVelocity: number;
  readonly maxVelocity: number;
  /** The shared duration, or null when the notes differ. */
  readonly durationTicks: number | null;
}

export function summarizeNotes(notes: readonly MidiNote[]): SelectionSummary | null {
  if (notes.length === 0) return null;
  let lowestPitch = 127;
  let highestPitch = 0;
  let startTick = Number.POSITIVE_INFINITY;
  let endTick = 0;
  let minVelocity = 127;
  let maxVelocity = 0;
  const durations = new Set<number>();
  for (const note of notes) {
    lowestPitch = Math.min(lowestPitch, note.pitch);
    highestPitch = Math.max(highestPitch, note.pitch);
    startTick = Math.min(startTick, note.startTick);
    endTick = Math.max(endTick, note.endTick);
    minVelocity = Math.min(minVelocity, note.velocity);
    maxVelocity = Math.max(maxVelocity, note.velocity);
    durations.add(note.endTick - note.startTick);
  }
  return {
    count: notes.length,
    lowestPitch,
    highestPitch,
    startTick,
    endTick,
    velocity: minVelocity === maxVelocity ? minVelocity : null,
    minVelocity,
    maxVelocity,
    durationTicks: durations.size === 1 ? [...durations][0] : null,
  };
}
