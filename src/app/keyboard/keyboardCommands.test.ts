import { MUSICAL_OBJECTS } from "../../features/extraction/musicalObjects";
import { SELECT_ACTIONS } from "../../features/extraction/SelectMenu";
import { COMBINATIONS, SELECTION_TOOLS } from "../../features/extraction/selectionTool";
import { describe, expect, it } from "vitest";
import {
  KEYBOARD_COMMANDS,
  KEYBOARD_COMMAND_GROUPS,
  describeCommandAvailability,
  formatCommandChords,
  formatKeyChord,
  resolveKeyboardCommand,
  type KeyboardContext,
  type KeyboardEventLike,
} from "./keyboardCommands";

function key(overrides: Partial<KeyboardEventLike> & { key: string }): KeyboardEventLike {
  return {
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    repeat: false,
    ...overrides,
  };
}

function context(overrides: Partial<KeyboardContext> = {}): KeyboardContext {
  return {
    focusInEditableField: false,
    hasProject: true,
    activeSideEditable: true,
    busy: false,
    comparisonOpen: false,
    ...overrides,
  };
}

describe("resolveKeyboardCommand", () => {
  it("ignores every shortcut while a text field is focused", () => {
    const focused = context({ focusInEditableField: true });
    expect(resolveKeyboardCommand(key({ key: "z", ctrlKey: true }), focused)).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "1" }), focused)).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "Escape" }), focused)).toBeNull();
  });

  it("maps undo and redo, telling them apart by shift", () => {
    expect(resolveKeyboardCommand(key({ key: "z", ctrlKey: true }), context())).toBe("undo");
    expect(resolveKeyboardCommand(key({ key: "z", metaKey: true }), context())).toBe("undo");
    expect(
      resolveKeyboardCommand(key({ key: "z", ctrlKey: true, shiftKey: true }), context()),
    ).toBe("redo");
    // Bare z is not undo.
    expect(resolveKeyboardCommand(key({ key: "z" }), context())).toBeNull();
  });

  it("maps the paint tools, brush size, heat toggle, and voice numbers", () => {
    expect(resolveKeyboardCommand(key({ key: "p" }), context())).toBe("toolPencil");
    expect(resolveKeyboardCommand(key({ key: "b" }), context())).toBe("toolBrush");
    expect(resolveKeyboardCommand(key({ key: "L" }), context())).toBe("toolLasso");
    expect(resolveKeyboardCommand(key({ key: "[" }), context())).toBe("brushSmaller");
    expect(resolveKeyboardCommand(key({ key: "]" }), context())).toBe("brushLarger");
    expect(resolveKeyboardCommand(key({ key: "h" }), context())).toBe("toggleConfidenceHeat");
    expect(resolveKeyboardCommand(key({ key: "3" }), context())).toBe("assignVoice3");
  });

  it("maps Tab and Shift+Tab to flagged-note stepping", () => {
    expect(resolveKeyboardCommand(key({ key: "Tab" }), context())).toBe("stepFlaggedForward");
    expect(resolveKeyboardCommand(key({ key: "Tab", shiftKey: true }), context())).toBe(
      "stepFlaggedBackward",
    );
  });

  it("does not fire a tool via a modified chord (Ctrl/Alt+letter)", () => {
    expect(resolveKeyboardCommand(key({ key: "b", ctrlKey: true }), context())).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "b", altKey: true }), context())).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "h", altKey: true }), context())).toBeNull();
  });

  it("blocks editing and undo/redo on a read-only side but keeps Escape", () => {
    const readOnly = context({ activeSideEditable: false });
    expect(resolveKeyboardCommand(key({ key: "1" }), readOnly)).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "b" }), readOnly)).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "Tab" }), readOnly)).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "h" }), readOnly)).toBeNull();
    // Undo/redo mutate, so they are authorized at the resolver too (M14).
    expect(resolveKeyboardCommand(key({ key: "z", ctrlKey: true }), readOnly)).toBeNull();
    expect(
      resolveKeyboardCommand(key({ key: "z", ctrlKey: true, shiftKey: true }), readOnly),
    ).toBeNull();
    // Escape is non-mutating and still clears the selection.
    expect(resolveKeyboardCommand(key({ key: "Escape" }), readOnly)).toBe(
      "clearSelectionOrExitPaint",
    );
  });

  it("applies the key-repeat policy: toggles fire once, undo/assign repeat", () => {
    // A held toggle/tool key auto-repeats; only its first press should resolve.
    expect(resolveKeyboardCommand(key({ key: "h", repeat: true }), context())).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "b", repeat: true }), context())).toBeNull();
    // Undo and voice assignment opt into repeating while held.
    expect(resolveKeyboardCommand(key({ key: "z", ctrlKey: true, repeat: true }), context())).toBe(
      "undo",
    );
    expect(resolveKeyboardCommand(key({ key: "1", repeat: true }), context())).toBe("assignVoice1");
  });

  it("maps Alt+A / Alt+B to side switching only while a comparison is open", () => {
    const comparing = context({ comparisonOpen: true });
    expect(resolveKeyboardCommand(key({ key: "a", altKey: true }), comparing)).toBe(
      "activateSideA",
    );
    expect(resolveKeyboardCommand(key({ key: "b", altKey: true }), comparing)).toBe(
      "activateSideB",
    );
    // Outside a comparison the chords do nothing.
    expect(resolveKeyboardCommand(key({ key: "b", altKey: true }), context())).toBeNull();
  });

  it("switches side even on a read-only side (navigation, not editing)", () => {
    const readOnlyComparison = context({ comparisonOpen: true, activeSideEditable: false });
    expect(resolveKeyboardCommand(key({ key: "b", altKey: true }), readOnlyComparison)).toBe(
      "activateSideB",
    );
  });

  it("keeps Alt+B (side switch) distinct from bare B (Brush)", () => {
    const comparing = context({ comparisonOpen: true });
    expect(resolveKeyboardCommand(key({ key: "b" }), comparing)).toBe("toolBrush");
    expect(resolveKeyboardCommand(key({ key: "b", altKey: true }), comparing)).toBe(
      "activateSideB",
    );
  });

  it("blocks project-dependent shortcuts when no project is loaded", () => {
    const empty = context({ hasProject: false });
    expect(resolveKeyboardCommand(key({ key: "1" }), empty)).toBeNull();
    expect(resolveKeyboardCommand(key({ key: "b" }), empty)).toBeNull();
    // Escape and undo do not require a project.
    expect(resolveKeyboardCommand(key({ key: "Escape" }), empty)).toBe("clearSelectionOrExitPaint");
    expect(resolveKeyboardCommand(key({ key: "z", ctrlKey: true }), empty)).toBe("undo");
  });
});

