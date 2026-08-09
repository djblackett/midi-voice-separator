import { describe, expect, it } from "vitest";
import {
  createAssignmentRule,
  describeRule,
  evaluateAssignmentRules,
  formatRuleCascadeSummary,
  isRuleComplete,
  moveRule,
  noteMatchesRule,
  type AssignmentRule,
} from "./assignmentRules";
import { buildBarGrid } from "./barGrid";
import type { MidiNote } from "./midiProject";

const PPQ = 480;
const BAR = PPQ * 4;
const bars = buildBarGrid({ ppq: PPQ, timeSignatures: [], durationTicks: BAR * 4 });

function makeNote(
  id: string,
  pitch: number,
  startTick: number,
  channel = 0,
  voiceId = "voice-1",
): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel,
    pitch,
    velocity: 80,
    startTick,
    endTick: startTick + PPQ,
    durationTicks: PPQ,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

function rule(
  overrides: Partial<AssignmentRule> & { id: string; voiceId: string },
): AssignmentRule {
  return { ...createAssignmentRule(overrides.id, overrides.voiceId), ...overrides };
}

const notes = [
  makeNote("low-ch0", 40, 0, 0),
  makeNote("high-ch0", 80, PPQ, 0),
  makeNote("low-ch2", 42, BAR, 2),
  makeNote("high-ch2", 82, BAR + PPQ, 2),
  makeNote("late", 60, BAR * 3, 0),
];

describe("isRuleComplete", () => {
  it("treats a rule with no condition as unmatchable", () => {
    // A bare rule matches everything, which as the first row would swallow
    // the whole file the moment it was created.
    expect(isRuleComplete(createAssignmentRule("r", "voice-1"))).toBe(false);
    expect(isRuleComplete(rule({ id: "r", voiceId: "voice-1", channel: 1 }))).toBe(true);
  });
});

describe("noteMatchesRule", () => {
  it("matches on channel", () => {
    const r = rule({ id: "r", voiceId: "voice-2", channel: 2 });
    expect(noteMatchesRule(notes[2], r, bars)).toBe(true);
    expect(noteMatchesRule(notes[0], r, bars)).toBe(false);
  });

  it("matches on inclusive pitch bounds", () => {
    const r = rule({ id: "r", voiceId: "voice-2", minPitch: 40, maxPitch: 42 });
    expect(noteMatchesRule(makeNote("a", 40, 0), r, bars)).toBe(true);
    expect(noteMatchesRule(makeNote("b", 42, 0), r, bars)).toBe(true);
    expect(noteMatchesRule(makeNote("c", 43, 0), r, bars)).toBe(false);
  });

  it("matches on a 1-based, inclusive bar range", () => {
    const r = rule({ id: "r", voiceId: "voice-2", startBar: 2, endBar: 2 });
    expect(noteMatchesRule(makeNote("in", 60, BAR), r, bars)).toBe(true);
    expect(noteMatchesRule(makeNote("before", 60, BAR - 1), r, bars)).toBe(false);
    expect(noteMatchesRule(makeNote("after", 60, BAR * 2), r, bars)).toBe(false);
  });

  it("combines conditions with AND", () => {
    const r = rule({ id: "r", voiceId: "voice-2", channel: 2, maxPitch: 50 });
    expect(noteMatchesRule(notes[2], r, bars)).toBe(true); // ch2, pitch 42
    expect(noteMatchesRule(notes[3], r, bars)).toBe(false); // ch2 but pitch 82
    expect(noteMatchesRule(notes[0], r, bars)).toBe(false); // pitch 40 but ch0
  });

  it("never matches while disabled", () => {
    const r = rule({ id: "r", voiceId: "voice-2", channel: 0, enabled: false });
    expect(noteMatchesRule(notes[0], r, bars)).toBe(false);
  });
});

