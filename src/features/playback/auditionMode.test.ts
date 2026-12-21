import { describe, expect, it } from "vitest";
import type { MidiNote, TempoChange } from "../../domain/midi/midiProject";
import { buildTempoMap } from "../../domain/midi/tempoMap";
import {
  applyAudition,
  isNoteAudible,
  NORMAL_AUDITION,
  silentAuditionReason,
  type AuditionState,
} from "./auditionMode";
import {
  buildScheduledNotes,
  filterNotesForPlaybackScope,
  FULL_VOICE_MIX,
  type VoiceMix,
} from "./scheduledNotes";

function note(id: string, pitch: number, startTick: number, endTick: number, voiceId = "voice-1") {
  return {
    id,
    pitch,
    startTick,
    endTick,
    durationTicks: endTick - startTick,
    velocity: 80 + (pitch % 20),
    channel: 0,
    voiceId,
  } as MidiNote;
}

// A deterministic scene: a sustained bass chord, a short ornament line and one
// intentionally odd note. Hand-written expectations below do not call the code
// under test to compute what "should" sound.
const NOTES = [
  note("bass-low", 36, 0, 1920, "bass"),
  note("bass-fifth", 43, 0, 1920, "bass"),
  note("mid-third", 64, 0, 1920, "mid"),
  note("orn-1", 76, 0, 240, "melody"),
  note("orn-2", 79, 480, 720, "melody"),
  note("orn-3", 76, 960, 1200, "melody"),
  note("odd", 61, 480, 1440, "mid"), // clashes with the third
  note("late", 72, 2400, 2640, "melody"),
];
const ALL = NOTES.map((n) => n.id);
const state = (mode: AuditionState["mode"], ...ids: string[]): AuditionState => ({
  mode,
  noteIds: new Set(ids),
});
const ids = (notes: readonly { id: string }[]) => notes.map((n) => n.id);

describe("audition filtering", () => {
  it("normal leaves N untouched, whatever the selection", () => {
    expect(ids(applyAudition(NOTES, state("normal", "odd")))).toEqual(ALL);
    expect(applyAudition(NOTES, NORMAL_AUDITION)).toBe(NOTES);
  });

  it("selected only plays N ∩ S and keeps the original order", () => {
    expect(ids(applyAudition(NOTES, state("selected", "odd", "bass-low")))).toEqual([
      "bass-low",
      "odd",
    ]);
  });

  it("exclude selected plays N − S", () => {
    expect(ids(applyAudition(NOTES, state("exclude", "odd", "bass-low", "late")))).toEqual([
      "bass-fifth",
      "mid-third",
      "orn-1",
      "orn-2",
      "orn-3",
    ]);
  });

  it("the two selection modes are exact complements of N", () => {
    for (const selection of [[], ["odd"], ["bass-low", "orn-2", "late"], ALL]) {
      const kept = new Set(ids(applyAudition(NOTES, state("selected", ...selection))));
      const dropped = new Set(ids(applyAudition(NOTES, state("exclude", ...selection))));
      for (const id of ALL) {
        expect(kept.has(id) !== dropped.has(id), `${id} for ${selection.join(",")}`).toBe(true);
      }
    }
  });

  it("empty selection: selected only is silent, exclude selected is everything", () => {
    expect(applyAudition(NOTES, state("selected"))).toEqual([]);
    expect(ids(applyAudition(NOTES, state("exclude")))).toEqual(ALL);
  });

  it("complete selection: selected only is everything, exclude selected is silent", () => {
    expect(ids(applyAudition(NOTES, state("selected", ...ALL)))).toEqual(ALL);
    expect(applyAudition(NOTES, state("exclude", ...ALL))).toEqual([]);
  });

  it("ignores selected ids that are not in N", () => {
    expect(ids(applyAudition(NOTES, state("selected", "ghost", "odd")))).toEqual(["odd"]);
    expect(ids(applyAudition(NOTES, state("exclude", "ghost")))).toEqual(ALL);
    expect(isNoteAudible(state("selected", "ghost"), "odd")).toBe(false);
  });
});

