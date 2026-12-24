import { describe, expect, it } from "vitest";
import { emptyNoteEdits } from "../../domain/midi/noteEdits";
import { commit, createEditorBranch, redo, undo } from "./editorBranch";
import { describeEditorCommand } from "./describeEditorCommand";
import type { EditorDocument } from "./editorDocument";
import { EMPTY_EXTRACTION } from "../../domain/midi/partExtraction";
import { EMPTY_HARMONY } from "../../domain/midi/harmonyState";

function document(): EditorDocument {
  return {
    documentId: "document-a",
    revision: 0,
    project: null,
    noteEdits: emptyNoteEdits(),
    voiceOverrides: {},
    voiceOrder: ["voice-1", "voice-2"],
    voiceLabels: {},
    rangeAssignedNoteIds: new Set(),
    extraction: EMPTY_EXTRACTION,
    harmony: EMPTY_HARMONY,
    assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
  };
}

describe("EditorBranch", () => {
  it("starts with an empty document-specific history", () => {
    const branch = createEditorBranch("A", document());

    expect(branch).toMatchObject({
      branchId: "A",
      forkedFrom: null,
      history: { past: [], future: [] },
    });
    expect(branch.present).toEqual(document());
  });

  it("records the pre-command document and clears redo on commit", () => {
    const initial = createEditorBranch("A", document());
    const afterFirst = commit(initial, {
      kind: "assignNotes",
      noteIds: ["note-a"],
      voiceId: "voice-1",
    });
    const afterUndo = undo(afterFirst);
    const afterSecond = commit(afterUndo, {
      kind: "renameVoice",
      voiceId: "voice-1",
      label: "Lead",
    });

    expect(afterFirst.present.voiceOverrides).toEqual({ "note-a": "voice-1" });
    expect(afterFirst.history.past).toEqual([initial.present]);
    expect(afterSecond.history.past).toEqual([initial.present]);
    expect(afterSecond.history.future).toEqual([]);
    expect(afterSecond.present.voiceLabels).toEqual({ "voice-1": "Lead" });
  });

  it("does not create history for a no-op semantic repair", () => {
    const initial = createEditorBranch("A", document());

    expect(commit(initial, { kind: "transposeNotes", noteIds: ["missing"], semitones: 1 })).toBe(
      initial,
    );
  });
  it("undoes and redoes full EditorDocuments without changing branch identity", () => {
    const initial = createEditorBranch("B", document(), "snapshot-1");
    const assigned = commit(initial, {
      kind: "assignNotes",
      noteIds: ["note-a"],
      voiceId: "voice-2",
    });
    const renamed = commit(assigned, { kind: "renameVoice", voiceId: "voice-2", label: "Bass" });

    const undone = undo(renamed);
    const redone = redo(undone);

    expect(undone.branchId).toBe("B");
    expect(undone.forkedFrom).toBe("snapshot-1");
    expect(undone.present).toEqual(assigned.present);
    expect(undone.history.future).toEqual([renamed.present]);
    expect(redone.present).toEqual(renamed.present);
    expect(redone.history.future).toEqual([]);
  });

  it("returns the original branch reference when undo or redo has no available step", () => {
    const initial = createEditorBranch("A", document());

    expect(undo(initial)).toBe(initial);
    expect(redo(initial)).toBe(initial);
  });
});

describe("history labels", () => {
  it("labels a commit from its command when the caller gives no label", () => {
    expect(
      describeEditorCommand({ kind: "transposeNotes", noteIds: ["a", "b"], semitones: -12 }).label,
    ).toBe("Transpose 2 notes down 1 octave");
    expect(
      describeEditorCommand({ kind: "transposeNotes", noteIds: ["a"], semitones: 3 }).label,
    ).toBe("Transpose 1 note up 3 semitones");
    expect(describeEditorCommand({ kind: "deleteNotes", noteIds: ["a", "b", "c"] }).label).toBe(
      "Delete 3 notes",
    );
    expect(
      describeEditorCommand({
        kind: "extraction",
        command: { kind: "assignNotes", noteIds: ["a"], trackId: null },
      }).label,
    ).toBe("Return 1 note to Unassigned");
  });
});
