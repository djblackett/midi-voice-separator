import type { MidiNote } from "../../domain/midi/midiProject";

/**
 * One sculpting operation from picking it up to applying or leaving it, whatever the
 * tool. It holds proposals and never the document: the notes it began from are kept as
 * an identity, and a session whose notes have since changed is no longer current.
 */
export interface SculptSession<Proposal> {
  /** `project.notes` when the tool was picked up. */
  readonly snapshot: readonly MidiNote[];
  readonly noteIds: ReadonlySet<string>;
  /** The settled proposals, oldest first; the first is the music as written. */
  readonly steps: readonly Proposal[];
  readonly at: number;
  /** Repeats of one small change, such as a held arrow key, are one step. */
  readonly mergeKey: string | null;
}

export function beginSession<Proposal>(
  snapshot: readonly MidiNote[],
  noteIds: Iterable<string>,
  initial: Proposal,
): SculptSession<Proposal> {
  return { snapshot, noteIds: new Set(noteIds), steps: [initial], at: 0, mergeKey: null };
}

export const proposalOf = <Proposal>(session: SculptSession<Proposal>): Proposal =>
  session.steps[session.at];

/** Adds a step. Whatever had been stepped back from is gone, as in any history. */
export function settle<Proposal>(
  session: SculptSession<Proposal>,
  proposal: Proposal,
  mergeKey: string | null = null,
): SculptSession<Proposal> {
  if (proposal === proposalOf(session)) return session;
  const merges = mergeKey !== null && mergeKey === session.mergeKey && session.at > 0;
  const kept = session.steps.slice(0, merges ? session.at : session.at + 1);
  return { ...session, steps: [...kept, proposal], at: kept.length, mergeKey };
}

/** The same session when there is no such step. */
export function stepSession<Proposal>(
  session: SculptSession<Proposal>,
  direction: -1 | 1,
): SculptSession<Proposal> {
  const at = session.at + direction;
  return at < 0 || at >= session.steps.length ? session : { ...session, at, mergeKey: null };
}

/** Whether its notes are still the document's, and all still open to editing. */
export function isCurrent(
  session: SculptSession<unknown>,
  notes: readonly MidiNote[],
  selectable: readonly MidiNote[],
): boolean {
  if (session.snapshot !== notes) return false;
  let found = 0;
  for (const note of selectable) if (session.noteIds.has(note.id)) found += 1;
  return found === session.noteIds.size;
}
