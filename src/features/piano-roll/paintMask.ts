import { LOW_CONFIDENCE_THRESHOLD, type MidiNote } from "../../domain/midi/midiProject";

/**
 * Paint masks: which notes a stroke is allowed to touch, independent of
 * which notes it covers.
 *
 * The problem this solves is why the brush is slow. A big brush is fast but
 * dangerous — it sweeps up hand-corrected work and confidently-assigned
 * notes along with the ones you meant — so people use a small brush, and a
 * small brush is slow. Protecting what you have already decided is what
 * makes a big brush safe, and safety is what makes it fast.
 *
 * This is Photoshop's "lock transparent pixels": not a change to where the
 * tool reaches, but to what it is permitted to alter once it gets there.
 * Every paint tool consults it, so protection cannot depend on which tool
 * happens to be selected.
 */

export interface PaintMask {
  /**
   * Skip notes the user has manually corrected. Default on: a bulk gesture
   * silently overwriting a considered decision is the failure mode this
   * whole idea exists to prevent.
   */
  readonly protectLocked: boolean;
  /**
   * Skip notes the separator was confident about, leaving only the flagged
   * ones paintable. Default off, since it is a deliberate narrowing rather
   * than a safety rail — it turns the brush into a tool for sweeping the
   * uncertain regions only.
   */
  readonly onlyFlagged: boolean;
}

export const DEFAULT_PAINT_MASK: PaintMask = {
  protectLocked: true,
  onlyFlagged: false,
};

export type PaintProtection = "locked" | "confident";

export interface PaintMaskContext {
  readonly mask: PaintMask;
  readonly lockedNoteIds: ReadonlySet<string>;
}

/**
 * Why a note under the tool must be left alone, or `null` if it may be
 * painted. Returns the reason rather than a boolean so the UI can say which
 * rail stopped it — "3 protected" is much less useful than knowing whether
 * they were yours or the algorithm's.
 */
export function paintProtectionReason(
  note: MidiNote,
  context: PaintMaskContext,
): PaintProtection | null {
  if (context.mask.protectLocked && context.lockedNoteIds.has(note.id)) {
    return "locked";
  }
  if (context.mask.onlyFlagged && note.assignmentConfidence >= LOW_CONFIDENCE_THRESHOLD) {
    return "confident";
  }
  return null;
}

export interface PaintPartition {
  /** Notes this stroke should paint now. */
  readonly paintable: MidiNote[];
  /** Notes it covered but must not alter. */
  readonly protectedNotes: MidiNote[];
}

/**
 * Splits the notes a tool has reached into those it may paint and those the
 * mask protects.
 *
 * Notes already in the active voice, and notes this stroke has already
 * painted, are in neither list: they are not work and not obstacles, and
 * counting them as "protected" would make the badge alarming for no reason.
 */
export function partitionForPaint(
  candidates: readonly MidiNote[],
  activeVoiceId: string,
  alreadyPainted: ReadonlySet<string>,
  context: PaintMaskContext,
): PaintPartition {
  const paintable: MidiNote[] = [];
  const protectedNotes: MidiNote[] = [];

  for (const note of candidates) {
    if (note.voiceId === activeVoiceId || alreadyPainted.has(note.id)) {
      continue;
    }
    if (paintProtectionReason(note, context) !== null) {
      protectedNotes.push(note);
      continue;
    }
    paintable.push(note);
  }

  return { paintable, protectedNotes };
}

export function isPaintMaskActive(mask: PaintMask): boolean {
  return mask.protectLocked || mask.onlyFlagged;
}

/**
 * The cursor badge: what this stroke has done so far, at the cursor rather
 * than in a panel. Without it you only learn what a stroke took by reading
 * the result afterwards, which is exactly too late to adjust the stroke.
 */
export function formatPaintBadge(
  paintedCount: number,
  protectedCount: number,
  voiceLabel: string,
): string | null {
  if (paintedCount === 0 && protectedCount === 0) {
    return null;
  }
  const painted = `+${paintedCount} → ${voiceLabel}`;
  return protectedCount > 0 ? `${painted} · ${protectedCount} protected` : painted;
}
