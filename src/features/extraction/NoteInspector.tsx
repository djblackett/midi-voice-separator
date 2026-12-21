import { useEffect, useRef, useState, type RefObject } from "react";
import { formatPitchName } from "../../domain/midi/midiProject";
import { MAX_EDITABLE_VELOCITY, MIN_EDITABLE_VELOCITY } from "../../domain/midi/noteTransforms";
import type { SelectionSummary } from "./noteEditing";

interface NoteInspectorProps {
  readonly summary: SelectionSummary;
  readonly ppq: number;
  readonly position: (tick: number) => string;
  /** Same-pitch overlaps within one track among the selected notes. */
  readonly overlapCount: number;
  readonly joinableCount: number;
  readonly splittableCount: number;
  readonly velocityRef: RefObject<HTMLInputElement | null>;
  readonly onVelocity: (velocity: number) => void;
  readonly onJoin: () => void;
  readonly onSplit: () => void;
  readonly onTrimOverlaps: () => void;
  readonly onDelete: () => void;
}

function lengthText(ticks: number, ppq: number): string {
  const beats = ticks / ppq;
  return `${Number(beats.toFixed(3))} beat${beats === 1 ? "" : "s"}`;
}

/**
 * The selected notes' properties, and the explicit edits that need a decision
 * (join, split, trim). Velocity is the one property typed here: pitch and time
 * are edited on the roll or with Alt+arrows, where the result is visible.
 */
export function NoteInspector(props: NoteInspectorProps) {
  const { summary, ppq } = props;
  const shared = summary.velocity;
  const [draft, setDraft] = useState(shared === null ? "" : String(shared));
  useEffect(() => setDraft(shared === null ? "" : String(shared)), [shared, summary.count]);

  const pitch =
    summary.lowestPitch === summary.highestPitch
      ? formatPitchName(summary.lowestPitch)
      : `${formatPitchName(summary.lowestPitch)}–${formatPitchName(summary.highestPitch)}`;

  const blurHandled = useRef(false);

  function commitVelocity() {
    const value = Number(draft);
    if (
      draft.trim() === "" ||
      !Number.isInteger(value) ||
      value < MIN_EDITABLE_VELOCITY ||
      value > MAX_EDITABLE_VELOCITY
    ) {
      setDraft(shared === null ? "" : String(shared));
      return;
    }
    if (value !== shared) props.onVelocity(value);
  }

  return (
    <div className="note-inspector" role="group" aria-label="Selected note properties">
      <span className="note-inspector-fact" data-testid="inspector-pitch">
        {pitch}
      </span>
      <span className="note-inspector-fact">
        {summary.count === 1
          ? `at ${props.position(summary.startTick)}`
          : `${props.position(summary.startTick)} – ${props.position(summary.endTick)}`}
      </span>
      <span className="note-inspector-fact">
        {summary.durationTicks === null
          ? "mixed lengths"
          : `length ${lengthText(summary.durationTicks, ppq)}`}
      </span>
      <label className="note-inspector-velocity">
        Velocity
        <input
          ref={props.velocityRef}
          type="number"
          inputMode="numeric"
          min={MIN_EDITABLE_VELOCITY}
          max={MAX_EDITABLE_VELOCITY}
          aria-label="Velocity of the selected notes"
          placeholder={`${summary.minVelocity}–${summary.maxVelocity}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            // Blur runs before React re-renders, so after Enter or Escape it
            // would see the stale draft: commit it a second time, or commit
            // what Escape was meant to cancel.
            if (blurHandled.current) {
              blurHandled.current = false;
              return;
            }
            commitVelocity();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              commitVelocity();
              blurHandled.current = true;
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              setDraft(shared === null ? "" : String(shared));
              blurHandled.current = true;
              event.currentTarget.blur();
            }
          }}
        />
      </label>
      <button
        type="button"
        disabled={props.joinableCount === 0}
        title="Join selected same-pitch fragments that touch or nearly touch; the earliest keeps its track and velocity (J)"
        onClick={props.onJoin}
      >
        Join <kbd>J</kbd>
      </button>
      <button
        type="button"
        disabled={props.splittableCount === 0}
        title="Split the selected notes that sound across the playhead (K)"
        onClick={props.onSplit}
      >
        Split at playhead <kbd>K</kbd>
      </button>
      <button
        type="button"
        disabled={props.overlapCount === 0}
        title="Shorten each selected note that overlaps a later one of the same pitch in the same track, so it ends where the next begins"
        onClick={props.onTrimOverlaps}
      >
        Trim overlaps{props.overlapCount > 0 ? ` (${props.overlapCount})` : ""}
      </button>
      <button type="button" title="Delete the selected notes (Delete)" onClick={props.onDelete}>
        Delete
      </button>
    </div>
  );
}
