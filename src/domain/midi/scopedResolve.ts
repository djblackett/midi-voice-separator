import type { MidiNote } from "./midiProject";
import { PERCUSSION_VOICE_ID } from "./voiceManagement";

/**
 * Scoped re-solve: hand the separator a region and a few pinned examples,
 * and let it work out the rest.
 *
 * This is seeded image segmentation (GrabCut, graph-cut scribbles) applied
 * to voice assignment. The user marks a handful of notes as "this voice"
 * and "that voice", and the solver fills in everything around them.
 *
 * No new solver was needed. The insight is that **scoping is expressible
 * as locking**: run the ordinary whole-file re-run, but pin every note
 * outside the region to what it already is. The solver then has freedom
 * only inside the region, while still seeing the entire piece as context —
 * which matters, because a voice's history before the region is exactly
 * what continuity scoring reads. Extracting the region into a sub-project
 * would have thrown that context away and returned voice ids from a
 * different id space.
 */

export interface ScopedResolveInput {
  readonly notes: readonly MidiNote[];
  /** The region to re-solve. */
  readonly selectedNoteIds: ReadonlySet<string>;
  /** Manually corrected notes. Inside the region these become the seeds. */
  readonly lockedNoteIds: ReadonlySet<string>;
}

export interface ScopedResolvePlan {
  /** Notes the solver may move. */
  readonly freeNoteIds: readonly string[];
  /** Selected notes kept pinned — the user's scribbles. */
  readonly seedNoteIds: readonly string[];
  /** noteId -> voiceId for everything the solver may not move. */
  readonly locks: Readonly<Record<string, string>>;
  readonly pinnedOutsideCount: number;
}

/**
 * Percussion is isolated before separation ever runs, so freeing it would
 * let the solver pull drums into a melodic voice — a move the rest of the
 * app treats as an error worth flagging at export.
 */
function isFreeable(note: MidiNote, input: ScopedResolveInput): boolean {
  return (
    input.selectedNoteIds.has(note.id) &&
    !input.lockedNoteIds.has(note.id) &&
    note.voiceId !== PERCUSSION_VOICE_ID
  );
}

export function buildScopedResolvePlan(input: ScopedResolveInput): ScopedResolvePlan {
  const freeNoteIds: string[] = [];
  const seedNoteIds: string[] = [];
  const locks: Record<string, string> = {};
  let pinnedOutsideCount = 0;

  for (const note of input.notes) {
    if (isFreeable(note, input)) {
      freeNoteIds.push(note.id);
      continue;
    }
    // Everything else is pinned to exactly what it is now, which is what
    // confines the solver to the region.
    locks[note.id] = note.voiceId;
    if (input.selectedNoteIds.has(note.id)) {
      seedNoteIds.push(note.id);
    } else {
      pinnedOutsideCount += 1;
    }
  }

  return { freeNoteIds, seedNoteIds, locks, pinnedOutsideCount };
}

export function canScopedResolve(plan: ScopedResolvePlan): boolean {
  return plan.freeNoteIds.length > 0;
}

export function formatScopedResolveOffer(plan: ScopedResolvePlan): string {
  if (plan.freeNoteIds.length === 0) {
    return plan.seedNoteIds.length > 0
      ? "Every selected note is pinned — nothing left to re-solve."
      : "Select notes to re-solve.";
  }

  const notes = `${plan.freeNoteIds.length} note${plan.freeNoteIds.length === 1 ? "" : "s"}`;
  if (plan.seedNoteIds.length === 0) {
    return `Re-solve ${notes} — no seeds, so the solver is unconstrained here.`;
  }
  const seeds = `${plan.seedNoteIds.length} seed${plan.seedNoteIds.length === 1 ? "" : "s"}`;
  return `Re-solve ${notes} around your ${seeds}.`;
}

export interface ScopedResolveOutcome {
  readonly movedNoteIds: readonly string[];
  readonly unchangedCount: number;
}

/**
 * What a completed solve actually did to the freed notes. Reported because
 * "it ran" and "it changed something" are different facts, and a solve that
 * confirms the existing assignment is a useful answer worth stating rather
 * than leaving the user wondering whether the button worked.
 */
export function summarizeScopedResolve(
  freeNoteIds: readonly string[],
  before: ReadonlyMap<string, string>,
  after: ReadonlyMap<string, string>,
): ScopedResolveOutcome {
  const movedNoteIds: string[] = [];
  let unchangedCount = 0;
  for (const noteId of freeNoteIds) {
    const from = before.get(noteId);
    const to = after.get(noteId);
    if (from === undefined || to === undefined) {
      continue;
    }
    if (from === to) {
      unchangedCount += 1;
    } else {
      movedNoteIds.push(noteId);
    }
  }
  return { movedNoteIds, unchangedCount };
}

export function formatScopedResolveOutcome(outcome: ScopedResolveOutcome): string {
  const total = outcome.movedNoteIds.length + outcome.unchangedCount;
  if (total === 0) {
    return "Nothing was re-solved.";
  }
  if (outcome.movedNoteIds.length === 0) {
    return `Re-solved ${total} notes; the solver kept them all where they were.`;
  }
  return `Re-solved ${total} notes; ${outcome.movedNoteIds.length} moved.`;
}
