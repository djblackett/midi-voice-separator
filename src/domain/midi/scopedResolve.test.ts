import { describe, expect, it } from "vitest";
import type { MidiNote } from "./midiProject";
import {
  buildScopedResolvePlan,
  canScopedResolve,
  formatScopedResolveOffer,
  formatScopedResolveOutcome,
  summarizeScopedResolve,
} from "./scopedResolve";
import { PERCUSSION_VOICE_ID } from "./voiceManagement";

function makeNote(id: string, voiceId: string, startTick = 0): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 80,
    startTick,
    endTick: startTick + 120,
    durationTicks: 120,
    assignmentConfidence: 1,
    assignmentReason: "CLOSEST_PITCH",
  };
}

const notes: MidiNote[] = [
  makeNote("in-1", "voice-1", 0),
  makeNote("in-2", "voice-1", 120),
  makeNote("in-3", "voice-2", 240),
  makeNote("out-1", "voice-1", 1000),
  makeNote("out-2", "voice-2", 1120),
];

function plan(selected: string[], locked: string[] = []) {
  return buildScopedResolvePlan({
    notes,
    selectedNoteIds: new Set(selected),
    lockedNoteIds: new Set(locked),
  });
}

describe("buildScopedResolvePlan", () => {
  it("frees the selection and pins everything else to what it is now", () => {
    const result = plan(["in-1", "in-2", "in-3"]);

    expect(result.freeNoteIds).toEqual(["in-1", "in-2", "in-3"]);
    expect(result.locks).toEqual({ "out-1": "voice-1", "out-2": "voice-2" });
    expect(result.pinnedOutsideCount).toBe(2);
  });

  it("keeps a manually corrected note in the selection as a pinned seed", () => {
    // This is the scribble: the user's own decision constrains the solve
    // rather than being re-decided by it.
    const result = plan(["in-1", "in-2", "in-3"], ["in-1"]);

    expect(result.seedNoteIds).toEqual(["in-1"]);
    expect(result.freeNoteIds).toEqual(["in-2", "in-3"]);
    expect(result.locks["in-1"]).toBe("voice-1");
  });

  it("pins the whole file when nothing is selected", () => {
    const result = plan([]);

    expect(result.freeNoteIds).toEqual([]);
    expect(Object.keys(result.locks)).toHaveLength(notes.length);
    expect(canScopedResolve(result)).toBe(false);
  });

  it("never frees percussion", () => {
    // Percussion is isolated before separation runs; freeing it would let
    // the solver pull drums into a melodic voice.
    const withDrums = [...notes, makeNote("drum", PERCUSSION_VOICE_ID, 300)];
    const result = buildScopedResolvePlan({
      notes: withDrums,
      selectedNoteIds: new Set(["in-1", "drum"]),
      lockedNoteIds: new Set(),
    });

    expect(result.freeNoteIds).toEqual(["in-1"]);
    expect(result.locks.drum).toBe(PERCUSSION_VOICE_ID);
  });

  it("counts a pinned percussion note in the selection as a seed, not an outsider", () => {
    const withDrums = [...notes, makeNote("drum", PERCUSSION_VOICE_ID, 300)];
    const result = buildScopedResolvePlan({
      notes: withDrums,
      selectedNoteIds: new Set(["drum"]),
      lockedNoteIds: new Set(),
    });

    expect(result.seedNoteIds).toEqual(["drum"]);
    expect(result.pinnedOutsideCount).toBe(notes.length);
  });

  it("produces a lock for every note it does not free", () => {
    const result = plan(["in-1"]);
    expect(Object.keys(result.locks).sort()).toEqual(["in-2", "in-3", "out-1", "out-2"]);
  });

  it("ignores a selected id that no longer exists", () => {
    const result = plan(["in-1", "ghost"]);
    expect(result.freeNoteIds).toEqual(["in-1"]);
  });
});

describe("formatScopedResolveOffer", () => {
  it("names the free count and the seed count", () => {
    expect(formatScopedResolveOffer(plan(["in-1", "in-2", "in-3"], ["in-1"]))).toBe(
      "Re-solve 2 notes around your 1 seed.",
    );
  });

  it("warns when there are no seeds to constrain the solve", () => {
    expect(formatScopedResolveOffer(plan(["in-1", "in-2"]))).toBe(
      "Re-solve 2 notes — no seeds, so the solver is unconstrained here.",
    );
  });

  it("distinguishes an all-pinned selection from an empty one", () => {
    expect(formatScopedResolveOffer(plan(["in-1"], ["in-1"]))).toBe(
      "Every selected note is pinned — nothing left to re-solve.",
    );
    expect(formatScopedResolveOffer(plan([]))).toBe("Select notes to re-solve.");
  });
});

describe("summarizeScopedResolve", () => {
  const before = new Map([
    ["a", "voice-1"],
    ["b", "voice-1"],
    ["c", "voice-2"],
  ]);

  it("separates what moved from what the solver confirmed", () => {
    const after = new Map([
      ["a", "voice-2"],
      ["b", "voice-1"],
      ["c", "voice-2"],
    ]);
    const outcome = summarizeScopedResolve(["a", "b", "c"], before, after);

    expect(outcome.movedNoteIds).toEqual(["a"]);
    expect(outcome.unchangedCount).toBe(2);
  });

  it("skips a note missing from either side", () => {
    const outcome = summarizeScopedResolve(["a", "gone"], before, new Map([["a", "voice-1"]]));
    expect(outcome.movedNoteIds).toEqual([]);
    expect(outcome.unchangedCount).toBe(1);
  });
});

describe("formatScopedResolveOutcome", () => {
  it("states plainly when the solver confirmed the existing assignment", () => {
    // "It ran" and "it changed something" are different facts, and a solve
    // that confirms is a real answer rather than a broken button.
    expect(formatScopedResolveOutcome({ movedNoteIds: [], unchangedCount: 5 })).toBe(
      "Re-solved 5 notes; the solver kept them all where they were.",
    );
  });

  it("counts what moved", () => {
    expect(formatScopedResolveOutcome({ movedNoteIds: ["a", "b"], unchangedCount: 3 })).toBe(
      "Re-solved 5 notes; 2 moved.",
    );
  });

  it("handles an empty solve", () => {
    expect(formatScopedResolveOutcome({ movedNoteIds: [], unchangedCount: 0 })).toBe(
      "Nothing was re-solved.",
    );
  });
});
