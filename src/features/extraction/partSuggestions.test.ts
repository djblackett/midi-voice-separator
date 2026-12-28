import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { structureMaterial } from "./extractionTestMaterial";
import {
  arpeggioSuggestions,
  barList,
  continuationSuggestions,
  overlapCount,
  repeatSuggestions,
  voiceSuggestions,
  type SuggestionContext,
} from "./partSuggestions";
import { buildMusicalGrid } from "./timeline";

const BAR = 1920;
const material = structureMaterial();
const parts = new Map<string, string>();
const notes = material.notes.map((entry, index): MidiNote => {
  const id = `n${index}`;
  parts.set(id, entry.part);
  return {
    id,
    voiceId: entry.pitch < 50 ? "voice-1" : "voice-2",
    sourceTrackIndex: entry.sourceTrack,
    channel: entry.channel,
    pitch: entry.pitch,
    velocity: entry.velocity,
    startTick: entry.startTick,
    endTick: entry.endTick,
    durationTicks: entry.endTick - entry.startTick,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
});
const track = { id: "track-1", name: "Ostinato", color: "#fff" };

function context(owned: (note: MidiNote) => boolean): SuggestionContext {
  return {
    notes,
    unassigned: notes.filter((note) => !owned(note)),
    tracks: [track],
    notesOf: () => notes.filter(owned),
    voices: [],
    ppq: 480,
    grid: buildMusicalGrid({
      ppq: 480,
      durationTicks: BAR * 16,
      timeSignatures: [...material.timeSignatures],
      tempoChanges: [...material.tempoChanges],
      notes,
    } as unknown as Parameters<typeof buildMusicalGrid>[0]),
  };
}
const isPart = (part: string, bar?: number) => (note: MidiNote) =>
  parts.get(note.id) === part &&
  (bar === undefined || Math.floor(note.startTick / BAR) === bar - 1);
const partsOf = (ids: readonly string[]) => new Set(ids.map((id) => parts.get(id)));

describe("suggestions from what a track already holds", () => {
  it("finds the other bars of an ostinato, and only its notes", () => {
    const [found] = repeatSuggestions(context(isPart("Ostinato", 5)));
    expect(found.title).toBe("Ostinato again in bars 6–12");
    expect(found.noteIds).toHaveLength(7 * 8);
    expect(partsOf(found.noteIds)).toEqual(new Set(["Ostinato"]));
    expect(found.trackId).toBe("track-1");
  });

  it("says when a repeat lacks a note", () => {
    const [found] = repeatSuggestions(context(isPart("Motif", 1)));
    // Bar 9 lost a note, and bar 13 plays one late but within tolerance.
    expect(found.title).toBe("Ostinato again in bars 5, 9, 13");
    expect(found.reasons).toContain("1 of 3 bars lack a note");
    expect(partsOf(found.noteIds)).toEqual(new Set(["Motif"]));
  });

  it("offers nothing once the notes are extracted, or belong to another track", () => {
    expect(repeatSuggestions(context(isPart("Ostinato")))).toEqual([]);
    const base = context(isPart("Ostinato", 5));
    expect(repeatSuggestions({ ...base, unassigned: [] })).toEqual([]);
  });
});

describe("other suggestions", () => {
  it("groups what is left by automatic voice, leaving out scraps", () => {
    const found = voiceSuggestions(context(isPart("Ostinato")));
    expect(found.map(({ id }) => id).sort()).toEqual(["voice:voice-1", "voice:voice-2"]);
    const few = context((note) => note.voiceId === "voice-2" || note.startTick > BAR * 2);
    expect(voiceSuggestions(few)).toEqual([]);
  });

  it("finds the arpeggio only while all of it is unassigned", () => {
    const found = arpeggioSuggestions(context(() => false));
    const ids = found.flatMap(({ noteIds }) => noteIds);
    // Its cycle of three starts again in every bar, where the detector loses a note or two.
    const wanted = notes.filter(isPart("Arpeggio")).map(({ id }) => id);
    expect(wanted.filter((id) => ids.includes(id)).length).toBeGreaterThan(wanted.length * 0.8);
    const after = arpeggioSuggestions(context(isPart("Arpeggio")));
    expect(after.flatMap(({ noteIds }) => noteIds).some((id) => wanted.includes(id))).toBe(false);
  });

  it("reads a separator run made with the track held fixed", () => {
    const base = context(isPart("Bass", 1));
    const assigned = notes.map((note) => ({
      ...note,
      voiceId: note.pitch < 45 ? "track-1" : "voice-9",
    }));
    const [found] = continuationSuggestions(assigned, base);
    expect(found.noteIds.every((id) => base.unassigned.some((note) => note.id === id))).toBe(true);
    expect(found.reasons[0]).toMatch(/within its range C2$/);
  });
});

describe("small helpers", () => {
  it("counts overlaps with some slack for notes that ring on", () => {
    const line = [0, 480, 960].map((start) => ({ ...notes[0], startTick: start, endTick: start + 500 })); // prettier-ignore
    expect(overlapCount(line, 60)).toBe(0);
    expect(overlapCount(line, 0)).toBe(2);
  });

  it("writes bars as runs", () => {
    expect(barList([4, 1, 5, 6, 9])).toBe("2, 5–7, 10");
  });
});
