import type { MidiNote, MidiProject } from "./midiProject";
import { ownerOf } from "./noteOwnership";
import { findTrack, type ExtractionState } from "./partExtraction";

export type PatternVariation = "exact" | "transposed" | "varied" | "experimental";

export interface PatternCorrespondence {
  readonly sourceId: string;
  readonly targetId: string;
  readonly onsetErrorTicks: number;
  readonly durationErrorTicks: number;
  readonly pitchError: number;
}

export interface PatternMatch {
  readonly pairs: readonly PatternCorrespondence[];
  readonly missingSourceIds: readonly string[];
  readonly additionalNoteIds: readonly string[];
  readonly additionalNoteCount: number;
  readonly startTick: number;
  readonly endTick: number;
  readonly transposition: number;
  readonly rhythmicScale: number;
  readonly exactStructure: boolean;
  readonly coverage: number;
  readonly timingFit: number;
  readonly durationFit: number;
  readonly pitchFit: number;
  readonly score: number;
}

export interface PatternReport {
  readonly algorithm: string;
  readonly seedIds: readonly string[];
  readonly matches: readonly PatternMatch[];
  readonly shortSeed: boolean;
  readonly limited: boolean;
  readonly hypotheses: number;
  readonly probes: number;
}

/** Advisory result and its read dependency. The search reads the whole
 * immutable timeline, so any new musical snapshot invalidates the ranking. */
export interface PatternProposalSet {
  readonly project: MidiProject;
  readonly variation: PatternVariation;
  readonly report: PatternReport;
}

export function proposalIsCurrent(proposal: PatternProposalSet, project: MidiProject): boolean {
  return proposal.project.notes === project.notes && proposal.project.ppq === project.ppq;
}

export function matchNotes(
  notes: ReadonlyMap<string, MidiNote>,
  ids: readonly string[],
): MidiNote[] {
  return ids.flatMap((id) => {
    const note = notes.get(id);
    return note ? [note] : [];
  });
}

/** Re-evaluate the ownership write preconditions when inspecting AND accepting.
 * An existing different owner blocks the whole proposal. */
export function patternWriteTargets(
  proposal: PatternProposalSet,
  match: PatternMatch,
  project: MidiProject,
  extraction: ExtractionState,
  destination: string | null,
): { noteIds: string[]; blockedReason: string | null } {
  const refuse = (blockedReason: string) => ({ noteIds: [], blockedReason });
  if (!proposalIsCurrent(proposal, project)) {
    return refuse("The musical notes changed. Search again.");
  }
  if (!destination || !findTrack(extraction, destination)) {
    return refuse("Choose a destination track.");
  }
  const noteIds: string[] = [];
  for (const { targetId } of match.pairs) {
    const owner = ownerOf(extraction.ownership, targetId);
    if (owner !== null && owner !== destination) {
      return refuse("A matched note belongs to another track.");
    }
    if (owner === null) {
      noteIds.push(targetId);
    }
  }
  return noteIds.length
    ? { noteIds, blockedReason: null }
    : refuse("All matched notes already belong to this track.");
}
