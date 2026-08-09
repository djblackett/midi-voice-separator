import { describe, expect, it } from "vitest";
import { buildBarGrid } from "./barGrid";
import type { MidiNote } from "./midiProject";
import {
  buildRepeatPropagation,
  buildRepeatSiteIndex,
  detectRepeatGroups,
  formatRepeatPropagationOffer,
  formatRepeatStructureSummary,
  propagationByVoice,
} from "./repeatGroups";

const PPQ = 480;
const BAR = PPQ * 4;

function makeNote(
  id: string,
  voiceId: string,
  pitch: number,
  startTick: number,
  durationTicks = PPQ,
  channel = 0,
): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel,
    pitch,
    velocity: 80,
    startTick,
    endTick: startTick + durationTicks,
    durationTicks,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

/** One bar of a four-note figure, offset to `barStart`. */
function figure(barStart: number, idPrefix: string, voiceIds: string[] = []): MidiNote[] {
  const pitches = [60, 64, 67, 72];
  return pitches.map((pitch, index) =>
    makeNote(
      `${idPrefix}-${index}`,
      voiceIds[index] ?? "voice-1",
      pitch,
      barStart + index * PPQ,
      PPQ,
    ),
  );
}

function grid(barCount: number) {
  return buildBarGrid({ ppq: PPQ, timeSignatures: [], durationTicks: BAR * barCount });
}

describe("detectRepeatGroups", () => {
  it("groups bars whose content is identical", () => {
    const notes = [...figure(0, "a"), ...figure(BAR, "b"), ...figure(BAR * 2, "c")];
    const groups = detectRepeatGroups(notes, grid(3));

    expect(groups).toHaveLength(1);
    expect(groups[0].barIndices).toEqual([0, 1, 2]);
    expect(groups[0].notesPerBar).toBe(4);
  });

  it("ignores voice assignment, so correcting one copy does not break the group", () => {
    // The whole point: two copies of a figure stay a repeat even after one
    // of them has been hand-corrected into different voices.
    const notes = [
      ...figure(0, "a", ["voice-1", "voice-1", "voice-2", "voice-2"]),
      ...figure(BAR, "b", ["voice-1", "voice-1", "voice-1", "voice-1"]),
    ];
    expect(detectRepeatGroups(notes, grid(2))).toHaveLength(1);
  });

  it("does not group bars that differ in pitch", () => {
    const transposed = figure(BAR, "b").map((note) => ({ ...note, pitch: note.pitch + 2 }));
    expect(detectRepeatGroups([...figure(0, "a"), ...transposed], grid(2))).toEqual([]);
  });

  it("does not group bars that differ in rhythm", () => {
    const shifted = figure(BAR, "b").map((note, index) =>
      index === 3 ? { ...note, startTick: note.startTick + 60 } : note,
    );
    expect(detectRepeatGroups([...figure(0, "a"), ...shifted], grid(2))).toEqual([]);
  });

  it("does not group bars that differ in note count", () => {
    const extra = [...figure(BAR, "b"), makeNote("extra", "voice-1", 55, BAR + 120)];
    expect(detectRepeatGroups([...figure(0, "a"), ...extra], grid(2))).toEqual([]);
  });

  it("distinguishes bars by channel", () => {
    const otherChannel = figure(BAR, "b").map((note) => ({ ...note, channel: 3 }));
    expect(detectRepeatGroups([...figure(0, "a"), ...otherChannel], grid(2))).toEqual([]);
  });

  it("skips sparse bars, which would otherwise match everything", () => {
    const notes = [makeNote("p1", "voice-1", 60, 0, BAR), makeNote("p2", "voice-1", 60, BAR, BAR)];
    expect(detectRepeatGroups(notes, grid(2))).toEqual([]);
    expect(detectRepeatGroups(notes, grid(2), { minNotesPerBar: 1 })).toHaveLength(1);
  });

  it("finds several groups and orders them by first occurrence", () => {
    const other = (barStart: number, prefix: string) =>
      [40, 43].map((pitch, index) =>
        makeNote(`${prefix}-${index}`, "voice-2", pitch, barStart + index * PPQ),
      );
    // A B A B
    const notes = [
      ...figure(0, "a1"),
      ...other(BAR, "b1"),
      ...figure(BAR * 2, "a2"),
      ...other(BAR * 3, "b2"),
    ];
    const groups = detectRepeatGroups(notes, grid(4));

    expect(groups.map((group) => group.barIndices)).toEqual([
      [0, 2],
      [1, 3],
    ]);
  });

  it("returns nothing when no bar repeats", () => {
    expect(detectRepeatGroups(figure(0, "a"), grid(1))).toEqual([]);
  });
});

