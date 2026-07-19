import type { ScreenPoint } from "./viewGeometry";
import type { RepairHitKind } from "./noteRepairGeometry";

export type PointerIntent =
  | "context-menu"
  | "pan"
  | "ruler"
  | "range"
  | "repair-resize"
  | "repair-move"
  | "paint"
  | "select";

export interface PointerIntentInput {
  readonly contextMenu: boolean;
  readonly panRequested: boolean;
  readonly inRuler: boolean;
  readonly rangeActive: boolean;
  readonly repairActive: boolean;
  readonly repairAuthorized: boolean;
  readonly repairHit: RepairHitKind;
  readonly paintActive: boolean;
  readonly point: ScreenPoint;
}

/** Resolves every pointer start through one ordered, side-effect-free policy. */
export function resolvePointerIntent(input: PointerIntentInput): PointerIntent {
  if (input.contextMenu) return "context-menu";
  if (input.panRequested) return "pan";
  if (input.inRuler) return "ruler";
  if (input.rangeActive) return "range";
  if (input.repairActive && input.repairAuthorized && input.repairHit === "resize") {
    return "repair-resize";
  }
  if (input.repairActive && input.repairAuthorized && input.repairHit === "body") {
    return "repair-move";
  }
  if (input.paintActive) return "paint";
  return "select";
}
