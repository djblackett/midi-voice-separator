/**
 * The keyboard command registry (M14). Bindings are declared separately from
 * the commands they run, and `resolveKeyboardCommand` is the single choke point
 * that turns a key event into an *authorized* command id -- applying the focus
 * guard, binding match, and permission gates (project present, active side
 * editable, comparison open) in one place so no shortcut can fire while typing
 * in a field or bypass the read-only rules. The busy gate and key-repeat policy
 * are layered on in a later slice.
 */
export type KeyboardCommandId =
  | "toggleShortcutHelp"
  | "openCommandPalette"
  | "undo"
  | "redo"
  | "clearSelectionOrExitPaint"
  | "stepFlaggedForward"
  | "stepFlaggedBackward"
  | "toolPencil"
  | "toolBrush"
  | "toolLasso"
  | "toolWand"
  | "toolFollow"
  | "expandSelection"
  | "contractSelection"
  | "brushSmaller"
  | "brushLarger"
  | "toggleConfidenceHeat"
  | "toggleArpeggioFigures"
  | "toggleVoiceThreads"
  | "assignVoice1"
  | "assignVoice2"
  | "assignVoice3"
  | "assignVoice4"
  | "assignVoice5"
  | "assignVoice6"
  | "assignVoice7"
  | "assignVoice8"
  | "assignVoice9"
  | "activateSideA"
  | "activateSideB"
  | "repairTransposeUp"
  | "repairTransposeDown"
  | "repairNudgeEarlier"
  | "repairNudgeLater"
  | "repairResizeEarlier"
  | "repairResizeLater"
  | "repairDelete"
  | "saveSession"
  | ExtractionCommandId;

/** Commands of the part-extraction workspace, run by the workspace itself. */
export type ExtractionCommandId =
  | "extractSelection"
  | "returnToUnassigned"
  | "moveSelectionTo"
  | "toggleTrackFocus"
  | "toggleGhostNotes"
  | "hearActiveTrackOnly"
  | "toggleRapidExtraction"
  | "cycleVisibility"
  | "newDestinationTrack"
  | "newTrackFromSelection"
  | "keepShortNotes"
  | "keepLongNotes"
  | "previousDestination"
  | "nextDestination"
  | "pickDestination1"
  | "pickDestination2"
  | "pickDestination3"
  | "pickDestination4"
  | "pickDestination5"
  | "pickDestination6"
  | "pickDestination7"
  | "pickDestination8"
  | "pickDestination9"
  | "muteDestination"
  | "soloDestination"
  | "toggleExtractionPlayback"
  | "restartPassage"
  | "toggleLoop"
  | "loopSelection"
  | "playSlower"
  | "playFaster"
  | "copyFragment"
  | "pasteFragment"
  | "previewPaste"
  | "auditionMix"
  | "auditionSelectedOnly"
  | "auditionExcludeSelected"
  | "switchMonitor"
  | "hearBothSources"
  | "toggleWaveform"
  | "selectAllVisible"
  | "selectSamePitch"
  | "selectSamePitchClass"
  | "selectOutsideScale"
  | "refineOutsideScale"
  | "toggleIntentional"
  | "toggleChromaticReview"
  | "toggleTonalityPanel"
  | "toggleHarmonyLane"
  | "stepNoteEarlier"
  | "stepNoteLater"
  | "stepNoteHigher"
  | "stepNoteLower"
  | "extendNoteEarlier"
  | "extendNoteLater"
  | "extendNoteHigher"
  | "extendNoteLower"
  | "zoomTimeIn"
  | "zoomTimeOut"
  | "zoomTimeFit"
  | "previousTimelinePage"
  | "nextTimelinePage"
  | "revealPlayhead"
  | "reselectPrevious"
  | "invertSelection"
  | "toggleEditTool"
  | "transposeSelectionUp"
  | "transposeSelectionDown"
  | "octaveSelectionUp"
  | "octaveSelectionDown"
  | "nudgeSelectionEarlier"
  | "nudgeSelectionLater"
  | "shortenSelection"
  | "lengthenSelection"
  | "deleteSelectedNotes"
  | "joinSelectedNotes"
  | "splitSelectedNotes"
  | "editNoteProperties"
  | "leaveSelectionOrRapid"
  | SculptingCommandId
  | SelectionToolCommandId;

/** Experimental tools that reshape a passage before anything is changed. */
export type SculptingCommandId = "stretchTime" | "applySculpting" | "hearOriginal";

/** Choosing notes with musical tools. Most are reached through the Select menu's letters. */
export type SelectionToolCommandId =
  | "openSelectMenu"
  | "growSelection"
  | "stepBackSelection"
  | "narrowToolReach"
  | "widenToolReach"
  | "openStructure"
  | "openSuggestions"
  | "openEvaluation"
  | "useBoxTool"
  | "useLassoTool"
  | "useBrushTool"
  | "useConnectedTool"
  | "useLineTool"
  | "combineReplace"
  | "combineAdd"
  | "combineRemove"
  | "combineCommon"
  | "selectChord"
  | "selectOnset"
  | "selectRelease"
  | "selectConnected"
  | "selectLine"
  | "selectArpeggio"
  | "selectBar"
  | "selectRepeats"
  | "keepTopLine"
  | "keepBottomLine"
  | "selectInLoop"
  | "selectInView"
  | "selectByRule";

