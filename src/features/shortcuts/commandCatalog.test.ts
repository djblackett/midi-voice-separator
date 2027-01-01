import { describe, expect, it } from "vitest";
import { buildCheatsheetSections, buildPaletteRows, scoreCommandMatch } from "./commandCatalog";
import type { CommandAvailabilityContext } from "../../app/keyboard/keyboardCommands";

function context(overrides: Partial<CommandAvailabilityContext> = {}): CommandAvailabilityContext {
  return {
    hasProject: true,
    activeSideEditable: true,
    busy: false,
    comparisonOpen: false,
    ...overrides,
  };
}

function labels(rows: readonly { label: string }[]): string[] {
  return rows.map((row) => row.label);
}

describe("buildCheatsheetSections", () => {
  it("groups the whole registry, in the declared group order", () => {
    const sections = buildCheatsheetSections(context());
    expect(sections[0].group).toBe("Help");
    expect(labels(sections[0].rows)).toEqual(["Keyboard shortcuts", "Command palette"]);
    expect(sections.map((section) => section.group)).toContain("Note repair");
  });

  it("describes only the open workspace, because the two reuse keys", () => {
    const groupsWhen = (extractionOpen: boolean) =>
      buildCheatsheetSections(context({ extractionOpen })).map((section) => section.group);
    expect(groupsWhen(false)).not.toContain("Part extraction");
    expect(groupsWhen(false)).not.toContain("Note editing");
    expect(groupsWhen(true)).toEqual([
      "Help",
      "Session",
      "Editing",
      "Part extraction",
      "Selection tools",
      "Note editing",
      "Sculpting (experimental)",
      "Harmony",
      "Reference recording",
    ]);
  });

  it("lists unavailable commands rather than hiding them", () => {
    // Discovery is the point: someone who has not opened a comparison yet is
    // exactly who needs to learn that Alt+B exists.
    const sections = buildCheatsheetSections(context({ comparisonOpen: false }));
    const comparison = sections.find((section) => section.group === "Comparison");
    expect(labels(comparison!.rows)).toEqual(["Edit side A", "Edit side B"]);
    expect(comparison!.rows.every((row) => !row.available)).toBe(true);
    expect(comparison!.rows[0].unavailableReason).toBe("Only while comparing A/B");
  });

  it("shows the collapsed voice row with its range chord", () => {
    const sections = buildCheatsheetSections(context());
    const voices = sections.find((section) => section.group === "Voices");
    expect(voices!.rows).toHaveLength(1);
    expect(voices!.rows[0].chordText).toBe("1 ... 9");
    expect(voices!.rows[0].label).toBe("Assign selection to a voice (or pick the paint voice)");
  });
});

describe("scoreCommandMatch", () => {
  const row = {
    id: "toggleConfidenceHeat" as const,
    label: "Toggle the confidence heatmap",
    group: "View" as const,
    chordText: "H",
    available: true,
  };

  it("ranks a label prefix above a word start above a substring", () => {
    expect(scoreCommandMatch(row, "tog")).toBe(0);
    expect(scoreCommandMatch(row, "conf")).toBe(1);
    expect(scoreCommandMatch(row, "onfid")).toBe(2);
  });

  it("matches the group and the chord text", () => {
    expect(scoreCommandMatch(row, "view")).toBe(3);
    expect(scoreCommandMatch({ ...row, chordText: "Ctrl+S" }, "ctrl+s")).toBe(3);
  });

  it("falls back to a subsequence, and rejects a genuine miss", () => {
    expect(scoreCommandMatch(row, "tcm")).toBe(4);
    expect(scoreCommandMatch(row, "zzz")).toBeNull();
  });

  it("matches everything on an empty query", () => {
    expect(scoreCommandMatch(row, "   ")).toBe(0);
  });
});

describe("buildPaletteRows", () => {
  it("keeps every voice-assign entry individually runnable", () => {
    const rows = buildPaletteRows(context(), "voice 7");
    expect(labels(rows)).toEqual(["Assign selection to voice 7"]);
  });

  it("orders runnable commands ahead of blocked ones", () => {
    const rows = buildPaletteRows(context({ hasProject: false }), "");
    const firstBlocked = rows.findIndex((row) => !row.available);
    expect(firstBlocked).toBeGreaterThan(0);
    expect(rows.slice(0, firstBlocked).every((row) => row.available)).toBe(true);
    expect(rows.slice(firstBlocked).every((row) => !row.available)).toBe(true);
  });

  it("explains why a listed command cannot run", () => {
    const rows = buildPaletteRows(context({ hasProject: false }), "save session");
    expect(rows[0].available).toBe(false);
    expect(rows[0].unavailableReason).toBe("Load a project first");
  });

  it("ranks the exact command first for a partial name", () => {
    expect(buildPaletteRows(context(), "und")[0].label).toBe("Undo");
    expect(buildPaletteRows(context(), "lasso")[0].label).toBe("Lasso tool");
  });

  it("returns nothing for a query that matches no command", () => {
    expect(buildPaletteRows(context(), "xyzzy")).toEqual([]);
  });
});
