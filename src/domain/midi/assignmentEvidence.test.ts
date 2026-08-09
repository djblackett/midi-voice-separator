import { describe, expect, it } from "vitest";
import {
  buildVoiceEvidence,
  explainAssignmentReason,
  formatVoiceEvidence,
  rankVoiceEvidence,
  type VoiceEvidence,
} from "./assignmentEvidence";
import type { MidiNote, MidiVoice } from "./midiProject";

const PPQ = 480;

function makeNote(
  id: string,
  voiceId: string,
  pitch: number,
  startTick: number,
  durationTicks = PPQ,
  channel = 0,
): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel,
    pitch,
    velocity: 80,
    startTick,
    endTick: startTick + durationTicks,
    durationTicks,
    assignmentConfidence: 1,
    assignmentReason: "CLOSEST_PITCH",
  };
}

function makeVoice(id: string): MidiVoice {
  return { id, label: id, noteCount: 0, lowestPitch: 0, highestPitch: 127 };
}

function evidenceFor(subject: MidiNote, notes: MidiNote[], voiceIds: string[]) {
  const byVoice = new Map(
    buildVoiceEvidence(subject, { notes, voices: voiceIds.map(makeVoice) }).map((entry) => [
      entry.voiceId,
      entry,
    ]),
  );
  return byVoice;
}

