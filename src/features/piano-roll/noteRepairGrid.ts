export type NoteRepairGridDenominator = 4 | 8 | 16 | 32;

export interface NoteRepairGrid {
  readonly denominator: NoteRepairGridDenominator;
  readonly enabled: boolean;
}

export const DEFAULT_NOTE_REPAIR_GRID: NoteRepairGrid = { denominator: 16, enabled: true };

/** Converts the selected musical division to one integer document tick step. */
export function noteRepairGridStepTicks(ppq: number, grid: NoteRepairGrid): number {
  if (!grid.enabled) {
    return 1;
  }
  return Math.max(1, Math.round((ppq * 4) / grid.denominator));
}