/** A modifier of `undefined` means "don't care"; `true`/`false` must match. */
export interface KeyChord {
  readonly key: string;
  readonly ctrlOrMeta?: boolean;
  readonly shift?: boolean;
  readonly alt?: boolean;
}

export interface KeyboardEventLike {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly repeat: boolean;
}

export interface KeyboardContext {
  readonly focusInEditableField: boolean;
  readonly hasProject: boolean;
  /** False in the read-only diff view (the active side cannot be edited). */
  readonly activeSideEditable: boolean;
  /** An async editor operation (e.g. a re-run) is in flight. */
  readonly busy: boolean;
  /** A comparison workspace is open (side switching only applies then). */
  readonly comparisonOpen: boolean;
  /** Repair bindings are active only in piano-only Repair mode. */
  readonly repairMode?: boolean;
  /** Repair bindings require an authorized selected note. */
  readonly hasRepairSelection?: boolean;
  /** The part-extraction workspace is open in place of the separation editor. */
  readonly extractionOpen?: boolean;
  /** A sculpting tool is open, with a proposal that can be applied or compared. */
  readonly sculptingOpen?: boolean;
}

/**
 * Cheatsheet/palette sections, in the order they are presented. Declared here
 * so the two surfaces cannot disagree about grouping or ordering.
 */
export const KEYBOARD_COMMAND_GROUPS = [
  "Help",
  "Session",
  "Editing",
  "Selection & review",
  "Paint tools",
  "Voices",
  "Note repair",
  "View",
  "Comparison",
  "Part extraction",
  "Selection tools",
  "Note editing",
  "Sculpting (experimental)",
  "Harmony",
  "Reference recording",
] as const;

export type KeyboardCommandGroup = (typeof KEYBOARD_COMMAND_GROUPS)[number];

interface CommandSpec {
  readonly id: KeyboardCommandId;
  /** `null` for a command that has no key of its own. */
  readonly chord: KeyChord | null;
  /** The keys that reach it through a menu, for the reference: "Z, then C". */
  readonly menuKeys?: string;
  /** Human-readable name, shown in the cheatsheet and the command palette. */
  readonly label: string;
  readonly group: KeyboardCommandGroup;
  /** Requires a loaded project. */
  readonly requiresProject: boolean;
  /** Blocked when the active side is read-only (the diff view). */
  readonly requiresEditable: boolean;
  /** Only applies while a comparison is open. */
  readonly requiresComparison?: boolean;
  /** Mutates the document (used by the busy gate). */
  readonly mutating: boolean;
  /** Allowed to fire on auto-repeat when the key is held. */
  readonly repeatable?: boolean;
  readonly requiresRepairMode?: boolean;
  readonly requiresRepairSelection?: boolean;
  /** Leaves its key alone until a sculpting tool is open: Enter belongs to buttons too. */
  readonly requiresSculpting?: boolean;
  /**
   * Cheatsheet-only overrides. A family of near-identical bindings (the nine
   * voice-assign keys) collapses to one row there, while every member stays
   * individually runnable from the palette.
   */
  readonly cheatsheetLabel?: string;
  readonly cheatsheetChord?: string;
  readonly hiddenInCheatsheet?: boolean;
}

