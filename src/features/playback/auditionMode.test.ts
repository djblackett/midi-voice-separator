import { describe, expect, it } from "vitest";
import type { MidiNote, TempoChange } from "../../domain/midi/midiProject";
import { buildTempoMap } from "../../domain/midi/tempoMap";
import {
  applyAudition,
  isNoteAudible,
  NORMAL_AUDITION,
  audibleAheadCount,
  silentAuditionReason,
  type AuditionState,
} from "./auditionMode";
import { buildScheduledNotes, filterNotesForPlaybackScope, FULL_VOICE_MIX } from "./scheduledNotes";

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
const withMix = (audition: AuditionState, ...eligible: string[]): AuditionState => ({
  ...audition,
  eligibleIds: new Set(eligible),
});
const ids = (notes: readonly { id: string }[]) => notes.map((n) => n.id);

describe("audition filtering", () => {
  it("normal leaves N untouched, whatever the selection", () => {
    expect(ids(applyAudition(NOTES, state("normal", "odd")))).toEqual(ALL);
    expect(applyAudition(NOTES, NORMAL_AUDITION)).toBe(NOTES);
  });

  it("mix respects assigned silence and rechecks ownership without doubling a selected track", () => {
    const audition = withMix(
      state("mix", "bass-low", "bass-fifth", "odd"),
      "bass-low",
      "mid-third",
      "late",
    );
    expect(
      ids(applyAudition(NOTES, { ...audition, unassignedIds: new Set(["odd", "late"]) })),
    ).toEqual(["bass-low", "mid-third", "odd"]);
    expect(ids(applyAudition(NOTES, { ...audition, unassignedIds: new Set(["late"]) }))).toEqual([
      "bass-low",
      "mid-third",
    ]);
  });
  it("selected only plays S and keeps the original order", () => {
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

  it("ignores selected ids that are not scheduled", () => {
    expect(ids(applyAudition(NOTES, state("selected", "ghost", "odd")))).toEqual(["odd"]);
    expect(ids(applyAudition(NOTES, state("exclude", "ghost")))).toEqual(ALL);
    expect(isNoteAudible(state("selected", "ghost"), "odd")).toBe(false);
  });
});

describe("audition over the current mix (mute, solo and playback source)", () => {
  // The mix plays only the melody: the bass and mid notes are muted or outside the source.
  const mix = ["orn-1", "orn-2", "orn-3", "late"];

  it("normal plays exactly the mix", () => {
    expect(ids(applyAudition(NOTES, withMix(state("normal"), ...mix)))).toEqual(mix);
  });

  it("selected only overrides the mix: muted and out-of-source notes sound", () => {
    const heard = applyAudition(
      NOTES,
      withMix(state("selected", "bass-low", "odd", "orn-2"), ...mix),
    );
    expect(ids(heard)).toEqual(["bass-low", "orn-2", "odd"]);
  });

  it("selected only across the mix boundary is the whole selection, nothing else", () => {
    expect(ids(applyAudition(NOTES, withMix(state("selected", "bass-low"), ...mix)))).toEqual([
      "bass-low",
    ]);
    expect(applyAudition(NOTES, withMix(state("selected"), ...mix))).toEqual([]);
  });

  it("exclude selected removes from the mix and never resurrects muted notes", () => {
    const heard = applyAudition(NOTES, withMix(state("exclude", "orn-2", "bass-low"), ...mix));
    expect(ids(heard)).toEqual(["orn-1", "orn-3", "late"]);
  });

  it("leaving selected only restores the mix exactly", () => {
    const selection = ["bass-low", "odd"];
    const modes = ["normal", "selected", "exclude", "normal"] as const;
    const heard = modes.map((mode) =>
      ids(applyAudition(NOTES, withMix(state(mode, ...selection), ...mix))),
    );
    expect(heard[0]).toEqual(mix);
    expect(heard[1]).toEqual(["bass-low", "odd"]);
    expect(heard[2]).toEqual(mix);
    expect(heard[3]).toEqual(heard[0]);
  });

  it("an eligible set of null means every scheduled note is eligible", () => {
    expect(ids(applyAudition(NOTES, { ...state("exclude", "odd"), eligibleIds: null }))).toEqual(
      ALL.filter((id) => id !== "odd"),
    );
  });
});

describe("audition scheduling", () => {
  it("only notes still to play count: a selection wholly in the past is silent from here", () => {
    const ahead = filterNotesForPlaybackScope(NOTES, 1500, FULL_VOICE_MIX).notes;
    expect(ids(applyAudition(ahead, state("selected", "orn-1", "orn-2")))).toEqual([]);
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
  it("tells a selection outside the piece apart from one behind the playhead", () => {
    expect(silentAuditionReason(state("selected", "a"), 0, 0)).toMatch(/not in the piece/);
    expect(silentAuditionReason(state("selected", "a"), 5, 0)).toMatch(/from here/);
  });
  it("explains an exclusion that leaves nothing, anywhere or from here", () => {
    expect(silentAuditionReason(state("exclude", "a"), 0, 0)).toMatch(/Everything left/);
    expect(silentAuditionReason(state("exclude", "a"), 3, 0)).toMatch(/from here on/);
  });
});

describe("audibleAheadCount", () => {
  const notes = [{ endTick: 100 }, { endTick: 200 }, { endTick: 300 }];

  it("counts only notes still sounding after the playhead outside Selected only", () => {
    expect(audibleAheadCount("exclude", notes, 150)).toBe(2);
    expect(audibleAheadCount("normal", notes, 300)).toBe(0);
  });

  it("counts every selected note, because Play goes to the selection", () => {
    expect(audibleAheadCount("selected", notes, 1000)).toBe(3);
  });

  it("lets the Play check tell 'nothing from here' from 'nothing anywhere'", () => {
    const state = { mode: "exclude" as const, noteIds: new Set(["x"]) };
    expect(silentAuditionReason(state, 3, audibleAheadCount("exclude", notes, 400))).toBe(
      "Everything from here on is selected",
    );
  });
});
