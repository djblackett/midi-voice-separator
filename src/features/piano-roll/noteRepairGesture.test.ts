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
});
