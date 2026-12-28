import { describe, expect, it } from "vitest";
import { buildBarGrid } from "../../domain/midi/barGrid";
import type { MidiNote } from "../../domain/midi/midiProject";
import { applySelectionGesture, marqueeEffect, selectionModes } from "./extractionView";
import { DEFAULT_OBJECT_SETTINGS } from "./musicalObjects";
import { describeNoteRule, EMPTY_RULE, notesMatchingRule, type NoteRule } from "./noteRule";
import { refineNotes } from "./refineSelection";
import {
  DEFAULT_SELECTION_TOOL,
  musicalPoint,
  notesFromTool,
  notesInLasso,
  notesUnderBrush,
  screenPoint,
  stepReach,
  type RollView,
} from "./selectionTool";

function note(id: string, pitch: number, startTick: number, endTick: number, more = {}): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 100,
    startTick,
    endTick,
    durationTicks: endTick - startTick,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
    ...more,
  };
}
const ids = (notes: readonly MidiNote[]) => notes.map(({ id }) => id);

// One tick per pixel and rows of ten pixels, right of the 56-pixel keyboard.
const VIEW: RollView = {
  width: 1056,
  height: 240,
  window: { startTick: 1000, spanTicks: 1000 },
  lowestPitch: 60,
  highestPitch: 83,
};
const at = (tick: number, pitch: number) => ({ tick, pitch: pitch - 0.5 });

describe("places on the roll", () => {
  it("come back from musical to screen coordinates, also after scrolling", () => {
    const point = { x: 300, y: 77 };
    const musical = musicalPoint(VIEW, point);
    expect(screenPoint(VIEW, musical).x).toBeCloseTo(300);
    expect(screenPoint(VIEW, musical).y).toBeCloseTo(77);
    const scrolled = { ...VIEW, window: { startTick: 1100, spanTicks: 1000 } };
    expect(screenPoint(scrolled, musical).x).toBeCloseTo(200);
  });
});

describe("lasso and brush", () => {
  const notes = [
    note("in", 70, 1200, 1250),
    note("above", 80, 1200, 1250),
    note("offscreen", 70, 700, 760),
  ];

  it("takes what the loop encloses or touches, and nothing else", () => {
    const loop = [at(1150, 74), at(1300, 74), at(1300, 66), at(1150, 66)];
    expect(ids(notesInLasso(loop, notes, VIEW))).toEqual(["in"]);
    expect(notesInLasso(loop.slice(0, 2), notes, VIEW)).toEqual([]);
  });

  it("still holds what has scrolled out on the left while drawing", () => {
    const loop = [at(650, 74), at(1300, 74), at(1300, 66), at(650, 66)];
    expect(ids(notesInLasso(loop, notes, VIEW))).toEqual(["in", "offscreen"]);
  });

  it("brushes along the whole way between two pointer positions", () => {
    expect(ids(notesUnderBrush(at(1100, 70), at(1400, 70), 6, notes, VIEW))).toEqual(["in"]);
    expect(ids(notesUnderBrush(at(1100, 76), at(1400, 76), 6, notes, VIEW))).toEqual([]);
    expect(ids(notesUnderBrush(at(1100, 75), at(1400, 75), 60, notes, VIEW))).toEqual([
      "in",
      "above",
    ]);
  });
});

describe("the line tool", () => {
  const line = [0, 1, 2, 3].map((i) => note(`l${i}`, 60 + i, i * 480, i * 480 + 480));
  const context = {
    notes: line,
    bars: buildBarGrid({ ppq: 480, timeSignatures: [], durationTicks: 1920 }),
    ppq: 480,
    settings: DEFAULT_OBJECT_SETTINGS,
  };

  it("takes the whole line on a click, and as far as the pointer on a drag", () => {
    expect(notesFromTool("line", line[1], context, null)).toHaveLength(4);
    expect(ids(notesFromTool("line", line[1], context, 1000))).toEqual(["l1", "l2"]);
    expect(ids(notesFromTool("line", line[1], context, 0))).toEqual(["l0", "l1"]);
  });
});

