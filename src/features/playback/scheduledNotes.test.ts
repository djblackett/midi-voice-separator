import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { buildTempoMap } from "../../domain/midi/tempoMap";
import {
  AUDITION_SECONDS,
  buildAuditionNotes,
  buildScheduledNotes,
  filterNotesForPlaybackScope,
  FULL_VOICE_MIX,
  isVoiceAudible,
  resolveLoopedStartTick,
  toLoopRegion,
  voiceLevel,
  waveformForVoice,
  type VoiceMix,
} from "./scheduledNotes";

function note(overrides: Partial<MidiNote> = {}): MidiNote {
  return {
    id: "a",
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 100,
    startTick: 0,
    endTick: 480,
    durationTicks: 480,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
    ...overrides,
  };
}

function mix(overrides: Partial<VoiceMix> = {}): VoiceMix {
  return { ...FULL_VOICE_MIX, ...overrides };
}

const tempoMap = buildTempoMap([], 480); // 120 BPM: 480 ticks = 0.5s

describe("waveformForVoice", () => {
  it("cycles waveforms by the same voice index color-picking uses", () => {
    expect(waveformForVoice("voice-1")).toBe("square");
    expect(waveformForVoice("voice-2")).toBe("triangle");
    expect(waveformForVoice("voice-3")).toBe("sawtooth");
  });

  it("wraps around for voice ids beyond the waveform count", () => {
    expect(waveformForVoice("voice-4")).toBe("square");
  });
});

describe("buildScheduledNotes", () => {
  it("schedules a note starting at tick 0 with seconds relative to startTick 0", () => {
    const scheduled = buildScheduledNotes([note()], tempoMap, { startTick: 0 });

    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].startSeconds).toBeCloseTo(0, 5);
    expect(scheduled[0].endSeconds).toBeCloseTo(0.5, 5);
    expect(scheduled[0].frequency).toBeCloseTo(261.63, 1);
    expect(scheduled[0].pitch).toBe(60);
  });

  it("derives the waveform from a voice's presentation key when given", () => {
    // voice-5 alone sounds as triangle; mapped to A's voice-1 it sounds as square.
    const mapped = buildScheduledNotes([note({ voiceId: "voice-5" })], tempoMap, {
      startTick: 0,
      presentationKeyByVoiceId: new Map([["voice-5", "voice-1"]]),
    });
    expect(mapped[0].waveform).toBe(waveformForVoice("voice-1"));

    const unmapped = buildScheduledNotes([note({ voiceId: "voice-5" })], tempoMap, {
      startTick: 0,
    });
    expect(unmapped[0].waveform).toBe(waveformForVoice("voice-5"));
  });

  it("audition blips also honor the presentation key", () => {
    const blips = buildAuditionNotes(
      [note({ voiceId: "voice-5" })],
      new Map([["voice-5", "voice-1"]]),
    );
    expect(blips[0].waveform).toBe(waveformForVoice("voice-1"));
  });

  it("excludes a note that ends at or before the resume point", () => {
    const scheduled = buildScheduledNotes([note({ startTick: 0, endTick: 480 })], tempoMap, {
      startTick: 480,
    });

    expect(scheduled).toHaveLength(0);
  });

  it("truncates a note already in progress at the resume point instead of skipping it", () => {
    const scheduled = buildScheduledNotes([note({ startTick: 0, endTick: 960 })], tempoMap, {
      startTick: 480,
    });

    expect(scheduled).toHaveLength(1);
    // Starts immediately (offset 0 from the resume point), not at its
    // original tick, and ends 0.5s later (ticks 480-960 remaining).
    expect(scheduled[0].startSeconds).toBeCloseTo(0, 5);
    expect(scheduled[0].endSeconds).toBeCloseTo(0.5, 5);
  });

  it("offsets a note starting after the resume point relative to that point", () => {
    const scheduled = buildScheduledNotes([note({ startTick: 960, endTick: 1440 })], tempoMap, {
      startTick: 480,
    });

    expect(scheduled[0].startSeconds).toBeCloseTo(0.5, 5);
    expect(scheduled[0].endSeconds).toBeCloseTo(1, 5);
  });

  it("only schedules the soloed voice when one is set", () => {
    const notes = [note({ id: "a", voiceId: "voice-1" }), note({ id: "b", voiceId: "voice-2" })];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      mix: mix({ soloVoiceId: "voice-2" }),
    });

    expect(scheduled.map((scheduledNote) => scheduledNote.id)).toEqual(["b"]);
  });

  it("schedules every voice when no solo is set", () => {
    const notes = [note({ id: "a", voiceId: "voice-1" }), note({ id: "b", voiceId: "voice-2" })];

    const scheduled = buildScheduledNotes(notes, tempoMap, { startTick: 0 });

    expect(scheduled.map((scheduledNote) => scheduledNote.id).sort()).toEqual(["a", "b"]);
  });

  it("assigns a waveform per note matching its voice", () => {
    const scheduled = buildScheduledNotes([note({ voiceId: "voice-2" })], tempoMap, {
      startTick: 0,
    });

    expect(scheduled[0].waveform).toBe("triangle");
  });
  it("scopes playback to selected notes", () => {
    const notes = [note({ id: "a" }), note({ id: "b", startTick: 480, endTick: 960 })];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      scope: { type: "selected", noteIds: new Set(["b"]) },
    });

    expect(scheduled.map((scheduledNote) => scheduledNote.id)).toEqual(["b"]);
  });

  it("scopes playback to the current voice before applying solo", () => {
    const notes = [
      note({ id: "a", voiceId: "voice-1" }),
      note({ id: "b", voiceId: "voice-2" }),
      note({ id: "c", voiceId: "voice-2" }),
    ];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      scope: { type: "voice", voiceId: "voice-2" },
    });

    expect(scheduled.map((scheduledNote) => scheduledNote.id)).toEqual(["b", "c"]);
  });

  it("scopes playback to changed notes", () => {
    const notes = [note({ id: "a" }), note({ id: "b" })];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      scope: { type: "changed", noteIds: new Set(["a"]) },
    });

    expect(scheduled.map((scheduledNote) => scheduledNote.id)).toEqual(["a"]);
  });

  it("scopes playback around the current flagged note window", () => {
    const notes = [
      note({ id: "before", startTick: 0, endTick: 120 }),
      note({ id: "anchor", startTick: 480, endTick: 600 }),
      note({ id: "near", startTick: 700, endTick: 820 }),
      note({ id: "after", startTick: 1200, endTick: 1320 }),
    ];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      scope: { type: "around-note", noteId: "anchor", beforeTicks: 120, afterTicks: 240 },
    });

    expect(scheduled.map((scheduledNote) => scheduledNote.id)).toEqual(["anchor", "near"]);
  });

  it("reports when solo removes every note from the selected scope", () => {
    const notes = [note({ id: "a", voiceId: "voice-1" })];

    const result = filterNotesForPlaybackScope(notes, 0, mix({ soloVoiceId: "voice-2" }), {
      type: "selected",
      noteIds: new Set(["a"]),
    });

    expect(result.notes).toHaveLength(0);
    expect(result.scopeMatchedCount).toBe(1);
    expect(result.emptyReason).toBe("No notes in scope for soloed voice.");
  });

  it("reports when the selected scope itself has no active notes", () => {
    const result = filterNotesForPlaybackScope([note({ id: "a" })], 0, FULL_VOICE_MIX, {
      type: "selected",
      noteIds: new Set(["missing"]),
    });

    expect(result.emptyReason).toBe("No notes in playback scope.");
  });
});

