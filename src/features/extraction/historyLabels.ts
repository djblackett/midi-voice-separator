/**
 * History labels for reconstruction edits. A label names the change in the
 * musician's terms ("Extract 43 notes to Bass"), so the Undo tooltip and the
 * status line say exactly what will be reverted.
 */

function notes(count: number): string {
  return `${count.toLocaleString()} note${count === 1 ? "" : "s"}`;
}

/**
 * Describes moving notes between owners. `previousOwners` holds the owner of
 * every note that actually changes (`null` = unassigned); `target` is the new
 * owner's name, or `null` for Unassigned.
 */
export function ownershipMoveLabel(
  previousOwners: readonly (string | null)[],
  target: string | null,
  trackName: (trackId: string) => string,
): string {
  const count = notes(previousOwners.length);
  const sources = new Set(previousOwners);
  const single = sources.size === 1 ? previousOwners[0] : undefined;
  if (target === null) {
    return typeof single === "string"
      ? `Return ${count} from ${trackName(single)} to Unassigned`
      : `Return ${count} to Unassigned`;
  }
  if (single === null) {
    return `Extract ${count} to ${target}`;
  }
  return typeof single === "string"
    ? `Move ${count} from ${trackName(single)} to ${target}`
    : `Move ${count} to ${target}`;
}

export function patternAcceptLabel(count: number, target: string): string {
  return `Accept a pattern match: ${notes(count)} to ${target}`;
}

export function createTrackLabel(name: string, noteCount: number): string {
  return noteCount > 0 ? `Create ${name} from ${notes(noteCount)}` : `Create ${name}`;
}

/** The status line after undo or redo. */
export function historyStatus(direction: "undo" | "redo", label: string): string {
  return `${direction === "undo" ? "Undid" : "Redid"}: ${label}`;
}