describe("the command registry as a catalogue", () => {
  it("resolves the two discovery shortcuts with no project loaded", () => {
    const empty = context({ hasProject: false, activeSideEditable: false });
    expect(resolveKeyboardCommand(key({ key: "?" }), empty)).toBe("toggleShortcutHelp");
    expect(resolveKeyboardCommand(key({ key: "k", ctrlKey: true }), empty)).toBe(
      "openCommandPalette",
    );
    expect(resolveKeyboardCommand(key({ key: "k", metaKey: true }), empty)).toBe(
      "openCommandPalette",
    );
  });

  it("leaves bare K alone so it stays free for a future binding", () => {
    expect(resolveKeyboardCommand(key({ key: "k" }), context())).toBeNull();
  });

  it("describes every command exactly once, with a label and a group", () => {
    const ids = KEYBOARD_COMMANDS.map((descriptor) => descriptor.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const descriptor of KEYBOARD_COMMANDS) {
      expect(descriptor.label).not.toBe("");
      expect(KEYBOARD_COMMAND_GROUPS).toContain(descriptor.group);
    }
    // Without a key of its own a command is in the Select menu, or only in the palette.
    const reachable = (id: string) => {
      const descriptor = KEYBOARD_COMMANDS.find((entry) => entry.id === id)!;
      return descriptor.chords.length > 0 || descriptor.menuKeys !== undefined;
    };
    expect(ids.filter((id) => !reachable(id))).toEqual(["openEvaluation"]);
  });

  it("names the letters the Select menu really uses", () => {
    const letterOf = (id: string) =>
      KEYBOARD_COMMANDS.find((entry) => entry.id === id)?.menuKeys?.replace("Z, then ", "");
    const name = (prefix: string, id: string, suffix = "") =>
      `${prefix}${id[0].toUpperCase()}${id.slice(1)}${suffix}`;
    for (const { id, key: letter } of MUSICAL_OBJECTS) {
      expect(letterOf(name("select", id)), id).toBe(letter);
    }
    for (const { id, key: letter } of SELECTION_TOOLS) {
      expect(letterOf(name("use", id, "Tool")), id).toBe(letter);
    }
    COMBINATIONS.forEach(({ id }, index) =>
      expect(letterOf(name("combine", id)), id).toBe(String(index + 1)),
    );
    const actions = {
      "top-line": "keepTopLine",
      "bottom-line": "keepBottomLine",
      loop: "selectInLoop",
      view: "selectInView",
      rule: "selectByRule",
    } as const;
    for (const { id, key: letter } of SELECT_ACTIONS) {
      if (id !== "grow" && id !== "back") expect(letterOf(actions[id]), id).toBe(letter);
    }
    // One list of keys, so no letter may mean two things.
    const letters = [
      ...MUSICAL_OBJECTS,
      ...SELECTION_TOOLS,
      ...SELECT_ACTIONS,
      ...COMBINATIONS.map((_, index) => ({ key: String(index + 1) })),
    ].map((entry) => entry.key);
    expect(new Set(letters).size).toBe(letters.length);
  });

  it("merges the alternate chords for a command into one descriptor", () => {
    const remove = KEYBOARD_COMMANDS.find((descriptor) => descriptor.id === "repairDelete");
    expect(formatCommandChords(remove!)).toBe("Del or Backspace");
  });

  it("collapses the nine voice-assign keys into a single cheatsheet row", () => {
    const assigns = KEYBOARD_COMMANDS.filter((descriptor) => descriptor.group === "Voices");
    expect(assigns).toHaveLength(9);
    expect(assigns.filter((descriptor) => !descriptor.hiddenInCheatsheet)).toHaveLength(1);
    expect(formatCommandChords(assigns[0], false, true)).toBe("1 ... 9");
    // The palette (no cheatsheet override) still shows the real chord.
    expect(formatCommandChords(assigns[0])).toBe("1");
  });

  it("names the platform modifier the way the platform does", () => {
    const save = KEYBOARD_COMMANDS.find((descriptor) => descriptor.id === "saveSession");
    expect(formatCommandChords(save!, false)).toBe("Ctrl+S");
    expect(formatCommandChords(save!, true)).toBe("Cmd+S");
    const sideB = KEYBOARD_COMMANDS.find((descriptor) => descriptor.id === "activateSideB");
    expect(formatCommandChords(sideB!, false)).toBe("Alt+B");
    expect(formatCommandChords(sideB!, true)).toBe("Option+B");
  });

  it("spells out the non-printing keys", () => {
    expect(formatKeyChord({ key: "ArrowUp" })).toBe("Up");
    expect(formatKeyChord({ key: "Escape" })).toBe("Esc");
    expect(formatKeyChord({ key: "ArrowRight", shift: true })).toBe("Shift+Right");
    expect(formatKeyChord({ key: "z", ctrlOrMeta: true, shift: true })).toBe("Ctrl+Shift+Z");
    // `shift: false` is a matching rule, not a chord the user has to press.
    expect(formatKeyChord({ key: "s", ctrlOrMeta: true, shift: false })).toBe("Ctrl+S");
  });

  it("reports availability with the same gates the resolver applies", () => {
    const empty = context({ hasProject: false });
    expect(describeCommandAvailability("assignVoice1", empty)).toEqual({
      available: false,
      reason: "Load a project first",
    });
    expect(describeCommandAvailability("undo", context({ activeSideEditable: false }))).toEqual({
      available: false,
      reason: "The active side is read-only",
    });
    expect(describeCommandAvailability("activateSideA", context())).toEqual({
      available: false,
      reason: "Only while comparing A/B",
    });
    expect(describeCommandAvailability("repairDelete", context())).toEqual({
      available: false,
      reason: "Only in note repair mode",
    });
    expect(describeCommandAvailability("repairDelete", context({ repairMode: true }))).toEqual({
      available: false,
      reason: "Select a note first",
    });
    expect(
      describeCommandAvailability(
        "repairDelete",
        context({ repairMode: true, hasRepairSelection: true }),
      ),
    ).toEqual({ available: true });
  });

  it("maps keep short/long notes in the extraction workspace only", () => {
    const extraction = context({ extractionOpen: true });
    expect(resolveKeyboardCommand(key({ key: "," }), extraction)).toBe("keepShortNotes");
    expect(resolveKeyboardCommand(key({ key: "." }), extraction)).toBe("keepLongNotes");
    expect(resolveKeyboardCommand(key({ key: "," }), context())).not.toBe("keepShortNotes");
    expect(resolveKeyboardCommand(key({ key: "." }), context())).not.toBe("keepLongNotes");
  });

  it("maps the audition shortcuts in the extraction workspace only, without touching the editor", () => {
    const extraction = context({ extractionOpen: true });
    expect(resolveKeyboardCommand(key({ key: "i" }), extraction)).toBe("auditionSelectedOnly");
    expect(resolveKeyboardCommand(key({ key: "o" }), extraction)).toBe("auditionExcludeSelected");
    expect(resolveKeyboardCommand(key({ key: "i" }), context())).not.toBe("auditionSelectedOnly");
    expect(resolveKeyboardCommand(key({ key: "o" }), context())).not.toBe(
      "auditionExcludeSelected",
    );
    // Typing into a field never auditions.
    expect(
      resolveKeyboardCommand(
        key({ key: "i" }),
        context({ extractionOpen: true, focusInEditableField: true }),
      ),
    ).toBeNull();
  });

  it("agrees with the resolver for every command in a given context", () => {
    // The catalogue exists to describe the keyboard, so a command it calls
    // available must be one the resolver actually returns for its own chord.
    const contexts: KeyboardContext[] = [
      context({ hasProject: false, activeSideEditable: false }),
      context(),
      context({ comparisonOpen: true, repairMode: true, hasRepairSelection: true }),
      context({ extractionOpen: true }),
      context({ extractionOpen: true, sculptingOpen: true }),
      context({ extractionOpen: true, hasProject: false }),
    ];
    for (const scenario of contexts) {
      for (const descriptor of KEYBOARD_COMMANDS) {
        const available = describeCommandAvailability(descriptor.id, scenario).available;
        const chord = descriptor.chords[0];
        if (!chord) continue;
        const resolved = resolveKeyboardCommand(
          key({
            key: chord.key,
            ctrlKey: chord.ctrlOrMeta ?? false,
            shiftKey: chord.shift ?? false,
            altKey: chord.alt ?? false,
          }),
          scenario,
        );
        // The two workspaces may reuse a key, so an unavailable command's chord
        // can run the other workspace's command, but never the command itself.
        if (available) {
          expect(resolved).toBe(descriptor.id);
        } else {
          expect(resolved).not.toBe(descriptor.id);
        }
      }
    }
  });
});

