import { useState } from "react";
import { formatPitchName } from "../../domain/midi/midiProject";
import { isRated } from "./toolLog";
import type { RepeatCompare, RepeatEntry, RepeatTiming } from "./useRepeatCompare";
import type { StructureScope, StructureScopeId } from "./useStructures";
import type { ToolLogState } from "./useToolLog";

export interface ExperimentActions {
  readonly show: (entry: RepeatEntry) => void;
  readonly hearAt: (tick: number) => void;
  /** Changes one note to what the other statements have. */
  readonly change: (entry: RepeatEntry) => void;
  readonly moveBySteps: (steps: number) => void;
  readonly stretch: () => void;
  readonly close: () => void;
}

const STEPS = [
  { steps: -2, label: "− third" },
  { steps: -1, label: "− step" },
  { steps: 1, label: "+ step" },
  { steps: 2, label: "+ third" },
];

/** Judging the tools, and the tools that have yet to earn a place among the others. */
export function ExperimentPanel(props: {
  readonly onBench: () => void;
  readonly evaluation: ToolLogState;
  readonly enabled: boolean;
  readonly onEnabled: (on: boolean) => void;
  readonly repeats: RepeatCompare;
  readonly scopes: Readonly<Record<StructureScopeId, StructureScope | null>>;
  readonly scopeLabels: Readonly<Record<StructureScopeId, string>>;
  readonly selectionCount: number;
  readonly formatTick: (tick: number) => string;
  readonly actions: ExperimentActions;
}) {
  const { evaluation, repeats, actions, formatTick } = props;
  const { observations } = evaluation.log;
  const [scopeId, setScopeId] = useState<StructureScopeId>("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const scope = props.scopes[scopeId];
  const rated = observations.filter(isRated).length;
  return (
    <section className="pattern-panel structure-panel" aria-label="Evaluate and try">
      <div className="pattern-panel-header">
        <strong>Evaluate and try</strong>
        <button type="button" onClick={actions.close}>
          Close
        </button>
      </div>

      <button type="button" onClick={props.onBench}>
        Workbench
      </button>
      <p>Compare two selections, hear differences and inspect possible edits.</p>
      <h3>How the tools do</h3>
      <label className="structure-switch">
        <input
          type="checkbox"
          checked={evaluation.recording}
          onChange={({ target }) => evaluation.setRecording(target.checked)}
        />
        Record tool runs, to rate them below the roll
      </label>
      <p className="structure-status">
        Stays on this computer. Holds note ids and a fingerprint of the notes, no file or track
        names
      </p>
      <div className="structure-actions">
        <span data-testid="run-count">
          {observations.length.toLocaleString()} run{observations.length === 1 ? "" : "s"},{" "}
          {rated.toLocaleString()} rated
        </span>
        <button
          type="button"
          disabled={observations.length === 0}
          onClick={() => void evaluation.exportLog()}
        >
          Save as file…
        </button>
        {clearing ? (
          <>
            <button
              type="button"
              onClick={() => {
                evaluation.clear();
                setClearing(false);
              }}
            >
              Delete {observations.length.toLocaleString()} runs
            </button>
            <button type="button" onClick={() => setClearing(false)}>
              Keep them
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={observations.length === 0}
            onClick={() => setClearing(true)}
          >
            Clear…
          </button>
        )}
      </div>
      {evaluation.exportStatus ? <p role="status">{evaluation.exportStatus}</p> : null}
      {evaluation.kept ? null : (
        <p role="alert">The record cannot be kept here. Save it as a file before closing</p>
      )}

      <h3>Experimental tools</h3>
      <label className="structure-switch">
        <input
          type="checkbox"
          checked={props.enabled}
          onChange={({ target }) => props.onEnabled(target.checked)}
        />
        Offer tools that are not proven yet
      </label>
      {props.enabled ? (
        <>
          <h4>Stretch time</h4>
          <p className="structure-status">
            Drag one moment of a passage and the notes around it give way. Nothing changes until you
            apply it
          </p>
          <div className="structure-actions">
            <button type="button" disabled={props.selectionCount === 0} onClick={actions.stretch}>
              Stretch the selection (Shift+T)
            </button>
          </div>

          <h4>Move by scale steps</h4>
          <p className="structure-status">
            Follows the declared key. Notes outside it keep their alteration
          </p>
          <div className="structure-actions" role="group" aria-label="Move by scale steps">
            {STEPS.map(({ steps, label }) => (
              <button
                key={steps}
                type="button"
                disabled={props.selectionCount === 0}
                onClick={() => actions.moveBySteps(steps)}
              >
                {label}
              </button>
            ))}
          </div>

          <h4>Compare repeats</h4>
          <p className="structure-status">
            Lists notes that are a semitone off in most other places of the same passage. That can
            be an error or a variation: listen before changing
          </p>
          <div className="structure-run">
            <select
              aria-label="Notes to compare"
              value={scopeId}
              onChange={({ target }) => setScopeId(target.value as StructureScopeId)}
            >
              {(Object.keys(props.scopes) as StructureScopeId[]).map((id) => (
                <option key={id} value={id} disabled={props.scopes[id] === null}>
                  {props.scopeLabels[id]}
                </option>
              ))}
            </select>
            <select
              aria-label="Timing"
              title="How closely the starts of repeated notes must agree"
              value={repeats.timing}
              onChange={({ target }) => repeats.setTiming(target.value as RepeatTiming)}
            >
              <option value="written">exact timing</option>
              <option value="played">loose timing</option>
            </select>
            {repeats.running ? (
              <button type="button" onClick={repeats.cancel}>
                Cancel
              </button>
            ) : (
              <button
                type="button"
                className="extraction-commit"
                disabled={scope === null}
                onClick={() => scope && void repeats.run(scope)}
              >
                Compare
              </button>
            )}
          </div>
          <p role="status" className="structure-status">
            {repeats.running
              ? "Comparing…"
              : repeats.stale
                ? "The notes changed. Compare again"
                : repeats.answer
                  ? repeats.entries.length === 0
                    ? `Nothing stands out in ${repeats.answer.scope}`
                    : `${repeats.entries.length.toLocaleString()} in ${repeats.answer.scope}`
                  : ""}
          </p>
          {repeats.error ? <p role="alert">{repeats.error}</p> : null}
          <ol className="structure-list" aria-label="Repeats that differ">
            {repeats.entries.slice(0, 100).map((entry) => {
              const { note, semitones, differ, agree, places } = entry;
              const other = formatPitchName(note.pitch + semitones);
              const isActive = activeId === note.id;
              return (
                <li key={note.id} style={{ "--mark": "#fda4af" } as React.CSSProperties}>
                  <button
                    type="button"
                    aria-expanded={isActive}
                    onClick={() => {
                      setActiveId(isActive ? null : note.id);
                      if (!isActive) actions.show(entry);
                    }}
                  >
                    <strong>
                      {formatPitchName(note.pitch)} at {formatTick(note.startTick)}
                    </strong>
                    <span>
                      {other} in {differ} other{differ === 1 ? " place" : " places"}
                      {agree > 0 ? `, as here in ${agree}` : ""}
                    </span>
                  </button>
                  {isActive ? (
                    <div className="structure-details">
                      <div className="structure-actions">
                        <button type="button" onClick={() => repeats.keep(entry)}>
                          Keep
                        </button>
                        <button type="button" onClick={() => actions.hearAt(note.startTick)}>
                          Hear here
                        </button>
                        <button type="button" onClick={() => actions.hearAt(places[0])}>
                          Hear {formatTick(places[0])}
                        </button>
                        <button
                          type="button"
                          title="Changes this one note. Undo brings it back"
                          onClick={() => actions.change(entry)}
                        >
                          Change to {other}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </>
      ) : null}
    </section>
  );
}
