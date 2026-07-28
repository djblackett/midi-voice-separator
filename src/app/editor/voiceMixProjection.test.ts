import { describe, expect, it } from "vitest";
import type { VoiceCorrespondence } from "../../domain/midi/voiceCorrespondence";
import {
  correspondingVoiceIds,
  projectVoiceMixAcrossSides,
  type AuthoredVoiceMix,
} from "./voiceMixProjection";

function correspondence(overrides: Partial<VoiceCorrespondence> = {}): VoiceCorrespondence {
  return {
    matched: [],
    unmatchedA: [],
    unmatchedB: [],
    ambiguous: [],
    splits: [],
    merges: [],
    matcherVersion: 1,
    ...overrides,
  };
}

function authored(overrides: Partial<AuthoredVoiceMix> = {}): AuthoredVoiceMix {
  return { mutedVoiceIds: new Set(), levelByVoiceId: new Map(), ...overrides };
}

const oneToOne = correspondence({
  matched: [
    { aVoiceId: "a1", bVoiceId: "b1", overlap: 10 },
    { aVoiceId: "a2", bVoiceId: "b2", overlap: 10 },
  ],
});

describe("correspondingVoiceIds", () => {
  it("is identity when the monitored side is the authoring side", () => {
    expect(correspondingVoiceIds("a1", "A", "A", null)).toEqual(["a1"]);
  });

  it("follows a matched pair in both directions", () => {
    expect(correspondingVoiceIds("a1", "A", "B", oneToOne)).toEqual(["b1"]);
    expect(correspondingVoiceIds("b2", "B", "A", oneToOne)).toEqual(["a2"]);
  });

  it("returns nothing for a voice with no counterpart", () => {
    expect(correspondingVoiceIds("a9", "A", "B", oneToOne)).toEqual([]);
    expect(correspondingVoiceIds("a1", "A", "B", null)).toEqual([]);
  });

  it("follows a split to every voice it became, and back", () => {
    const split = correspondence({ splits: [{ aVoiceId: "a1", bVoiceIds: ["b1", "b5"] }] });
    expect([...correspondingVoiceIds("a1", "A", "B", split)].sort()).toEqual(["b1", "b5"]);
    expect(correspondingVoiceIds("b5", "B", "A", split)).toEqual(["a1"]);
  });

  it("follows a merge to the voice it became, and back", () => {
    const merge = correspondence({ merges: [{ bVoiceId: "b1", aVoiceIds: ["a1", "a2"] }] });
    expect(correspondingVoiceIds("a2", "A", "B", merge)).toEqual(["b1"]);
    expect([...correspondingVoiceIds("b1", "B", "A", merge)].sort()).toEqual(["a1", "a2"]);
  });
});

describe("projectVoiceMixAcrossSides", () => {
  it("passes the mix through untouched when monitoring the authoring side", () => {
    const mix = authored({
      mutedVoiceIds: new Set(["a1"]),
      levelByVoiceId: new Map([["a2", 0.3]]),
    });

    const projected = projectVoiceMixAcrossSides(mix, "A", "A", null);

    expect(projected.mutedVoiceIds).toEqual(new Set(["a1"]));
    expect(projected.levelByVoiceId).toEqual(new Map([["a2", 0.3]]));
    expect(projected.unmappedVoiceIds).toEqual([]);
  });

  it("carries a mute and a level onto their matched counterparts", () => {
    const mix = authored({
      mutedVoiceIds: new Set(["a1"]),
      levelByVoiceId: new Map([["a2", 0.3]]),
    });

    const projected = projectVoiceMixAcrossSides(mix, "A", "B", oneToOne, ["a1", "a2"]);

    expect(projected.mutedVoiceIds).toEqual(new Set(["b1"]));
    expect(projected.levelByVoiceId).toEqual(new Map([["b2", 0.3]]));
    expect(projected.unmappedVoiceIds).toEqual([]);
  });

  it("reports a mute that has no counterpart instead of dropping it silently", () => {
    // This is the case that made the two sides sound different with no
    // explanation: B forked from an older snapshot has voices A never had.
    const mix = authored({ mutedVoiceIds: new Set(["a9"]) });

    const projected = projectVoiceMixAcrossSides(mix, "A", "B", oneToOne, ["a1", "a2", "a9"]);

    expect(projected.mutedVoiceIds.size).toBe(0);
    expect(projected.unmappedVoiceIds).toEqual(["a9"]);
  });

  it("mutes every voice a split became", () => {
    const split = correspondence({ splits: [{ aVoiceId: "a1", bVoiceIds: ["b1", "b5"] }] });
    const mix = authored({ mutedVoiceIds: new Set(["a1"]) });

    const projected = projectVoiceMixAcrossSides(mix, "A", "B", split, ["a1"]);

    expect(projected.mutedVoiceIds).toEqual(new Set(["b1", "b5"]));
    expect(projected.unmappedVoiceIds).toEqual([]);
  });

  it("refuses to mute a merged voice when only one contributor is muted", () => {
    // b1 carries both a1 and a2. Muting only a1 must not silence a2's notes.
    const merge = correspondence({ merges: [{ bVoiceId: "b1", aVoiceIds: ["a1", "a2"] }] });
    const mix = authored({ mutedVoiceIds: new Set(["a1"]) });

    const projected = projectVoiceMixAcrossSides(mix, "A", "B", merge, ["a1", "a2"]);

    expect(projected.mutedVoiceIds.size).toBe(0);
    expect(projected.unmappedVoiceIds).toEqual(["a1"]);
  });

  it("mutes a merged voice once every contributor is muted", () => {
    const merge = correspondence({ merges: [{ bVoiceId: "b1", aVoiceIds: ["a1", "a2"] }] });
    const mix = authored({ mutedVoiceIds: new Set(["a1", "a2"]) });

    const projected = projectVoiceMixAcrossSides(mix, "A", "B", merge, ["a1", "a2"]);

    expect(projected.mutedVoiceIds).toEqual(new Set(["b1"]));
    expect(projected.unmappedVoiceIds).toEqual([]);
  });

  it("refuses a merged level when the contributors disagree", () => {
    const merge = correspondence({ merges: [{ bVoiceId: "b1", aVoiceIds: ["a1", "a2"] }] });
    const mix = authored({ levelByVoiceId: new Map([["a1", 0.2]]) });

    // a2 is implicitly at unity, so b1 has no single correct level.
    const projected = projectVoiceMixAcrossSides(mix, "A", "B", merge, ["a1", "a2"]);

    expect(projected.levelByVoiceId.size).toBe(0);
    expect(projected.unmappedVoiceIds).toEqual(["a1"]);
  });

  it("carries a merged level when every contributor agrees", () => {
    const merge = correspondence({ merges: [{ bVoiceId: "b1", aVoiceIds: ["a1", "a2"] }] });
    const mix = authored({
      levelByVoiceId: new Map([
        ["a1", 0.2],
        ["a2", 0.2],
      ]),
    });

    const projected = projectVoiceMixAcrossSides(mix, "A", "B", merge, ["a1", "a2"]);

    expect(projected.levelByVoiceId).toEqual(new Map([["b1", 0.2]]));
  });
});
