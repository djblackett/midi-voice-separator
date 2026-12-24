import { describe, expect, it } from "vitest";
import {
  activeBranch,
  branchForSide,
  commitActive,
  createComparisonBranches,
  forkSideB,
  setActiveSide,
  undoActive,
} from "../../app/editor/comparisonBranches";
import { createEditorBranch } from "../../app/editor/editorBranch";
import { applyEditorCommand } from "../../app/editor/editorCommand";
import type { EditorDocument } from "../../app/editor/editorDocument";
import { createNamedSnapshot, restoreEditorState } from "../../app/editorSnapshots";
import { buildScheduledNotes } from "../../features/playback/scheduledNotes";
import { materializeEditorProject } from "./editorMaterialization";
import { buildExportReadinessSummary } from "./exportReadiness";
import type { MidiNote, MidiProject } from "./midiProject";
import { emptyNoteEdits, type EditorCreatedNote } from "./noteEdits";
import { buildTempoMap } from "./tempoMap";
import { findVoiceConflicts } from "./voiceConflicts";
import { EMPTY_EXTRACTION } from "./partExtraction";
import { EMPTY_HARMONY } from "./harmonyState";

/**
 * The Note Repair closure regression (Phase E1). One document carries every
 * kind of correction — moved, resized, deleted, and created — and each
 * downstream consumer named in the plan's truth table is checked against the
 * one materialized projection rather than against base notes plus overlays.
 */

function note(id: string, startTick: number, pitch = 60): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 100,
    startTick,
    endTick: startTick + 240,
    durationTicks: 240,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

const baseProject: MidiProject = {
  fileName: "fixture.mid",
  format: "single",
  ppq: 480,
  durationTicks: 1920,
  trackCount: 1,
  notes: [note("kept", 0), note("moved", 480), note("resized", 960), note("removed", 1440, 64)],
  voices: [{ id: "voice-1", label: "Lead", noteCount: 4, lowestPitch: 60, highestPitch: 64 }],
  tempoChanges: [],
  timeSignatures: [],
  warnings: [],
  separationSummary: { meanConfidence: 1, lowConfidenceNoteCount: 0, voiceCount: 1 },
  strategySuggestion: { strategy: "BALANCED", reason: "fixture" },
};

const drawn: EditorCreatedNote = {
  id: "editor:A:drawn",
  voiceId: "voice-1",
  channel: 0,
  pitch: 72,
  velocity: 90,
  startTick: 1920,
  endTick: 2160,
};

function emptyDocument(documentId = "A"): EditorDocument {
  return {
    documentId,
    revision: 0,
    project: baseProject,
    noteEdits: emptyNoteEdits(),
    voiceOverrides: {},
    voiceOrder: ["voice-1"],
    voiceLabels: {},
    rangeAssignedNoteIds: new Set(),
    extraction: EMPTY_EXTRACTION,
    harmony: EMPTY_HARMONY,
    assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
  };
}

/** Applies one of each repair through the only mutation boundary there is. */
function repairedDocument(): EditorDocument {
  return [
    { kind: "moveNotes", noteIds: ["moved"], deltaTicks: 120, deltaPitch: 2 },
    { kind: "resizeNoteEnds", noteIds: ["resized"], deltaTicks: 240 },
    { kind: "deleteNotes", noteIds: ["removed"] },
    { kind: "createNote", note: drawn },
  ].reduce<EditorDocument>(
    (document, command) => applyEditorCommand(document, command as never),
    emptyDocument(),
  );
}

function liveNotes(document: EditorDocument): readonly MidiNote[] {
  return materializeEditorProject(document)?.notes ?? [];
}