describe("buildVoiceEvidence", () => {
  it("measures pitch distance and gap from the voice's last earlier note", () => {
    const previous = makeNote("p", "voice-1", 60, 0);
    const subject = makeNote("s", "voice-1", 62, PPQ * 2);
    const evidence = evidenceFor(subject, [previous, subject], ["voice-1"]).get("voice-1")!;

    expect(evidence.pitchDistance).toBe(2);
    expect(evidence.gapTicks).toBe(PPQ); // ends at 480, subject starts at 960
    expect(evidence.channelMatches).toBe(true);
    expect(evidence.isCurrent).toBe(true);
  });

  it("ignores the subject itself and anything later", () => {
    const previous = makeNote("p", "voice-1", 60, 0);
    const later = makeNote("l", "voice-1", 90, PPQ * 8);
    const subject = makeNote("s", "voice-1", 62, PPQ * 2);
    const evidence = evidenceFor(subject, [previous, subject, later], ["voice-1"]).get("voice-1")!;

    expect(evidence.previousNoteId).toBe("p");
  });

  it("reports a negative gap and a hard overlap objection", () => {
    // A monophonic chiptune voice cannot play both, so this is not a cost.
    const held = makeNote("held", "voice-2", 55, 0, PPQ * 4);
    const subject = makeNote("s", "voice-1", 62, PPQ);
    const evidence = evidenceFor(subject, [held, subject], ["voice-1", "voice-2"]).get("voice-2")!;

    expect(evidence.gapTicks).toBe(-PPQ * 3);
    expect(evidence.wouldOverlap).toBe(true);
  });

  it("reports no evidence for a voice with nothing earlier", () => {
    const subject = makeNote("s", "voice-1", 62, 0);
    const evidence = evidenceFor(subject, [subject], ["voice-1", "voice-9"]).get("voice-9")!;

    expect(evidence.previousNoteId).toBeNull();
    expect(evidence.pitchDistance).toBeNull();
    expect(evidence.channelMatches).toBeNull();
    expect(evidence.wouldOverlap).toBe(false);
  });

  it("notices a channel mismatch", () => {
    const previous = makeNote("p", "voice-2", 60, 0, PPQ, 3);
    const subject = makeNote("s", "voice-1", 62, PPQ * 2, PPQ, 0);
    const evidence = evidenceFor(subject, [previous, subject], ["voice-1", "voice-2"]).get(
      "voice-2",
    )!;

    expect(evidence.channelMatches).toBe(false);
  });

  describe("register distance", () => {
    it("is zero inside the voice's established range", () => {
      const notes = [
        makeNote("a", "voice-2", 60, 0),
        makeNote("b", "voice-2", 67, PPQ),
        makeNote("s", "voice-1", 64, PPQ * 4),
      ];
      expect(
        evidenceFor(notes[2], notes, ["voice-1", "voice-2"]).get("voice-2")!.registerDistance,
      ).toBe(0);
    });

    it("measures how far above or below the range the note falls", () => {
      const notes = [
        makeNote("a", "voice-2", 60, 0),
        makeNote("b", "voice-2", 67, PPQ),
        makeNote("s", "voice-1", 72, PPQ * 4),
      ];
      expect(
        evidenceFor(notes[2], notes, ["voice-1", "voice-2"]).get("voice-2")!.registerDistance,
      ).toBe(5);

      const below = [...notes.slice(0, 2), makeNote("s", "voice-1", 55, PPQ * 4)];
      expect(
        evidenceFor(below[2], below, ["voice-1", "voice-2"]).get("voice-2")!.registerDistance,
      ).toBe(5);
    });

    it("stays zero until the voice has enough notes to have a register", () => {
      // Mirrors REGISTER_ESTABLISHED_NOTE_COUNT: one note is not a range.
      const notes = [makeNote("a", "voice-2", 60, 0), makeNote("s", "voice-1", 90, PPQ * 4)];
      expect(
        evidenceFor(notes[1], notes, ["voice-1", "voice-2"]).get("voice-2")!.registerDistance,
      ).toBe(0);
    });
  });

  describe("crossing count", () => {
    it("counts a sounding voice the move would leap over", () => {
      // voice-3 is holding pitch 65 while the subject (72) would join
      // voice-2, whose last pitch is 60 — the move crosses voice-3.
      const notes = [
        makeNote("low", "voice-2", 60, 0),
        makeNote("mid", "voice-3", 65, 0, PPQ * 8),
        makeNote("s", "voice-1", 72, PPQ * 2),
      ];
      const evidence = evidenceFor(notes[2], notes, ["voice-1", "voice-2", "voice-3"]);
      expect(evidence.get("voice-2")!.crossingCount).toBe(1);
    });

    it("does not count a voice outside the leap", () => {
      const notes = [
        makeNote("low", "voice-2", 60, 0),
        makeNote("high", "voice-3", 90, 0, PPQ * 8),
        makeNote("s", "voice-1", 64, PPQ * 2),
      ];
      expect(
        evidenceFor(notes[2], notes, ["voice-1", "voice-2", "voice-3"]).get("voice-2")!
          .crossingCount,
      ).toBe(0);
    });

    it("does not count a voice that has already stopped sounding", () => {
      const notes = [
        makeNote("low", "voice-2", 60, 0),
        makeNote("mid", "voice-3", 65, 0, PPQ / 2),
        makeNote("s", "voice-1", 72, PPQ * 2),
      ];
      expect(
        evidenceFor(notes[2], notes, ["voice-1", "voice-2", "voice-3"]).get("voice-2")!
          .crossingCount,
      ).toBe(0);
    });
  });
});

