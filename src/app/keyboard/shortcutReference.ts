import {
  formatCommandChords,
  KEYBOARD_COMMAND_GROUPS,
  KEYBOARD_COMMANDS,
  type KeyboardCommandGroup,
} from "./keyboardCommands";

/** Where the generated reference lives, relative to the repository root. */
export const SHORTCUT_REFERENCE_PATH = "docs/keyboard-shortcuts.md";

const SECTIONS: readonly {
  readonly title: string;
  readonly groups: readonly KeyboardCommandGroup[];
}[] = [
  { title: "Both workspaces", groups: ["Help", "Session", "Editing"] },
  {
    title: "Separation editor",
    groups: ["Selection & review", "Paint tools", "Voices", "Note repair", "View", "Comparison"],
  },
  {
    title: "Reconstruction workspace",
    groups: [
      "Part extraction",
      "Selection tools",
      "Note editing",
      "Sculpting (experimental)",
      "Harmony",
      "Reference recording",
    ],
  },
];

function cell(text: string): string {
  return text.replace(/\|/g, "\\|");
}

/**
 * The keyboard reference as Markdown, built from the same registry the key
 * handler, cheatsheet and command palette use, so the document cannot drift
 * from what the keys do. A unit test fails when the file is stale.
 */
export function renderShortcutReference(): string {
  const covered = new Set(SECTIONS.flatMap((section) => section.groups));
  const missing = KEYBOARD_COMMAND_GROUPS.filter((group) => !covered.has(group));
  if (missing.length > 0) {
    throw new Error(`Shortcut reference has no section for: ${missing.join(", ")}`);
  }
  const lines = [
    "# Keyboard shortcuts",
    "",
    "<!-- Generated from src/app/keyboard/keyboardCommands.ts. Do not edit by hand: run",
    "     `npm run docs:shortcuts` after changing a binding. A unit test fails when this",
    "     file is out of date. -->",
    "",
    "Ctrl means Cmd on macOS, and Alt means Option. Letter keys are matched by the",
    "character they type, so on a non-QWERTY layout they follow the printed letter;",
    "punctuation keys (`[`, `]`, `,`, `.`, `=`) may need Shift or AltGr there.",
    "Shortcuts never fire while a text field has focus.",
  ];
  for (const section of SECTIONS) {
    lines.push("", `## ${section.title}`);
    for (const group of section.groups) {
      const rows = KEYBOARD_COMMANDS.filter(
        (command) => command.group === group && !command.hiddenInCheatsheet,
      );
      if (rows.length === 0) continue;
      lines.push("", `### ${group}`, "", "| Keys | Command |", "| --- | --- |");
      for (const row of rows) {
        lines.push(
          `| ${cell(formatCommandChords(row, false, true) || "(command palette)")} | ${cell(row.cheatsheetLabel ?? row.label)} |`,
        );
      }
    }
  }
  return `${lines.join("\n")}\n`;
}
