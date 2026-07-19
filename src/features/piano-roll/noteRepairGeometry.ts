import type { MidiNote } from "../../domain/midi/midiProject";
import type { NoteRepairGrid } from "./noteRepairGrid";
import type { ScreenPoint, ScreenRect } from "./viewGeometry";

export const REPAIR_RESIZE_HANDLE_WIDTH_PX = 8;

export interface RepairMoveDelta {
  readonly tickDelta: number;
  readonly pitchDelta: number;
}

export type RepairHitKind = "body" | "resize" | null;

export function repairHitKindAtPoint(point: ScreenPoint, rect: ScreenRect): RepairHitKind {
  if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) {
    return null;
  }
  // On narrow notes the whole note is a resize handle so the right-edge
  // operation remains reachable instead of leaving an impossible body sliver.
  return point.x >= Math.max(rect.left, rect.right - REPAIR_RESIZE_HANDLE_WIDTH_PX)
    ? "resize"
    : "body";
}

/**
 * Snaps from the gesture anchor rather than quantizing each selected note.
 * The calculation stays in PPQ fractions until the single final tick round.
 */
export function snapRepairDeltaTicks(
  anchorTick: number,
  rawDeltaTicks: number,
  ppq: number,
  grid: NoteRepairGrid,
  bypassSnap = false,
): number {
  if (!grid.enabled || bypassSnap) {
    return Math.round(rawDeltaTicks);
  }
  const gridNumerator = ppq * 4;
  const snappedTick =
    Math.round(((anchorTick + rawDeltaTicks) * grid.denominator) / gridNumerator) *
    (gridNumerator / grid.denominator);
  return Math.round(snappedTick - anchorTick);
}

export function clampMovePreviewDelta(
  notes: readonly MidiNote[],
  desired: RepairMoveDelta,
): RepairMoveDelta {
  if (notes.length === 0) {
    return { tickDelta: 0, pitchDelta: 0 };
  }
  return {
    tickDelta: Math.max(0, -Math.min(...notes.map((note) => note.startTick)), desired.tickDelta),
    pitchDelta: Math.max(
      -Math.min(...notes.map((note) => note.pitch)),
      Math.min(desired.pitchDelta, 127 - Math.max(...notes.map((note) => note.pitch))),
    ),
  };
}

export function clampResizePreviewDelta(
  notes: readonly MidiNote[],
  desiredDeltaTicks: number,
  createdNoteIds: ReadonlySet<string> = new Set(),
): number {
  if (notes.length === 0) {
    return 0;
  }
  return Math.max(
    desiredDeltaTicks,
    ...notes.map((note) => note.startTick + (createdNoteIds.has(note.id) ? 1 : 0) - note.endTick),
  );
}
