import { describe, expect, it } from "vitest";
import {
  createTrackLabel,
  historyStatus,
  ownershipMoveLabel,
  patternAcceptLabel,
} from "./historyLabels";

const names: Record<string, string> = { t1: "Bass", t2: "Melody" };
const trackName = (id: string) => names[id] ?? id;

describe("ownershipMoveLabel", () => {
  it("calls taking unassigned notes an extraction", () => {
    expect(ownershipMoveLabel([null, null, null], "Bass", trackName)).toBe(
      "Extract 3 notes to Bass",
    );
    expect(ownershipMoveLabel([null], "Bass", trackName)).toBe("Extract 1 note to Bass");
  });

  it("names the source track when every note came from one", () => {
    expect(ownershipMoveLabel(["t1", "t1"], "Melody", trackName)).toBe(
      "Move 2 notes from Bass to Melody",
    );
    expect(ownershipMoveLabel(["t1", "t1"], null, trackName)).toBe(
      "Return 2 notes from Bass to Unassigned",
    );
  });

  it("stays general for mixed sources", () => {
    expect(ownershipMoveLabel([null, "t1"], "Melody", trackName)).toBe("Move 2 notes to Melody");
    expect(ownershipMoveLabel(["t1", "t2"], null, trackName)).toBe("Return 2 notes to Unassigned");
  });

  it("formats large counts", () => {
    expect(ownershipMoveLabel(Array(1200).fill(null), "Bass", trackName)).toBe(
      `Extract ${(1200).toLocaleString()} notes to Bass`,
    );
  });
});

describe("other labels", () => {
  it("describes track creation and pattern acceptance", () => {
    expect(createTrackLabel("Track 3", 0)).toBe("Create Track 3");
    expect(createTrackLabel("Track 3", 4)).toBe("Create Track 3 from 4 notes");
    expect(patternAcceptLabel(6, "Bass")).toBe("Accept a pattern match: 6 notes to Bass");
  });

  it("reports undo and redo", () => {
    expect(historyStatus("undo", "Extract 3 notes to Bass")).toBe("Undid: Extract 3 notes to Bass");
    expect(historyStatus("redo", "Create Track 3")).toBe("Redid: Create Track 3");
  });
});
