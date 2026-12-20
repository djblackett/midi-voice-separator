import type { MidiNote } from "../../domain/midi/midiProject";
import { distinctDurations, splitByLength } from "./lengthSplit";

interface LengthSplitStripProps {
  readonly notes: readonly MidiNote[];
  readonly ppq: number;
  readonly thresholdTicks: number;
  readonly onThreshold: (thresholdTicks: number) => void;
  readonly onKeep: (side: "long" | "short") => void;
  readonly onClose: () => void;
}

/**
 * Narrows the selection by note length: one histogram bar per distinct length,
 * a divider between short and long, and a Keep button for each side.
 */
export function LengthSplitStrip(props: LengthSplitStripProps) {
  const { notes, ppq, thresholdTicks, onThreshold, onKeep, onClose } = props;
  const durations = distinctDurations(notes);
  const counts = new Map<number, number>();
  for (const note of notes) {
    counts.set(note.durationTicks, (counts.get(note.durationTicks) ?? 0) + 1);
  }
  const tallest = Math.max(1, ...counts.values());
  const { long, short } = splitByLength(notes, thresholdTicks);
  // Index i puts durations[i] and everything longer on the long side.
  const index = Math.max(
    1,
    durations.findIndex((duration) => duration >= thresholdTicks),
  );
  const beats = (ticks: number) => `${(ticks / ppq).toFixed(2)} beats`;

  return (
    <div className="length-split-strip" role="group" aria-label="Split selection by length">
      <div className="length-split-histogram" aria-hidden="true">
        {durations.map((duration) => (
          <span
            key={duration}
            className={duration >= thresholdTicks ? "is-long" : "is-short"}
            style={{ height: `${Math.max(12, (100 * (counts.get(duration) ?? 0)) / tallest)}%` }}
            title={`${beats(duration)}: ${counts.get(duration) ?? 0}`}
          />
        ))}
      </div>
      <input
        type="range"
        aria-label="Length threshold"
        min={1}
        max={durations.length - 1}
        step={1}
        value={index}
        disabled={durations.length <= 2}
        onChange={(event) => onThreshold(durations[Number(event.target.value)])}
        // The app ignores shortcuts while an input has focus; the slider keeps
        // its own two, so keep-after-drag still acts on the divider shown.
        onKeyDown={(event) => {
          if (event.key === "." || event.key === ",") {
            event.preventDefault();
            onKeep(event.key === "." ? "long" : "short");
          }
        }}
      />
      <span className="length-split-label">{`long ≥ ${beats(thresholdTicks)}`}</span>
      <button type="button" onClick={() => onKeep("long")} title="Keep only the long notes (.)">
        {`Keep long (${long.length})`}
      </button>
      <button type="button" onClick={() => onKeep("short")} title="Keep only the short notes (,)">
        {`Keep short (${short.length})`}
      </button>
      <button type="button" aria-label="Close length split" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