const repairSpecs: readonly CommandSpec[] = [
  {
    id: "repairTransposeUp",
    chord: { key: "ArrowUp", shift: false },
    label: "Transpose note up a semitone",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
  {
    id: "repairTransposeDown",
    chord: { key: "ArrowDown", shift: false },
    label: "Transpose note down a semitone",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
  {
    id: "repairNudgeEarlier",
    chord: { key: "ArrowLeft", shift: false },
    label: "Nudge note earlier",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
  {
    id: "repairNudgeLater",
    chord: { key: "ArrowRight", shift: false },
    label: "Nudge note later",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
  {
    id: "repairResizeEarlier",
    chord: { key: "ArrowLeft", shift: true },
    label: "Shorten note",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
  {
    id: "repairResizeLater",
    chord: { key: "ArrowRight", shift: true },
    label: "Lengthen note",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
  {
    id: "repairDelete",
    chord: { key: "Delete" },
    label: "Delete note",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
  {
    id: "repairDelete",
    chord: { key: "Backspace" },
    label: "Delete note",
    group: "Note repair",
    requiresProject: true,
    requiresEditable: true,
    mutating: true,
    requiresRepairMode: true,
    requiresRepairSelection: true,
  },
];
const assignVoiceSpecs: CommandSpec[] = Array.from({ length: 9 }, (_, index) => ({
  id: `assignVoice${index + 1}` as KeyboardCommandId,
  chord: { key: String(index + 1) },
  label: `Assign selection to voice ${index + 1}`,
  group: "Voices",
  requiresProject: true,
  requiresEditable: true,
  mutating: true,
  repeatable: true,
  // One collapsed cheatsheet row stands in for all nine.
  cheatsheetLabel:
    index === 0 ? "Assign selection to a voice (or pick the paint voice)" : undefined,
  cheatsheetChord: index === 0 ? "1 ... 9" : undefined,
  hiddenInCheatsheet: index > 0,
}));

function extractionSpec(
  id: ExtractionCommandId,
  key: string,
  label: string,
  options: {
    readonly shift?: boolean;
    readonly ctrlOrMeta?: boolean;
    readonly alt?: boolean;
    readonly mutating?: boolean;
    readonly repeatable?: boolean;
    readonly group?:
      | "Part extraction"
      | "Note editing"
      | "Harmony"
      | "Reference recording"
      | "Selection tools"
      | "Sculpting (experimental)";
  } = {},
): CommandSpec {
  return {
    id,
    chord: {
      key,
      ctrlOrMeta: options.ctrlOrMeta ?? false,
      alt: options.alt ?? false,
      shift: options.shift,
    },
    label,
    group: options.group ?? "Part extraction",
    requiresProject: true,
    requiresEditable: options.mutating ?? false,
    mutating: options.mutating ?? false,
    repeatable: options.repeatable,
  };
}

/** Commands of the Select menu, with the letter each has there. */
const SELECT_MENU: readonly (readonly [SelectionToolCommandId, string | null, string])[] = [
  ["selectChord", "C", "Select the chord: notes starting and ending together"],
  ["selectOnset", "O", "Select notes starting together"],
  ["selectRelease", "R", "Select notes ending together"],
  ["selectConnected", "P", "Select connected notes (close in pitch and time)"],
  ["selectLine", "N", "Select the line through the selection"],
  ["selectArpeggio", "A", "Select the arpeggio"],
  ["selectBar", "G", "Select the bar"],
  ["selectRepeats", "E", "Select the same notes in other bars"],
  ["keepTopLine", "U", "Keep the highest sounding line of the selection"],
  ["keepBottomLine", "D", "Keep the lowest sounding line of the selection"],
  ["selectInLoop", "I", "Select the notes in the loop"],
  ["selectInView", "V", "Select the notes in view"],
  ["selectByRule", "Q", "Find notes by pitch, bar, length, channel and more"],
  ["useBoxTool", "M", "Box selection tool"],
  ["useLassoTool", "L", "Lasso selection tool"],
  ["useBrushTool", "B", "Brush selection tool"],
  ["useConnectedTool", "W", "Connected-notes tool (magic wand)"],
  ["useLineTool", "F", "Follow-line selection tool"],
  ["combineReplace", "1", "Combine selections: new selection"],
  ["combineAdd", "2", "Combine selections: add"],
  ["combineRemove", "3", "Combine selections: remove"],
  ["combineCommon", "4", "Combine selections: keep common notes"],
  ["openEvaluation", null, "Evaluate the tools: record what worked (local only)"],
];

function selectionToolSpecs(): CommandSpec[] {
  const spec = (id: SelectionToolCommandId, key: string, label: string, options = {}) =>
    extractionSpec(id, key, label, { group: "Selection tools", ...options });
  return [
    spec("openSelectMenu", "z", "Select… (musical objects, tools and rules)", { shift: false }),
    spec("growSelection", "e", "Grow the selection to the next musical object", {
      shift: true,
      repeatable: true,
    }),
    spec("stepBackSelection", "z", "Step back to the selection before growing", {
      shift: true,
      repeatable: true,
    }),
    spec("narrowToolReach", "{", "Smaller brush, or smaller pitch steps", { repeatable: true }),
    spec("widenToolReach", "}", "Larger brush, or larger pitch steps", { repeatable: true }),
    spec("openStructure", "k", "Musical structure: motifs, ostinatos, keys, chords", {
      shift: true,
    }),
    spec("openSuggestions", "j", "Suggestions for unassigned notes", { shift: true }),
    ...SELECT_MENU.map(
      ([id, key, label]): CommandSpec => ({
        id,
        chord: null,
        menuKeys: key ? `Z, then ${key}` : undefined,
        label,
        group: "Selection tools",
        requiresProject: true,
        requiresEditable: false,
        mutating: false,
      }),
    ),
  ];
}

const extractionSpecs: readonly CommandSpec[] = [
  extractionSpec("extractSelection", "x", "Extract or move selection to the destination track", {
    mutating: true,
  }),
  extractionSpec("returnToUnassigned", "u", "Return selection to unassigned", { mutating: true }),
  extractionSpec("moveSelectionTo", "t", "Move selection to… (choose any track)", {
    shift: false,
    mutating: true,
  }),
  extractionSpec("toggleTrackFocus", "f", "Focus the active track in the main editor, or return"),
  extractionSpec("toggleGhostNotes", "g", "Hide or show ghost notes behind the focused track"),
  extractionSpec("hearActiveTrackOnly", "l", "Hear only the active track (again to return)"),
  extractionSpec("toggleRapidExtraction", "r", "Toggle rapid extraction"),
  extractionSpec("cycleVisibility", "v", "Next visibility mode (in focus: next ghost notes)"),
  extractionSpec("newDestinationTrack", "n", "New destination track", {
    shift: false,
    mutating: true,
  }),
  extractionSpec("newTrackFromSelection", "n", "New destination track from selection", {
    shift: true,
    mutating: true,
  }),
  extractionSpec("previousDestination", "[", "Previous destination track", { repeatable: true }),
  extractionSpec("nextDestination", "]", "Next destination track", { repeatable: true }),
  extractionSpec("keepShortNotes", ",", "Keep only the short notes of the selection"),
  extractionSpec("keepLongNotes", ".", "Keep only the long notes of the selection"),
  ...Array.from(
    { length: 9 },
    (_, index): CommandSpec => ({
      ...extractionSpec(
        `pickDestination${index + 1}` as ExtractionCommandId,
        String(index + 1),
        `Make track ${index + 1} the destination`,
      ),
      cheatsheetLabel: index === 0 ? "Make a track the destination" : undefined,
      cheatsheetChord: index === 0 ? "1 ... 9" : undefined,
      hiddenInCheatsheet: index > 0,
    }),
  ),
  extractionSpec("muteDestination", "m", "Mute the destination track", { shift: false }),
  extractionSpec("soloDestination", "s", "Solo the destination track"),
  extractionSpec("toggleExtractionPlayback", " ", "Play, or end playback", { shift: false }),
  extractionSpec("restartPassage", " ", "Play again from the start of the loop or passage", {
    shift: true,
  }),
  extractionSpec("toggleLoop", "c", "Loop on or off (cycle); the region is kept", {
    shift: false,
  }),
  extractionSpec("loopSelection", "c", "Loop the selected passage", { shift: true }),
  extractionSpec("playSlower", "<", "Play slower"),
  extractionSpec("playFaster", ">", "Play faster"),
  extractionSpec("copyFragment", "c", "Copy selected notes", { ctrlOrMeta: true, shift: false }),
  extractionSpec("pasteFragment", "v", "Paste at playhead", {
    ctrlOrMeta: true,
    shift: false,
    mutating: true,
  }),
  extractionSpec("previewPaste", "v", "Paste options (beat, bar or onset)", {
    mutating: true,
    ctrlOrMeta: true,
    shift: true,
  }),
  extractionSpec("auditionMix", "m", "Mix + Selection (again to return)", { shift: true }),
  extractionSpec("auditionSelectedOnly", "i", "Hear only the selected notes (again to return)"),
  extractionSpec(
    "auditionExcludeSelected",
    "o",
    "Hear all but the selected notes (again to return)",
    { shift: false },
  ),
  extractionSpec("switchMonitor", "a", "Switch between recording and MIDI (A/B)", {
    group: "Reference recording",
    shift: false,
    ctrlOrMeta: false,
  }),
  extractionSpec("hearBothSources", "a", "Hear recording and MIDI together (again to return)", {
    group: "Reference recording",
    shift: true,
    ctrlOrMeta: false,
  }),
  extractionSpec("toggleWaveform", "b", "Show or hide the recording's waveform", {
    group: "Reference recording",
  }),
  extractionSpec("selectAllVisible", "a", "Select every selectable note shown", {
    ctrlOrMeta: true,
    shift: false,
  }),
  extractionSpec("selectSamePitch", "a", "Select same pitch (every such note in the same part)", {
    ctrlOrMeta: true,
    shift: true,
  }),
  ...(
    [
      ["toggleTonalityPanel", "y", "Declare a key or mode, or close its panel"],
      ["selectSamePitchClass", "p", "Select same pitch class"],
      ["selectOutsideScale", "q", "Select notes outside the declared scale"],
      ["refineOutsideScale", "q", "Keep only the selected notes outside the declared scale"],
      [
        "toggleIntentional",
        "d",
        "Mark the selected notes outside the scale as intentional, or clear",
      ],
      ["toggleChromaticReview", "w", "Review the notes outside the scale, or close the review"],
      ["toggleHarmonyLane", "h", "Show or hide the harmony lane (chords and tonalities)"],
    ] as const
  ).map(([id, key, label]) =>
    extractionSpec(id, key, label, {
      group: "Harmony",
      mutating: id === "toggleIntentional",
      shift: id === "refineOutsideScale",
    }),
  ),
  extractionSpec("stepNoteEarlier", "ArrowLeft", "Select the previous note", {
    ctrlOrMeta: true,
    shift: false,
    repeatable: true,
  }),
  extractionSpec("stepNoteLater", "ArrowRight", "Select the next note", {
    ctrlOrMeta: true,
    shift: false,
    repeatable: true,
  }),
  extractionSpec("stepNoteHigher", "ArrowUp", "Select the next higher sounding note", {
    ctrlOrMeta: true,
    shift: false,
    repeatable: true,
  }),
  extractionSpec("stepNoteLower", "ArrowDown", "Select the next lower sounding note", {
    ctrlOrMeta: true,
    shift: false,
    repeatable: true,
  }),
  extractionSpec("extendNoteEarlier", "ArrowLeft", "Extend selection to the previous note", {
    ctrlOrMeta: true,
    shift: true,
    repeatable: true,
  }),
  extractionSpec("extendNoteLater", "ArrowRight", "Extend selection to the next note", {
    ctrlOrMeta: true,
    shift: true,
    repeatable: true,
  }),
  extractionSpec("extendNoteHigher", "ArrowUp", "Extend selection to a higher sounding note", {
    ctrlOrMeta: true,
    shift: true,
    repeatable: true,
  }),
  extractionSpec("extendNoteLower", "ArrowDown", "Extend selection to a lower sounding note", {
    ctrlOrMeta: true,
    shift: true,
    repeatable: true,
  }),
  extractionSpec("zoomTimeIn", "=", "Zoom in on time", { repeatable: true }),
  extractionSpec("zoomTimeIn", "+", "Zoom in on time", { repeatable: true }),
  extractionSpec("zoomTimeOut", "-", "Zoom out on time", { repeatable: true }),
  extractionSpec("zoomTimeFit", "0", "Show the whole piece"),
  extractionSpec("previousTimelinePage", "PageUp", "Previous timeline page", { repeatable: true }),
  extractionSpec("nextTimelinePage", "PageDown", "Next timeline page", { repeatable: true }),
  extractionSpec("revealPlayhead", "Home", "Center the timeline on the playhead"),
  extractionSpec("reselectPrevious", "d", "Reselect the previous selection", {
    ctrlOrMeta: true,
    shift: true,
  }),
  extractionSpec("invertSelection", "i", "Invert the selection among the shown notes", {
    ctrlOrMeta: true,
    shift: false,
  }),
  extractionSpec(
    "leaveSelectionOrRapid",
    "Escape",
    "Clear selection, then leave rapid extraction, note editing or the focused track",
  ),
  ...selectionToolSpecs(),
  ...noteEditingSpecs(),
  extractionSpec("stretchTime", "t", "Stretch the selected passage in time, or leave the tool", {
    group: "Sculpting (experimental)",
    shift: true,
    mutating: true,
  }),
  {
    ...extractionSpec("applySculpting", "Enter", "Apply the stretch", {
      group: "Sculpting (experimental)",
      shift: false,
      mutating: true,
    }),
    requiresSculpting: true,
  },
  {
    ...extractionSpec("hearOriginal", "o", "Hear the original (hold, or tap to stay on it)", {
      group: "Sculpting (experimental)",
      shift: true,
    }),
    requiresSculpting: true,
  },
];

/** W2: note-content edits in the reconstruction roll. All act on the selection. */
function noteEditingSpecs(): CommandSpec[] {
  const edit = (
    id: ExtractionCommandId,
    key: string,
    label: string,
    options: { shift?: boolean; alt?: boolean; repeatable?: boolean; mutating?: boolean } = {},
  ) =>
    extractionSpec(id, key, label, {
      group: "Note editing",
      mutating: options.mutating ?? true,
      ...options,
    });
  return [
    edit("toggleEditTool", "e", "Edit notes on the roll (tap to latch, hold for a moment)", {
      shift: false,
      mutating: false,
    }),
    // The plain arrows, as in most editors; with Alt, as they first were.
    ...[false, true].flatMap((alt) => [
      edit("transposeSelectionUp", "ArrowUp", "Transpose the selection up a semitone", {
        alt,
        shift: false,
        repeatable: true,
      }),
      edit("transposeSelectionDown", "ArrowDown", "Transpose the selection down a semitone", {
        alt,
        shift: false,
        repeatable: true,
      }),
      edit("octaveSelectionUp", "ArrowUp", "Transpose the selection up an octave", {
        alt,
        shift: true,
        repeatable: true,
      }),
      edit("octaveSelectionDown", "ArrowDown", "Transpose the selection down an octave", {
        alt,
        shift: true,
        repeatable: true,
      }),
      edit("nudgeSelectionEarlier", "ArrowLeft", "Move the selection one snap step earlier", {
        alt,
        shift: false,
        repeatable: true,
      }),
      edit("nudgeSelectionLater", "ArrowRight", "Move the selection one snap step later", {
        alt,
        shift: false,
        repeatable: true,
      }),
      edit("shortenSelection", "ArrowLeft", "Shorten the selected notes by one snap step", {
        alt,
        shift: true,
        repeatable: true,
      }),
      edit("lengthenSelection", "ArrowRight", "Lengthen the selected notes by one snap step", {
        alt,
        shift: true,
        repeatable: true,
      }),
    ]),
    edit("deleteSelectedNotes", "Delete", "Delete the selected notes"),
    edit("deleteSelectedNotes", "Backspace", "Delete the selected notes"),
    edit("joinSelectedNotes", "j", "Join selected same-pitch fragments", { shift: false }),
    edit("splitSelectedNotes", "k", "Split the selected notes at the playhead", {
      shift: false,
    }),
    edit("editNoteProperties", "Enter", "Edit the selected notes' velocity", {
      alt: true,
      mutating: false,
    }),
  ];
}

// Declared in priority order; the first matching, permitted spec wins.
const COMMAND_SPECS: readonly CommandSpec[] = [
  {
    // The two discovery surfaces are themselves commands, so they appear in the
    // cheatsheet they open and gate on nothing -- they must work on first run,
    // before any project exists.
    id: "toggleShortcutHelp",
    chord: { key: "?" },
    label: "Keyboard shortcuts",
    group: "Help",
    requiresProject: false,
    requiresEditable: false,
    mutating: false,
  },
  {
    id: "openCommandPalette",
    chord: { key: "k", ctrlOrMeta: true },
    label: "Command palette",
    group: "Help",
    requiresProject: false,
    requiresEditable: false,
    mutating: false,
  },
  {
    // Undo/redo are authorized at the resolver (M14): they mutate, so they are
    // blocked when the active side is read-only (the diff view), the same way
    // the editing shortcuts are.
    id: "redo",
    chord: { key: "z", ctrlOrMeta: true, shift: true },
    label: "Redo",
    group: "Editing",
    requiresProject: false,
    requiresEditable: true,
    mutating: true,
    repeatable: true,
  },
  {
    id: "undo",
    chord: { key: "z", ctrlOrMeta: true, shift: false },
    label: "Undo",
    group: "Editing",
    requiresProject: false,
    requiresEditable: true,
    mutating: true,
    repeatable: true,
  },
  {
    id: "clearSelectionOrExitPaint",
    chord: { key: "Escape" },
    label: "Clear selection, or leave paint mode",
    group: "Selection & review",
    requiresProject: false,
    requiresEditable: false,
    mutating: false,
  },
  {
    // Saving is not an edit: it stays available in the read-only diff view and
    // while a re-run is in flight, where it simply captures the current
    // (consistent) document rather than the pending result.
    id: "saveSession",
    chord: { key: "s", ctrlOrMeta: true, shift: false },
    label: "Save session",
    group: "Session",
    requiresProject: true,
    requiresEditable: false,
    mutating: false,
  },
  {
    // Alt+A / Alt+B switch the active (edited) side; non-mutating navigation,
    // allowed even in the read-only diff view, and clear of bare `B` (Brush).
    id: "activateSideA",
    chord: { key: "a", alt: true },
    label: "Edit side A",
    group: "Comparison",
    requiresProject: true,
    requiresEditable: false,
    requiresComparison: true,
    mutating: false,
  },
  {
    id: "activateSideB",
    chord: { key: "b", alt: true },
    label: "Edit side B",
    group: "Comparison",
    requiresProject: true,
    requiresEditable: false,
    requiresComparison: true,
    mutating: false,
  },
  {
    id: "stepFlaggedBackward",
    chord: { key: "Tab", shift: true },
    label: "Previous flagged note",
    group: "Selection & review",
    requiresProject: false,
    requiresEditable: true,
    mutating: false,
    repeatable: true,
  },
  {
    id: "stepFlaggedForward",
    chord: { key: "Tab", shift: false },
    label: "Next flagged note",
    group: "Selection & review",
    requiresProject: false,
    requiresEditable: true,
    mutating: false,
    repeatable: true,
  },
  {
    id: "toolPencil",
    chord: { key: "p", ctrlOrMeta: false, alt: false },
    label: "Pencil tool",
    group: "Paint tools",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    id: "toolBrush",
    chord: { key: "b", ctrlOrMeta: false, alt: false },
    label: "Brush tool",
    group: "Paint tools",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    id: "toolLasso",
    chord: { key: "l", ctrlOrMeta: false, alt: false },
    label: "Lasso tool",
    group: "Paint tools",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    id: "toolWand",
    chord: { key: "w", ctrlOrMeta: false, alt: false },
    label: "Magic wand tool",
    group: "Paint tools",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    id: "toolFollow",
    chord: { key: "f", ctrlOrMeta: false, alt: false },
    label: "Follow-line brush",
    group: "Paint tools",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    id: "brushSmaller",
    chord: { key: "[" },
    label: "Smaller brush",
    group: "Paint tools",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
    repeatable: true,
  },
  {
    id: "brushLarger",
    chord: { key: "]" },
    label: "Larger brush",
    group: "Paint tools",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
    repeatable: true,
  },
  {
    id: "toggleConfidenceHeat",
    chord: { key: "h", ctrlOrMeta: false, alt: false },
    label: "Toggle the confidence heatmap",
    group: "View",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    // Bare `A`; `Alt+A` remains "Edit side A". The registry matches
    // modifiers explicitly, so the two cannot collide, and the cheatsheet
    // lists both chords side by side.
    id: "toggleArpeggioFigures",
    chord: { key: "a", ctrlOrMeta: false, alt: false },
    label: "Toggle arpeggio figures",
    group: "View",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    id: "toggleVoiceThreads",
    chord: { key: "t", ctrlOrMeta: false, alt: false },
    label: "Toggle voice threads",
    group: "View",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
  },
  {
    id: "expandSelection",
    chord: { key: "e", ctrlOrMeta: false, alt: false, shift: false },
    label: "Expand selection to the next musical object",
    group: "Selection & review",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
    repeatable: true,
  },
  {
    id: "contractSelection",
    chord: { key: "e", ctrlOrMeta: false, alt: false, shift: true },
    label: "Contract selection back down",
    group: "Selection & review",
    requiresProject: true,
    requiresEditable: true,
    mutating: false,
    repeatable: true,
  },
  ...assignVoiceSpecs,
  ...repairSpecs,
  ...extractionSpecs,
];

const EXTRACTION_COMMAND_IDS: ReadonlySet<string> = new Set(extractionSpecs.map(({ id }) => id));

export function isExtractionCommand(id: KeyboardCommandId): id is ExtractionCommandId {
  return EXTRACTION_COMMAND_IDS.has(id);
}

const SHARED_GROUPS: ReadonlySet<KeyboardCommandGroup> = new Set(["Help", "Session", "Editing"]);
const EXTRACTION_GROUPS: ReadonlySet<KeyboardCommandGroup> = new Set([
  "Part extraction",
  "Selection tools",
  "Note editing",
  "Sculpting (experimental)",
  "Harmony",
  "Reference recording",
]);

/**
 * The two workspaces are never open together, so they may give one key two
 * meanings. Deciding by group means a new command cannot leak into the other
 * workspace by omission.
 */
export function belongsToOpenWorkspace(
  spec: { readonly group: KeyboardCommandGroup },
  extractionOpen: boolean,
): boolean {
  return SHARED_GROUPS.has(spec.group) || EXTRACTION_GROUPS.has(spec.group) === extractionOpen;
}

function matchesModifier(required: boolean | undefined, actual: boolean): boolean {
  return required === undefined || required === actual;
}

function chordMatches(event: KeyboardEventLike, chord: KeyChord): boolean {
  if (event.key.toLowerCase() !== chord.key.toLowerCase()) {
    return false;
  }
  const ctrlOrMeta = event.ctrlKey || event.metaKey;
  return (
    matchesModifier(chord.ctrlOrMeta, ctrlOrMeta) &&
    matchesModifier(chord.shift, event.shiftKey) &&
    matchesModifier(chord.alt, event.altKey)
  );
}

/**
 * Resolves a key event to the authorized command id it should run, or `null`
 * when no permitted command matches. Finer, command-specific applicability
 * (e.g. a flagged note exists, paint mode is active, a selection is present)
 * stays with the command's run-function, which no-ops when unmet -- exactly as
 * the pre-registry handlers did.
 */
export function resolveKeyboardCommand(
  event: KeyboardEventLike,
  context: KeyboardContext,
): KeyboardCommandId | null {
  if (context.focusInEditableField) {
    return null;
  }
  const spec = COMMAND_SPECS.find(
    (candidate) =>
      belongsToOpenWorkspace(candidate, context.extractionOpen ?? false) &&
      candidate.chord !== null &&
      chordMatches(event, candidate.chord),
  );
  if (!spec) {
    return null;
  }
  // Key-repeat policy: holding a key auto-repeats the event; only commands that
  // opt in (undo/redo, brush size, voice assign, flagged stepping) should fire
  // repeatedly. Toggles and tool switches fire once per press.
  if (event.repeat && !spec.repeatable) {
    return null;
  }
  if (permissionFailure(spec, context) !== null) {
    return null;
  }
  return spec.id;
}

/**
 * The permission gates, minus the focus guard -- the focus guard is about the
 * keyboard *route* into a command (never fire while typing), not about whether
 * the command applies, so the palette (whose own filter box holds focus) must
 * not be judged by it.
 */
export type CommandAvailabilityContext = Omit<KeyboardContext, "focusInEditableField">;

/** Why a command cannot run right now, or `null` when it can. */
function permissionFailure(spec: CommandSpec, context: CommandAvailabilityContext): string | null {
  if (!belongsToOpenWorkspace(spec, context.extractionOpen ?? false)) {
    return context.extractionOpen
      ? "Only in the separation editor"
      : "Only in the part-extraction workspace";
  }
  if (spec.requiresRepairMode && !context.repairMode) {
    return "Only in note repair mode";
  }
  if (spec.requiresRepairSelection && !context.hasRepairSelection) {
    return "Select a note first";
  }
  if (spec.requiresSculpting && !context.sculptingOpen) {
    return "Only while a sculpting tool is open";
  }
  if (spec.requiresProject && !context.hasProject) {
    return "Load a project first";
  }
  if (spec.requiresComparison && !context.comparisonOpen) {
    return "Only while comparing A/B";
  }
  if (spec.requiresEditable && !context.activeSideEditable) {
    return "The active side is read-only";
  }
  return null;
}

/**
 * A command as the cheatsheet and palette see it: one row per command id, with
 * every chord that runs it (`repairDelete` answers to both Delete and
 * Backspace). Built from the same specs the resolver uses, so the two surfaces
 * cannot drift from what the keyboard actually does.
 */
export interface KeyboardCommandDescriptor {
  readonly id: KeyboardCommandId;
  readonly label: string;
  readonly group: KeyboardCommandGroup;
  readonly chords: readonly KeyChord[];
  readonly menuKeys?: string;
  readonly cheatsheetLabel?: string;
  readonly cheatsheetChord?: string;
  readonly hiddenInCheatsheet: boolean;
}

function buildDescriptors(): readonly KeyboardCommandDescriptor[] {
  const byId = new Map<KeyboardCommandId, KeyboardCommandDescriptor>();
  for (const spec of COMMAND_SPECS) {
    const existing = byId.get(spec.id);
    if (existing) {
      byId.set(spec.id, {
        ...existing,
        chords: [...existing.chords, ...(spec.chord ? [spec.chord] : [])],
      });
      continue;
    }
    byId.set(spec.id, {
      id: spec.id,
      label: spec.label,
      group: spec.group,
      chords: spec.chord ? [spec.chord] : [],
      menuKeys: spec.menuKeys,
      cheatsheetLabel: spec.cheatsheetLabel,
      cheatsheetChord: spec.cheatsheetChord,
      hiddenInCheatsheet: spec.hiddenInCheatsheet ?? false,
    });
  }
  return Array.from(byId.values());
}

export const KEYBOARD_COMMANDS: readonly KeyboardCommandDescriptor[] = buildDescriptors();

/** Whether the command may run in this context, and why not when it may not. */
export function describeCommandAvailability(
  id: KeyboardCommandId,
  context: CommandAvailabilityContext,
): { readonly available: true } | { readonly available: false; readonly reason: string } {
  // Every spec for an id carries the same gates; the first is representative.
  const spec = COMMAND_SPECS.find((candidate) => candidate.id === id);
  if (!spec) {
    return { available: false, reason: "Unknown command" };
  }
  const reason = permissionFailure(spec, context);
  return reason === null ? { available: true } : { available: false, reason };
}

const KEY_LABELS: Record<string, string> = {
  arrowup: "Up",
  arrowdown: "Down",
  arrowleft: "Left",
  arrowright: "Right",
  escape: "Esc",
  delete: "Del",
  " ": "Space",
};

function formatKey(key: string): string {
  const named = KEY_LABELS[key.toLowerCase()];
  if (named) {
    return named;
  }
  return key.length === 1 ? key.toUpperCase() : key;
}

/**
 * Renders a chord for display. `mac` swaps in the platform's modifier names --
 * `ctrlOrMeta` genuinely means Cmd on macOS, so showing "Ctrl" there would be a
 * lie about what the app accepts.
 */
export function formatKeyChord(chord: KeyChord, mac = false): string {
  const parts: string[] = [];
  if (chord.ctrlOrMeta) {
    parts.push(mac ? "Cmd" : "Ctrl");
  }
  if (chord.alt) {
    parts.push(mac ? "Option" : "Alt");
  }
  if (chord.shift) {
    parts.push("Shift");
  }
  parts.push(formatKey(chord.key));
  return parts.join("+");
}

/** The chord text for a command row: the cheatsheet override, or every chord. */
export function formatCommandChords(
  descriptor: KeyboardCommandDescriptor,
  mac = false,
  useCheatsheetOverride = false,
): string {
  if (useCheatsheetOverride && descriptor.cheatsheetChord) {
    return descriptor.cheatsheetChord;
  }
  return [
    ...descriptor.chords.map((chord) => formatKeyChord(chord, mac)),
    ...(descriptor.menuKeys ? [descriptor.menuKeys] : []),
  ].join(" or ");
}

/** Which workspace a binding can fire in: one of them, or both. */
function bindingScope(group: KeyboardCommandGroup): "both" | "extraction" | "editor" {
  if (SHARED_GROUPS.has(group)) return "both";
  return EXTRACTION_GROUPS.has(group) ? "extraction" : "editor";
}

function modifiersOverlap(a: boolean | undefined, b: boolean | undefined): boolean {
  return a === undefined || b === undefined || a === b;
}

/** Whether one key event could match both chords. */
function chordsOverlap(a: KeyChord, b: KeyChord): boolean {
  return (
    a.key.toLowerCase() === b.key.toLowerCase() &&
    modifiersOverlap(a.ctrlOrMeta, b.ctrlOrMeta) &&
    modifiersOverlap(a.shift, b.shift) &&
    modifiersOverlap(a.alt, b.alt)
  );
}

export interface KeyboardConflict {
  readonly chord: string;
  /** The command that wins, by registry order. */
  readonly winner: KeyboardCommandId;
  /** The command that the same key event can never reach when the winner is permitted. */
  readonly shadowed: KeyboardCommandId;
}

/**
 * Pairs of different commands that one key event could resolve to in the same
 * workspace. The resolver takes the first permitted spec, so such a pair means
 * one command silently hides the other. Gates that differ (repair mode,
 * comparison) do not excuse a pair: a gate only lets the second command fire
 * when the first is unavailable, which is exactly the hard-to-learn case.
 */
export function findKeyboardConflicts(
  specs: readonly Pick<CommandSpec, "id" | "chord" | "group">[] = COMMAND_SPECS,
): readonly KeyboardConflict[] {
  const conflicts: KeyboardConflict[] = [];
  specs.forEach((first, index) => {
    for (const second of specs.slice(index + 1)) {
      if (first.id === second.id || !first.chord || !second.chord) continue;
      if (!chordsOverlap(first.chord, second.chord)) continue;
      const a = bindingScope(first.group);
      const b = bindingScope(second.group);
      if (a !== "both" && b !== "both" && a !== b) continue;
      conflicts.push({ chord: formatKeyChord(first.chord), winner: first.id, shadowed: second.id });
    }
  });
  return conflicts;
}
