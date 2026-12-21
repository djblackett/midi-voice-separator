import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  clampMovePreviewDelta,
  clampResizePreviewDelta,
  repairHitKindAtPoint,
  resolveDrawNoteSpan,
  snapRepairDeltaTicks,
} from "./noteRepairGeometry";

function note(changes: Partial<MidiNote> = {}): MidiNote {
  return {
    id: "a",
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 100,
    startTick: 120,
    endTick: 240,
    durationTicks: 120,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
    ...changes,
  };
}

describe("note repair geometry", () => {
  it("prioritizes the resize handle, including narrow notes", () => {
    const wide = { left: 10, top: 20, right: 50, bottom: 30 };
    const narrow = { left: 10, top: 20, right: 16, bottom: 30 };

    expect(repairHitKindAtPoint({ x: 20, y: 25 }, wide)).toBe("body");
    expect(repairHitKindAtPoint({ x: 45, y: 25 }, wide)).toBe("resize");
    expect(repairHitKindAtPoint({ x: 12, y: 25 }, narrow)).toBe("resize");
    expect(repairHitKindAtPoint({ x: 9, y: 25 }, wide)).toBeNull();
  });

  it("snaps one group delta from its anchor without accumulating individual rounding", () => {
    const sixteenth = { denominator: 16 as const, enabled: true };

    expect(snapRepairDeltaTicks(100, 29, 100, sixteenth)).toBe(25);
    expect(snapRepairDeltaTicks(100, 29, 100, sixteenth, true)).toBe(29);
    expect(snapRepairDeltaTicks(100, 29, 100, { ...sixteenth, enabled: false })).toBe(29);
  });

  it("expands a draw gesture to the grid and gives a click one grid unit", () => {
    const sixteenth = { denominator: 16 as const, enabled: true };

    // ppq 480 -> a sixteenth is 120 ticks.
    expect(resolveDrawNoteSpan(130, 350, 480, sixteenth)).toEqual({ startTick: 120, endTick: 360 });
    expect(resolveDrawNoteSpan(130, 130, 480, sixteenth)).toEqual({ startTick: 120, endTick: 240 });
    expect(resolveDrawNoteSpan(240, 240, 480, sixteenth)).toEqual({ startTick: 240, endTick: 360 });
  });

  it("draws the same span whichever direction the pointer travelled", () => {
    const sixteenth = { denominator: 16 as const, enabled: true };

    expect(resolveDrawNoteSpan(350, 130, 480, sixteenth)).toEqual(
      resolveDrawNoteSpan(130, 350, 480, sixteenth),
    );
  });

  it("keeps a drawn note on ticks, above zero, and at least one tick long without snapping", () => {
    const off = { denominator: 16 as const, enabled: false };

    expect(resolveDrawNoteSpan(-50, -10, 480, off)).toEqual({ startTick: 0, endTick: 1 });
    expect(resolveDrawNoteSpan(10.4, 99.6, 480, off)).toEqual({ startTick: 10, endTick: 100 });
    // Alt bypasses snapping for one gesture without changing the preference.
    expect(resolveDrawNoteSpan(130, 350, 480, { denominator: 16, enabled: true }, true)).toEqual({
      startTick: 130,
      endTick: 350,
    });
  });

  it("clamps group move and resize previews to valid materialized note bounds", () => {
    const notes = [
      note({ id: "low", startTick: 0, endTick: 20, pitch: 3 }),
      note({ id: "high", pitch: 120 }),
    ];

    expect(clampMovePreviewDelta(notes, { tickDelta: -8, pitchDelta: 20 })).toEqual({
      tickDelta: 0,
      pitchDelta: 7,
    });
    // With room before the earliest note, a move earlier is kept, and limited at tick 0.
    const later = [note({ id: "a", startTick: 50, endTick: 70 })];
    expect(clampMovePreviewDelta(later, { tickDelta: -20, pitchDelta: 0 }).tickDelta).toBe(-20);
    expect(clampMovePreviewDelta(later, { tickDelta: -80, pitchDelta: 0 }).tickDelta).toBe(-50);
    expect(clampResizePreviewDelta([note({ startTick: 10, endTick: 10 })], -5)).toBe(0);
    expect(
      clampResizePreviewDelta(
        [note({ id: "created", startTick: 10, endTick: 11 })],
        -5,
        new Set(["created"]),
      ),
    ).toBe(0);
  });
});
