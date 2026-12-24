import { describe, expect, it } from "vitest";
import { emptyNoteEdits, type EditorCreatedNote } from "../../domain/midi/noteEdits";
import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
import { applyEditorCommand, type EditorCommand } from "./editorCommand";
import type { AssignmentProvenance, EditorDocument } from "./editorDocument";
import { EMPTY_EXTRACTION } from "../../domain/midi/partExtraction";
import { EMPTY_HARMONY, type HarmonyCommand } from "../../domain/midi/harmonyState";
import { namedTonality } from "../../domain/midi/tonality";
import { ownerOf } from "../../domain/midi/noteOwnership";

function note(id: string, voiceId: string): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 100,
    startTick: 0,
    endTick: 120,
    durationTicks: 120,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

function project(notes: MidiNote[] = [note("a", "voice-1"), note("b", "voice-2")]): MidiProject {
  return {
    fileName: "fixture.mid",
    format: "MIDI",
    ppq: 480,
    durationTicks: 120,
    trackCount: 1,
    voices: [
      { id: "voice-1", label: "Voice 1", noteCount: 1, lowestPitch: 60, highestPitch: 60 },
      { id: "voice-2", label: "Voice 2", noteCount: 1, lowestPitch: 60, highestPitch: 60 },
    ],
    notes,
    tempoChanges: [],
    timeSignatures: [],
    warnings: [],
    separationSummary: { meanConfidence: 1, lowConfidenceNoteCount: 0, voiceCount: 2 },
    strategySuggestion: { strategy: "BALANCED", reason: "fixture" },
  };
}

const imported: AssignmentProvenance = { kind: "imported", algorithmVersion: 1 };

const createdNote: EditorCreatedNote = {
  id: "editor:document-a:1",
  voiceId: "voice-1",
  channel: 0,
  pitch: 64,
  velocity: 90,
  startTick: 480,
  endTick: 600,
};

function document(overrides: Record<string, string> = {}): EditorDocument {
  return {
    documentId: "document-a",
    revision: 4,
    project: project(),
    noteEdits: emptyNoteEdits(),
    voiceOverrides: overrides,
    voiceOrder: ["voice-1", "voice-2"],
    voiceLabels: { "voice-1": "Lead" },
    rangeAssignedNoteIds: new Set(),
    extraction: EMPTY_EXTRACTION,
    harmony: EMPTY_HARMONY,
    assignmentProvenance: imported,
  };
}

function expectSingleRevisionStep(before: EditorDocument, after: EditorDocument): void {
  expect(after).not.toBe(before);
  expect(after.documentId).toBe(before.documentId);
  expect(after.revision).toBe(before.revision + 1);
}