describe("evaluateAssignmentRules", () => {
  it("gives each note to the first rule that matches it", () => {
    const result = evaluateAssignmentRules(
      notes,
      [
        rule({ id: "bass", voiceId: "voice-bass", maxPitch: 50 }),
        rule({ id: "lead", voiceId: "voice-lead", minPitch: 51 }),
      ],
      bars,
    );

    expect(result.assignments).toEqual({
      "low-ch0": "voice-bass",
      "low-ch2": "voice-bass",
      "high-ch0": "voice-lead",
      "high-ch2": "voice-lead",
      late: "voice-lead",
    });
    expect(result.matchCountByRuleId).toEqual({ bass: 2, lead: 3 });
  });

  it("makes order meaningful when two rules overlap", () => {
    const specific = rule({ id: "specific", voiceId: "voice-a", channel: 2, maxPitch: 50 });
    const broad = rule({ id: "broad", voiceId: "voice-b", maxPitch: 50 });

    expect(evaluateAssignmentRules(notes, [specific, broad], bars).assignments["low-ch2"]).toBe(
      "voice-a",
    );
    expect(evaluateAssignmentRules(notes, [broad, specific], bars).assignments["low-ch2"]).toBe(
      "voice-b",
    );
  });

  it("reports a rule whose every note was already claimed above it", () => {
    const broad = rule({ id: "broad", voiceId: "voice-b", maxPitch: 50 });
    const shadowed = rule({ id: "shadowed", voiceId: "voice-a", channel: 2, maxPitch: 50 });

    const result = evaluateAssignmentRules(notes, [broad, shadowed], bars);
    expect(result.matchCountByRuleId.shadowed).toBe(0);
    expect(result.shadowedRuleIds).toEqual(["shadowed"]);
  });

  it("does not call a rule shadowed when it simply describes nothing", () => {
    // Matching no note and being outranked need different fixes — rewrite
    // it versus move it up — so they must not report the same way.
    const empty = rule({ id: "empty", voiceId: "voice-a", channel: 9 });
    const result = evaluateAssignmentRules(notes, [empty], bars);

    expect(result.matchCountByRuleId.empty).toBe(0);
    expect(result.shadowedRuleIds).toEqual([]);
  });

  it("ignores disabled and incomplete rules entirely", () => {
    const result = evaluateAssignmentRules(
      notes,
      [
        rule({ id: "off", voiceId: "voice-a", maxPitch: 50, enabled: false }),
        createAssignmentRule("bare", "voice-b"),
      ],
      bars,
    );

    expect(result.assignments).toEqual({});
    expect(result.shadowedRuleIds).toEqual([]);
  });

  it("leaves unmatched notes to the heuristic", () => {
    const result = evaluateAssignmentRules(
      notes,
      [rule({ id: "r", voiceId: "voice-a", channel: 2 })],
      bars,
    );
    expect(Object.keys(result.assignments).sort()).toEqual(["high-ch2", "low-ch2"]);
  });

  it("handles no rules and no notes", () => {
    expect(evaluateAssignmentRules([], [], bars).assignments).toEqual({});
    expect(evaluateAssignmentRules(notes, [], bars).assignments).toEqual({});
  });
});

describe("moveRule", () => {
  const rules = [
    rule({ id: "a", voiceId: "v" }),
    rule({ id: "b", voiceId: "v" }),
    rule({ id: "c", voiceId: "v" }),
  ];

  it("swaps a rule with its neighbour", () => {
    expect(moveRule(rules, "b", -1).map((r) => r.id)).toEqual(["b", "a", "c"]);
    expect(moveRule(rules, "b", 1).map((r) => r.id)).toEqual(["a", "c", "b"]);
  });

  it("is a no-op at the ends and for an unknown id", () => {
    expect(moveRule(rules, "a", -1).map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(moveRule(rules, "c", 1).map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(moveRule(rules, "zzz", 1).map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
});

describe("describeRule", () => {
  it("reads as the sentence the rule means", () => {
    expect(describeRule(rule({ id: "r", voiceId: "v", channel: 1, maxPitch: 48 }))).toBe(
      "Channel 2 · ≤ C3",
    );
    expect(
      describeRule(
        rule({ id: "r", voiceId: "v", minPitch: 60, maxPitch: 72, startBar: 33, endBar: 64 }),
      ),
    ).toBe("C4–C5 · bars 33–64");
  });

  it("prompts when the rule says nothing yet", () => {
    expect(describeRule(createAssignmentRule("r", "v"))).toBe("Any note (add a condition)");
  });
});

describe("formatRuleCascadeSummary", () => {
  it("states the split between rules and the heuristic", () => {
    const result = evaluateAssignmentRules(
      notes,
      [rule({ id: "r", voiceId: "voice-a", channel: 2 })],
      bars,
    );
    expect(formatRuleCascadeSummary(result, notes.length)).toBe(
      "2 of 5 notes claimed by rules; the heuristic keeps the rest.",
    );
  });

  it("calls out shadowed rules", () => {
    const result = evaluateAssignmentRules(
      notes,
      [
        rule({ id: "broad", voiceId: "voice-b", maxPitch: 50 }),
        rule({ id: "shadowed", voiceId: "voice-a", channel: 2, maxPitch: 50 }),
      ],
      bars,
    );
    expect(formatRuleCascadeSummary(result, notes.length)).toContain("1 rule is shadowed");
  });

  it("says plainly when nothing matches", () => {
    expect(formatRuleCascadeSummary(evaluateAssignmentRules(notes, [], bars), 5)).toBe(
      "No notes match these rules.",
    );
  });
});
