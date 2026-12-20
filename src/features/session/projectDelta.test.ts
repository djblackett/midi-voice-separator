import { describe, expect, it } from "vitest";
import type { MidiNote, MidiProject, MidiVoice } from "../../domain/midi/midiProject";
import { applyProjectDelta, deriveProject } from "./projectDelta";

function note(id: string, overrides: Partial<MidiNote> = {}): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 3,
    pitch: 60,
    velocity: 100,
    startTick: 0,
    endTick: 120,
    durationTicks: 120,
    assignmentConfidence: 0.8,
    assignmentReason: "CLOSEST_PITCH",
    ...overrides,
  };
}

function voice(id: string, label = id): MidiVoice {
  return { id, label, noteCount: 1, lowestPitch: 60, highestPitch: 72 };
}

function project(overrides: Partial<MidiProject> = {}): MidiProject {
  return {
    fileName: "song.mid",
    format: "parallel",
    ppq: 480,
    durationTicks: 960,
    trackCount: 2,
    voices: [voice("voice-1"), voice("voice-2")],
    notes: [note("n1"), note("n2", { pitch: 64, startTick: 240 })],
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    warnings: [],
    separationSummary: { meanConfidence: 0.8, lowConfidenceNoteCount: 0, voiceCount: 2 },
    strategySuggestion: { strategy: "BALANCED", reason: "fixture" },
    ...overrides,
  };
}

/** A project as a "Re-run separation" would return it: same notes, new grouping. */
function reassigned(base: MidiProject): MidiProject {
  return {
    ...base,
    notes: base.notes.map((entry, index) => ({
      ...entry,
      voiceId: `voice-${index + 7}`,
      assignmentConfidence: 0.25 + index * 0.1,
      assignmentReason: "CHANNEL_CONTINUITY",
    })),
    voices: [voice("voice-7", "Lead"), voice("voice-8", "Bass")],
    separationSummary: { meanConfidence: 0.3, lowConfidenceNoteCount: 1, voiceCount: 2 },
  };
}

function roundTrip(base: MidiProject, target: MidiProject): MidiProject {
  const delta = deriveProject(base, target, "project-0");
  expect(delta, "expected the target to be expressible as a delta").not.toBeNull();
  // Force the delta through JSON, since that is how it actually travels.
  const revived = applyProjectDelta(base, JSON.parse(JSON.stringify(delta!)));
  expect(revived).not.toBeNull();
  return revived!;
}

describe("deriveProject", () => {
  it("round-trips a re-run's project exactly", () => {
    const base = project();
    const target = reassigned(base);

    expect(roundTrip(base, target)).toEqual(target);
  });

  it("round-trips a project identical to its base", () => {
    const base = project();

    expect(roundTrip(base, project())).toEqual(base);
  });

  it("preserves per-note identity, pitch and timing from the base", () => {
    const base = project();
    const revived = roundTrip(base, reassigned(base));

    expect(revived.notes.map((entry) => entry.id)).toEqual(["n1", "n2"]);
    expect(revived.notes.map((entry) => entry.pitch)).toEqual([60, 64]);
    expect(revived.notes.map((entry) => entry.startTick)).toEqual([0, 240]);
  });

  it("dictionary-codes the repeated voice ids and reason codes", () => {
    const base = project({
      notes: Array.from({ length: 50 }, (_, index) => note(`n${index}`, { startTick: index * 60 })),
    });
    const target = {
      ...base,
      notes: base.notes.map((entry, index) => ({
        ...entry,
        voiceId: index % 2 === 0 ? "voice-1" : "voice-2",
      })),
    };

    const delta = deriveProject(base, target, "project-0")!;

    expect(delta.voiceIdTable).toEqual(["voice-1", "voice-2"]);
    expect(delta.reasonTable).toEqual(["CLOSEST_PITCH"]);
    expect(delta.voiceIds).toHaveLength(50);
    expect(delta.reasons.every((index) => index === 0)).toBe(true);
  });

  it("is substantially smaller than embedding the project", () => {
    const base = project({
      notes: Array.from({ length: 2000 }, (_, index) =>
        note(`long-note-id-${index}`, { startTick: index * 60 }),
      ),
    });
    const target = reassigned(base);

    const deltaSize = JSON.stringify(deriveProject(base, target, "project-0")).length;
    const fullSize = JSON.stringify(target).length;

    expect(deltaSize).toBeLessThan(fullSize / 5);
  });
});

