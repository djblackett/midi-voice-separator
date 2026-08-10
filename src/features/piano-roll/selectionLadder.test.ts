import { describe, expect, it } from "vitest";
import { buildArpeggioNoteIndex, detectArpeggioFigures } from "../../domain/midi/arpeggioFigures";
import { buildBarGrid } from "../../domain/midi/barGrid";
import type { MidiNote } from "../../domain/midi/midiProject";
import { buildRepeatSiteIndex, detectRepeatGroups } from "../../domain/midi/repeatGroups";
import {
  describeSelectionLevel,
  expandSelection,
  type SelectionLadderContext,
} from "./selectionLadder";

const PPQ = 480;
const BAR = PPQ * 4;

function makeNote(
  id: string,
  pitch: number,
  startTick: number,
  durationTicks = PPQ,
  voiceId = "voice-1",
): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 80,
    startTick,
    endTick: startTick + durationTicks,
    durationTicks,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

function contextFor(notes: MidiNote[], durationBars = 2): SelectionLadderContext {
  const bars = buildBarGrid({ ppq: PPQ, timeSignatures: [], durationTicks: BAR * durationBars });
  return {
    notes,
    bars,
    ppq: PPQ,
    arpeggioByNoteId: buildArpeggioNoteIndex(detectArpeggioFigures(notes, { ppq: PPQ })),
    repeatSiteIndex: buildRepeatSiteIndex(detectRepeatGroups(notes, bars)),
    maxPitchJumpSemitones: 5,
  };
}

/** Climbs the ladder from one note until it stops growing. */
function climb(startIds: string[], context: SelectionLadderContext) {
  const steps: Array<{ level: string; size: number }> = [];
  let current = new Set(startIds);
  for (let guard = 0; guard < 12; guard += 1) {
    const step = expandSelection(current, context);
    if (!step) {
      break;
    }
    steps.push({ level: step.level, size: step.noteIds.length });
    current = new Set(step.noteIds);
  }
  return steps;
}

describe("expandSelection", () => {
  it("returns null with nothing selected", () => {
    expect(expandSelection(new Set(), contextFor([makeNote("a", 60, 0)]))).toBeNull();
  });

  it("takes the chord first when the note is in one", () => {
    const notes = [
      makeNote("c", 60, 0),
      makeNote("e", 64, 0),
      makeNote("g", 67, 0),
      makeNote("later", 72, BAR),
    ];
    const step = expandSelection(new Set(["c"]), contextFor(notes));
    expect(step?.level).toBe("chord");
    expect(step?.noteIds.sort()).toEqual(["c", "e", "g"]);
  });

  it("climbs one meaningful step at a time, never shrinking", () => {
    const notes = [
      // A phrase of four stepwise notes in bar 1...
      makeNote("p1", 60, 0),
      makeNote("p2", 62, PPQ),
      makeNote("p3", 64, PPQ * 2),
      makeNote("p4", 65, PPQ * 3),
      // ...plus an unrelated high note in the same bar, and another voice.
      makeNote("far", 84, PPQ * 2),
      makeNote("other", 40, PPQ, PPQ, "voice-2"),
    ];
    const steps = climb(["p1"], contextFor(notes));

    // Sizes must be strictly increasing, and the ladder must terminate
    // having selected everything. The final *label* is deliberately not
    // asserted: here the bar is the whole piece, so "bar" and "all" hold
    // the same notes and the climb rightly stops at the smaller-named one.
    const sizes = steps.map((step) => step.size);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(new Set(sizes).size).toBe(sizes.length);
    expect(steps[steps.length - 1].size).toBe(notes.length);
  });

  it("reaches the arpeggio figure a note belongs to", () => {
    const arp = Array.from({ length: 12 }, (_, index) =>
      makeNote(`arp-${index}`, [60, 64, 67][index % 3], index * (PPQ / 4), PPQ / 4),
    );
    const context = contextFor(arp);
    // Sanity: the fixture really is a detected figure.
    expect(context.arpeggioByNoteId.size).toBe(12);

    const levels = climb(["arp-0"], context).map((step) => step.level);
    expect(levels).toContain("arpeggio");
  });

  it("reaches every repeat of a bar", () => {
    const figure = (bar: number, prefix: string) =>
      [60, 64, 67, 72].map((pitch, index) =>
        makeNote(`${prefix}-${index}`, pitch, bar * BAR + index * PPQ),
      );
    const notes = [...figure(0, "a"), ...figure(1, "b")];
    const context = contextFor(notes);

    const steps = climb(["a-0"], context);
    const repeat = steps.find((step) => step.level === "repeatGroup");
    expect(repeat?.size).toBe(8);
  });

  it("reaches the whole voice before everything", () => {
    const notes = [
      makeNote("a", 60, 0),
      makeNote("b", 62, BAR),
      makeNote("other", 40, 0, PPQ, "voice-2"),
    ];
    const levels = climb(["a"], contextFor(notes)).map((step) => step.level);
    expect(levels.indexOf("voice")).toBeLessThan(levels.indexOf("all"));
  });

  it("never proposes a set that drops a selected note", () => {
    // Two notes in different voices: no single voice contains both, so the
    // ladder must skip that rung rather than discard one of them.
    const notes = [
      makeNote("a", 60, 0),
      makeNote("b", 40, BAR + PPQ * 2, PPQ, "voice-2"),
      makeNote("c", 62, PPQ),
    ];
    const step = expandSelection(new Set(["a", "b"]), contextFor(notes));
    expect(step?.level).toBe("all");
    expect(step?.noteIds).toContain("a");
    expect(step?.noteIds).toContain("b");
  });

  it("stops once everything is selected", () => {
    const notes = [makeNote("a", 60, 0), makeNote("b", 62, PPQ)];
    expect(expandSelection(new Set(["a", "b"]), contextFor(notes))).toBeNull();
  });

  it("is deterministic regardless of which selected note came first", () => {
    const notes = [makeNote("c", 60, 0), makeNote("e", 64, 0), makeNote("g", 67, 0)];
    const context = contextFor(notes);
    expect(expandSelection(new Set(["g", "c"]), context)).toEqual(
      expandSelection(new Set(["c", "g"]), context),
    );
  });
});

describe("describeSelectionLevel", () => {
  it("names every rung in words a musician would use", () => {
    expect(describeSelectionLevel("releaseCluster")).toBe("notes ending together");
    expect(describeSelectionLevel("repeatGroup")).toBe("every repeat of this bar");
    expect(describeSelectionLevel("all")).toBe("everything");
  });
});
