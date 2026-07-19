import { describe, expect, it } from "vitest";
import type { MidiNote } from "./midiProject";
import { changedNoteIdsForContentDiff, diffNoteContent } from "./noteContentDiff";

function note(id: string, changes: Partial<MidiNote> = {}): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 100,
    startTick: 0,
    endTick: 120,
    durationTicks: 120,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
    ...changes,
  };
}

describe("note content diff", () => {
  it("reports content fields separately from assignment-only changes", () => {
    const diff = diffNoteContent(
      [note("same"), note("deleted")],
      [note("same", { voiceId: "voice-2", pitch: 62, startTick: 24, endTick: 160 }), note("added")],
    );

    expect(diff).toEqual({
      changed: [{ noteId: "same", fields: ["pitch", "startTick", "endTick"] }],
      addedNoteIds: ["added"],
      deletedNoteIds: ["deleted"],
    });
    expect(changedNoteIdsForContentDiff(diff)).toEqual(new Set(["same"]));
  });

  it("returns stable project-order ids when no supported content changed", () => {
    expect(diffNoteContent([note("a"), note("b")], [note("a"), note("b")])).toEqual({
      changed: [],
      addedNoteIds: [],
      deletedNoteIds: [],
    });
  });
});