describe("rankVoiceEvidence", () => {
  function entry(overrides: Partial<VoiceEvidence>): VoiceEvidence {
    return {
      voiceId: "voice-x",
      isCurrent: false,
      previousNoteId: "p",
      pitchDistance: 5,
      gapTicks: 0,
      channelMatches: true,
      registerDistance: 0,
      crossingCount: 0,
      wouldOverlap: false,
      ...overrides,
    };
  }

  it("puts the current voice first whatever its evidence", () => {
    const ranked = rankVoiceEvidence([
      entry({ voiceId: "near", pitchDistance: 1 }),
      entry({ voiceId: "current", pitchDistance: 40, isCurrent: true }),
    ]);
    expect(ranked[0].voiceId).toBe("current");
  });

  it("sinks voices that cannot take the note at all", () => {
    const ranked = rankVoiceEvidence([
      entry({ voiceId: "overlapping", pitchDistance: 1, wouldOverlap: true }),
      entry({ voiceId: "playable", pitchDistance: 12 }),
    ]);
    expect(ranked.map((e) => e.voiceId)).toEqual(["playable", "overlapping"]);
  });

  it("orders playable alternatives by pitch, then gap", () => {
    const ranked = rankVoiceEvidence([
      entry({ voiceId: "far", pitchDistance: 9 }),
      entry({ voiceId: "close-late", pitchDistance: 2, gapTicks: 960 }),
      entry({ voiceId: "close-now", pitchDistance: 2, gapTicks: 0 }),
    ]);
    expect(ranked.map((e) => e.voiceId)).toEqual(["close-now", "close-late", "far"]);
  });

  it("sorts a voice with no earlier note last among playable ones", () => {
    const ranked = rankVoiceEvidence([
      entry({ voiceId: "empty", pitchDistance: null, gapTicks: null, previousNoteId: null }),
      entry({ voiceId: "known", pitchDistance: 24 }),
    ]);
    expect(ranked[0].voiceId).toBe("known");
  });
});

describe("formatVoiceEvidence", () => {
  const base: VoiceEvidence = {
    voiceId: "voice-2",
    isCurrent: false,
    previousNoteId: "p",
    pitchDistance: 2,
    gapTicks: 0,
    channelMatches: true,
    registerDistance: 0,
    crossingCount: 0,
    wouldOverlap: false,
  };

  it("reads as a musician's checklist", () => {
    expect(formatVoiceEvidence(base, PPQ)).toBe(
      "same channel · 2 semitones from its last note · no gap",
    );
  });

  it("names a mismatch, a wide leap, and a register miss", () => {
    expect(
      formatVoiceEvidence(
        { ...base, channelMatches: false, pitchDistance: 14, registerDistance: 3 },
        PPQ,
      ),
    ).toBe("different channel · 14 semitones from its last note · no gap · 3 outside its register");
  });

  it("reports a long gap in beats and a short one in ticks", () => {
    expect(formatVoiceEvidence({ ...base, gapTicks: 960 }, PPQ)).toContain("2.0-beat gap");
    expect(formatVoiceEvidence({ ...base, gapTicks: 120 }, PPQ)).toContain("120-tick gap");
  });

  it("says the voice is still sounding rather than quoting a negative gap", () => {
    expect(formatVoiceEvidence({ ...base, gapTicks: -240, wouldOverlap: true }, PPQ)).toContain(
      "still sounding here",
    );
  });

  it("counts crossings", () => {
    expect(formatVoiceEvidence({ ...base, crossingCount: 1 }, PPQ)).toContain(
      "would cross 1 sounding voice",
    );
    expect(formatVoiceEvidence({ ...base, crossingCount: 2 }, PPQ)).toContain(
      "would cross 2 sounding voices",
    );
  });

  it("says plainly when there is nothing to compare against", () => {
    expect(formatVoiceEvidence({ ...base, previousNoteId: null }, PPQ)).toBe(
      "nothing earlier in this voice",
    );
  });

  it("calls out a unison rather than reporting zero semitones", () => {
    expect(formatVoiceEvidence({ ...base, pitchDistance: 0 }, PPQ)).toContain(
      "same pitch as its last note",
    );
  });
});

describe("explainAssignmentReason", () => {
  it("glosses every reason code the backend emits", () => {
    expect(explainAssignmentReason("CHANNEL_CONTINUITY")).toContain("channel");
    expect(explainAssignmentReason("USER_LOCKED")).toContain("you assigned it");
    expect(explainAssignmentReason("VOICE_CAP_REACHED")).toContain("cap");
  });

  it("degrades to a neutral phrase for an unknown code", () => {
    expect(explainAssignmentReason("SOMETHING_NEW")).toBe(
      "was assigned by the separation heuristic",
    );
  });
});
