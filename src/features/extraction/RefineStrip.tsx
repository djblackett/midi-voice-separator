import { useEffect, useState } from "react";
import { formatPitchName } from "../../domain/midi/midiProject";
import { pitchClassName, type Tonality } from "../../domain/midi/tonality";
import { DEFAULT_LINE_SHARE, LINE_SHARES, type RefineRequest } from "./refineSelection";

/** Onset tolerance choices, as fractions of a whole note. */
const TOLERANCES = [64, 32, 16, 8] as const;

interface RefineStripProps {
  readonly kind: Exclude<RefineRequest["kind"], "overlaps" | "invert">;
  /** The selection's own range, the starting values for a range refinement. */
  readonly range: { readonly low: number; readonly high: number };
  /** The pitch classes of the selection, for that refinement. */
  readonly pitchClasses: readonly { readonly pitchClass: number; readonly count: number }[];
  /** How to spell them. */
  readonly tonality: Tonality | null;
  /** How many notes the request shown would keep. */
  readonly keeps: number | null;
  /** The request as it stands, so the roll can dim what it would drop. */
  readonly onPreview: (request: RefineRequest | null) => void;
  readonly onApply: (request: RefineRequest) => void;
  readonly onClose: () => void;
}

const TITLES = {
  "top-line": "Keep the highest sounding line",
  "bottom-line": "Keep the lowest sounding line",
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
  const [minShare, setMinShare] = useState<number>(DEFAULT_LINE_SHARE);
  const isLine = kind === "top-line" || kind === "bottom-line";
  const isRange = kind === "pitch" || kind === "velocity";
  const limit = 127;
  const lowValue = Number(low);
  const highValue = Number(high);
  const valid =
    !isRange ||
    [lowValue, highValue].every((value) => Number.isInteger(value) && value >= 0 && value <= limit);

  const { onPreview } = props;
  useEffect(() => {
    onPreview(
      !valid || kind === "pitch-class"
        ? null
        : isRange
          ? { kind, low: lowValue, high: highValue }
          : isLine
            ? { kind, minShare }
            : { kind, toleranceDenominator: tolerance },
    );
    return () => onPreview(null);
  }, [onPreview, valid, kind, isRange, isLine, lowValue, highValue, minShare, tolerance]);

  function apply() {
    if (!valid) return;
    props.onApply(
      isRange
        ? { kind, low: lowValue, high: highValue }
        : isLine
          ? { kind, minShare }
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
      ) : isLine ? (
        <label
          title={`Follows what sounds, not what is struck: a held note stays the ${
            kind === "top-line" ? "highest" : "lowest"
          } while others start and end beside it. Notes that are outermost only briefly are dropped`}
        >
          Outermost
          <select
            aria-label="Outermost for"
            value={minShare}
            onChange={(event) => setMinShare(Number(event.target.value))}
          >
            {LINE_SHARES.map(({ share, label }) => (
              <option key={share} value={share}>
                {label}
              </option>
            ))}
          </select>
        </label>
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
        Keep{props.keeps === null ? "" : ` ${props.keeps.toLocaleString()}`}
      </button>
      <button type="button" onClick={props.onClose}>
        Cancel
      </button>
    </div>
  );
}
