import { describe, expect, it } from "vitest";
import {
  agreementRatio,
  buildDisagreementMap,
  disagreementNoteIds,
  findNextDisagreement,
  formatDisagreementSummary,
  type DisagreementSide,
} from "./disagreementMap";
import type { MidiNote } from "./midiProject";
import { PERCUSSION_VOICE_ID } from "./voiceManagement";

function makeNote(id: string, pitch: number, startTick: number): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 80,
    startTick,
    endTick: startTick + 120,
    durationTicks: 120,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

function side(assignments: Record<string, string>): DisagreementSide {
  return {
    voiceIds: [...new Set(Object.values(assignments))],
    assignments: new Map(Object.entries(assignments)),
  };
}

// Six notes: a low pair, a high pair, and two in between.
const notes: MidiNote[] = [
  makeNote("n1", 40, 0),
  makeNote("n2", 42, 120),
  makeNote("n3", 60, 240),
  makeNote("n4", 62, 360),
  makeNote("n5", 80, 480),
  makeNote("n6", 82, 600),
];

describe("buildDisagreementMap", () => {
  it("reports nothing when the runs agree, even with entirely different voice ids", () => {
    // The central case: a re-run allocates fresh ids, so a raw id
    // comparison would call all six notes changed.
    const current = side({ n1: "voice-1", n2: "voice-1", n3: "voice-2", n4: "voice-2", n5: "voice-3", n6: "voice-3" }); // prettier-ignore
    const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-8", n4: "voice-8", n5: "voice-9", n6: "voice-9" }); // prettier-ignore

    const map = buildDisagreementMap(notes, current, alternative);

    expect(map.disagreements).toEqual([]);
    expect(map.agreedNoteCount).toBe(6);
    expect(agreementRatio(map)).toBe(1);
  });

  it("reports the notes the two runs place differently", () => {
    const current = side({ n1: "voice-1", n2: "voice-1", n3: "voice-2", n4: "voice-2", n5: "voice-3", n6: "voice-3" }); // prettier-ignore
    // The alternative moves n4 down into the line n1/n2 belong to.
    const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-8", n4: "voice-7", n5: "voice-9", n6: "voice-9" }); // prettier-ignore

    const map = buildDisagreementMap(notes, current, alternative);

    expect(map.disagreements).toHaveLength(1);
    expect(map.disagreements[0]).toMatchObject({
      noteId: "n4",
      currentVoiceId: "voice-2",
      alternativeVoiceId: "voice-7",
      // Translated back into this side's id space: voice-7 is voice-1 here.
      suggestedVoiceId: "voice-1",
    });
    expect(map.agreedNoteCount).toBe(5);
    expect(map.comparedNoteCount).toBe(6);
  });

  it("orders disagreements by musical time", () => {
    const current = side({ n1: "voice-1", n2: "voice-2", n3: "voice-1", n4: "voice-2", n5: "voice-1", n6: "voice-2" }); // prettier-ignore
    const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-7", n4: "voice-7", n5: "voice-7", n6: "voice-8" }); // prettier-ignore

    const map = buildDisagreementMap(notes, current, alternative);
    const ticks = map.disagreements.map((entry) => entry.startTick);
    expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
  });

  it("skips locked notes rather than counting them as agreement", () => {
    // Both runs receive locks as constraints, so counting them as agreed
    // would inflate the score with work the algorithm never did.
    const current = side({ n1: "voice-1", n2: "voice-1", n3: "voice-2", n4: "voice-2", n5: "voice-3", n6: "voice-3" }); // prettier-ignore
    const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-8", n4: "voice-8", n5: "voice-9", n6: "voice-9" }); // prettier-ignore

    const map = buildDisagreementMap(notes, current, alternative, {
      lockedNoteIds: new Set(["n1", "n2"]),
    });

    expect(map.skippedNoteCount).toBe(2);
    expect(map.comparedNoteCount).toBe(4);
    expect(map.agreedNoteCount).toBe(4);
  });

  it("leaves no suggestion when the alternative invents a voice with no counterpart", () => {
    // The alternative splits the middle line into its own extra voice. That
    // voice matches nothing here, so there is no existing voice to propose
    // and the caller must not be handed a guess.
    const current = side({ n1: "voice-1", n2: "voice-1", n3: "voice-1", n4: "voice-1", n5: "voice-2", n6: "voice-2" }); // prettier-ignore
    const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-9", n4: "voice-9", n5: "voice-8", n6: "voice-8" }); // prettier-ignore

    const map = buildDisagreementMap(notes, current, alternative);
    const split = map.disagreements.filter((entry) => entry.alternativeVoiceId === "voice-9");

    expect(split).toHaveLength(2);
    expect(split.every((entry) => entry.suggestedVoiceId === null)).toBe(true);
  });

  it("treats percussion as corresponding by role, not by overlap", () => {
    const drums = [makeNote("d1", 36, 0), makeNote("d2", 38, 120)];
    const current = side({ d1: PERCUSSION_VOICE_ID, d2: PERCUSSION_VOICE_ID });
    const alternative = side({ d1: PERCUSSION_VOICE_ID, d2: PERCUSSION_VOICE_ID });

    const map = buildDisagreementMap(drums, current, alternative);
    expect(map.disagreements).toEqual([]);
    expect(map.agreedNoteCount).toBe(2);
  });

  it("flags a note the alternative moved out of percussion", () => {
    const mixed = [makeNote("d1", 36, 0), makeNote("m1", 60, 120), makeNote("m2", 62, 240)];
    const current = side({ d1: PERCUSSION_VOICE_ID, m1: "voice-1", m2: "voice-1" });
    const alternative = side({ d1: "voice-7", m1: "voice-7", m2: "voice-7" });

    const map = buildDisagreementMap(mixed, current, alternative);
    expect(map.disagreements.map((entry) => entry.noteId)).toEqual(["d1"]);
  });

  it("skips a note missing from either side", () => {
    const current = side({ n1: "voice-1", n2: "voice-1", n3: "voice-1" });
    const alternative = side({ n1: "voice-7", n2: "voice-7" });

    const map = buildDisagreementMap(notes.slice(0, 3), current, alternative);
    expect(map.skippedNoteCount).toBe(1);
    expect(map.comparedNoteCount).toBe(2);
  });

  it("handles an empty note list", () => {
    const map = buildDisagreementMap([], side({}), side({}));
    expect(map.disagreements).toEqual([]);
    expect(agreementRatio(map)).toBe(1);
  });
});

