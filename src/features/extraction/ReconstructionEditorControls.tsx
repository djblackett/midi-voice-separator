import type { ReactNode } from "react";
import type { DestinationTrack } from "../../domain/midi/partExtraction";
import { VISIBILITY_MODES, type VisibilityMode } from "./extractionSettings";
import { SNAP_DENOMINATORS, type SnapMode, type SnapSettings } from "./noteEditing";
import { REFINE_KINDS, type RefineKind } from "./refineSelection";

const SNAP_LABELS: Record<SnapMode, string> = {
  off: "Off",
  relative: "Relative",
  grid: "Grid",
};

function snapValue(snap: SnapSettings): string {
  return snap.mode === "off" ? "off" : `${snap.mode}-${snap.denominator}`;
}

function parseSnap(value: string, current: SnapSettings): SnapSettings {
  if (value === "off") return { ...current, mode: "off" };
  const [mode, denominator] = value.split("-");
  return {
    mode: mode === "grid" ? "grid" : "relative",
    denominator: SNAP_DENOMINATORS.find((entry) => String(entry) === denominator) ?? 16,
  };
}

interface EditorControlsProps {
  readonly tracks: readonly DestinationTrack[];
  readonly activeTrack: DestinationTrack | null;
  readonly visibility: VisibilityMode;
  readonly rapid: boolean;
  readonly selectionCount: number;
  readonly searching: boolean;
  readonly activate: (id: string) => void;
  readonly toggleRapid: () => void;
  readonly createTrack: (fromSelection: boolean) => void;
  readonly onVisibility: (visibility: VisibilityMode) => void;
  readonly onSearch: () => void;
  readonly extractSelection: () => void;
  readonly onUnassign: () => void;
  readonly canSplitByLength: boolean;
  readonly splitOpen: boolean;
  readonly toggleSplit: () => void;
  /** The open length-split strip, shown under the selection actions. */
  readonly splitStrip: ReactNode;
  readonly editTool: boolean;
  readonly toggleEditTool: () => void;
  readonly snap: SnapSettings;
  readonly onSnap: (snap: SnapSettings) => void;
  /** The selected notes' properties, when something is selected. */
  readonly inspector: ReactNode;
  readonly onRefine: (kind: RefineKind) => void;
  /** The open refinement's parameters, shown under the selection actions. */
  readonly refineStrip: ReactNode;
  /** "3 Unassigned, 2 Bass" when the selection spans more than one owner. */
  readonly selectionOwners: string;
}

/** Contextual controls belong beside the piano roll and operate on its current selection. */
export function ReconstructionEditorControls(props: EditorControlsProps) {
  const {
    tracks,
    activeTrack,
    visibility,
    rapid,
    selectionCount,
    searching,
    activate,
    toggleRapid,
    createTrack,
    onVisibility,
    onSearch,
    extractSelection,
    onUnassign,
    canSplitByLength,
    splitOpen,
    toggleSplit,
    splitStrip,
  } = props;
  const { editTool, snap } = props;
  const activeTrackId = activeTrack?.id ?? null;
  return (
    <div className="reconstruction-controls">
      <div className="reconstruction-edit-bar" role="group" aria-label="Editing controls">
        <button
          type="button"
          className="extraction-rapid"
          aria-pressed={rapid}
          title="Every completed click or marquee moves unassigned notes to the destination (R)"
          onClick={toggleRapid}
        >
          {rapid ? "Rapid extraction on" : "Rapid extraction"}
        </button>
        <button
          type="button"
          className="extraction-edit-tool"
          aria-pressed={editTool}
          title="Drag notes to move them, their right edge to resize, empty space to draw (E; hold E for a moment)"
          onClick={props.toggleEditTool}
        >
          {editTool ? "Edit notes on" : "Edit notes"}
        </button>
        <label className="extraction-snap">
          <span>Snap</span>
          <select
            aria-label="Snap"
            title="Relative keeps each note's offset from the grid; Grid lands the dragged note on a line. Hold Alt while dragging to ignore snap"
            value={snapValue(snap)}
            onChange={(event) => props.onSnap(parseSnap(event.target.value, snap))}
          >
            <option value="off">{SNAP_LABELS.off}</option>
            {(["relative", "grid"] as const).flatMap((mode) =>
              SNAP_DENOMINATORS.map((denominator) => (
                <option key={`${mode}-${denominator}`} value={`${mode}-${denominator}`}>
                  {`${SNAP_LABELS[mode]} 1/${denominator}`}
                </option>
              )),
            )}
          </select>
        </label>
        <label className="extraction-destination" data-testid="destination">
          <span className="extraction-destination-label">Destination</span>
          <span className="extraction-swatch" style={{ background: "var(--destination)" }} />
          <select
            aria-label="Destination track"
            value={activeTrackId ?? ""}
            onChange={(event) => activate(event.target.value)}
          >
            <option value="" disabled>
              Choose track
            </option>
            {tracks.map((track) => (
              <option key={track.id} value={track.id}>
                {track.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" title="New destination track (N)" onClick={() => createTrack(false)}>
          + Track
        </button>
        <div className="extraction-segments" role="group" aria-label="Visible notes">
          {VISIBILITY_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              aria-pressed={visibility === mode.id}
              title={`${mode.hint} (V cycles)`}
              onClick={() => onVisibility(mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>
      <div className="reconstruction-selection-bar" role="group" aria-label="Selection actions">
        <p className="extraction-selection" data-testid="selection">
          <strong>{`${selectionCount.toLocaleString()} note${selectionCount === 1 ? "" : "s"}`}</strong>{" "}
          selected
        </p>
        {props.selectionOwners ? (
          <span className="extraction-selection-owners" data-testid="selection-owners">
            {props.selectionOwners}
          </span>
        ) : null}
        <button
          type="button"
          aria-pressed={splitOpen}
          disabled={!canSplitByLength}
          title="Keep only the long or only the short notes of the selection (. / ,)"
          onClick={toggleSplit}
        >
          Split by length
        </button>
        <select
          className="extraction-refine"
          aria-label="Refine selection"
          title="Narrow the selection by a musical property, or invert it (Ctrl+I)"
          value=""
          disabled={rapid || selectionCount === 0}
          onChange={(event) => props.onRefine(event.target.value as RefineKind)}
        >
          <option value="" disabled>
            Refine…
          </option>
          {REFINE_KINDS.map((kind) => (
            <option key={kind.id} value={kind.id}>
              {kind.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={rapid || searching || selectionCount < 3 || selectionCount > 64}
          title="Search the entire piece using 3–64 selected pitched notes"
          onClick={onSearch}
        >
          Find similar
        </button>
        <button
          type="button"
          className="extraction-commit"
          disabled={selectionCount === 0 || activeTrack === null}
          aria-label={`Extract to ${activeTrack?.name ?? "…"}`}
          title={`Move the selected notes to ${activeTrack?.name ?? "the destination"} (X)`}
          onClick={extractSelection}
        >
          <span>Extract</span> <kbd>X</kbd>
        </button>
        <button
          type="button"
          disabled={selectionCount === 0}
          aria-label="New track from selection"
          title="Create a destination track from the selected notes (Shift+N)"
          onClick={() => createTrack(true)}
        >
          New from selection
        </button>
        <button
          type="button"
          disabled={selectionCount === 0}
          aria-label="Return to unassigned"
          title="Return the selected notes to the unassigned collection (U)"
          onClick={onUnassign}
        >
          Unassign <kbd>U</kbd>
        </button>
        {splitStrip}
        {props.refineStrip}
        {props.inspector}
      </div>
    </div>
  );
}