describe("workspace separation", () => {
  const sharedGroups = ["Help", "Session", "Editing"];

  it("never runs a separation-editor command while part extraction is open", () => {
    const open = context({
      extractionOpen: true,
      sculptingOpen: true,
      comparisonOpen: true,
      repairMode: true,
      hasRepairSelection: true,
    });
    for (const descriptor of KEYBOARD_COMMANDS) {
      const isForeign =
        descriptor.group !== "Part extraction" &&
        descriptor.group !== "Selection tools" &&
        descriptor.group !== "Note editing" &&
        descriptor.group !== "Harmony" &&
        descriptor.group !== "Reference recording" &&
        descriptor.group !== "Sculpting (experimental)" &&
        !sharedGroups.includes(descriptor.group);
      expect(describeCommandAvailability(descriptor.id, open).available).toBe(!isForeign);
    }
  });

  it("gives the number, Escape and arrow keys their meaning in the open workspace", () => {
    const open = context({ extractionOpen: true });
    expect(resolveKeyboardCommand(key({ key: "3" }), context())).toBe("assignVoice3");
    expect(resolveKeyboardCommand(key({ key: "3" }), open)).toBe("pickDestination3");
    expect(resolveKeyboardCommand(key({ key: "Escape" }), open)).toBe("leaveSelectionOrRapid");
    expect(resolveKeyboardCommand(key({ key: "z", ctrlKey: true }), open)).toBe("undo");
    expect(resolveKeyboardCommand(key({ key: "x" }), context())).toBeNull();
  });

  it("takes Enter only while a sculpting tool is open, so that it still presses buttons", () => {
    const open = context({ extractionOpen: true });
    expect(resolveKeyboardCommand(key({ key: "Enter" }), open)).toBeNull();
    const sculpting = context({ extractionOpen: true, sculptingOpen: true });
    expect(resolveKeyboardCommand(key({ key: "Enter" }), sculpting)).toBe("applySculpting");
    expect(resolveKeyboardCommand(key({ key: "Enter", altKey: true }), sculpting)).toBe(
      "editNoteProperties",
    );
  });

  it("gives the harmony commands plain letters that nothing else in the workspace uses", () => {
    const open = context({ extractionOpen: true });
    for (const [press, command] of [
      [{ key: "p" }, "selectSamePitchClass"],
      [{ key: "q" }, "selectOutsideScale"],
      [{ key: "Q", shiftKey: true }, "refineOutsideScale"],
      [{ key: "d" }, "toggleIntentional"],
      [{ key: "w" }, "toggleChromaticReview"],
      [{ key: "y" }, "toggleTonalityPanel"],
      [{ key: "h" }, "toggleHarmonyLane"],
      [{ key: "D", ctrlKey: true, shiftKey: true }, "reselectPrevious"],
      [{ key: "y", ctrlKey: true }, null],
      [{ key: "D", shiftKey: true }, null],
    ] as const) {
      expect(resolveKeyboardCommand(key(press), open)).toBe(command);
    }
  });

  it("edits notes with the arrows, with or without Alt, and moves the selection with Ctrl", () => {
    const open = context({ extractionOpen: true });
    const edits = [
      ["ArrowUp", "transposeSelectionUp", "octaveSelectionUp"],
      ["ArrowDown", "transposeSelectionDown", "octaveSelectionDown"],
      ["ArrowLeft", "nudgeSelectionEarlier", "shortenSelection"],
      ["ArrowRight", "nudgeSelectionLater", "lengthenSelection"],
    ];
    for (const [arrow, plain, shifted] of edits) {
      for (const altKey of [false, true]) {
        expect(resolveKeyboardCommand(key({ key: arrow, altKey }), open)).toBe(plain);
        expect(resolveKeyboardCommand(key({ key: arrow, altKey, shiftKey: true }), open)).toBe(
          shifted,
        );
      }
    }
    const moves = [
      ["ArrowUp", "stepNoteHigher", "extendNoteHigher"],
      ["ArrowDown", "stepNoteLower", "extendNoteLower"],
      ["ArrowLeft", "stepNoteEarlier", "extendNoteEarlier"],
      ["ArrowRight", "stepNoteLater", "extendNoteLater"],
    ];
    for (const [arrow, step, extend] of moves) {
      const ctrl = { key: arrow, ctrlKey: true };
      expect(resolveKeyboardCommand(key(ctrl), open)).toBe(step);
      expect(resolveKeyboardCommand(key({ ...ctrl, shiftKey: true }), open)).toBe(extend);
    }
  });

  it("tells select all from select same pitch by Shift", () => {
    const open = context({ extractionOpen: true });
    expect(resolveKeyboardCommand(key({ key: "a", ctrlKey: true }), open)).toBe("selectAllVisible");
    expect(resolveKeyboardCommand(key({ key: "A", ctrlKey: true, shiftKey: true }), open)).toBe(
      "selectSamePitch",
    );
    expect(
      resolveKeyboardCommand(
        key({ key: "A", ctrlKey: true, shiftKey: true }),
        context({ extractionOpen: true, focusInEditableField: true }),
      ),
    ).toBeNull();
  });
});
