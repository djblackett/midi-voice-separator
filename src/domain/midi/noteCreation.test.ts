import { describe, expect, it } from "vitest";
import type { MidiNote } from "./midiProject";
import {
  FALLBACK_CREATED_NOTE_DEFAULTS,
  allocateCreatedNoteId,
  formatCreatedNoteId,
  planCreatedNote,
  resolveCreatedNoteDefaults,
} from "./noteCreation";

const base: MidiNote = {
  id: "anchor",
  voiceId: "voice-1",
  sourceTrackIndex: 0,
  channel: 3,
  pitch: 60,
  velocity: 88,
  startTick: 480,
  endTick: 600,
  durationTicks: 120,
  assignmentConfidence: 1,
  assignmentReason: "IMPORTED",
};
const near: MidiNote = { ...base, id: "near", channel: 5, velocity: 40, startTick: 960 };
const far: MidiNote = { ...base, id: "far", channel: 9, velocity: 20, startTick: 4800 };
const otherVoice: MidiNote = { ...base, id: "other", voiceId: "voice-2", channel: 1, velocity: 10 };

describe("created-note defaults", () => {
  it("inherits channel and velocity from the selection anchor", () => {
    const defaults = resolveCreatedNoteDefaults({
      notes: [base, near, otherVoice],
      anchorNoteId: "anchor",
      activeVoiceId: "voice-2",
      startTick: 4800,
    });

    expect(defaults).toEqual({ channel: 3, velocity: 88 });
  });

  it("falls back to the nearest note in the active voice when nothing is selected", () => {
    const defaults = resolveCreatedNoteDefaults({
      notes: [base, near, far, otherVoice],
      anchorNoteId: null,
      activeVoiceId: "voice-1",
      startTick: 1000,
    });

    expect(defaults).toEqual({ channel: 5, velocity: 40 });
  });

  it("ignores notes outside the active voice", () => {
    const defaults = resolveCreatedNoteDefaults({
      notes: [otherVoice, far],
      activeVoiceId: "voice-1",
      startTick: 0,
    });

    expect(defaults).toEqual({ channel: 9, velocity: 20 });
  });

  it("uses the documented fallback when there is nothing to inherit from", () => {
    expect(
      resolveCreatedNoteDefaults({ notes: [], activeVoiceId: "voice-1", startTick: 0 }),
    ).toEqual(FALLBACK_CREATED_NOTE_DEFAULTS);
    expect(
      resolveCreatedNoteDefaults({ notes: [otherVoice], activeVoiceId: null, startTick: 0 }),
    ).toEqual(FALLBACK_CREATED_NOTE_DEFAULTS);
  });

  it("breaks equidistant ties deterministically regardless of input order", () => {
    const before: MidiNote = { ...base, id: "before", startTick: 0, channel: 2, velocity: 11 };
    const after: MidiNote = { ...base, id: "after", startTick: 200, channel: 4, velocity: 99 };
    const input = { activeVoiceId: "voice-1", startTick: 100 };

    const forward = resolveCreatedNoteDefaults({ notes: [before, after], ...input });
    const reversed = resolveCreatedNoteDefaults({ notes: [after, before], ...input });

    expect(forward).toEqual({ channel: 2, velocity: 11 });
    expect(reversed).toEqual(forward);
  });

  it("ignores a stale anchor ID that is no longer live", () => {
    const defaults = resolveCreatedNoteDefaults({
      notes: [near],
      anchorNoteId: "deleted",
      activeVoiceId: "voice-1",
      startTick: 0,
    });

    expect(defaults).toEqual({ channel: 5, velocity: 40 });
  });
});

describe("created-note identity", () => {
  it("scopes the ID to the document so branches cannot collide", () => {
    expect(formatCreatedNoteId("A", "abc")).toBe("editor:A:abc");
    expect(formatCreatedNoteId("B", "abc")).not.toBe(formatCreatedNoteId("A", "abc"));
  });

  it("allocates distinct IDs without the reducer generating randomness", () => {
    expect(allocateCreatedNoteId("A")).not.toBe(allocateCreatedNoteId("A"));
    expect(allocateCreatedNoteId("A")).toMatch(/^editor:A:/);
  });
});

describe("created-note plan", () => {
  const defaults = { channel: 2, velocity: 90 };

  it("rounds and clamps gesture values into the supported model", () => {
    const note = planCreatedNote({
      id: "editor:A:1",
      voiceId: "voice-1",
      pitch: 200,
      startTick: -40,
      endTick: 119.4,
      defaults: { channel: 99, velocity: 300 },
    });

    expect(note).toEqual({
      id: "editor:A:1",
      voiceId: "voice-1",
      channel: 15,
      pitch: 127,
      velocity: 127,
      startTick: 0,
      endTick: 119,
    });
  });

  it("never creates a zero-length note", () => {
    const note = planCreatedNote({
      id: "editor:A:1",
      voiceId: "voice-1",
      pitch: 60,
      startTick: 480,
      endTick: 480,
      defaults,
    });

    expect(note?.startTick).toBe(480);
    expect(note?.endTick).toBe(481);
  });

  it("refuses a note with no voice, no ID, or non-finite geometry", () => {
    const valid = { id: "editor:A:1", voiceId: "voice-1", pitch: 60, startTick: 0, endTick: 10 };

    expect(planCreatedNote({ ...valid, voiceId: "", defaults })).toBeNull();
    expect(planCreatedNote({ ...valid, id: "", defaults })).toBeNull();
    expect(planCreatedNote({ ...valid, startTick: Number.NaN, defaults })).toBeNull();
    expect(planCreatedNote({ ...valid, endTick: Number.POSITIVE_INFINITY, defaults })).toBeNull();
  });
});
