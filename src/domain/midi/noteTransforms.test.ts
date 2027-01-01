import { describe, expect, it } from "vitest";
import { emptyNoteEdits, type EditorCreatedNote } from "./noteEdits";
import type { MidiNote, MidiProject } from "./midiProject";
import {
  createNote,
  deleteNotes,
  moveNotes,
  nudgeNotes,
  resizeNoteEnds,
  setNoteTimes,
  setNoteVelocity,
  transposeNotes,
} from "./noteTransforms";

const first: MidiNote = {
  id: "first",
  voiceId: "voice-1",
  sourceTrackIndex: 0,
  channel: 0,
  pitch: 120,
  velocity: 100,
  startTick: 0,
  endTick: 120,
  durationTicks: 120,
  assignmentConfidence: 1,
  assignmentReason: "IMPORTED",
};
const second: MidiNote = { ...first, id: "second", pitch: 124, startTick: 240, endTick: 360 };
const created: EditorCreatedNote = {
  id: "editor:document:created",
  voiceId: "voice-1",
  channel: 0,
  pitch: 72,
  velocity: 100,
  startTick: 300,
  endTick: 340,
};
const project: MidiProject = {
  fileName: "fixture.mid",
  format: "single-track",
  ppq: 480,
  durationTicks: 480,
  trackCount: 1,
  notes: [first, second],
  voices: [{ id: "voice-1", label: "Voice 1", noteCount: 2, lowestPitch: 120, highestPitch: 124 }],
  tempoChanges: [],
  timeSignatures: [],
  warnings: [],
  separationSummary: { meanConfidence: 1, lowConfidenceNoteCount: 0, voiceCount: 1 },
  strategySuggestion: { strategy: "BALANCED", reason: "fixture" },
};

