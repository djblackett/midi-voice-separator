/**
 * Which destination track owns each note: a persistent (copy-on-write) map.
 *
 * Every extraction gesture produces a new document for undo, and a rapid
 * session produces hundreds of them over thousands of notes. Copying one flat
 * record per gesture would make memory grow with gestures x notes, so entries
 * are spread over a fixed number of buckets and an update copies only the
 * buckets it touches. Absence means "unassigned", so a note can have at most
 * one owner by construction: ownership is a function, not a list of copies.
 */
const BUCKET_COUNT = 256;

type Bucket = ReadonlyMap<string, string>;

const EMPTY_BUCKET: Bucket = new Map();

export interface NoteOwnership {
  readonly size: number;
  readonly buckets: readonly Bucket[];
}

export const EMPTY_OWNERSHIP: NoteOwnership = {
  size: 0,
  buckets: Array.from({ length: BUCKET_COUNT }, () => EMPTY_BUCKET),
};

function bucketIndex(noteId: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < noteId.length; index += 1) {
    hash = Math.imul(hash ^ noteId.charCodeAt(index), 0x01000193);
  }
  return (hash >>> 0) % BUCKET_COUNT;
}

/** The owning track id, or `null` when the note is unassigned. */
export function ownerOf(ownership: NoteOwnership, noteId: string): string | null {
  return ownership.buckets[bucketIndex(noteId)].get(noteId) ?? null;
}

/**
 * Gives every listed note one new owner (`null` returns it to unassigned).
 * Returns the same object when nothing changes, so a no-op gesture never
 * creates an undo step.
 */
export function withOwner(
  ownership: NoteOwnership,
  noteIds: Iterable<string>,
  owner: string | null,
): NoteOwnership {
  const copied = new Map<number, Map<string, string>>();
  let size = ownership.size;

  for (const noteId of noteIds) {
    const index = bucketIndex(noteId);
    const current = copied.get(index) ?? ownership.buckets[index];
    const previous = current.get(noteId) ?? null;
    if (previous === owner) {
      continue;
    }
    let target = copied.get(index);
    if (!target) {
      target = new Map(current);
      copied.set(index, target);
    }
    if (owner === null) {
      target.delete(noteId);
      size -= 1;
    } else {
      target.set(noteId, owner);
      size += previous === null ? 1 : 0;
    }
  }

  if (copied.size === 0) {
    return ownership;
  }
  return {
    size,
    buckets: ownership.buckets.map((bucket, index) => copied.get(index) ?? bucket),
  };
}

/** Ids owned by `trackId`, in no particular order. */
export function noteIdsOwnedBy(ownership: NoteOwnership, trackId: string): string[] {
  const noteIds: string[] = [];
  for (const bucket of ownership.buckets) {
    for (const [noteId, owner] of bucket) {
      if (owner === trackId) {
        noteIds.push(noteId);
      }
    }
  }
  return noteIds;
}