describe("buildRepeatPropagation", () => {
  // Three copies of the figure. Bar 0 is the one the user corrects.
  const notes = [...figure(0, "a"), ...figure(BAR, "b"), ...figure(BAR * 2, "c")];
  const groups = detectRepeatGroups(notes, grid(3));
  const siteIndex = buildRepeatSiteIndex(groups);

  function assignmentsWith(overrides: Record<string, string>) {
    return new Map(notes.map((note) => [note.id, overrides[note.id] ?? note.voiceId]));
  }

  it("finds the same note in every other copy", () => {
    const propagation = buildRepeatPropagation({
      sourceNoteIds: ["a-2"],
      assignments: assignmentsWith({ "a-2": "voice-3" }),
      siteIndex,
    });

    expect(propagation.targets).toEqual(
      expect.arrayContaining([
        { noteId: "b-2", voiceId: "voice-3", barIndex: 1 },
        { noteId: "c-2", voiceId: "voice-3", barIndex: 2 },
      ]),
    );
    expect(propagation.targets).toHaveLength(2);
    expect(propagation.siteCount).toBe(2);
    expect(propagation.sourceNoteCount).toBe(1);
  });

  it("carries each source note's own voice", () => {
    const propagation = buildRepeatPropagation({
      sourceNoteIds: ["a-0", "a-1"],
      assignments: assignmentsWith({ "a-0": "voice-3", "a-1": "voice-4" }),
      siteIndex,
    });
    const byNote = new Map(propagation.targets.map((t) => [t.noteId, t.voiceId]));

    expect(byNote.get("b-0")).toBe("voice-3");
    expect(byNote.get("b-1")).toBe("voice-4");
  });

  it("never overwrites a note the user already corrected", () => {
    const propagation = buildRepeatPropagation({
      sourceNoteIds: ["a-2"],
      assignments: assignmentsWith({ "a-2": "voice-3" }),
      siteIndex,
      lockedNoteIds: new Set(["b-2"]),
    });

    expect(propagation.targets.map((t) => t.noteId)).toEqual(["c-2"]);
    expect(propagation.skippedLockedCount).toBe(1);
  });

  it("does not propagate onto another source note", () => {
    // Correcting two copies at once must not have them fight over each other.
    const propagation = buildRepeatPropagation({
      sourceNoteIds: ["a-2", "b-2"],
      assignments: assignmentsWith({ "a-2": "voice-3", "b-2": "voice-3" }),
      siteIndex,
    });

    expect(propagation.targets.map((t) => t.noteId)).toEqual(["c-2"]);
  });

  it("reports nothing for a note outside any repeat group", () => {
    const propagation = buildRepeatPropagation({
      sourceNoteIds: ["not-a-note"],
      assignments: assignmentsWith({}),
      siteIndex,
    });
    expect(propagation.targets).toEqual([]);
    expect(propagation.siteCount).toBe(0);
  });
});

describe("propagationByVoice", () => {
  it("batches targets into one call per voice", () => {
    const propagation = {
      targets: [
        { noteId: "x", voiceId: "voice-1", barIndex: 1 },
        { noteId: "y", voiceId: "voice-2", barIndex: 1 },
        { noteId: "z", voiceId: "voice-1", barIndex: 2 },
      ],
      sourceNoteCount: 2,
      siteCount: 2,
      skippedLockedCount: 0,
    };
    expect(propagationByVoice(propagation)).toEqual([
      { voiceId: "voice-1", noteIds: ["x", "z"] },
      { voiceId: "voice-2", noteIds: ["y"] },
    ]);
  });
});

describe("formatting", () => {
  it("describes the offer in notes and bars", () => {
    expect(
      formatRepeatPropagationOffer({
        targets: [
          { noteId: "x", voiceId: "voice-1", barIndex: 1 },
          { noteId: "y", voiceId: "voice-1", barIndex: 2 },
        ],
        sourceNoteCount: 1,
        siteCount: 2,
        skippedLockedCount: 0,
      }),
    ).toBe("Apply to 2 notes across 2 other bars");
  });

  it("names the notes it will leave alone", () => {
    expect(
      formatRepeatPropagationOffer({
        targets: [{ noteId: "x", voiceId: "voice-1", barIndex: 1 }],
        sourceNoteCount: 1,
        siteCount: 1,
        skippedLockedCount: 3,
      }),
    ).toBe("Apply to 1 note across 1 other bar, 3 already-corrected left alone");
  });

  it("says plainly when there is nothing to offer", () => {
    expect(
      formatRepeatPropagationOffer({
        targets: [],
        sourceNoteCount: 0,
        siteCount: 0,
        skippedLockedCount: 0,
      }),
    ).toBe("The selection has no counterparts in a repeated bar.");
  });

  it("summarises the repeat structure", () => {
    const notes = [...figure(0, "a"), ...figure(BAR, "b")];
    const groups = detectRepeatGroups(notes, grid(4));
    expect(formatRepeatStructureSummary(groups, 4)).toBe("1 repeated figure covering 2 of 4 bars.");
    expect(formatRepeatStructureSummary([], 4)).toBe("No repeated bars detected.");
  });
});