describe("the reach keys", () => {
  it("change what the tool in hand measures", () => {
    const brush = { ...DEFAULT_SELECTION_TOOL, tool: "brush" } as const;
    expect(stepReach(brush, 1).brushRadius).toBeGreaterThan(brush.brushRadius);
    expect(stepReach(brush, 1).objects).toBe(brush.objects);
    const wand = { ...DEFAULT_SELECTION_TOOL, tool: "connected" } as const;
    expect(stepReach(wand, -1).objects.maxPitchJump).toBe(4);
    const narrow = { ...wand, objects: { ...wand.objects, maxPitchJump: 1 } };
    expect(stepReach(narrow, -1).objects.maxPitchJump).toBe(1);
  });
});

describe("combining selections", () => {
  const none = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };

  it("uses the chosen combination, unless a modifier says otherwise", () => {
    expect(selectionModes(none, "add")).toEqual({ click: "add", marquee: "add" });
    expect(selectionModes({ ...none, altKey: true }, "add").marquee).toBe("remove");
    expect(selectionModes({ ...none, ctrlKey: true }, "common").marquee).toBe("add");
    expect(selectionModes(none)).toEqual({ click: "replace", marquee: "replace" });
  });

  it("keeps common notes, and previews the ones that go", () => {
    const current = new Set(["a", "b", "c"]);
    expect(applySelectionGesture(current, { noteIds: ["b", "x"], mode: "common" })).toEqual(
      new Set(["b"]),
    );
    expect(marqueeEffect(current, ["b", "x"], "common")).toEqual({
      removes: true,
      noteIds: new Set(["a", "c"]),
    });
  });
});

describe("refinements", () => {
  it("keeps the sounding line apart from the lowest note of each onset", () => {
    const notes = [note("bass", 40, 0, 960), note("a", 60, 0, 480), note("b", 62, 480, 960)];
    expect(ids(refineNotes({ kind: "bottom-line" }, notes, notes, 480))).toEqual(["bass"]);
    expect(ids(refineNotes({ kind: "bottom" }, notes, notes, 480))).toEqual(["bass", "b"]);
    expect(ids(refineNotes({ kind: "top-line" }, notes, notes, 480))).toEqual(["a", "b"]);
  });
});

describe("finding notes by rule", () => {
  const notes = [
    note("low", 40, 0, 960),
    note("short", 72, 0, 60, { velocity: 30, channel: 2 }),
    note("second", 60, 1920, 2400, { voiceId: "voice-2", assignmentConfidence: 0.1 }),
  ];
  const context = {
    bars: buildBarGrid({ ppq: 480, timeSignatures: [], durationTicks: 3840 }),
    ppq: 480,
    isOutsideScale: (entry: MidiNote) => (entry.pitch === 72 ? null : entry.pitch === 40),
    isInArpeggio: (entry: MidiNote) => entry.id === "short",
  };
  const find = (rule: Partial<NoteRule>) =>
    ids(notesMatchingRule(notes, { ...EMPTY_RULE, ...rule }, context));

  it("finds nothing until it says something", () => {
    expect(find({})).toEqual([]);
  });

  it("matches each condition, and all of them together", () => {
    expect(find({ maxPitch: 60 })).toEqual(["low", "second"]);
    expect(find({ startBar: 2, endBar: 2 })).toEqual(["second"]);
    expect(find({ channel: 2 })).toEqual(["short"]);
    expect(find({ maxLength: 0.25 })).toEqual(["short"]);
    expect(find({ minLength: 2 })).toEqual(["low"]);
    expect(find({ maxVelocity: 40 })).toEqual(["short"]);
    expect(find({ voiceId: "voice-2" })).toEqual(["second"]);
    expect(find({ unsure: true })).toEqual(["second"]);
    expect(find({ figure: "arpeggio" })).toEqual(["short"]);
    expect(find({ maxPitch: 60, minLength: 2 })).toEqual(["low"]);
  });

  it("leaves out notes the scale says nothing about, on both sides", () => {
    expect(find({ scale: "outside" })).toEqual(["low"]);
    expect(find({ scale: "inside" })).toEqual(["second"]);
  });

  it("describes itself", () => {
    const rule = { ...EMPTY_RULE, maxPitch: 48, maxLength: 0.5, voiceId: "voice-2" };
    expect(describeNoteRule(rule, () => "Voice 2")).toBe(
      "≤ C3 · length up to 0.5 · automatic Voice 2",
    );
  });
});