describe("applyEditorCommand", () => {
  it("assigns notes as a hand correction and clears their range ownership", () => {
    const before = { ...document(), rangeAssignedNoteIds: new Set(["a"]) };

    const after = applyEditorCommand(before, {
      kind: "assignNotes",
      noteIds: ["a", "missing"],
      voiceId: "voice-2",
    });

    expectSingleRevisionStep(before, after);
    expect(after.voiceOverrides).toEqual({ a: "voice-2", missing: "voice-2" });
    expect(after.rangeAssignedNoteIds).toEqual(new Set());
    expect(before.voiceOverrides).toEqual({});
    expect(before.rangeAssignedNoteIds).toEqual(new Set(["a"]));
  });

  it("uses the same hand-correction semantics for paint notes", () => {
    const before = { ...document({ a: "voice-1" }), rangeAssignedNoteIds: new Set(["a"]) };

    const after = applyEditorCommand(before, {
      kind: "paintNotes",
      noteIds: ["a"],
      voiceId: "voice-2",
    });

    expectSingleRevisionStep(before, after);
    expect(after.voiceOverrides).toEqual({ a: "voice-2" });
    expect(after.rangeAssignedNoteIds).toEqual(new Set());
  });

  it("creates the next voice and optionally assigns a selection in one transaction", () => {
    const before = {
      ...document(),
      voiceOrder: ["voice-1", "voice-3"],
      rangeAssignedNoteIds: new Set(["a"]),
    };

    const after = applyEditorCommand(before, {
      kind: "createVoice",
      assignSelection: ["a", "b"],
    });

    expectSingleRevisionStep(before, after);
    expect(after.voiceOrder).toEqual(["voice-1", "voice-3", "voice-4"]);
    expect(after.voiceOverrides).toEqual({ a: "voice-4", b: "voice-4" });
    expect(after.rangeAssignedNoteIds).toEqual(new Set());
  });

  it("creates an empty voice when no selection is supplied", () => {
    const before = document();

    const after = applyEditorCommand(before, { kind: "createVoice" });

    expectSingleRevisionStep(before, after);
    expect(after.voiceOrder).toEqual(["voice-1", "voice-2", "voice-3"]);
    expect(after.voiceOverrides).toEqual({});
  });

  it("renames a voice through a normal transaction", () => {
    const before = document();

    const after = applyEditorCommand(before, {
      kind: "renameVoice",
      voiceId: "voice-2",
      label: "Bass",
    });

    expectSingleRevisionStep(before, after);
    expect(after.voiceLabels).toEqual({ "voice-1": "Lead", "voice-2": "Bass" });
  });

  it("merges every materialized source assignment, removes range ownership, and drops the source voice", () => {
    const before = {
      ...document({ b: "voice-1" }),
      rangeAssignedNoteIds: new Set(["b"]),
    };

    const after = applyEditorCommand(before, {
      kind: "mergeVoice",
      from: "voice-1",
      to: "voice-2",
    });

    expectSingleRevisionStep(before, after);
    expect(after.voiceOverrides).toEqual({ a: "voice-2", b: "voice-2" });
    expect(after.rangeAssignedNoteIds).toEqual(new Set());
    expect(after.voiceOrder).toEqual(["voice-2"]);
  });

  it("returns the original document for an ineligible merge", () => {
    const before = document();

    const after = applyEditorCommand(before, {
      kind: "mergeVoice",
      from: "voice-1",
      to: "voice-1",
    });

    expect(after).toBe(before);
  });

  it("reorders a voice by one valid position and safely ignores an out-of-range request", () => {
    const before = document();

    const moved = applyEditorCommand(before, {
      kind: "reorderVoice",
      voiceId: "voice-1",
      direction: 1,
    });
    const ignored = applyEditorCommand(moved, {
      kind: "reorderVoice",
      voiceId: "voice-1",
      direction: 1,
    });

    expectSingleRevisionStep(before, moved);
    expect(moved.voiceOrder).toEqual(["voice-2", "voice-1"]);
    expect(ignored).toBe(moved);
  });

  it("applies range assignments without overwriting later hand corrections", () => {
    const before = {
      ...document({ a: "voice-hand-corrected", b: "voice-1" }),
      rangeAssignedNoteIds: new Set(["b", "orphan"]),
    };

    const after = applyEditorCommand(before, {
      kind: "applyRangeAssignments",
      assignments: new Map([
        ["a", "voice-2"],
        ["b", "voice-2"],
        ["c", "voice-1"],
      ]),
    });

    expectSingleRevisionStep(before, after);
    expect(after.voiceOverrides).toEqual({
      a: "voice-hand-corrected",
      b: "voice-2",
      c: "voice-1",
    });
    expect(after.rangeAssignedNoteIds).toEqual(new Set(["b", "c"]));
  });

  it("commits one atomic move containing both pitch and time changes", () => {
    const before = document();
    const after = applyEditorCommand(before, {
      kind: "moveNotes",
      noteIds: ["a"],
      deltaTicks: 24,
      deltaPitch: 2,
    });

    expectSingleRevisionStep(before, after);
    expect(after.noteEdits.updatedById).toEqual({ a: { pitch: 62, startTick: 24, endTick: 144 } });
  });
  it("commits semantic note repairs once and leaves no-op repairs untouched", () => {
    const before = document();
    const transposed = applyEditorCommand(before, {
      kind: "transposeNotes",
      noteIds: ["a"],
      semitones: 2,
    });

    expectSingleRevisionStep(before, transposed);
    expect(transposed.noteEdits.updatedById).toEqual({ a: { pitch: 62 } });
    expect(
      applyEditorCommand(transposed, {
        kind: "transposeNotes",
        noteIds: ["missing"],
        semitones: 2,
      }),
    ).toBe(transposed);
  });
  it("commits an exact velocity once and treats an out-of-range value as a no-op", () => {
    const before = document();
    const after = applyEditorCommand(before, {
      kind: "setNoteVelocity",
      noteIds: ["a", "b"],
      velocity: 42,
    });

    expectSingleRevisionStep(before, after);
    expect(after.noteEdits.updatedById).toEqual({ a: { velocity: 42 }, b: { velocity: 42 } });
    expect(
      applyEditorCommand(after, { kind: "setNoteVelocity", noteIds: ["a"], velocity: 0 }),
    ).toBe(after);
    expect(
      applyEditorCommand(after, { kind: "setNoteVelocity", noteIds: ["a"], velocity: 42 }),
    ).toBe(after);
  });

  it("creates a note that is immediately locked to its voice", () => {
    const before = document();
    const after = applyEditorCommand(before, { kind: "createNote", note: createdNote });

    expectSingleRevisionStep(before, after);
    expect(after.noteEdits.createdById[createdNote.id]).toEqual(createdNote);
    expect(after.voiceOverrides[createdNote.id]).toBe("voice-1");
    // A locked, hand-drawn note is not a range-assigned note.
    expect(after.rangeAssignedNoteIds.has(createdNote.id)).toBe(false);
  });

  it("rejects a colliding or invalid created note without adding a history step", () => {
    const before = document();
    const created = applyEditorCommand(before, { kind: "createNote", note: createdNote });

    expect(applyEditorCommand(created, { kind: "createNote", note: createdNote })).toBe(created);
    expect(
      applyEditorCommand(before, { kind: "createNote", note: { ...createdNote, id: "a" } }),
    ).toBe(before);
    expect(
      applyEditorCommand(before, { kind: "createNote", note: { ...createdNote, endTick: 480 } }),
    ).toBe(before);
  });

  it("deletes a created note by dropping it rather than tombstoning it", () => {
    const created = applyEditorCommand(document(), { kind: "createNote", note: createdNote });
    const after = applyEditorCommand(created, {
      kind: "deleteNotes",
      noteIds: [createdNote.id],
    });

    expect(after.noteEdits.createdById).toEqual({});
    expect(after.noteEdits.deletedNoteIds.has(createdNote.id)).toBe(false);
  });

  it("drops every reference to a deleted note, and undo's snapshot keeps them", () => {
    const withTrack = applyEditorCommand(
      { ...document({ a: "voice-2" }), rangeAssignedNoteIds: new Set(["a"]) },
      { kind: "extraction", command: { kind: "createTrack", noteIds: ["a", "b"] } },
    );
    expect(ownerOf(withTrack.extraction.ownership, "a")).toBe("track-1");

    const after = applyEditorCommand(withTrack, { kind: "deleteNotes", noteIds: ["a"] });

    expect(after.noteEdits.deletedNoteIds.has("a")).toBe(true);
    expect(ownerOf(after.extraction.ownership, "a")).toBeNull();
    expect(ownerOf(after.extraction.ownership, "b")).toBe("track-1");
    expect(after.voiceOverrides).not.toHaveProperty("a");
    expect(after.rangeAssignedNoteIds.has("a")).toBe(false);
    // The earlier document, which undo restores, is untouched.
    expect(ownerOf(withTrack.extraction.ownership, "a")).toBe("track-1");
    expect(withTrack.voiceOverrides).toHaveProperty("a", "voice-2");
  });

  it("gives a drawn note to the named track, or to Unassigned when the track is unknown", () => {
    const withTrack = applyEditorCommand(document(), {
      kind: "extraction",
      command: { kind: "createTrack" },
    });
    const owned = applyEditorCommand(withTrack, {
      kind: "createNote",
      note: createdNote,
      ownerTrackId: "track-1",
    });
    expect(ownerOf(owned.extraction.ownership, createdNote.id)).toBe("track-1");
    const unknown = applyEditorCommand(withTrack, {
      kind: "createNote",
      note: createdNote,
      ownerTrackId: "track-9",
    });
    expect(ownerOf(unknown.extraction.ownership, createdNote.id)).toBeNull();
  });

  it("applies a compound command as one revision step, skipping no-op parts", () => {
    const before = document();
    const after = applyEditorCommand(before, {
      kind: "compound",
      commands: [
        { kind: "resizeNoteEnds", noteIds: ["a"], deltaTicks: 60 },
        { kind: "deleteNotes", noteIds: ["missing"] },
        { kind: "deleteNotes", noteIds: ["b"] },
      ],
    });
    expect(after.revision).toBe(before.revision + 1);
    expect(after.noteEdits.updatedById.a).toEqual({ endTick: 180 });
    expect(after.noteEdits.deletedNoteIds.has("b")).toBe(true);
    expect(
      applyEditorCommand(before, {
        kind: "compound",
        commands: [{ kind: "deleteNotes", noteIds: ["missing"] }],
      }),
    ).toBe(before);
  });

  it("replaces only the base project, order, and actual provenance while retaining corrections", () => {
    const before = {
      ...document({ a: "voice-2" }),
      rangeAssignedNoteIds: new Set(["a"]),
    };
    const reassigned: AssignmentProvenance = {
      kind: "reassigned",
      strategy: "REGISTER_PRIORITY",
      mode: "GLOBAL",
      maxVoiceCount: 4,
      algorithmVersion: 7,
    };
    const replacement = project([note("a", "voice-9")]);

    const after = applyEditorCommand(before, {
      kind: "replaceProject",
      project: replacement,
      provenance: reassigned,
      voiceOrder: ["voice-9"],
      voiceLabels: { "voice-9": "Lead" },
    });

    expectSingleRevisionStep(before, after);
    expect(after.project).toBe(replacement);
    expect(after.voiceOrder).toEqual(["voice-9"]);
    expect(after.assignmentProvenance).toEqual(reassigned);
    expect(after.voiceOverrides).toEqual({ a: "voice-2" });
    expect(after.rangeAssignedNoteIds).toEqual(new Set(["a"]));
    // Labels are reconciled onto the reallocated voice id, not left orphaned.
    expect(after.voiceLabels).toEqual({ "voice-9": "Lead" });
  });

  it("keeps intentional marks through moves and transfers, and forgets deleted notes", () => {
    const harmony = (doc: EditorDocument, command: HarmonyCommand) =>
      applyEditorCommand(doc, { kind: "harmony", command });
    const declared = harmony(document(), {
      kind: "declareGlobal",
      tonality: namedTonality(4, "phrygian"),
    });
    const marked = harmony(declared, {
      kind: "markIntentional",
      notes: [
        { id: "a", pitch: 60 },
        { id: "nobody", pitch: 60 },
      ],
    });
    expectSingleRevisionStep(declared, marked);
    expect([...marked.harmony.intentional.keys()]).toEqual(["a"]);
    expect(marked.noteEdits).toBe(declared.noteEdits);
    expect(marked.project).toBe(declared.project);
    expect(harmony(marked, { kind: "declareGlobal", tonality: namedTonality(4, "phrygian") })).toBe(
      marked,
    );

    const given = applyEditorCommand(marked, {
      kind: "extraction",
      command: { kind: "createTrack", name: "Bass", noteIds: ["a"] },
    });
    expect(given.harmony).toBe(marked.harmony);
    const deleted = applyEditorCommand(given, { kind: "deleteNotes", noteIds: ["a"] });
    expect(deleted.harmony.intentional.size).toBe(0);
    expect(deleted.harmony.global).toEqual(marked.harmony.global);
    const restored = applyEditorCommand(deleted, { kind: "restoreDocument", document: given });
    expect(restored.harmony).toBe(marked.harmony);
  });

  it("does not hand the mark of an earlier note to a new one with its id", () => {
    const created = applyEditorCommand(document(), { kind: "createNote", note: createdNote });
    const marked = applyEditorCommand(created, {
      kind: "harmony",
      command: { kind: "markIntentional", notes: [{ id: createdNote.id, pitch: 64 }] },
    });
    // As an undone and redrawn note would find it.
    const stale = { ...document(), harmony: marked.harmony };
    const redrawn = applyEditorCommand(stale, { kind: "createNote", note: createdNote });
    expect(redrawn.harmony.intentional.size).toBe(0);
  });

  it("restores all document fields atomically while retaining the active document identity", () => {
    const before = document({ a: "voice-2" });
    const restored: EditorDocument = {
      documentId: "snapshot-document-id-must-not-take-over",
      revision: 99,
      project: null,
      noteEdits: emptyNoteEdits(),
      voiceOverrides: { b: "voice-3" },
      voiceOrder: ["voice-3"],
      voiceLabels: { "voice-3": "Restored" },
      rangeAssignedNoteIds: new Set(["b", "orphan"]),
      extraction: EMPTY_EXTRACTION,
      harmony: EMPTY_HARMONY,
      assignmentProvenance: { kind: "appExportedVoiceTracks" },
    };

    const after = applyEditorCommand(before, { kind: "restoreDocument", document: restored });

    expectSingleRevisionStep(before, after);
    expect(after.project).toBeNull();
    expect(after.voiceOverrides).toEqual({ b: "voice-3" });
    expect(after.voiceOrder).toEqual(["voice-3"]);
    expect(after.voiceLabels).toEqual({ "voice-3": "Restored" });
    expect(after.rangeAssignedNoteIds).toEqual(new Set(["b"]));
    expect(after.assignmentProvenance).toEqual({ kind: "appExportedVoiceTracks" });
  });

  it("normalizes an invalid incoming range set for every command and never mutates its inputs", () => {
    const before = {
      ...document({ a: "voice-1" }),
      rangeAssignedNoteIds: new Set(["a", "orphan"]),
    };
    const command: EditorCommand = { kind: "renameVoice", voiceId: "voice-1", label: "Lead" };

    const after = applyEditorCommand(before, command);

    expectSingleRevisionStep(before, after);
    expect(after.rangeAssignedNoteIds).toEqual(new Set(["a"]));
    expect(before.rangeAssignedNoteIds).toEqual(new Set(["a", "orphan"]));
    expect(after.voiceOverrides).not.toBe(before.voiceOverrides);
    expect(after.rangeAssignedNoteIds).not.toBe(before.rangeAssignedNoteIds);
  });
});
