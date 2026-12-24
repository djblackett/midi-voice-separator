import { useState } from "react";
import { scoreAt, type ReferenceMap } from "../../domain/audio/referenceAlignment";
import type { RecordingWorkspace } from "./useRecordingWorkspace";

export const ALIGN_STRIP_HEIGHT = 32;
const NUDGES = [-100, -10, -1, 1, 10, 100];

/** Everything that moves the recording against the notes, shown only while aligning. */
export function AlignStrip(props: {
  readonly align: RecordingWorkspace["align"];
  readonly map: ReferenceMap;
  readonly playheadTick: number;
  readonly formatTick: (tick: number) => string;
}) {
  const { align, map, formatTick } = props;
  const { points } = align.alignment;
  const point = points[align.pointIndex];
  const seconds = (point ? point.audioSeconds : scoreAt(map, 0)).toFixed(3);
  // What is typed is taken on Enter or on leaving the field, and only then.
  const [typed, setTyped] = useState<string | null>(null);
  const take = () => {
    const value = Number(typed);
    if (typed !== null && typed.trim() !== "" && Number.isFinite(value) && typed !== seconds) {
      align.setSeconds(value);
    }
    setTyped(null);
  };
  return (
    <div
      className="align-strip"
      role="group"
      aria-label="Align the recording"
      style={{ height: ALIGN_STRIP_HEIGHT }}
      onClick={(event) => {
        // Space and the arrow keys stay with the workspace after a click.
        const target = event.target as HTMLElement;
        if (event.detail > 0 && target instanceof HTMLButtonElement) target.blur();
      }}
    >
      <select
        aria-label="What to move"
        title="Move the whole recording, or one sync point while the others stay"
        value={point ? String(point.tick) : ""}
        onChange={(event) =>
          align.selectPoint(event.target.value === "" ? null : Number(event.target.value))
        }
      >
        <option value="">Whole recording</option>
        {points.map(({ tick }, index) => (
          <option key={tick} value={String(tick)}>
            Point {index + 1} · {formatTick(tick)}
          </option>
        ))}
      </select>
      <span className="align-nudges">
        {NUDGES.map((milliseconds) => (
          <button
            key={milliseconds}
            type="button"
            aria-label={`${Math.abs(milliseconds)} milliseconds ${milliseconds < 0 ? "earlier" : "later"}`}
            title={`${Math.abs(milliseconds)} ms ${milliseconds < 0 ? "earlier" : "later"}`}
            onClick={() => align.nudge(milliseconds)}
          >
            {milliseconds < 0 ? "−" : "+"}
            {Math.abs(milliseconds)}
          </button>
        ))}
      </span>
      <label
        title={
          point
            ? "The place in the recording that belongs to this point"
            : "Where the recording starts, counted from the beginning of the piece"
        }
      >
        {point ? "In recording" : "Starts at"}
        <input
          type="text"
          inputMode="decimal"
          aria-label={point ? "Place in the recording, seconds" : "Start of the recording, seconds"}
          value={typed ?? seconds}
          onChange={(event) => setTyped(event.target.value.replace(",", "."))}
          onBlur={take}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              event.stopPropagation();
              setTyped(null);
            }
          }}
        />
        s
      </label>
      <button
        type="button"
        disabled={!align.canMatchFirst}
        title="Put the first sound of the recording at the first note"
        onClick={align.matchFirst}
      >
        First sound = first note
      </button>
      <button
        type="button"
        title="Hold the recording at the playhead as it is now. With two or more points, moving one adjusts the speed between them"
        onClick={() => align.addPoint(props.playheadTick)}
      >
        + Point at playhead
      </button>
      {point ? (
        <button type="button" title="Remove the selected sync point" onClick={align.removePoint}>
          Remove point
        </button>
      ) : null}
      <span className="align-end">
        <button
          type="button"
          disabled={!align.canStepBack}
          title="Undo the last change of the alignment (Ctrl+Z undoes note edits)"
          onClick={align.stepBack}
        >
          Step back
        </button>
        <button
          type="button"
          disabled={align.isUnaligned}
          title="Remove the shift and every sync point"
          onClick={align.reset}
        >
          Reset
        </button>
        <button
          type="button"
          className="align-done"
          title="Leave alignment (Escape)"
          onClick={align.close}
        >
          Done
        </button>
      </span>
    </div>
  );
}
