import { useMemo, useState } from "react";
import { chooseSaveTarget, deliverSavedFile } from "../../platform/files";
import { saveAnalysisReport } from "../../lib/tauri/commands";
import { activeAtTick, LAB_LAYERS, structureId, structuresTouchingNotes } from "./analysisModel";
import { chordName, keyName } from "./analysisFormat";
import { layersForRun } from "./analysisController";
import {
  buildInspectorView,
  type InspectorFact,
  type InspectorView,
  type NoteGroup,
  SCORE_CAVEAT,
} from "./inspectorView";
import type { useAnalysisLab } from "./useAnalysisLab";

function Facts({ title, facts }: { title: string; facts: readonly InspectorFact[] }) {
  return facts.length ? (
    <section>
      <h4>{title}</h4>
      <dl>
        {facts.map((fact, i) => (
          <div key={i}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  ) : null;
}

function NoteGroups({
  title,
  groups,
  selectNotes,
}: {
  title: string;
  groups: readonly NoteGroup[];
  selectNotes: (ids: ReadonlySet<string>) => void;
}) {
  return groups.length ? (
    <section>
      <h4>{title}</h4>
      {groups.map((group) => (
        <button
          type="button"
          key={group.label}
          disabled={!group.noteIds.length}
          onClick={() => selectNotes(new Set(group.noteIds))}
        >
          {group.label} ({group.noteIds.length}
          {group.total > group.noteIds.length ? " of " + group.total : ""})
        </button>
      ))}
    </section>
  ) : null;
}

export function AnalysisLabPanel({
  lab,
  selectedNotes,
  tick,
  selectNotes,
}: {
  lab: ReturnType<typeof useAnalysisLab>;
  selectedNotes: ReadonlySet<string>;
  tick: number;
  selectNotes: (ids: ReadonlySet<string>) => void;
}) {
  const { controller, state, model, layers, toggleLayer } = lab;
  const view = useMemo(
    () => (model ? controller.inspectorView() : null),
    [model, controller, state],
  );
  const related = useMemo(
    () => (model ? structuresTouchingNotes(model, selectedNotes) : []),
    [model, selectedNotes],
  );
  const active = model ? activeAtTick(model, tick) : null;
  const [observation, setObservation] = useState("");
  const [examples, setExamples] = useState<
    readonly { hypothesis: InspectorView; userObservation: string }[]
  >([]);
  const [saveStatus, setSaveStatus] = useState("");
  const running = state.phase === "running";
  async function exportReport() {
    if (!model) return;
    try {
      const path = await chooseSaveTarget(
        "analysis-report.json",
        [{ name: "Analysis report", extensions: ["json"] }],
        "exports",
      );
      if (!path) return;
      const contents = JSON.stringify(
        {
          kind: "chiptune-voice-separator.analysis-report",
          schemaVersion: 1,
          snapshotKey: model.input.key,
          supportScale: model.report.supportScale,
          versions: { harmony: model.report.harmonyVersion, figures: model.report.figuresVersion },
          evidenceStatus: "unreviewed hypotheses and user observations; no ground-truth labels",
          examples: examples.length
            ? examples
            : view
              ? [{ hypothesis: view, userObservation: observation }]
              : [],
        },
        null,
        2,
      );
      await saveAnalysisReport(path, contents);
      deliverSavedFile(path);
      setSaveStatus("Analysis report saved.");
    } catch (error) {
      setSaveStatus(error instanceof Error ? error.message : "Could not save analysis report.");
    }
  }
  return (
    <section className="analysis-lab-panel" aria-label="Musical Analysis Laboratory">
      <div className="lab-controls">
        <strong>Musical Analysis Laboratory</strong>
        <span className="lab-experimental">Experimental · read-only</span>
        <button
          type="button"
          disabled={running || !layers.size}
          onClick={() => void controller.run(layersForRun(layers))}
        >
          {model ? "Run analysis again" : "Run analysis"}
        </button>
        {running ? (
          <button type="button" onClick={() => controller.cancel()}>
            Cancel analysis
          </button>
        ) : null}
        {LAB_LAYERS.map((layer) => (
          <label key={layer.id} title={layer.description}>
            <input
              type="checkbox"
              checked={layers.has(layer.id)}
              onChange={() => toggleLayer(layer.id)}
            />
            {layer.label}
          </label>
        ))}
      </div>
      <div role="status" className="lab-status">
        {running
          ? "Analyzing snapshot in the background…"
          : model
            ? "Analysis ready · " +
              model.report.noteCount.toLocaleString() +
              " notes · " +
              model.report.stats.elapsedMs +
              " ms"
            : "Run analysis to inspect musical hypotheses."}
        {state.stale ? " · Notes changed. Run analysis again to refresh." : ""}
        {state.notice ? " · " + state.notice : ""}
      </div>
      {state.failure ? (
        <p role="alert">
          {state.failure.code} · {state.failure.message}
        </p>
      ) : null}
      {model ? (
        <>
          {(["harmony", "figures"] as const).map((id) => {
            const layer = model.report[id];
            return layer.status !== "complete" ? (
              <p key={id}>
                {id === "harmony" ? "Harmony" : "Figures"} ·{" "}
                {layer.status === "skipped"
                  ? "not run; enable its layers and run again"
                  : layer.message}
              </p>
            ) : null;
          })}
          {model.report.trimmed.map((message) => (
            <p key={message}>{message}</p>
          ))}
          <div className="lab-context">
            {active?.chord ? (
              <button
                type="button"
                onClick={() => controller.select({ kind: "chord", index: active.chord!.index })}
              >
                At playhead · {chordName(active.chord.segment.selected.chord)}
              </button>
            ) : null}
            {active?.centre ? (
              <button
                type="button"
                onClick={() => controller.select({ kind: "centre", index: active.centre!.index })}
              >
                {keyName(active.centre.centre.selected.key)}
              </button>
            ) : null}
            {related.length ? <span>Selected notes</span> : null}
            {related.map((ref) => (
              <button type="button" key={structureId(ref)} onClick={() => controller.select(ref)}>
                {buildInspectorView(model, ref)?.title ?? ref.kind}
              </button>
            ))}
          </div>
          {view ? (
            <div className="lab-inspector" aria-label="Musical structure inspector">
              <header>
                <strong>{view.title}</strong> · {view.subtitle} · ticks {view.startTick}–
                {view.endTick}
                <button type="button" onClick={() => controller.select(null)}>
                  Close inspector
                </button>
              </header>
              <div className="lab-inspector-grid">
                <Facts title="Observed musical facts" facts={view.observed} />
                <Facts title="Inferred interpretation" facts={view.inferred} />
                <Facts title="Diagnostic support scores" facts={view.scores} />
                <section>
                  <h4>Competing interpretations</h4>
                  {view.competing.length ? (
                    <ul>
                      {view.competing.map((reading, i) => (
                        <li key={i}>
                          <strong>{reading.label}</strong> · {reading.detail}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No competing interpretation returned.</p>
                  )}
                </section>
                <NoteGroups
                  title="Supporting notes"
                  groups={view.supporting}
                  selectNotes={selectNotes}
                />
                <NoteGroups
                  title="Contrary evidence notes"
                  groups={view.contrary}
                  selectNotes={selectNotes}
                />
                {view.contraryNotes.length ? (
                  <section>
                    <h4>Contrary evidence</h4>
                    <ul>
                      {view.contraryNotes.map((fact) => (
                        <li key={fact}>{fact}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
              {state.witnesses.phase === "loading" ? (
                <p>Loading supporting and contrary notes…</p>
              ) : null}
              {state.witnesses.phase === "failed" ? (
                <p role="alert">{state.witnesses.failure.message}</p>
              ) : null}
              {view.caveats.map((caveat) => (
                <p className="lab-caveat" key={caveat}>
                  {caveat}
                </p>
              ))}
              <div className="lab-observation">
                <label>
                  User observation (unreviewed)
                  <input
                    value={observation}
                    maxLength={2000}
                    onChange={(e) => setObservation(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  disabled={examples.length >= 20}
                  onClick={() => {
                    setExamples([...examples, { hypothesis: view, userObservation: observation }]);
                    setObservation("");
                  }}
                >
                  Add example ({examples.length}/20)
                </button>
              </div>
            </div>
          ) : (
            <p>
              Choose a timeline structure or a related structure from selected notes. {SCORE_CAVEAT}
            </p>
          )}
          <button
            type="button"
            disabled={!view && !examples.length}
            onClick={() => void exportReport()}
          >
            Export analysis examples
          </button>
          {saveStatus ? <span role="status">{saveStatus}</span> : null}
        </>
      ) : null}
    </section>
  );
}
