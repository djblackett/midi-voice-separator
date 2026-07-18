import { describe, expect, it } from "vitest";
import type { MidiNote, MidiProject } from "./midiProject";
import {
  EDITOR_CREATED_SOURCE_TRACK_INDEX,
  applyNoteContentPatch,
  emptyNoteEdits,
  findLiveNote,
  liveNoteIds,
  materializeNoteEdits,
  normalizeNoteEdits,
  validateNoteEdits,
  type EditorCreatedNote,
  type NoteEdits,
} from "./noteEdits";

const first: MidiNote = {
  id: "first",
  voiceId: "voice-1",
  sourceTrackIndex: 0,
  channel: 0,
  pitch: 60,
  velocity: 100,
  startTick: 0,
  endTick: 120,
  durationTicks: 120,
  assignmentConfidence: 0.8,
  assignmentReason: "IMPORTED",
};

const second: MidiNote = { ...first, id: "second", pitch: 67, startTick: 240, endTick: 360 };

const project: MidiProject = {
  fileName: "fixture.mid",
  format: "single-track",
  ppq: 480,
  durationTicks: 480,
  trackCount: 1,
  notes: [first, second],
  voices: [{ id: "voice-1", label: "Voice 1", noteCount: 2, lowestPitch: 60, highestPitch: 67 }],
  tempoChanges: [],
  timeSignatures: [],
  warnings: [],
  separationSummary: { meanConfidence: 0.8, lowConfidenceNoteCount: 0, voiceCount: 1 },
  strategySuggestion: { strategy: "BALANCED", reason: "Fixture" },
};

const created: EditorCreatedNote = {
  id: "editor:document:created",
  voiceId: "voice-2",
  channel: 2,
  pitch: 72,
  velocity: 96,
  startTick: 180,
  endTick: 300,
};

function edits(changes: Partial<NoteEdits> = {}): NoteEdits {
  return { ...emptyNoteEdits(), ...changes };
}

describe("note edits", () => {
  it("returns independent empty correction layers", () => {
    const firstEmpty = emptyNoteEdits();
    const secondEmpty = emptyNoteEdits();

    expect(firstEmpty).toEqual({ updatedById: {}, deletedNoteIds: new Set(), createdById: {} });
    expect(firstEmpty.deletedNoteIds).not.toBe(secondEmpty.deletedNoteIds);
  });

  it("normalizes imported patches, tombstones, and created notes", () => {
    const normalized = normalizeNoteEdits(
      project,
      edits({
        updatedById: {
          first: { pitch: 61, startTick: 12, endTick: 150 },
          second: { pitch: 67 },
          missing: { pitch: 70 },
        },
        deletedNoteIds: new Set(["second", "missing"]),
        createdById: { [created.id]: created },
      }),
    );

    expect(normalized).toEqual({
      updatedById: { first: { pitch: 61, startTick: 12, endTick: 150 } },
      deletedNoteIds: new Set(["second"]),
      createdById: { [created.id]: created },
    });
    expect(normalizeNoteEdits(project, normalized)).toEqual(normalized);
  });

  it("rejects malformed, impossible, redundant, and colliding content", () => {
    const malformedCreated = { ...created, id: "first", endTick: 0 };
    const candidate = edits({
      updatedById: {
        first: { pitch: 128, startTick: 121, endTick: 120 },
        second: { velocity: 100 },
      },
      deletedNoteIds: new Set([created.id]),
      createdById: { first: malformedCreated },
    });

    expect(normalizeNoteEdits(project, candidate)).toEqual(emptyNoteEdits());
    expect(validateNoteEdits(project, candidate)).toEqual([
      `Deleted note ${created.id} is not an imported base note.`,
      "Updated note first has no valid content change.",
      "Updated note second has no valid content change.",
      "Created note first collides with an existing note ID.",
      "Created note first is invalid.",
    ]);
  });

  it("applies valid patches without mutating base notes and derives duration", () => {
    const patched = applyNoteContentPatch(first, {
      pitch: 59,
      velocity: 88,
      startTick: 20,
      endTick: 180,
    });

    expect(patched).toMatchObject({
      pitch: 59,
      velocity: 88,
      startTick: 20,
      endTick: 180,
      durationTicks: 160,
    });
    expect(first).toMatchObject({
      pitch: 60,
      velocity: 100,
      startTick: 0,
      endTick: 120,
      durationTicks: 120,
    });
    expect(applyNoteContentPatch(first, { endTick: -1 })).toBe(first);
  });

  it("materializes stable imported order then deterministic created-note order", () => {
    const later = {
      ...created,
      id: "editor:document:later",
      startTick: 300,
      endTick: 360,
      pitch: 80,
    };
    const materialized = materializeNoteEdits(
      project,
      edits({
        updatedById: { first: { pitch: 61 } },
        deletedNoteIds: new Set(["second"]),
        createdById: { [later.id]: later, [created.id]: created },
      }),
    );

    expect(materialized.map((note) => note.id)).toEqual(["first", created.id, later.id]);
    expect(materialized[0]).toMatchObject({ pitch: 61, durationTicks: 120 });
    expect(materialized[1]).toMatchObject({
      ...created,
      sourceTrackIndex: EDITOR_CREATED_SOURCE_TRACK_INDEX,
      durationTicks: 120,
      assignmentConfidence: 1,
      assignmentReason: "USER_LOCKED",
    });
  });

  it("keeps zero-length imported notes valid while requiring created duration", () => {
    const zeroLengthProject = { ...project, notes: [{ ...first, endTick: 0, durationTicks: 0 }] };

    expect(materializeNoteEdits(zeroLengthProject, emptyNoteEdits())[0].durationTicks).toBe(0);
    expect(
      normalizeNoteEdits(
        zeroLengthProject,
        edits({ createdById: { [created.id]: { ...created, endTick: 180 } } }),
      ),
    ).toEqual(emptyNoteEdits());
  });

  it("finds only live notes after patches, deletes, and additions", () => {
    const noteEdits = edits({
      updatedById: { first: { pitch: 62 } },
      deletedNoteIds: new Set(["second"]),
      createdById: { [created.id]: created },
    });

    expect(liveNoteIds(project, noteEdits)).toEqual(new Set(["first", created.id]));
    expect(findLiveNote(project, noteEdits, "first")).toMatchObject({ pitch: 62 });
    expect(findLiveNote(project, noteEdits, "second")).toBeNull();
    expect(findLiveNote(project, noteEdits, created.id)).toMatchObject({ voiceId: "voice-2" });
  });

  it("has no live notes or valid overlays without a base project", () => {
    expect(normalizeNoteEdits(null, edits({ createdById: { [created.id]: created } }))).toEqual(
      emptyNoteEdits(),
    );
    expect(materializeNoteEdits(null, edits({ createdById: { [created.id]: created } }))).toEqual(
      [],
    );
    expect(liveNoteIds(null, emptyNoteEdits())).toEqual(new Set());
  });
});
