import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  clampMovePreviewDelta,
  clampResizePreviewDelta,
  repairHitKindAtPoint,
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

  it("clamps group move and resize previews to valid materialized note bounds", () => {
    const notes = [
      note({ id: "low", startTick: 0, endTick: 20, pitch: 3 }),
      note({ id: "high", pitch: 120 }),
    ];

    expect(clampMovePreviewDelta(notes, { tickDelta: -8, pitchDelta: 20 })).toEqual({
      tickDelta: 0,
      pitchDelta: 7,
    });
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