describe("audition over scope, mute and solo", () => {
  const muted = (...voices: string[]): VoiceMix => ({
    ...FULL_VOICE_MIX,
    mutedVoiceIds: new Set(voices),
  });
  const normal = (mix: VoiceMix, from = 0) => filterNotesForPlaybackScope(NOTES, from, mix).notes;

  it("selected only never plays a muted voice's notes, even when they are selected", () => {
    const n = normal(muted("bass"));
    expect(ids(applyAudition(n, state("selected", "bass-low", "odd")))).toEqual(["odd"]);
  });

  it("exclude selected removes from what mute left, never resurrecting muted notes", () => {
    const n = normal(muted("bass"));
    expect(ids(applyAudition(n, state("exclude", "odd")))).toEqual([
      "mid-third",
      "orn-1",
      "orn-2",
      "orn-3",
      "late",
    ]);
  });

  it("solo narrows N first: selected only is the soloed voice's selected notes", () => {
    const solo: VoiceMix = { ...FULL_VOICE_MIX, soloVoiceId: "melody" };
    const n = normal(solo);
    expect(ids(applyAudition(n, state("selected", "orn-2", "bass-low")))).toEqual(["orn-2"]);
    expect(ids(applyAudition(n, state("exclude", "orn-2")))).toEqual(["orn-1", "orn-3", "late"]);
  });

  it("only notes still to play count: a selection wholly in the past is silent from here", () => {
    const n = normal(FULL_VOICE_MIX, 1500); // bass/third/odd still sound; late is ahead
    expect(ids(applyAudition(n, state("selected", "orn-1", "orn-2")))).toEqual([]);
  });

  it("scheduled events keep onset, duration, pitch, velocity-derived gain and tempo mapping", () => {
    const tempoMap = buildTempoMap(
      [
        { tick: 0, microsecondsPerQuarter: 500_000 },
        { tick: 960, microsecondsPerQuarter: 250_000 },
      ] satisfies TempoChange[],
      480,
    );
    const everything = buildScheduledNotes(NOTES, tempoMap, { startTick: 0 });
    const heard = applyAudition(everything, state("selected", "orn-3", "late"));
    const reference = everything.filter((e) => e.id === "orn-3" || e.id === "late");
    // The audible events are the very events a normal run would schedule for those
    // notes: nothing is re-timed, shortened or concatenated.
    expect(heard).toEqual(reference);
    const ornThree = heard.find((e) => e.id === "orn-3")!;
    expect(ornThree.startSeconds).toBeCloseTo(1.0, 6); // tick 960 at 120 BPM
    expect(ornThree.endSeconds).toBeCloseTo(1.0 + 240 / 480 / 4, 6); // 240 ticks at 240 BPM
    const late = heard.find((e) => e.id === "late")!;
    expect(late.startSeconds).toBeGreaterThan(ornThree.endSeconds);
  });
});

describe("silent audition reasons", () => {
  it("is null whenever something would sound or the mode is normal", () => {
    expect(silentAuditionReason(NORMAL_AUDITION, 0, 0)).toBeNull();
    expect(silentAuditionReason(state("selected", "a"), 5, 1)).toBeNull();
  });
  it("asks for a selection rather than silently playing everything", () => {
    expect(silentAuditionReason(state("selected"), 0, 0)).toBe("Select some notes to hear them");
  });
  it("tells a selection outside Listen to apart from one behind the playhead", () => {
    expect(silentAuditionReason(state("selected", "a"), 0, 0)).toMatch(/not part of/);
    expect(silentAuditionReason(state("selected", "a"), 5, 0)).toMatch(/from here/);
  });
  it("explains an exclusion that leaves nothing, anywhere or from here", () => {
    expect(silentAuditionReason(state("exclude", "a"), 0, 0)).toMatch(/Everything left/);
    expect(silentAuditionReason(state("exclude", "a"), 3, 0)).toMatch(/from here on/);
  });
});
