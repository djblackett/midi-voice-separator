import { describe, expect, it } from "vitest";
import { findKeyboardConflicts, KEYBOARD_COMMANDS } from "./keyboardCommands";
import { renderShortcutReference, SHORTCUT_REFERENCE_PATH } from "./shortcutReference";

describe("keyboard bindings", () => {
  it("never give one key event two commands in the same workspace", () => {
    expect(findKeyboardConflicts()).toEqual([]);
  });

  it("detects a binding that would shadow another", () => {
    expect(
      findKeyboardConflicts([
        { id: "extractSelection", chord: { key: "x" }, group: "Part extraction" },
        { id: "returnToUnassigned", chord: { key: "X", shift: true }, group: "Part extraction" },
        // Same key in the other workspace: not a conflict.
        { id: "toolPencil", chord: { key: "x" }, group: "Paint tools" },
        // Shared groups reach both workspaces.
        { id: "undo", chord: { key: "x" }, group: "Editing" },
      ]),
    ).toEqual([
      { chord: "X", winner: "extractSelection", shadowed: "returnToUnassigned" },
      { chord: "X", winner: "extractSelection", shadowed: "undo" },
      { chord: "Shift+X", winner: "returnToUnassigned", shadowed: "undo" },
      { chord: "X", winner: "toolPencil", shadowed: "undo" },
    ]);
  });
});

describe("the generated shortcut reference", () => {
  it("lists every visible command", () => {
    const reference = renderShortcutReference();
    for (const command of KEYBOARD_COMMANDS.filter((entry) => !entry.hiddenInCheatsheet)) {
      expect(reference).toContain(command.cheatsheetLabel ?? command.label);
    }
    expect(reference).toContain("| Ctrl+Shift+D | Reselect the previous selection |");
  });

  it(`is up to date in ${SHORTCUT_REFERENCE_PATH}`, async () => {
    // Fails when the file differs; `npm run docs:shortcuts` rewrites it.
    await expect(renderShortcutReference()).toMatchFileSnapshot(
      `../../../${SHORTCUT_REFERENCE_PATH}`,
    );
  });
});
