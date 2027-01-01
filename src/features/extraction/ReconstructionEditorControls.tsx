import { Fragment, type ReactNode, type RefObject } from "react";
import { focusOriginOf } from "../../app/keyboard/focusPolicy";
import type { DestinationTrack } from "../../domain/midi/partExtraction";
import { GHOST_SOURCES, type GhostSource } from "./extractionView";
import { MoveToMenu, type MoveTarget } from "./MoveToMenu";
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

/** In the same list as the refinements, though it adds notes instead of narrowing. */
const SAME_PITCH = "same-pitch";
const SAME_PITCH_CLASS = "same-pitch-class";

/** Selecting by the declared scale: three ways to pick notes and one to narrow. */
export type ScaleSelection = "outside" | "outside-loop" | "inside" | "keep-outside";
const isScaleSelection = (value: string): value is ScaleSelection =>
  ["outside", "outside-loop", "inside", "keep-outside"].includes(value);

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
  readonly onSelectSamePitch: () => void;
  readonly selectMenu: {
    readonly buttonRef: RefObject<HTMLButtonElement | null>;
    readonly open: boolean;
    readonly onOpen: () => void;
  };
  /** The panels beside the roll that find things: one is open at a time. */
  readonly docks: {
    readonly structure: boolean;
    readonly suggestions: boolean;
    readonly evaluation: boolean;
    readonly recording: boolean;
    /** Null unless experimental tools are offered. */
    readonly stretch: { readonly open: boolean; readonly onOpen: () => void } | null;
    readonly onStructure: () => void;
    readonly onSuggestions: () => void;
    readonly onEvaluation: () => void;
  };
  /** Finding notes by their properties, shown under the selection actions. */
  readonly ruleStrip: ReactNode;
  /** The open refinement's parameters, shown under the selection actions. */
  readonly refineStrip: ReactNode;
  /** "3 Unassigned, 2 Bass" when the selection spans more than one owner. */
  readonly selectionOwners: string;
  readonly ownerCounts: ReadonlyMap<string | null, number>;
  readonly moveMenuOpen: boolean;
  readonly onMoveMenu: (open: boolean) => void;
  readonly onMoveTo: (target: MoveTarget) => void;
  /** Set while one track is focused in the main editor. */
  readonly focus: FocusControls | null;
  readonly onSelectSamePitchClass: () => void;
  readonly onSelectByScale: (kind: ScaleSelection) => void;
  readonly hasLoop: boolean;
  readonly tonality: TonalityControls;
}

/** The declared tonality at the playhead, and the ways into declaring and reviewing. */
export interface TonalityControls {
  readonly label: string | null;
  /** Something is declared, if not here then elsewhere. */
  readonly declared: boolean;
  readonly open: boolean;
  readonly buttonRef: RefObject<HTMLButtonElement | null>;
  readonly onOpen: (fromKeyboard: boolean) => void;
  /** Notes outside the declared scale and not marked as intentional. */
  readonly openCount: number;
  readonly reviewOpen: boolean;
  readonly onReview: () => void;
}

