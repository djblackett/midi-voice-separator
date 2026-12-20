/**
 * Turns the keyboard command registry into the two shapes the discovery
 * surfaces need: grouped rows for the `?` cheatsheet, and a filtered, ranked,
 * availability-annotated list for the `Ctrl+K` palette.
 *
 * All of it is derived from `KEYBOARD_COMMANDS` and the same permission gates
 * the resolver applies, so neither surface can claim a shortcut the keyboard
 * would refuse to run.
 */
import {
  KEYBOARD_COMMANDS,
  KEYBOARD_COMMAND_GROUPS,
  belongsToOpenWorkspace,
  describeCommandAvailability,
  formatCommandChords,
  type CommandAvailabilityContext,
  type KeyboardCommandDescriptor,
  type KeyboardCommandGroup,
} from "../../app/keyboard/keyboardCommands";

export interface CommandRow {
  readonly id: KeyboardCommandDescriptor["id"];
  readonly label: string;
  readonly group: KeyboardCommandGroup;
  readonly chordText: string;
  readonly available: boolean;
  /** Present only when `available` is false: why the command cannot run. */
  readonly unavailableReason?: string;
}

export interface CheatsheetSection {
  readonly group: KeyboardCommandGroup;
  readonly rows: readonly CommandRow[];
}

function toRow(
  descriptor: KeyboardCommandDescriptor,
  context: CommandAvailabilityContext,
  mac: boolean,
  useCheatsheetOverride: boolean,
): CommandRow {
  const availability = describeCommandAvailability(descriptor.id, context);
  return {
    id: descriptor.id,
    label: (useCheatsheetOverride ? descriptor.cheatsheetLabel : undefined) ?? descriptor.label,
    group: descriptor.group,
    chordText: formatCommandChords(descriptor, mac, useCheatsheetOverride),
    available: availability.available,
    ...(availability.available ? {} : { unavailableReason: availability.reason }),
  };
}

/**
 * The cheatsheet lists every command of the open workspace, grouped and in
 * registry order, including
 * the ones that are unavailable right now -- it is a reference, not a menu, and
 * hiding "Edit side B" until a comparison exists is exactly the discovery
 * problem it exists to solve. Availability still rides along so the view can
 * dim what would not fire.
 */
export function buildCheatsheetSections(
  context: CommandAvailabilityContext,
  mac = false,
): readonly CheatsheetSection[] {
  return KEYBOARD_COMMAND_GROUPS.map((group) => ({
    group,
    rows: KEYBOARD_COMMANDS.filter(
      (descriptor) =>
        descriptor.group === group &&
        !descriptor.hiddenInCheatsheet &&
        belongsToOpenWorkspace(descriptor, context.extractionOpen ?? false),
    ).map((descriptor) => toRow(descriptor, context, mac, true)),
  })).filter((section) => section.rows.length > 0);
}

/**
 * Ranks a query against one row. Lower is better; `null` means no match.
 * Ordering rationale: a label prefix is what someone typing "und" means, a
 * word-start beats a mid-word hit, and the loose subsequence pass last so that
 * "tcm" still finds "Toggle the confidence heatmap" without outranking a real
 * substring hit.
 */
export function scoreCommandMatch(row: CommandRow, query: string): number | null {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return 0;
  }
  const label = row.label.toLowerCase();
  if (label.startsWith(needle)) {
    return 0;
  }
  const wordStart = label.split(/[^a-z0-9]+/).some((word) => word.startsWith(needle));
  if (wordStart) {
    return 1;
  }
  if (label.includes(needle)) {
    return 2;
  }
  // The chord and group are searchable too: "ctrl+s" and "repair" are both
  // plausible things to type when you know the shape but not the name.
  if (row.chordText.toLowerCase().includes(needle) || row.group.toLowerCase().includes(needle)) {
    return 3;
  }
  return isSubsequence(needle, label) ? 4 : null;
}

function isSubsequence(needle: string, haystack: string): boolean {
  let index = 0;
  for (const character of haystack) {
    if (character === needle[index]) {
      index += 1;
      if (index === needle.length) {
        return true;
      }
    }
  }
  return needle.length === 0;
}

/**
 * The palette list: every command, filtered by `query` and ordered runnable
 * first. Unavailable commands stay visible with their reason rather than
 * vanishing -- "why can't I do this?" is the question the palette should
 * answer, and silently omitting the entry answers it badly.
 */
export function buildPaletteRows(
  context: CommandAvailabilityContext,
  query: string,
  mac = false,
): readonly CommandRow[] {
  return KEYBOARD_COMMANDS.map((descriptor, index) => ({
    row: toRow(descriptor, context, mac, false),
    index,
  }))
    .map((entry) => ({ ...entry, score: scoreCommandMatch(entry.row, query) }))
    .filter((entry): entry is typeof entry & { score: number } => entry.score !== null)
    .sort((left, right) => {
      if (left.row.available !== right.row.available) {
        return left.row.available ? -1 : 1;
      }
      if (left.score !== right.score) {
        return left.score - right.score;
      }
      return left.index - right.index;
    })
    .map((entry) => entry.row);
}
