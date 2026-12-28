import { useState } from "react";
import type { InspectorFact, NoteGroup } from "../analysis-lab/inspectorView";
import {
  filterStructures,
  STRUCTURE_KINDS,
  structureKind,
  type FilterContext,
  type Structure,
  type StructureFilter,
  type StructureKindId,
  type StructurePlace,
} from "./musicalStructures";
import type { LineSource } from "./structureAnnotations";
import type { StructureScope, StructureScopeId, Structures } from "./useStructures";

/** Entries rendered at once; a list longer than this is narrowed, not scrolled. */
const MAX_ENTRIES = 150;

const FILTERS: readonly { readonly id: StructureFilter; readonly label: string }[] = [
  { id: "all", label: "everywhere" },
  { id: "view", label: "in view" },
  { id: "loop", label: "in the loop" },
  { id: "selection", label: "with selected notes" },
];

const LINES: readonly { readonly id: LineSource; readonly label: string; readonly hint: string }[] =
  [
    { id: "off", label: "Off", hint: "No lines" },
    { id: "tracks", label: "Tracks", hint: "Join the notes of each of your tracks" },
    {
      id: "voices",
      label: "Automatic",
      hint: "Join the notes of each automatic voice: how the separator heard it, not your tracks",
    },
  ];

export interface StructureActions {
  readonly show: (structure: Structure, place: number) => void;
  readonly hear: (place: StructurePlace) => void;
  readonly select: (noteIds: readonly string[], what: string) => void;
  readonly loop: (place: StructurePlace) => void;
  readonly close: () => void;
}

interface StructurePanelProps {
  readonly structures: Structures;
  readonly scopes: Readonly<Record<StructureScopeId, StructureScope | null>>;
  readonly scopeLabels: Readonly<Record<StructureScopeId, string>>;
  readonly filterContext: FilterContext;
  readonly formatTick: (tick: number) => string;
  readonly hearing: boolean;
  readonly lines: LineSource;
  readonly onLines: (source: LineSource) => void;
  readonly actions: StructureActions;
}

