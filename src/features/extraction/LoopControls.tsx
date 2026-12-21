import { useState } from "react";
import type { LoopRegion } from "../playback/scheduledNotes";
import {
  formatLoop,
  formatSpeed,
  LOOP_FITS,
  PLAYBACK_SPEEDS,
  type LoopFit,
  type PlaybackSpeed,
} from "./passageLoop";
import type { MusicalGrid } from "./timeline";
import { usePopupMenu } from "./usePopupMenu";

interface LoopControlsProps {
  readonly grid: MusicalGrid;
  readonly loop: LoopRegion | null;
  readonly enabled: boolean;
  /** Something else is playing, for which the loop does not apply. */
  readonly waiting: boolean;
  readonly fit: LoopFit;
  readonly speed: PlaybackSpeed;
  readonly hasSelection: boolean;
  readonly onToggle: () => void;
  readonly onLoopSelection: (fit: LoopFit) => void;
  readonly onRestart: () => void;
  readonly onReveal: () => void;
  readonly onClear: () => void;
  readonly onSpeed: (speed: PlaybackSpeed) => void;
}

/** Loop and speed on the transport row: state at a glance, the rest in one menu. */
export function LoopControls(props: LoopControlsProps) {
  const { grid, loop, enabled, waiting, fit, speed, hasSelection } = props;
  const [open, setOpen] = useState(false);
  const menu = usePopupMenu({ open, onOpenChange: setOpen });
  const range = loop ? formatLoop(grid, loop) : null;
  const run = (action: () => void) => () => {
    menu.close();
    action();
  };
  const item = (label: string, action: () => void, available: boolean, hint = "") => (
    <button
      key={label}
      type="button"
      role="menuitem"
      aria-disabled={!available}
      onClick={available ? run(action) : undefined}
    >
      <span className="extraction-move-name">{label}</span>
      {hint ? <kbd>{hint}</kbd> : null}
    </button>
  );
  return (
    <>
      <div
        className={enabled && !waiting ? "loop-control on" : "loop-control"}
        role="group"
        aria-label="Passage loop"
      >
        <button
          type="button"
          aria-pressed={enabled}
          aria-label="Loop"
          title={
            waiting && enabled
              ? "Pattern preview plays its own notes once; the loop is back after it"
              : loop
                ? `Repeat ${range} (C). The region is kept while the loop is off`
                : "Drag across the bar ruler, or select notes and press Shift+C, to set a loop"
          }
          onClick={props.onToggle}
        >
          ⟳ Loop
          {range ? (
            <span className="loop-range" data-testid="loop-range">
              {range}
            </span>
          ) : null}
        </button>
        <button
          ref={menu.buttonRef}
          type="button"
          className="loop-menu-button"
          aria-label="Loop menu"
          aria-haspopup="menu"
          aria-expanded={open}
          title="Loop the selection, or show, restart or clear the loop"
          onClick={menu.toggle}
        >
          ▾
        </button>
      </div>
      {open ? (
        <div
          ref={menu.menuRef}
          className="extraction-move-menu"
          role="menu"
          aria-label="Loop"
          tabIndex={-1}
          style={menu.place}
          onKeyDown={menu.onKeyDown}
        >
          <p>{hasSelection ? "Loop the selection" : "Loop the selection (select notes first)"}</p>
          {LOOP_FITS.map(({ id, label }) =>
            item(label, () => props.onLoopSelection(id), hasSelection, id === fit ? "⇧C" : ""),
          )}
          <hr />
          {item("Play from the loop start", props.onRestart, loop !== null && enabled, "⇧Space")}
          {item("Show the loop", props.onReveal, loop !== null)}
          {item("Clear the loop", props.onClear, loop !== null)}
        </div>
      ) : null}
      <select
        aria-label="Playback speed"
        className={speed === 1 ? undefined : "speed-changed"}
        title="Playback speed (< slower, > faster). Only what you hear changes: not pitch, notes or export"
        value={speed}
        onChange={(event) => props.onSpeed(Number(event.target.value) as PlaybackSpeed)}
      >
        {PLAYBACK_SPEEDS.map((value) => (
          <option key={value} value={value}>
            {formatSpeed(value)}
          </option>
        ))}
      </select>
    </>
  );
}