describe("the voice mix", () => {
  it("mutes a voice, leaving the others audible", () => {
    const notes = [note({ id: "a", voiceId: "voice-1" }), note({ id: "b", voiceId: "voice-2" })];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      mix: mix({ mutedVoiceIds: new Set(["voice-1"]) }),
    });

    expect(scheduled.map((scheduledNote) => scheduledNote.id)).toEqual(["b"]);
  });

  it("lets solo override mute, so soloing a muted voice hears it", () => {
    // Otherwise "solo this one" would produce silence whenever the voice you
    // reached for happened to already be muted.
    const notes = [note({ id: "a", voiceId: "voice-1" }), note({ id: "b", voiceId: "voice-2" })];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      mix: mix({ soloVoiceId: "voice-1", mutedVoiceIds: new Set(["voice-1", "voice-2"]) }),
    });

    expect(scheduled.map((scheduledNote) => scheduledNote.id)).toEqual(["a"]);
  });

  it("scales a note's gain by its voice level, defaulting to unity", () => {
    const notes = [note({ id: "a", voiceId: "voice-1" }), note({ id: "b", voiceId: "voice-2" })];

    const scheduled = buildScheduledNotes(notes, tempoMap, {
      startTick: 0,
      mix: mix({ levelByVoiceId: new Map([["voice-1", 0.25]]) }),
    });

    const [quiet, unity] = scheduled;
    expect(quiet.gain).toBeCloseTo(unity.gain * 0.25, 6);
  });

  it("keeps a zero-level voice scheduled but silent, not filtered out", () => {
    // Level 0 is a fader at the bottom, not a mute: it must not trip the
    // "nothing to play" reporting.
    const result = filterNotesForPlaybackScope(
      [note({ id: "a", voiceId: "voice-1" })],
      0,
      mix({ levelByVoiceId: new Map([["voice-1", 0]]) }),
    );

    expect(result.notes).toHaveLength(1);
    expect(result.emptyReason).toBeNull();
    expect(
      buildScheduledNotes([note({ voiceId: "voice-1" })], tempoMap, {
        startTick: 0,
        mix: mix({ levelByVoiceId: new Map([["voice-1", 0]]) }),
      })[0].gain,
    ).toBe(0);
  });

  it("clamps a level to 0..1 and ignores a missing or broken entry", () => {
    expect(voiceLevel(mix({ levelByVoiceId: new Map([["v", 5]]) }), "v")).toBe(1);
    expect(voiceLevel(mix({ levelByVoiceId: new Map([["v", -2]]) }), "v")).toBe(0);
    expect(voiceLevel(mix({ levelByVoiceId: new Map([["v", Number.NaN]]) }), "v")).toBe(1);
    expect(voiceLevel(FULL_VOICE_MIX, "v")).toBe(1);
  });

  it("reports muting-everything separately from soloing nothing", () => {
    const notes = [note({ id: "a", voiceId: "voice-1" })];

    expect(
      filterNotesForPlaybackScope(notes, 0, mix({ mutedVoiceIds: new Set(["voice-1"]) }))
        .emptyReason,
    ).toBe("Every voice in scope is muted.");
    expect(filterNotesForPlaybackScope(notes, 0, mix({ soloVoiceId: "voice-9" })).emptyReason).toBe(
      "No notes in scope for soloed voice.",
    );
  });

  it("answers audibility for solo and mute together", () => {
    expect(isVoiceAudible(FULL_VOICE_MIX, "voice-1")).toBe(true);
    expect(isVoiceAudible(mix({ mutedVoiceIds: new Set(["voice-1"]) }), "voice-1")).toBe(false);
    expect(isVoiceAudible(mix({ soloVoiceId: "voice-2" }), "voice-1")).toBe(false);
    expect(isVoiceAudible(mix({ soloVoiceId: "voice-1" }), "voice-1")).toBe(true);
  });
});

