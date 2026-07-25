import { describe, expect, it } from "vitest";
import { resolvePointerIntent } from "./noteRepairGesture";

const base = {
  contextMenu: false,
  panRequested: false,
  inRuler: false,
  rangeActive: false,
  repairActive: false,
  repairAuthorized: false,
  repairHit: null,
  paintActive: false,
  point: { x: 0, y: 0 },
} as const;

describe("repair pointer intent", () => {
  it("uses the documented mutually exclusive priority order", () => {
    expect(
      resolvePointerIntent({ ...base, contextMenu: true, repairActive: true, repairHit: "resize" }),
    ).toBe("context-menu");
    expect(resolvePointerIntent({ ...base, panRequested: true, inRuler: true })).toBe("pan");
    expect(resolvePointerIntent({ ...base, inRuler: true, rangeActive: true })).toBe("ruler");
    expect(
      resolvePointerIntent({ ...base, rangeActive: true, repairActive: true, repairHit: "resize" }),
    ).toBe("range");
    expect(
      resolvePointerIntent({
        ...base,
        repairActive: true,
        repairAuthorized: true,
        repairHit: "resize",
        paintActive: true,
      }),
    ).toBe("repair-resize");
    expect(
      resolvePointerIntent({
        ...base,
        repairActive: true,
        repairAuthorized: true,
        repairHit: "body",
      }),
    ).toBe("repair-move");
    expect(resolvePointerIntent({ ...base, paintActive: true })).toBe("paint");
    expect(resolvePointerIntent(base)).toBe("select");
  });

  it("rejects repair behavior for an unauthorized hit", () => {
    expect(resolvePointerIntent({ ...base, repairActive: true, repairHit: "body" })).toBe("select");
  });

  describe("draw sub-tool", () => {
    const drawing = {
      ...base,
      repairActive: true,
      repairAuthorized: true,
      repairDrawActive: true,
      repairDrawTargetVoice: true,
      repairSpaceEmpty: true,
    } as const;

    it("draws on empty space instead of starting a marquee", () => {
      expect(resolvePointerIntent(drawing)).toBe("repair-draw");
    });

    it("never displaces an editable note under the pointer", () => {
      expect(resolvePointerIntent({ ...drawing, repairHit: "body", repairSpaceEmpty: false })).toBe(
        "repair-move",
      );
      expect(
        resolvePointerIntent({ ...drawing, repairHit: "resize", repairSpaceEmpty: false }),
      ).toBe("repair-resize");
    });

    it("does not draw over an unselected note's space", () => {
      expect(resolvePointerIntent({ ...drawing, repairSpaceEmpty: false })).toBe("select");
    });

    it("requires the draw sub-tool, a target voice, and edit authorization", () => {
      expect(resolvePointerIntent({ ...drawing, repairDrawActive: false })).toBe("select");
      expect(resolvePointerIntent({ ...drawing, repairDrawTargetVoice: false })).toBe("select");
      expect(resolvePointerIntent({ ...drawing, repairAuthorized: false })).toBe("select");
      expect(resolvePointerIntent({ ...drawing, repairActive: false })).toBe("select");
    });

    it("still yields to range and ruler gestures", () => {
      expect(resolvePointerIntent({ ...drawing, rangeActive: true })).toBe("range");
      expect(resolvePointerIntent({ ...drawing, inRuler: true })).toBe("ruler");
    });
  });
});