describe("findNextDisagreement", () => {
  const current = side({ n1: "voice-1", n2: "voice-2", n3: "voice-1", n4: "voice-2", n5: "voice-1", n6: "voice-1" }); // prettier-ignore
  const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-7", n4: "voice-7", n5: "voice-7", n6: "voice-8" }); // prettier-ignore
  const map = buildDisagreementMap(notes, current, alternative);

  it("starts at the first entry when nothing is current", () => {
    expect(findNextDisagreement(map, null)?.noteId).toBe(map.disagreements[0].noteId);
  });

  it("starts at the last entry when stepping backward from nothing", () => {
    const last = map.disagreements[map.disagreements.length - 1];
    expect(findNextDisagreement(map, null, -1)?.noteId).toBe(last.noteId);
  });

  it("wraps around in both directions", () => {
    const first = map.disagreements[0].noteId;
    const last = map.disagreements[map.disagreements.length - 1].noteId;
    expect(findNextDisagreement(map, last, 1)?.noteId).toBe(first);
    expect(findNextDisagreement(map, first, -1)?.noteId).toBe(last);
  });

  it("falls back to an end when the anchor is no longer a disagreement", () => {
    // The anchor was just resolved, so it is gone from the list.
    expect(findNextDisagreement(map, "not-in-list", 1)?.noteId).toBe(map.disagreements[0].noteId);
  });

  it("returns null when there is nothing to step through", () => {
    const agreed = buildDisagreementMap(notes, current, current);
    expect(findNextDisagreement(agreed, null)).toBeNull();
  });
});

describe("formatDisagreementSummary", () => {
  const current = side({ n1: "voice-1", n2: "voice-1", n3: "voice-2", n4: "voice-2", n5: "voice-3", n6: "voice-3" }); // prettier-ignore

  it("says so plainly when the runs agree completely", () => {
    const map = buildDisagreementMap(notes, current, current);
    expect(formatDisagreementSummary(map)).toBe("Both runs agree on all 6 unlocked notes.");
  });

  it("quotes the count against the unlocked denominator", () => {
    const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-8", n4: "voice-7", n5: "voice-9", n6: "voice-9" }); // prettier-ignore
    const map = buildDisagreementMap(notes, current, alternative);
    expect(formatDisagreementSummary(map)).toBe("1 of 6 unlocked notes disagree (17%).");
  });

  it("does not claim agreement when there was nothing to compare", () => {
    const map = buildDisagreementMap(notes, current, current, {
      lockedNoteIds: new Set(notes.map((note) => note.id)),
    });
    expect(formatDisagreementSummary(map)).toBe("Nothing to compare — every note is locked.");
  });
});

describe("disagreementNoteIds", () => {
  it("collects the ids for the canvas highlight", () => {
    const current = side({ n1: "voice-1", n2: "voice-1", n3: "voice-2", n4: "voice-2", n5: "voice-3", n6: "voice-3" }); // prettier-ignore
    const alternative = side({ n1: "voice-7", n2: "voice-7", n3: "voice-8", n4: "voice-7", n5: "voice-9", n6: "voice-9" }); // prettier-ignore
    expect(disagreementNoteIds(buildDisagreementMap(notes, current, alternative))).toEqual(
      new Set(["n4"]),
    );
  });
});