describe("note transforms", () => {
  it("transposes a selection as one clamped group", () => {
    const after = transposeNotes(project, emptyNoteEdits(), ["first", "second"], 10);

    expect(after.updatedById).toEqual({ first: { pitch: 123 }, second: { pitch: 127 } });
  });

  it("nudges a selection without moving any note before tick zero", () => {
    const after = nudgeNotes(project, emptyNoteEdits(), ["first", "second"], -20);

    expect(after).toEqual(emptyNoteEdits());
  });

  it("moves notes earlier when there is room, stopping the earliest at tick zero", () => {
    const later = {
      ...project,
      notes: project.notes.map((entry) => ({
        ...entry,
        startTick: entry.startTick + 100,
        endTick: entry.endTick + 100,
      })),
    };
    const earlier = moveNotes(later, emptyNoteEdits(), ["first"], -40, 0);
    expect(earlier.updatedById.first).toEqual({
      startTick: later.notes[0].startTick - 40,
      endTick: later.notes[0].endTick - 40,
    });
    const limited = moveNotes(later, emptyNoteEdits(), ["first"], -100_000, 0);
    expect(limited.updatedById.first?.startTick ?? later.notes[0].startTick).toBe(0);
  });

  it("moves selected notes atomically while preserving group timing and pitch bounds", () => {
    const after = moveNotes(project, emptyNoteEdits(), ["first", "second"], -50, 10);

    expect(after.updatedById).toEqual({
      first: { pitch: 123 },
      second: { pitch: 127 },
    });
  });
  it("resizes imported and created notes without violating their duration rules", () => {
    const zeroLength = { ...project, notes: [{ ...first, endTick: 0, durationTicks: 0 }] };
    const imported = resizeNoteEnds(zeroLength, emptyNoteEdits(), ["first"], -1);
    const withCreated = {
      ...emptyNoteEdits(),
      createdById: { [created.id]: { ...created, endTick: 301 } },
    };
    const createdAfter = resizeNoteEnds(project, withCreated, [created.id], -10);

    expect(imported.updatedById).toEqual({});
    expect(createdAfter.createdById[created.id]).toMatchObject({ startTick: 300, endTick: 301 });
  });

  it("sets one exact velocity across a mixed selection", () => {
    const edits = {
      ...emptyNoteEdits(),
      createdById: { [created.id]: created },
    };
    const after = setNoteVelocity(project, edits, ["first", created.id], 42);

    expect(after.updatedById).toEqual({ first: { velocity: 42 } });
    expect(after.createdById[created.id]?.velocity).toBe(42);
  });

  it("refuses velocities outside the editable range, including note-off zero", () => {
    const edits = emptyNoteEdits();

    expect(setNoteVelocity(project, edits, ["first"], 0)).toBe(edits);
    expect(setNoteVelocity(project, edits, ["first"], 128)).toBe(edits);
    expect(setNoteVelocity(project, edits, ["first"], 64.5)).toBe(edits);
  });

  it("reports an unchanged velocity as no change", () => {
    const after = setNoteVelocity(project, emptyNoteEdits(), ["first"], first.velocity);

    expect(after).toEqual(emptyNoteEdits());
  });

  it("adds a created note with externally allocated identity", () => {
    const after = createNote(project, emptyNoteEdits(), created);

    expect(after.createdById).toEqual({ [created.id]: created });
    expect(after.updatedById).toEqual({});
  });

  it("treats an ID that already exists as a no-op", () => {
    const withCreated = createNote(project, emptyNoteEdits(), created);
    const collidesWithCreated = createNote(project, withCreated, { ...created, pitch: 80 });
    const collidesWithImported = createNote(project, emptyNoteEdits(), {
      ...created,
      id: "first",
    });

    expect(collidesWithCreated).toBe(withCreated);
    expect(collidesWithCreated.createdById[created.id]?.pitch).toBe(created.pitch);
    expect(collidesWithImported).toEqual(emptyNoteEdits());
  });

  it("rejects an invalid created note instead of storing it", () => {
    const zeroLength = createNote(project, emptyNoteEdits(), { ...created, endTick: 300 });
    const outOfRange = createNote(project, emptyNoteEdits(), { ...created, pitch: 200 });

    expect(zeroLength).toEqual(emptyNoteEdits());
    expect(outOfRange).toEqual(emptyNoteEdits());
  });

  it("tombstones imported notes and removes created notes", () => {
    const edits = {
      ...emptyNoteEdits(),
      updatedById: { first: { pitch: 121 } },
      createdById: { [created.id]: created },
    };
    const after = deleteNotes(project, edits, ["first", created.id, "missing"]);

    expect(after).toEqual({
      updatedById: {},
      deletedNoteIds: new Set(["first"]),
      createdById: {},
    });
  });

  it("gives each note its own time, imported or created", () => {
    const edits = createNote(project, emptyNoteEdits(), created);
    const next = setNoteTimes(project, edits, [
      { id: "second", startTick: 200, endTick: 290 },
      { id: created.id, startTick: 290, endTick: 300 },
    ]);
    expect(next.updatedById).toEqual({ second: { startTick: 200, endTick: 290 } });
    expect(next.createdById[created.id]).toEqual({ ...created, startTick: 290, endTick: 300 });
  });

  it("forgets a timing that returns a note to where it was imported", () => {
    const moved = setNoteTimes(project, emptyNoteEdits(), [
      { id: "first", startTick: 10, endTick: 130 },
    ]);
    const back = setNoteTimes(project, moved, [{ id: "first", startTick: 0, endTick: 120 }]);
    expect(back.updatedById).toEqual({});
  });

  it.each([
    ["no length", { id: "second", startTick: 300, endTick: 300 }],
    ["a reversed note", { id: "second", startTick: 300, endTick: 200 }],
    ["a part of a tick", { id: "second", startTick: 300.5, endTick: 400 }],
    ["a time before the piece", { id: "second", startTick: -1, endTick: 400 }],
    ["an unknown note", { id: "missing", startTick: 0, endTick: 400 }],
    ["the same note twice", { id: "first", startTick: 0, endTick: 400 }],
  ])("refuses every timing when one has %s", (_, bad) => {
    const edits = emptyNoteEdits();
    expect(setNoteTimes(project, edits, [{ id: "first", startTick: 5, endTick: 90 }, bad])).toBe(
      edits,
    );
  });

  it("lets a note imported without length move and stay without", () => {
    const empty = { ...project, notes: [{ ...first, endTick: 0, durationTicks: 0 }, second] };
    const next = setNoteTimes(empty, emptyNoteEdits(), [{ id: "first", startTick: 7, endTick: 7 }]);
    expect(next.updatedById).toEqual({ first: { startTick: 7, endTick: 7 } });
  });
});
