import type { ReactNode } from "react";
import { GAPS, TOLERANCES } from "./musicalObjects";
import {
  COMBINATIONS,
  MAX_BRUSH_RADIUS,
  MAX_PITCH_JUMP,
  MIN_BRUSH_RADIUS,
  SELECTION_TOOLS,
  type SelectionToolId,
} from "./selectionTool";
import type { SelectionTools } from "./useSelectionTools";

const ICONS: Record<SelectionToolId, ReactNode> = {
  box: <rect x="2.5" y="3.5" width="11" height="9" strokeDasharray="2.5 1.8" />,
  lasso: (
    <path d="M8 3c3.6 0 6 1.5 6 3.7S11.6 10.5 8 10.5 2 9 2 6.7 4.4 3 8 3ZM5 10c-1.3 1-1 2.800.8 3" />
  ),
  brush: <path d="M13.5 2.5 7.5 8.5M7.5 8.5c-2-.6-3.3.6-3.5 2.3-.1 1-.6 1.7-1.5 2.200 2.5.7 6 .2 6.200-2.3.1-1-.4-1.800-1.200-2.200Z" />, // prettier-ignore
  connected: <path d="m2.5 13.5 7-7M11.5 1.5v3M11.5 8v2.5M7 4.5h2.5M13 4.5h1.5M10.5 5.5l1 1" />,
  line: (
    <>
      <path d="M2.5 11 6 6l4 4 3.5-6" />
      <circle cx="6" cy="6" r="1.2" />
      <circle cx="10" cy="10" r="1.2" />
    </>
  ),
};

/** The tool in hand, how it joins the selection, and what it counts as close. */
export function SelectionToolbox(props: {
  readonly tools: SelectionTools;
  readonly editing: boolean;
  readonly rapid: boolean;
  readonly selectionCount: number;
}) {
  const { tools } = props;
  const { state, live, ladder } = tools;
  const { objects } = state;
  const setObjects = (change: Partial<typeof objects>) =>
    tools.change({ ...state, objects: { ...objects, ...change } });
  const inHand = live?.object ?? (state.tool === "connected" || state.tool === "line" ? state.tool : null); // prettier-ignore
  const byReach = inHand === "connected" || inHand === "line";
  return (
    <div className="selection-toolbox" role="group" aria-label="Selection tools">
      <div className="extraction-segments" role="group" aria-label="Selection tool">
        {SELECTION_TOOLS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            aria-label={tool.label}
            aria-pressed={state.tool === tool.id}
            title={`${tool.label}: ${tool.hint} (Z, then ${tool.key})${
              props.editing ? ". While Edit notes is on, hold Shift or Ctrl to select" : ""
            }`}
            onClick={() => tools.chooseTool(tool.id)}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              {ICONS[tool.id]}
            </svg>
          </button>
        ))}
      </div>
      {props.rapid ? null : (
        <div className="extraction-segments" role="group" aria-label="Combine selections">
          {COMBINATIONS.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              aria-label={entry.label}
              aria-pressed={state.combination === entry.id}
              title={`${entry.label}. ${entry.hint} (Z, then ${index + 1})`}
              onClick={() => tools.chooseCombination(entry.id)}
            >
              {entry.symbol}
            </button>
          ))}
        </div>
      )}
      {state.tool === "brush" ? (
        <label title="Brush size ({ and })">
          Size
          <input
            type="range"
            aria-label="Brush size"
            min={MIN_BRUSH_RADIUS}
            max={MAX_BRUSH_RADIUS}
            value={state.brushRadius}
            onChange={(event) =>
              tools.change({ ...state, brushRadius: Number(event.target.value) })
            }
          />
        </label>
      ) : null}
      {live ? (
        <p className="selection-live" data-testid="live-object">
          {live.label}: {live.found.toLocaleString()}
        </p>
      ) : null}
      {byReach ? (
        <>
          <label title="The largest step between one note and the next, in semitones ({ and })">
            Step up to
            <input
              type="number"
              aria-label="Largest pitch step"
              min={1}
              max={MAX_PITCH_JUMP}
              value={objects.maxPitchJump}
              onChange={(event) => {
                const maxPitchJump = Number(event.target.value);
                if (maxPitchJump >= 1 && maxPitchJump <= MAX_PITCH_JUMP) {
                  setObjects({ maxPitchJump });
                }
              }}
            />
          </label>
          <label title="The longest silence between one note and the next">
            Gap up to
            <select
              aria-label="Longest gap"
              value={objects.maxGapQuarters}
              onChange={(event) => setObjects({ maxGapQuarters: Number(event.target.value) })}
            >
              {GAPS.map(({ quarters, label }) => (
                <option key={quarters} value={quarters}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : state.tool === "brush" ? null : (
        <label title="Notes this close in time count as starting or ending together: for chords, common starts and ends, and repeats">
          Together
          <select
            aria-label="Together within"
            value={objects.toleranceDenominator}
            onChange={(event) => setObjects({ toleranceDenominator: Number(event.target.value) })}
          >
            {TOLERANCES.map((denominator) => (
              <option key={denominator} value={denominator}>
                1/{denominator}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="selection-ladder" role="group" aria-label="Grow the selection">
        <button
          type="button"
          aria-label="Back to the smaller selection"
          disabled={!ladder.canStepBack}
          title="Back to the selection before growing (Shift+Z)"
          onClick={ladder.stepBack}
        >
          −
        </button>
        <output data-testid="ladder-level">{ladder.level ?? "Grow"}</output>
        <button
          type="button"
          aria-label="Grow selection"
          disabled={props.selectionCount === 0 || props.rapid}
          title="Grow to the next larger musical object: chord, arpeggio, bar, connected notes, repeats, part (Shift+E)"
          onClick={ladder.grow}
        >
          +
        </button>
      </div>
    </div>
  );
}
