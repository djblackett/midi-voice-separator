import type { ReactNode } from "react";
import type { DestinationTrack } from "../../domain/midi/partExtraction";
import { VISIBILITY_MODES, type VisibilityMode } from "./extractionSettings";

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
        <button
          type="button"
          aria-pressed={splitOpen}
          disabled={!canSplitByLength}
          title="Keep only the long or only the short notes of the selection (. / ,)"
          onClick={toggleSplit}
        >
          Split by length
        </button>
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
      </div>
    </div>
  );
}
