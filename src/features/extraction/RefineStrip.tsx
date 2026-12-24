import { useState } from "react";
import { formatPitchName } from "../../domain/midi/midiProject";
import { pitchClassName, type Tonality } from "../../domain/midi/tonality";
import type { RefineKind } from "./refineSelection";

/** Onset tolerance choices, as fractions of a whole note. */
const TOLERANCES = [64, 32, 16, 8] as const;

export interface RefineRequest {
  readonly kind: RefineKind;
  readonly low?: number;
  readonly high?: number;
  /** For top/bottom: the onset tolerance as a whole-note fraction (32 = 1/32). */
  readonly toleranceDenominator?: number;
  readonly pitchClass?: number;
}

interface RefineStripProps {
  readonly kind: "top" | "bottom" | "pitch" | "pitch-class" | "velocity";
  /** The selection's own range, the starting values for a range refinement. */
  readonly range: { readonly low: number; readonly high: number };
  /** The pitch classes of the selection, for that refinement. */
  readonly pitchClasses: readonly { readonly pitchClass: number; readonly count: number }[];
  /** How to spell them. */
  readonly tonality: Tonality | null;
  readonly onApply: (request: RefineRequest) => void;
  readonly onClose: () => void;
}

const TITLES = {
  top: "Keep the top note of each onset",
  bottom: "Keep the bottom note of each onset",
  pitch: "Keep notes in a pitch range",
  "pitch-class": "Keep one pitch class, in every octave",
  velocity: "Keep notes in a velocity range",
} as const;

/** Parameters for a refinement that needs them; the others apply at once. */
export function RefineStrip(props: RefineStripProps) {
  const { kind, range } = props;
  const [low, setLow] = useState(String(range.low));
  const [high, setHigh] = useState(String(range.high));
  const [tolerance, setTolerance] = useState<number>(32);
  const isRange = kind === "pitch" || kind === "velocity";
  const limit = 127;
  const lowValue = Number(low);
  const highValue = Number(high);
  const valid =
    !isRange ||
    [lowValue, highValue].every((value) => Number.isInteger(value) && value >= 0 && value <= limit);

  function apply() {
    if (!valid) return;
    props.onApply(
      isRange
        ? { kind, low: lowValue, high: highValue }
        : { kind, toleranceDenominator: tolerance },
    );
  }

  if (kind === "pitch-class") {
    return (
      <div className="refine-strip" role="group" aria-label={TITLES[kind]}>
        <strong>{TITLES[kind]}</strong>
        {props.pitchClasses.map(({ pitchClass, count }) => {
          const name = pitchClassName(pitchClass, props.tonality);
          return (
            <button
              key={pitchClass}
              type="button"
              aria-label={`Keep ${name}: ${count} notes`}
              onClick={() => props.onApply({ kind, pitchClass })}
            >
              {name} <small>{count.toLocaleString()}</small>
            </button>
          );
        })}
        <button type="button" onClick={props.onClose}>
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="refine-strip" role="group" aria-label={TITLES[kind]}>
      <strong>{TITLES[kind]}</strong>
      {isRange ? (
        <>
          <label>
            From
            <input
              type="number"
              min={0}
              max={limit}
              aria-label={`Lowest ${kind}`}
              value={low}
              onChange={(event) => setLow(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && apply()}
            />
          </label>
          <label>
            to
            <input
              type="number"
              min={0}
              max={limit}
              aria-label={`Highest ${kind}`}
              value={high}
              onChange={(event) => setHigh(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && apply()}
            />
          </label>
          {kind === "pitch" && valid ? (
            <span className="refine-strip-hint">
              {formatPitchName(Math.min(lowValue, highValue))}–
              {formatPitchName(Math.max(lowValue, highValue))}
            </span>
          ) : null}
        </>
      ) : (
        <label title="Notes starting within this distance of a chord's first note count as one onset">
          Onsets within
          <select
            aria-label="Onset tolerance"
            value={tolerance}
            onChange={(event) => setTolerance(Number(event.target.value))}
          >
            {TOLERANCES.map((value) => (
              <option key={value} value={value}>
                1/{value} note
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="button" disabled={!valid} onClick={apply}>
        Keep
      </button>
      <button type="button" onClick={props.onClose}>
        Cancel
      </button>
    </div>
  );
}
