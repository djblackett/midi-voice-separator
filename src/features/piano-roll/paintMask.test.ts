import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  DEFAULT_PAINT_MASK,
  formatPaintBadge,
  isPaintMaskActive,
  paintProtectionReason,
  partitionForPaint,
  type PaintMaskContext,
} from "./paintMask";

function makeNote(id: string, voiceId: string, assignmentConfidence = 0.9): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 80,
    startTick: 0,
    endTick: 120,
    durationTicks: 120,
    assignmentConfidence,
    assignmentReason: "CLOSEST_PITCH",
  };
}

function context(overrides: Partial<PaintMaskContext> = {}): PaintMaskContext {
  return {
    mask: DEFAULT_PAINT_MASK,
    lockedNoteIds: new Set<string>(),
    ...overrides,
  };
}

describe("DEFAULT_PAINT_MASK", () => {
  it("protects hand-corrected notes out of the box", () => {
    // The safety rail is on by default; the narrowing one is not.
    expect(DEFAULT_PAINT_MASK.protectLocked).toBe(true);
    expect(DEFAULT_PAINT_MASK.onlyFlagged).toBe(false);
  });
});

describe("paintProtectionReason", () => {
  it("protects a locked note and names the reason", () => {
    const note = makeNote("n", "voice-1");
    expect(paintProtectionReason(note, context({ lockedNoteIds: new Set(["n"]) }))).toBe("locked");
  });

  it("lets a locked note through when the rail is off", () => {
    const note = makeNote("n", "voice-1");
    expect(
      paintProtectionReason(
        note,
        context({
          mask: { protectLocked: false, onlyFlagged: false },
          lockedNoteIds: new Set(["n"]),
        }),
      ),
    ).toBeNull();
  });

  it("protects a confident note when painting only flagged ones", () => {
    const confident = makeNote("c", "voice-1", 0.9);
    expect(
      paintProtectionReason(
        confident,
        context({ mask: { protectLocked: true, onlyFlagged: true } }),
      ),
    ).toBe("confident");
  });

  it("lets an uncertain note through when painting only flagged ones", () => {
    const flagged = makeNote("f", "voice-1", 0.2);
    expect(
      paintProtectionReason(flagged, context({ mask: { protectLocked: true, onlyFlagged: true } })),
    ).toBeNull();
  });

  it("reports the lock first when both rails would stop a note", () => {
    // The lock is the user's own decision, and is the more useful thing to
    // report back to them.
    const note = makeNote("n", "voice-1", 0.95);
    expect(
      paintProtectionReason(
        note,
        context({
          mask: { protectLocked: true, onlyFlagged: true },
          lockedNoteIds: new Set(["n"]),
        }),
      ),
    ).toBe("locked");
  });

  it("protects nothing with every rail off", () => {
    const note = makeNote("n", "voice-1", 0.95);
    expect(
      paintProtectionReason(
        note,
        context({
          mask: { protectLocked: false, onlyFlagged: false },
          lockedNoteIds: new Set(["n"]),
        }),
      ),
    ).toBeNull();
  });
});

describe("partitionForPaint", () => {
  const candidates = [
    makeNote("free", "voice-1"),
    makeNote("locked", "voice-1"),
    makeNote("already-there", "voice-2"),
    makeNote("in-stroke", "voice-1"),
  ];

  it("separates paintable notes from protected ones", () => {
    const result = partitionForPaint(
      candidates,
      "voice-2",
      new Set(["in-stroke"]),
      context({ lockedNoteIds: new Set(["locked"]) }),
    );

    expect(result.paintable.map((note) => note.id)).toEqual(["free"]);
    expect(result.protectedNotes.map((note) => note.id)).toEqual(["locked"]);
  });

  it("counts neither notes already in the active voice nor ones this stroke took", () => {
    // Reporting these as protected would make the badge alarming about
    // notes that were never at risk.
    const result = partitionForPaint(
      candidates,
      "voice-2",
      new Set(["in-stroke"]),
      context({ lockedNoteIds: new Set(["locked"]) }),
    );

    const named = [...result.paintable, ...result.protectedNotes].map((note) => note.id);
    expect(named).not.toContain("already-there");
    expect(named).not.toContain("in-stroke");
  });

  it("paints everything reachable when no rail is set", () => {
    const result = partitionForPaint(
      candidates,
      "voice-2",
      new Set(),
      context({
        mask: { protectLocked: false, onlyFlagged: false },
        lockedNoteIds: new Set(["locked"]),
      }),
    );

    expect(result.paintable.map((note) => note.id)).toEqual(["free", "locked", "in-stroke"]);
    expect(result.protectedNotes).toEqual([]);
  });

  it("handles an empty sweep", () => {
    const result = partitionForPaint([], "voice-1", new Set(), context());
    expect(result).toEqual({ paintable: [], protectedNotes: [] });
  });
});

describe("isPaintMaskActive", () => {
  it("is true when any rail is set", () => {
    expect(isPaintMaskActive(DEFAULT_PAINT_MASK)).toBe(true);
    expect(isPaintMaskActive({ protectLocked: false, onlyFlagged: true })).toBe(true);
    expect(isPaintMaskActive({ protectLocked: false, onlyFlagged: false })).toBe(false);
  });
});

describe("formatPaintBadge", () => {
  it("reads as a running total during the stroke", () => {
    expect(formatPaintBadge(14, 0, "Lead")).toBe("+14 → Lead");
  });

  it("names what it left alone", () => {
    expect(formatPaintBadge(14, 3, "Lead")).toBe("+14 → Lead · 3 protected");
  });

  it("still reports a stroke that only hit protected notes", () => {
    // Otherwise a stroke over locked work looks like a broken tool.
    expect(formatPaintBadge(0, 2, "Lead")).toBe("+0 → Lead · 2 protected");
  });

  it("shows nothing before the stroke has touched anything", () => {
    expect(formatPaintBadge(0, 0, "Lead")).toBeNull();
  });
});
