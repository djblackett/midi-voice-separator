/**
 * Workspace settings that outlive one visit: saved with the session so it
 * reopens where the musician left off, but never part of undo, because none of
 * them says anything about which notes form which part.
 */

/** Which notes the piano roll shows, and which of them can be selected. */
export type VisibilityMode =
  /** Only what is left to extract. */
  | "unassigned"
  /** What is left, over faint extracted notes that cannot be selected. */
  | "context"
  /** Everything, coloured by owner and all selectable. */
  | "all"
  /** The active destination track alone, selectable for correction. */
  | "active";

export const VISIBILITY_MODES: readonly {
  readonly id: VisibilityMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "unassigned", label: "Unassigned", hint: "Only the notes still to extract" },
  {
    id: "context",
    label: "With context",
    hint: "Unassigned notes over faint extracted notes; extracted notes cannot be selected",
  },
  { id: "all", label: "All tracks", hint: "Every note in its track colour; all can be selected" },
  {
    id: "active",
    label: "Active track",
    hint: "Only the active destination track, to inspect or correct it",
  },
];

/** What the piano roll shows of a declared tonality. Nothing is drawn without one. */
export interface ScaleGuidance {
  /** Shades the rows of the declared collection. */
  readonly rows: boolean;
  /** Marks the tonic's rows and keys. */
  readonly tonic: boolean;
  /** Marks notes outside the declared collection. */
  readonly outside: boolean;
}

export interface ExtractionWorkspaceSettings {
  readonly isOpen: boolean;
  readonly visibility: VisibilityMode;
  readonly activeTrackId: string | null;
  /** Muted destination tracks, and `UNASSIGNED_LANE_ID` for the remainder. */
  readonly mutedLaneIds: readonly string[];
  readonly arrangementHeight: number;
  readonly exportUnassigned: boolean;
  readonly guidance: ScaleGuidance;
  /** Whether the lane of chords and declared tonalities is shown. */
  readonly harmonyLane: boolean;
}

/** Lane id of the unassigned remainder; never a destination track id. */
export const UNASSIGNED_LANE_ID = "unassigned";

export const DEFAULT_EXTRACTION_WORKSPACE: ExtractionWorkspaceSettings = {
  isOpen: false,
  visibility: "context",
  activeTrackId: null,
  mutedLaneIds: [],
  arrangementHeight: 256,
  exportUnassigned: true,
  guidance: { rows: true, tonic: true, outside: true },
  harmonyLane: false,
};

export function isVisibilityMode(value: unknown): value is VisibilityMode {
  return VISIBILITY_MODES.some((mode) => mode.id === value);
}
