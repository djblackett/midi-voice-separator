import type { ScreenPoint } from "./viewGeometry";
import type { RepairHitKind } from "./noteRepairGeometry";

export type PointerIntent =
  | "context-menu"
  | "pan"
  | "ruler"
  | "range"
  | "repair-resize"
  | "repair-move"
  | "repair-draw"
  | "paint"
  | "select";

export interface PointerIntentInput {
  readonly contextMenu: boolean;
  readonly panRequested: boolean;
  readonly inRuler: boolean;
  readonly rangeActive: boolean;
  readonly repairActive: boolean;
  readonly repairAuthorized: boolean;
  /** What an *authorized, selected* note offers at this point, if any. */
  readonly repairHit: RepairHitKind;
  /** The Draw subtool is selected, so empty space creates instead of selecting. */
  readonly repairDrawActive?: boolean;
  /** Drawing needs a voice to lock the new note to. */
  readonly repairDrawTargetVoice?: boolean;
  /** No note of any kind sits under the pointer. */
  readonly repairSpaceEmpty?: boolean;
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
  // Draw comes last among the repair intents: it only claims space where no
  // existing note could be moved or resized, so it can never displace an edit.
  if (
    input.repairActive &&
    input.repairAuthorized &&
    input.repairDrawActive === true &&
    input.repairDrawTargetVoice === true &&
    input.repairSpaceEmpty === true
  ) {
    return "repair-draw";
  }
  if (input.paintActive) return "paint";
  return "select";
}