describe("note repair downstream regression", () => {
  it("materializes every correction into the one project consumers read", () => {
    const notes = liveNotes(repairedDocument());
    const byId = new Map(notes.map((live) => [live.id, live]));

    expect(byId.get("moved")).toMatchObject({ startTick: 600, endTick: 840, pitch: 62 });
    expect(byId.get("resized")).toMatchObject({ startTick: 960, endTick: 1440 });
    expect(byId.has("removed")).toBe(false);
    expect(byId.get(drawn.id)).toMatchObject({
      pitch: 72,
      velocity: 90,
      assignmentReason: "USER_LOCKED",
    });
    expect(byId.get("kept")).toMatchObject({ startTick: 0, endTick: 240 });
  });

  it("extends the project past the base duration for a note drawn beyond the end", () => {
    const materialized = materializeEditorProject(repairedDocument());

    expect(baseProject.durationTicks).toBe(1920);
    expect(materialized?.durationTicks).toBe(2160);
    expect(materialized?.voices[0]?.noteCount).toBe(4);
  });

  it("round-trips the whole correction layer through a named snapshot", () => {
    const document = repairedDocument();
    const snapshot = createNamedSnapshot(
      document,
      { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
      "manual",
      "with repairs",
      1,
    );
    const restored = restoreEditorState(snapshot);

    expect(restored.noteEdits.createdById[drawn.id]).toEqual(drawn);
    expect(restored.noteEdits.deletedNoteIds).toEqual(new Set(["removed"]));
    expect(restored.noteEdits.updatedById.moved).toEqual({
      pitch: 62,
      startTick: 600,
      endTick: 840,
    });
    // The snapshot owns its containers; editing them cannot reach the document.
    (restored.noteEdits.deletedNoteIds as Set<string>).add("kept");
    expect(document.noteEdits.deletedNoteIds.has("kept")).toBe(false);
  });

  it("keeps drawn notes and their history on the side that drew them", () => {
    const forked = forkSideB(
      createComparisonBranches(createEditorBranch("A", repairedDocument())),
      { ...emptyDocument("B"), documentId: "B" },
      "snapshot-1",
    );
    const editingB = commitActive(setActiveSide(forked, "B"), {
      kind: "createNote",
      note: { ...drawn, id: "editor:B:drawn" },
    });

    expect(liveNotes(branchForSide(editingB, "B")!.present).map((live) => live.id)).toContain(
      "editor:B:drawn",
    );
    expect(liveNotes(branchForSide(editingB, "A")!.present).map((live) => live.id)).not.toContain(
      "editor:B:drawn",
    );
    // A's own drawn note is untouched, and undo on B cannot reach it.
    const undone = undoActive(editingB);
    expect(liveNotes(activeBranch(undone).present).map((live) => live.id)).not.toContain(
      "editor:B:drawn",
    );
    expect(liveNotes(branchForSide(undone, "A")!.present).map((live) => live.id)).toContain(
      drawn.id,
    );
  });

  it("schedules playback from live notes, including drawn and excluding deleted ones", () => {
    const scheduled = buildScheduledNotes(
      liveNotes(repairedDocument()),
      buildTempoMap(baseProject.tempoChanges, baseProject.ppq),
      { startTick: 0 },
    );
    const ids = scheduled.map((entry) => entry.id);

    expect(ids).toContain(drawn.id);
    expect(ids).not.toContain("removed");
    expect(scheduled.find((entry) => entry.id === "moved")?.pitch).toBe(62);
  });

  it("reports a same-voice overlap introduced by a drawn note", () => {
    const overlapping = applyEditorCommand(emptyDocument(), {
      kind: "createNote",
      note: { ...drawn, startTick: 120, endTick: 360 },
    });

    const conflicts = findVoiceConflicts(liveNotes(overlapping));

    expect(conflicts.flatMap((conflict) => conflict.noteIds)).toContain(drawn.id);
  });

  it("judges export readiness from the materialized project", () => {
    const readinessOf = (document: EditorDocument) =>
      buildExportReadinessSummary({
        project: materializeEditorProject(document),
        reviewProgress: { flaggedCount: 0, reviewedCount: 0, remainingCount: 0 },
        baselineDiff: null,
        lockedNoteIds: new Set(),
        hasCurrentVerification: true,
      });
    const overlapping = applyEditorCommand(emptyDocument(), {
      kind: "createNote",
      note: { ...drawn, startTick: 120, endTick: 360 },
    });

    const findingIds = (document: EditorDocument) =>
      readinessOf(document).findings.map((finding) => finding.id);

    expect(findingIds(overlapping)).toContain("overlapping-notes");
    expect(findingIds(repairedDocument())).not.toContain("overlapping-notes");
  });
});
