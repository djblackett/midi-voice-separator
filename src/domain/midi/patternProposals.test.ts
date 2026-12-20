import { describe, expect, it } from "vitest";
import {
  materialProject,
  transcriptionMaterial,
} from "../../features/extraction/extractionTestMaterial";
import { applyExtractionCommand, EMPTY_EXTRACTION } from "./partExtraction";
import {
  patternWriteTargets,
  proposalIsCurrent,
  type PatternMatch,
  type PatternProposalSet,
} from "./patternProposals";
import { ownerOf } from "./noteOwnership";

const project = materialProject(transcriptionMaterial());
const [source, target, free, otherSource] = project.notes;
const match: PatternMatch = {
  pairs: [
    {
      sourceId: source.id,
      targetId: target.id,
      onsetErrorTicks: 2,
      durationErrorTicks: 5,
      pitchError: 0,
    },
    {
      sourceId: otherSource.id,
      targetId: free.id,
      onsetErrorTicks: 0,
      durationErrorTicks: 0,
      pitchError: 0,
    },
  ],
  missingSourceIds: [],
  additionalNoteIds: [],
  additionalNoteCount: 0,
  startTick: target.startTick,
  endTick: free.endTick,
  transposition: 3,
  rhythmicScale: 1,
  exactStructure: false,
  coverage: 1,
  timingFit: 0.9,
  durationFit: 0.9,
  pitchFit: 1,
  score: 0.95,
};
const proposal: PatternProposalSet = {
  project,
  variation: "varied",
  report: {
    algorithm: "seeded-point-set-v1",
    seedIds: [source.id],
    matches: [match],
    shortSeed: false,
    limited: false,
    hypotheses: 1,
    probes: 1,
  },
};
const first = applyExtractionCommand(
  EMPTY_EXTRACTION,
  { kind: "createTrack", noteIds: [source.id] },
  () => true,
);
const destination = first.tracks[0].id;
const second = applyExtractionCommand(first, { kind: "createTrack" }, () => true);

describe("transient pattern proposal acceptance", () => {
  it("re-evaluates ownership, protects foreign ownership and emits only unassigned write targets", () => {
    expect(patternWriteTargets(proposal, match, project, first, destination)).toEqual({
      noteIds: [target.id, free.id],
      blockedReason: null,
    });
    const owned = applyExtractionCommand(
      second,
      { kind: "assignNotes", trackId: second.tracks[1].id, noteIds: [target.id] },
      () => true,
    );
    expect(patternWriteTargets(proposal, match, project, owned, destination)).toMatchObject({
      noteIds: [],
      blockedReason: "A matched note belongs to another track.",
    });
    const guarded = applyExtractionCommand(
      owned,
      {
        kind: "assignNotes",
        trackId: destination,
        noteIds: [target.id, free.id],
        protectExisting: true,
      },
      () => true,
    );
    expect(guarded).toBe(owned);
    expect(ownerOf(guarded.ownership, free.id)).toBeNull();
    const partial = applyExtractionCommand(
      first,
      { kind: "assignNotes", trackId: destination, noteIds: [target.id] },
      () => true,
    );
    const writes = patternWriteTargets(proposal, match, project, partial, destination);
    expect(writes.noteIds).toEqual([free.id]);
    const accepted = applyExtractionCommand(
      partial,
      { kind: "assignNotes", trackId: destination, noteIds: writes.noteIds },
      () => true,
    );
    expect(ownerOf(accepted.ownership, free.id)).toBe(destination);
    expect(patternWriteTargets(proposal, match, project, accepted, destination).noteIds).toEqual(
      [],
    );
    expect(patternWriteTargets(proposal, match, project, first, null).blockedReason).toBeTruthy();
  });

  it("invalidates a proposal if musical observations change", () => {
    expect(proposalIsCurrent(proposal, { ...project })).toBe(true);
    const changed = {
      ...project,
      notes: project.notes.map((note) =>
        note.id === target.id ? { ...note, pitch: note.pitch + 1 } : note,
      ),
    };
    expect(proposalIsCurrent(proposal, changed)).toBe(false);
    expect(patternWriteTargets(proposal, match, changed, first, destination)).toMatchObject({
      noteIds: [],
      blockedReason: "The musical notes changed. Search again.",
    });
  });
});