function Facts({ title, facts }: { title: string; facts: readonly InspectorFact[] }) {
  return facts.length === 0 ? null : (
    <>
      <h4>{title}</h4>
      <dl>
        {facts.map(({ label, value }, index) => (
          <div key={index}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function StructurePanel(props: StructurePanelProps) {
  const { structures: found, actions } = props;
  const { state, model, active, evidence, scope } = found;
  const [scopeId, setScopeId] = useState<StructureScopeId>("all");
  const chosen = props.scopes[scopeId];
  const running = state.phase === "running";
  const listed = filterStructures(found.structures, found.kinds, found.filter, props.filterContext);
  const countOf = (kind: StructureKindId) =>
    found.structures.filter((structure) => structure.kind === kind).length;
  // A kind switched on after the run may need the half of the engine that did not run.
  const missing =
    model !== null && STRUCTURE_KINDS.some(({ id, engine }) => found.kinds.has(id) && model.report[engine].status === "skipped"); // prettier-ignore

  return (
    <section className="pattern-panel structure-panel" aria-label="Musical structure">
      <div className="pattern-panel-header">
        <strong>Musical structure</strong>
        <button type="button" onClick={actions.close}>
          Close
        </button>
      </div>
      <div className="structure-run">
        <label title="The engine sees only these notes. Motifs are found best in one part; harmony is read best from the whole">
          Analyse
          <select
            aria-label="Notes to analyse"
            value={scopeId}
            onChange={(event) => setScopeId(event.target.value as StructureScopeId)}
          >
            {(Object.keys(props.scopes) as StructureScopeId[]).map((id) => (
              <option key={id} value={id} disabled={props.scopes[id] === null}>
                {props.scopeLabels[id]}
              </option>
            ))}
          </select>
        </label>
        {running ? (
          <button type="button" onClick={found.cancel}>
            Cancel
          </button>
        ) : (
          <button
            type="button"
            className="extraction-commit"
            disabled={!chosen || chosen.notes.length === 0 || found.kinds.size === 0}
            onClick={() => chosen && found.analyse(chosen)}
          >
            {model ? "Analyse again" : "Analyse"}
          </button>
        )}
      </div>
      <p role="status" className="structure-status">
        {running
          ? `Analysing ${scope?.name ?? "the notes"}…`
          : model && scope
            ? `${scope.id === "all" ? "Analysed" : "Analysed only"} ${scope.name}: ${model.report.noteCount.toLocaleString()} notes in ${model.report.stats.elapsedMs.toLocaleString()} ms`
            : state.stale
              ? "The notes changed, so the earlier result is gone. Analyse again"
              : (state.notice ?? "Finds what repeats and how the harmony moves. Results are hints")}
      </p>
      {state.failure ? <p role="alert">{state.failure.message}</p> : null}
      {model
        ? (["harmony", "figures"] as const).map((engine) => {
            const layer = model.report[engine];
            return layer.status === "unavailable" ? (
              <p key={engine} role="alert">
                {layer.message}
              </p>
            ) : null;
          })
        : null}
      {missing ? <p role="alert">Some of these kinds were not analysed. Analyse again</p> : null}
      {model?.report.trimmed.map((message) => (
        <p key={message}>{message}</p>
      ))}

      <ul className="structure-kinds" aria-label="Kinds of structure">
        {STRUCTURE_KINDS.map((kind) => (
          <li key={kind.id}>
            <label title={kind.hint}>
              <input
                type="checkbox"
                checked={found.kinds.has(kind.id)}
                onChange={() => found.toggleKind(kind.id)}
              />
              {kind.label}
              {model ? <small>{countOf(kind.id).toLocaleString()}</small> : null}
            </label>
            <button
              type="button"
              className="structure-overlay"
              style={{ "--mark": kind.color } as React.CSSProperties}
              aria-pressed={found.overlays.has(kind.id)}
              aria-label={`Mark ${kind.label.toLowerCase()} on the roll`}
              title="Mark all of them on the piano roll"
              onClick={() => found.toggleOverlay(kind.id)}
            >
              ◧
            </button>
          </li>
        ))}
      </ul>
      <div className="structure-lines">
        <span>Lines</span>
        <div className="extraction-segments" role="group" aria-label="Lines between notes">
          {LINES.map(({ id, label, hint }) => (
            <button
              key={id}
              type="button"
              aria-pressed={props.lines === id}
              title={hint}
              onClick={() => props.onLines(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {model ? (
        <>
          <label
            className="structure-filter"
            title="Only shortens the list. What was analysed stays the same"
          >
            List results
            <select
              aria-label="Results to list"
              value={found.filter}
              onChange={(event) => found.setFilter(event.target.value as StructureFilter)}
            >
              {FILTERS.map(({ id, label }) => (
                <option
                  key={id}
                  value={id}
                  disabled={id === "loop" && props.filterContext.loop === null}
                >
                  {label}
                </option>
              ))}
            </select>
            <output data-testid="structure-count">{listed.length.toLocaleString()}</output>
          </label>
          {listed.length === 0 ? (
            <p>
              Nothing of these kinds was found here, which does not mean there is none.
              {scope?.id === "all" || scope?.id === "loop"
                ? " A motif is easily missed among other parts: try one track, or a selection"
                : ""}
            </p>
          ) : null}
          <ol className="structure-list" aria-label="Structures found">
            {listed.slice(0, MAX_ENTRIES).map(({ structure, matching }) => {
              const isActive = active?.structure.id === structure.id;
              const { color } = structureKind(structure.kind);
              return (
                <li key={structure.id} style={{ "--mark": color } as React.CSSProperties}>
                  <button
                    type="button"
                    aria-expanded={isActive}
                    onClick={() => (isActive ? found.hide() : actions.show(structure, matching[0]))}
                  >
                    <strong>{structure.title}</strong>
                    <span>
                      {structure.detail}
                      {matching.length < structure.places.length
                        ? ` (${matching.length} listed)`
                        : ""}
                    </span>
                  </button>
                  {isActive ? (
                    <Details
                      {...props}
                      structure={structure}
                      at={active.place}
                      evidence={evidence}
                      loading={state.witnesses.phase === "loading"}
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
          {listed.length > MAX_ENTRIES ? (
            <p>
              {(listed.length - MAX_ENTRIES).toLocaleString()} more. Switch kinds off or list only
              what is in view
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function Details(
  props: StructurePanelProps & {
    readonly structure: Structure;
    readonly at: number;
    readonly evidence: Structures["evidence"];
    readonly loading: boolean;
  },
) {
  const { structure, at, evidence, actions, formatTick } = props;
  const place = structure.places[at];
  const count = structure.places.length;
  const everywhere = [...new Set(structure.places.flatMap(({ noteIds }) => noteIds))];
  const step = (by: number) => actions.show(structure, (at + by + count) % count);
  const groups = (list: readonly NoteGroup[], tone: string) =>
    list.map(({ label, noteIds, total }) => (
      <button
        key={label}
        type="button"
        className={tone}
        disabled={noteIds.length === 0}
        title={label}
        onClick={() => actions.select(noteIds, label.toLowerCase())}
      >
        {label} ({noteIds.length.toLocaleString()}
        {total > noteIds.length ? ` of ${total.toLocaleString()}` : ""})
      </button>
    ));
  return (
    <div className="structure-details" role="group" aria-label={`${structure.title}: details`}>
      <div className="structure-step">
        <button
          type="button"
          aria-label="Previous place"
          disabled={count < 2}
          onClick={() => step(-1)}
        >
          ‹
        </button>
        <output data-testid="structure-place">
          {at + 1} of {count} · {formatTick(place.startTick)}–{formatTick(place.endTick)}
        </output>
        <button type="button" aria-label="Next place" disabled={count < 2} onClick={() => step(1)}>
          ›
        </button>
      </div>
      {place.detail ? <p>{place.detail}</p> : null}
      <div className="structure-actions">
        <button
          type="button"
          aria-pressed={props.hearing}
          disabled={place.noteIds.length === 0}
          title="Play only these notes"
          onClick={() => actions.hear(place)}
        >
          {props.hearing ? "Stop" : "Hear"}
        </button>
        <button
          type="button"
          disabled={place.noteIds.length === 0}
          title="Combined with the selection as set beside the roll"
          onClick={() => actions.select(place.noteIds, `in one ${structure.title.toLowerCase()}`)}
        >
          Select {place.noteIds.length.toLocaleString()}
        </button>
        {count > 1 ? (
          <button
            type="button"
            title="The notes of every place"
            onClick={() =>
              actions.select(everywhere, `in ${count} places: ${structure.title.toLowerCase()}`)
            }
          >
            Select all {everywhere.length.toLocaleString()}
          </button>
        ) : null}
        <button type="button" title="Loop this passage" onClick={() => actions.loop(place)}>
          Loop
        </button>
      </div>
      {evidence ? (
        <details>
          <summary>Evidence{props.loading ? "…" : ""}</summary>
          <Facts title="In the notes" facts={evidence.observed} />
          <Facts title="Read from them" facts={evidence.inferred} />
          {evidence.competing.length > 0 ? (
            <>
              <h4>Other readings</h4>
              <ul>
                {evidence.competing.map(({ label, detail }, index) => (
                  <li key={index}>
                    {label}
                    {detail ? <small> {detail}</small> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <div className="structure-evidence">
            {groups(evidence.supporting, "supporting")}
            {groups(evidence.contrary, "contrary")}
          </div>
          {evidence.contraryNotes.map((fact) => (
            <p key={fact}>{fact}</p>
          ))}
          <Facts title="Ranking units, not probabilities" facts={evidence.scores} />
          {evidence.caveats.map((caveat) => (
            <p key={caveat} className="structure-caveat">
              {caveat}
            </p>
          ))}
        </details>
      ) : null}
    </div>
  );
}