/** The focused track's controls, which take the place of the extraction ones. */
export interface FocusControls {
  readonly noteCount: number;
  readonly ghosts: GhostSource;
  readonly onGhosts: (source: GhostSource) => void;
  /** "Listen to" is set to this track alone. */
  readonly hearingOnly: boolean;
  readonly toggleHearOnly: () => void;
  readonly muted: boolean;
  readonly soloed: boolean;
  readonly toggleMute: () => void;
  readonly toggleSolo: () => void;
  readonly leave: () => void;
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
  const { editTool, snap, focus, ownerCounts, tonality, docks } = props;
  // "Extract" takes notes out of the remainder; with owned notes it is a move.
  const verb =
    selectionCount > 0 && (ownerCounts.get(null) ?? 0) < selectionCount ? "Move" : "Extract";
  const activeTrackId = activeTrack?.id ?? null;
  return (
    <div className="reconstruction-controls">
      <div className="reconstruction-edit-bar" role="group" aria-label="Editing controls">
        {/* Keyed, or React would turn the focused "← Reconstruction" into "Rapid
            extraction", and the next Enter or Space would switch it on. */}
        {focus ? (
          <button
            key="leave"
            type="button"
            className="extraction-focus-leave"
            title="Return to the reconstruction view, where you left it (F)"
            onClick={focus.leave}
          >
            ← Reconstruction
          </button>
        ) : (
          <button
            key="rapid"
            type="button"
            className="extraction-rapid"
            aria-pressed={rapid}
            title="Every completed click or marquee moves unassigned notes to the destination (R)"
            onClick={toggleRapid}
          >
            {rapid ? "Rapid extraction on" : "Rapid extraction"}
          </button>
        )}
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
        <span className="tonality-control">
          <button
            ref={tonality.buttonRef}
            type="button"
            className="tonality-button"
            aria-haspopup="dialog"
            aria-expanded={tonality.open}
            title="The key or mode you declared, at the playhead. It guides the display and never changes a note (Y)"
            onClick={(event) => tonality.onOpen(focusOriginOf(event.currentTarget) === "keyboard")}
          >
            {tonality.label ?? (tonality.declared ? "No key here" : "Key…")}
          </button>
          {tonality.declared ? (
            <button
              type="button"
              aria-pressed={tonality.reviewOpen}
              aria-label={`Review ${tonality.openCount} notes outside the scale`}
              title="Notes outside the declared scale that are not marked as intentional, in the whole project. Click to review them (W)"
              onClick={tonality.onReview}
            >
              ◆ {tonality.openCount.toLocaleString()}
            </button>
          ) : null}
        </span>
        <label className="extraction-destination" data-testid="destination">
          <span className="extraction-destination-label">{focus ? "Editing" : "Destination"}</span>
          <span className="extraction-swatch" style={{ background: "var(--destination)" }} />
          <select
            aria-label={focus ? "Focused track" : "Destination track"}
            title={
              focus
                ? "The track being edited; notes you draw go here. Choose another to switch ([ and ], or 1 to 9)"
                : undefined
            }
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
          {focus ? (
            <span className="extraction-count" data-testid="focused-count">
              {`${focus.noteCount.toLocaleString()} note${focus.noteCount === 1 ? "" : "s"}`}
            </span>
          ) : null}
        </label>
        {focus && activeTrack ? (
          <Fragment key="focused">
            <button
              type="button"
              className="extraction-lane-button mute"
              aria-label={`Mute ${activeTrack.name}`}
              aria-pressed={focus.muted}
              title="Mute this track in the mix (M). It stays editable, and Selected only still plays it"
              onClick={focus.toggleMute}
            >
              M
            </button>
            <button
              type="button"
              className="extraction-lane-button solo"
              aria-label={`Solo ${activeTrack.name}`}
              aria-pressed={focus.soloed}
              title="Solo this track in the mix (S)"
              onClick={focus.toggleSolo}
            >
              S
            </button>
            <button
              type="button"
              className="extraction-hear-only"
              aria-pressed={focus.hearingOnly}
              title={`Switch "Listen to" to this track alone, and back (L)`}
              onClick={focus.toggleHearOnly}
            >
              Hear only this
            </button>
            <span className="extraction-ghost-label">Ghost notes</span>
            <div className="extraction-segments" role="group" aria-label="Ghost notes">
              {GHOST_SOURCES.map((source) => (
                <button
                  key={source.id}
                  type="button"
                  aria-pressed={focus.ghosts === source.id}
                  title={`${source.hint}. Read-only, and separate from what you hear (V cycles, G hides)`}
                  onClick={() => focus.onGhosts(source.id)}
                >
                  {source.label}
                </button>
              ))}
            </div>
          </Fragment>
        ) : (
          <Fragment key="extraction">
            <button
              type="button"
              title="New destination track (N)"
              onClick={() => createTrack(false)}
            >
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
          </Fragment>
        )}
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
          ref={props.selectMenu.buttonRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={props.selectMenu.open}
          disabled={rapid}
          title="Chords, connected notes, lines, arpeggios, bars, repeats, rules and selection tools (Z, or right-click a note)"
          onClick={props.selectMenu.onOpen}
        >
          Select… <kbd>Z</kbd>
        </button>
        <button
          type="button"
          aria-pressed={splitOpen}
          aria-label="Split by length"
          disabled={!canSplitByLength}
          title="Keep only the long or only the short notes of the selection (. / ,)"
          onClick={toggleSplit}
        >
          Split<span className="long-label"> by length</span>
        </button>
        <select
          className="extraction-refine"
          aria-label="Refine selection"
          title="Select the same pitch throughout the part (Ctrl+Shift+A), narrow the selection by a musical property, or invert it (Ctrl+I)"
          value=""
          disabled={rapid || (selectionCount === 0 && !tonality.declared)}
          onChange={({ target: { value } }) => {
            if (value === SAME_PITCH) props.onSelectSamePitch();
            else if (value === SAME_PITCH_CLASS) props.onSelectSamePitchClass();
            else if (isScaleSelection(value)) props.onSelectByScale(value);
            else props.onRefine(value as RefineKind);
          }}
        >
          <option value="" disabled>
            Refine…
          </option>
          <optgroup label="Select">
            <option value={SAME_PITCH} disabled={selectionCount === 0}>
              Select same pitch in its part (Ctrl+Shift+A)
            </option>
            <option value={SAME_PITCH_CLASS} disabled={selectionCount === 0}>
              Select same pitch class in its part (P)
            </option>
            <option value="outside" disabled={!tonality.declared}>
              All outside declared scale (Q)
            </option>
            <option value="outside-loop" disabled={!tonality.declared || !props.hasLoop}>
              All outside declared scale, in the loop
            </option>
            <option value="inside" disabled={!tonality.declared}>
              All within declared scale
            </option>
          </optgroup>
          <optgroup label="Keep in the selection">
            <option value="keep-outside" disabled={!tonality.declared || selectionCount === 0}>
              Notes outside declared scale (Shift+Q)
            </option>
            {REFINE_KINDS.map((kind) => (
              <option key={kind.id} value={kind.id} disabled={selectionCount === 0}>
                {kind.label}
              </option>
            ))}
          </optgroup>
        </select>
        <button
          type="button"
          disabled={rapid || searching || selectionCount < 3 || selectionCount > 64}
          title="Search the entire piece using 3–64 selected pitched notes"
          onClick={onSearch}
        >
          Find similar
        </button>
        {focus ? null : (
          <button
            type="button"
            className="extraction-commit"
            disabled={selectionCount === 0 || activeTrack === null}
            aria-label={`${verb} to ${activeTrack?.name ?? "…"}`}
            title={`${verb} the selected notes to ${activeTrack?.name ?? "the destination"} (X)`}
            onClick={extractSelection}
          >
            <span>{verb}</span> <kbd>X</kbd>
          </button>
        )}
        <MoveToMenu
          tracks={tracks}
          selectionCount={selectionCount}
          ownerCounts={ownerCounts}
          open={props.moveMenuOpen}
          onOpenChange={props.onMoveMenu}
          onMove={props.onMoveTo}
        />
        <button
          type="button"
          disabled={selectionCount === 0}
          aria-label="New track from selection"
          title="Create a destination track from the selected notes (Shift+N)"
          onClick={() => createTrack(true)}
        >
          New<span className="long-label"> from selection</span>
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
        {docks.stretch ? (
          <button
            type="button"
            className="stretch-button"
            aria-pressed={docks.stretch.open}
            disabled={rapid || (selectionCount === 0 && !docks.stretch.open)}
            title="Experimental: drag one moment of the selected passage and the notes around it give way. Nothing changes until you apply it (Shift+T)"
            onClick={docks.stretch.onOpen}
          >
            Stretch…
          </button>
        ) : null}
        <div className="extraction-segments discovery-docks" role="group" aria-label="Panels">
          <button
            type="button"
            aria-pressed={docks.structure}
            title="Find motifs, ostinatos, arpeggios, keys and chords, and turn them into selections (Shift+K)"
            onClick={docks.onStructure}
          >
            Structure
          </button>
          <button
            type="button"
            aria-pressed={docks.suggestions}
            title="Hints about where unassigned notes could go. Nothing moves until you accept (Shift+J)"
            onClick={docks.onSuggestions}
          >
            Suggest
          </button>
          <button
            type="button"
            aria-pressed={docks.evaluation}
            aria-label={docks.recording ? "Evaluate, recording" : "Evaluate"}
            title="Record and rate how the tools do, on this computer only, and try experimental ones"
            onClick={docks.onEvaluation}
          >
            Evaluate{docks.recording ? " ●" : ""}
          </button>
        </div>
        {splitStrip}
        {props.ruleStrip}
        {props.refineStrip}
        {props.inspector}
      </div>
    </div>
  );
}