describe("deriveProject refuses anything it cannot express losslessly", () => {
  it("refuses a different note count", () => {
    const base = project();
    const target = project({ notes: [note("n1")] });

    expect(deriveProject(base, target, "project-0")).toBeNull();
  });

  it("refuses reordered or renamed notes", () => {
    const base = project();
    const target = project({ notes: [base.notes[1], base.notes[0]] });

    expect(deriveProject(base, target, "project-0")).toBeNull();
  });

  it.each([
    ["pitch", { pitch: 61 }],
    ["velocity", { velocity: 99 }],
    ["startTick", { startTick: 30 }],
    ["endTick", { endTick: 130 }],
    ["durationTicks", { durationTicks: 90 }],
    ["channel", { channel: 9 }],
    ["sourceTrackIndex", { sourceTrackIndex: 1 }],
  ])("refuses a project whose notes differ in %s", (_field, override) => {
    const base = project();
    const target = project({ notes: [note("n1", override), base.notes[1]] });

    expect(deriveProject(base, target, "project-0")).toBeNull();
  });

  it.each([
    ["ppq", { ppq: 960 }],
    ["fileName", { fileName: "other.mid" }],
    ["format", { format: "single" }],
    ["durationTicks", { durationTicks: 1920 }],
    ["trackCount", { trackCount: 3 }],
    ["tempoChanges", { tempoChanges: [{ tick: 480, microsecondsPerQuarter: 400000 }] }],
    [
      "controlTracks",
      {
        controlTracks: [
          { sourceTrackIndex: 0, name: "Controllers", events: [[0, 176, 64, 127] as const] },
        ],
      },
    ],
    ["timeSignatures", { timeSignatures: [{ tick: 0, numerator: 3, denominator: 4 }] }],
    ["warnings", { warnings: [{ code: "X", message: "m", trackIndex: null, tick: null }] }],
  ])("refuses a project whose %s differs", (_field, override) => {
    expect(deriveProject(project(), project(override), "project-0")).toBeNull();
  });
});

describe("applyProjectDelta rejects an inconsistent delta", () => {
  const base = project();
  const valid = () =>
    JSON.parse(JSON.stringify(deriveProject(base, reassigned(base), "project-0")));

  it("rejects columns that do not match the base note count", () => {
    const delta = valid();
    delta.voiceIds = [0];

    expect(applyProjectDelta(base, delta)).toBeNull();
  });

  it("rejects a confidence column of the wrong length", () => {
    const delta = valid();
    delta.confidences = [0.5];

    expect(applyProjectDelta(base, delta)).toBeNull();
  });

  it("rejects an index pointing outside its table", () => {
    const delta = valid();
    delta.voiceIds = [0, 99];

    expect(applyProjectDelta(base, delta)).toBeNull();
  });

  it("rejects an unknown assignment reason rather than passing it through", () => {
    const delta = valid();
    delta.reasonTable = ["NOT_A_REAL_REASON"];

    expect(applyProjectDelta(base, delta)).toBeNull();
  });

  it("rejects a non-finite confidence", () => {
    const delta = valid();
    delta.confidences = [0.5, null];

    expect(applyProjectDelta(base, delta)).toBeNull();
  });

  it("rejects an empty voice id", () => {
    const delta = valid();
    delta.voiceIdTable = ["", "voice-8"];

    expect(applyProjectDelta(base, delta)).toBeNull();
  });
});