describe("loop regions", () => {
  it("normalizes a drag in either direction into the same region", () => {
    expect(toLoopRegion(960, 480)).toEqual({ startTick: 480, endTick: 960 });
    expect(toLoopRegion(480, 960)).toEqual({ startTick: 480, endTick: 960 });
  });

  it("rejects a drag too short to be a region, and clamps below zero", () => {
    expect(toLoopRegion(480, 480)).toBeNull();
    expect(toLoopRegion(480, 500, 240)).toBeNull();
    expect(toLoopRegion(-200, 480)).toEqual({ startTick: 0, endTick: 480 });
  });

  it("pulls a start outside the loop back to the loop start", () => {
    const loop = { startTick: 480, endTick: 960 };
    expect(resolveLoopedStartTick(0, loop)).toBe(480);
    expect(resolveLoopedStartTick(1200, loop)).toBe(480);
    // The loop end is exclusive, so landing exactly on it wraps.
    expect(resolveLoopedStartTick(960, loop)).toBe(480);
    // Inside the loop, the requested tick is honored.
    expect(resolveLoopedStartTick(700, loop)).toBe(700);
    expect(resolveLoopedStartTick(700, null)).toBe(700);
  });
});

describe("loop scheduling", () => {
  it("cuts a note that would ring past the loop end", () => {
    const scheduled = buildScheduledNotes([note({ startTick: 0, endTick: 960 })], tempoMap, {
      startTick: 0,
      endTick: 480,
    });

    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].endSeconds).toBeCloseTo(0.5, 5); // truncated at tick 480
  });

  it("drops a note that starts at or after the loop end", () => {
    const scheduled = buildScheduledNotes([note({ startTick: 480, endTick: 960 })], tempoMap, {
      startTick: 0,
      endTick: 480,
    });

    expect(scheduled).toHaveLength(0);
  });

  it("keeps a note wholly inside the loop untouched", () => {
    const scheduled = buildScheduledNotes([note({ startTick: 120, endTick: 360 })], tempoMap, {
      startTick: 0,
      endTick: 480,
    });

    expect(scheduled[0].startSeconds).toBeCloseTo(0.125, 5);
    expect(scheduled[0].endSeconds).toBeCloseTo(0.375, 5);
  });
});

describe("buildAuditionNotes", () => {
  it("builds short, quiet, immediate blips keeping each note's voice waveform", () => {
    const blips = buildAuditionNotes([
      note({ id: "a", voiceId: "voice-1", pitch: 60 }),
      note({ id: "b", voiceId: "voice-2", pitch: 64 }),
    ]);

    expect(blips).toHaveLength(2);
    expect(blips[0].id).toBe("audition-a");
    expect(blips[0].startSeconds).toBe(0);
    expect(blips[0].endSeconds).toBe(AUDITION_SECONDS);
    expect(blips[0].frequency).toBeCloseTo(261.63, 1);
    expect(blips[0].waveform).toBe("square");
    expect(blips[1].waveform).toBe("triangle");
  });

  it("plays quieter than real playback", () => {
    const [blip] = buildAuditionNotes([note()]);
    const [scheduled] = buildScheduledNotes([note()], tempoMap, { startTick: 0 });

    expect(blip.gain).toBeLessThan(scheduled.gain);
  });

  it("caps a dense chord instead of blasting every note", () => {
    const chord = Array.from({ length: 10 }, (_, index) =>
      note({ id: `n${index}`, pitch: 60 + index }),
    );

    expect(buildAuditionNotes(chord)).toHaveLength(6);
  });
});
