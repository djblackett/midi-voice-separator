import { useMemo, useState } from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import type { PatternReport } from "../../domain/midi/patternProposals";
import type { LoopRegion } from "../playback/scheduledNotes";
import type { ToolRun } from "./toolLog";
import { compare, velocityPlan, type Index, type Snapshot } from "./benchPlans";
import { Family } from "./Family";
import "./workbench.css";

export type Pins = { A?: string[]; B?: string[] };
interface Props {
  live: Snapshot;
  selected: readonly MidiNote[];
  index: Index;
  ppq: number;
  end: number;
  pins: Pins;
  change: (pins: Pins) => void;
  report?: PatternReport;
  rejected: ReadonlySet<number>;
  returnView: () => void;
  close: () => void;
  select: (notes: MidiNote[]) => void;
  hear: (ids: Set<string> | null, loop: LoopRegion | null) => void;
  preview: (note: MidiNote) => void;
  commit: (moves: Map<number, string[]>) => void;
  assigned: ReadonlySet<string>;
  record: (run: ToolRun) => void;
  recording: boolean;
}
export function Workbench({
  live,
  selected,
  index,
  ppq,
  end,
  pins,
  change,
  report,
  rejected,
  close,
  returnView,
  select,
  hear,
  preview,
  commit,
  assigned,
  record,
  recording,
}: Props) {
  const [tab, setTab] = useState(report ? "Align" : "Compare");
  const [mode, setMode] = useState("");
  const [region, setRegion] = useState(0);
  const [padding, setPadding] = useState(1);
  const [window, setWindow] = useState<LoopRegion | null>(null);
  // Keep the trial timer over an accepted edit, but retire the previous listening window.
  const [scope, setScope] = useState(live.scope);
  if (scope !== live.scope) {
    setScope(live.scope);
    setWindow(null);
    setMode("");
    setRegion(0);
  }
  const [velocity, setVelocity] = useState(96);
  const [from, setFrom] = useState(0);
  const [trial, setTrial] = useState({ start: 0, switches: 0, reviewed: 0, rejected: 0 });
  const [located, setLocated] = useState(0);
  const [corrections, setCorrections] = useState(0);
  const [unexpected, setUnexpected] = useState(0);
  const [control, setControl] = useState(4);
  const [useful, setUseful] = useState(4);
  const [returned, setReturned] = useState(false);
  const [faster, setFaster] = useState(false);
  const result = useMemo(() => {
    const visible = new Set(live.scope.map((n) => n.id));
    const read = (ids: string[] = []) =>
      ids.flatMap((id) => (visible.has(id) ? [index.get(id)!] : []));
    const A = read(pins.A),
      B = read(pins.B);
    return { A, B, ...compare(A, B, ppq) };
  }, [pins, live.scope, index, ppq]);
  const { A, B, shared, onlyA, onlyB, union, regions } = result;
  const hidden = (pins.A?.length ?? 0) + (pins.B?.length ?? 0) - A.length - B.length;
  const ready = !!pins.A && !!pins.B && !hidden;
  const groups = { A, B, "A only": onlyA, "B only": onlyB, Shared: shared, Union: union };
  const plans = useMemo(
    () =>
      tab === "Try edit" ? [velocityPlan(A, from, velocity), velocityPlan(B, from, velocity)] : [],
    [tab, A, B, from, velocity],
  );
  function listen(label: string, notes: readonly MidiNote[], loop = window) {
    setMode(label);
    if (label) setTrial((t) => ({ ...t, switches: t.switches + 1 }));
    hear(label ? new Set(notes.map((n) => n.id)) : null, loop);
  }
  function restore() {
    setWindow(null);
    listen("", [], null);
  }
  function frame(next: number, beats: number) {
    const span = regions[next % regions.length];
    if (!span) return;
    const loop = {
      startTick: Math.max(0, span.startTick - beats * ppq),
      endTick: Math.min(end, span.endTick + beats * ppq),
    };
    setRegion(next % regions.length);
    setPadding(beats);
    setWindow(loop);
    if (!mode) listen("Union", union, loop);
    else hear(null, loop);
  }
  function save() {
    record({
      tool: "workbench:trial",
      version: "1",
      scope: "selectable",
      parameters: {
        locateMs: located,
        comparisons: trial.switches,
        reviewed: trial.reviewed,
        rejected: trial.rejected,
        corrections,
        unexpected,
        control,
        useful,
        returned,
        faster,
      },
      seedIds: pins.A ?? [],
      noteIds: pins.B ?? [],
      milliseconds: Math.round(performance.now() - trial.start),
      subject: "trial-" + Date.now(),
    });
    setTrial({ ...trial, start: 0 });
  }
  return (
    <section
      className="pattern-panel workbench"
      aria-label="Musical workbench"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
          e.stopPropagation();
          return;
        }
        if (
          tab === "Compare" &&
          ready &&
          regions.length &&
          (e.key === "ArrowLeft" || e.key === "ArrowRight")
        ) {
          e.preventDefault();
          e.stopPropagation();
          frame(
            (region + (e.key === "ArrowLeft" ? -1 : 1) + regions.length) % regions.length,
            padding,
          );
        }
      }}
    >
      <header>
        <strong>Workbench · experimental</strong>
        <button onClick={close}>Close</button>
      </header>
      <nav>
        {["Compare", "Align", "Try edit", "Trial"].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              if (name !== tab) {
                restore();
                setTab(name);
              }
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="bench-monitor">
        <button onClick={restore}>Restore listening</button>
        <button
          onClick={() => {
            restore();
            returnView();
          }}
        >
          Return view
        </button>{" "}
        {mode || "Ordinary scope"}{" "}
        {window && " · repeating ticks " + window.startTick + "–" + window.endTick}
      </div>
      {tab === "Compare" && (
        <>
          {(["A", "B"] as const).map((key) => (
            <div key={key}>
              <button
                disabled={!selected.length}
                onClick={() => {
                  change({ ...pins, [key]: selected.map((n) => n.id) });
                  restore();
                  setRegion(0);
                }}
              >
                {pins[key] ? "Replace" : "Capture"} {key}
              </button>
              <button
                disabled={!pins[key]}
                onClick={() => {
                  change({ ...pins, [key]: undefined });
                  restore();
                  setRegion(0);
                }}
              >
                Clear {key}
              </button>{" "}
              {pins[key]?.length ?? 0} pinned
            </div>
          ))}
          {hidden > 0 && (
            <p>{hidden} hidden or deleted memberships. Return to scope or recapture.</p>
          )}
          <p>
            Hear sets a temporary solo. Press Play or loop a difference. Select changes the roll
            selection. Mix adds audible assigned tracks.
          </p>
          {Object.entries(groups).map(([name, notes]) => (
            <div className="bench-group" key={name}>
              <strong>
                {name} · {notes.length}
              </strong>
              <button disabled={!notes.length} onClick={() => select(notes)}>
                Select {name}
              </button>
              <button
                aria-pressed={mode === name}
                disabled={!notes.length || (!pins.A && name !== "B") || (!pins.B && name !== "A")}
                onClick={() => listen(name, notes)}
              >
                Hear {name}
              </button>
            </div>
          ))}
          {ready && (
            <>
              <div>
                {(["A", "B"] as const).map((key) => (
                  <button
                    key={key}
                    aria-pressed={mode === "Mix + " + key}
                    onClick={() =>
                      listen("Mix + " + key, [
                        ...groups[key],
                        ...live.notes.filter((n) => assigned.has(n.id)),
                      ])
                    }
                  >
                    Mix + {key}
                  </button>
                ))}
                <button
                  onClick={() => {
                    const ids = new Set(union.map((n) => n.id));
                    listen(
                      "Remainder",
                      live.notes.filter((n) => !ids.has(n.id)),
                    );
                  }}
                >
                  Remainder
                </button>
              </div>
              <p>
                A complete mix sounds identical because both readings keep every MIDI event. Only
                membership differs. Solo cannot identify the original player.
              </p>
              {regions.length ? (
                <>
                  <strong>
                    Differences · {region + 1} / {regions.length}
                  </strong>
                  <div>
                    <button
                      onClick={() => frame((region + regions.length - 1) % regions.length, padding)}
                    >
                      Previous
                    </button>
                    <button onClick={() => frame(region, padding)}>Loop difference</button>
                    <button onClick={() => frame((region + 1) % regions.length, padding)}>
                      Next
                    </button>
                  </div>
                  <div>
                    <button onClick={() => frame(region, Math.max(0, padding - 1))}>− beat</button>
                    {padding} beats each side
                    <button onClick={() => frame(region, padding + 1)}>+ beat</button>
                    <button onClick={restore}>Restore ruler loop and scope</button>
                  </div>
                </>
              ) : (
                <p>Same note IDs. No membership differences.</p>
              )}
            </>
          )}
          <details>
            <summary>Inspect events · pitch @ tick</summary>
            {Object.entries({ Shared: shared, "A only": onlyA, "B only": onlyB }).map(
              ([key, notes]) => (
                <div key={key}>
                  {key}{" "}
                  {notes.slice(0, 100).map((n) => (
                    <button key={n.id} onClick={() => select([n])}>
                      {n.pitch} @ {n.startTick}
                    </button>
                  ))}
                  {notes.length > 100 && "First 100 shown - select the group for all"}
                </div>
              ),
            )}
          </details>
        </>
      )}
      <div hidden={tab !== "Align"}>
        {report ? (
          <Family
            report={report}
            index={index}
            live={live}
            rejected={rejected}
            select={select}
            listen={(notes) => {
              const loop = {
                startTick: Math.max(
                  0,
                  notes.reduce((t, n) => Math.min(t, n.startTick), Infinity) - ppq,
                ),
                endTick: Math.min(end, notes.reduce((t, n) => Math.max(t, n.endTick), 0) + ppq),
              };
              listen("Occurrence", notes, loop);
              setWindow(loop);
            }}
            preview={preview}
            commit={commit}
            review={(accepted) =>
              setTrial((t) => ({
                ...t,
                reviewed: t.reviewed + 1,
                rejected: t.rejected + Number(!accepted),
              }))
            }
          />
        ) : (
          <p>Select a phrase, run Find similar and open Workbench from the results.</p>
        )}
      </div>
      {tab === "Try edit" &&
        (ready ? (
          <>
            <p>Read-only velocity preview · attacks from tick (inclusive)</p>
            <label>
              From{" "}
              <input
                type="number"
                min="0"
                value={from}
                onChange={(e) => setFrom(+e.target.value)}
              />
            </label>
            <label>
              Velocity{" "}
              <input
                type="number"
                min="1"
                max="127"
                value={velocity}
                onChange={(e) => setVelocity(+e.target.value)}
              />
            </label>
            {!Number.isInteger(from) ||
            from < 0 ||
            !Number.isInteger(velocity) ||
            velocity < 1 ||
            velocity > 127 ? (
              <p>Check tick and velocity.</p>
            ) : (
              <>
                <p>
                  {JSON.stringify(plans[0]) === JSON.stringify(plans[1])
                    ? plans[0].length
                      ? "Identical writes for A and B only. Other readings may differ."
                      : "Neither would change anything."
                    : "Different writes. Narrow the ending or choose one below."}
                </p>
                {plans.map((plan, i) => (
                  <details key={i}>
                    <summary>
                      {i ? "B" : "A"} · {plan.length} changes
                    </summary>
                    <button
                      disabled={!plan.length}
                      onClick={() => select(plan.map((w) => index.get(w.id)!))}
                    >
                      Select write targets
                    </button>
                    <p>{plan.map((w) => w.id + " " + w.before + " → " + w.after).join(", ")}</p>
                  </details>
                ))}
              </>
            )}
          </>
        ) : (
          <p>Capture both candidates in scope first.</p>
        ))}
      {tab === "Trial" && (
        <>
          <p>
            Enable Record tool runs in Evaluate and try before saving. Remain in this dock for a
            timed trial.
          </p>
          <button
            onClick={() => {
              setTrial({ start: performance.now(), switches: 0, reviewed: 0, rejected: 0 });
              setLocated(0);
              setCorrections(0);
              setUnexpected(0);
              setReturned(false);
              setFaster(false);
              setControl(4);
              setUseful(4);
            }}
          >
            Restart timer
          </button>
          <button
            disabled={!trial.start || !!located}
            onClick={() => setLocated(Math.round(performance.now() - trial.start))}
          >
            Located notes
          </button>
          {located > 0 && <p>Located in {(located / 1000).toFixed(1)} s</p>}
          <p>
            {trial.switches} listening choices · {trial.reviewed} reviews · {trial.rejected}{" "}
            declined
          </p>
          {Object.entries({
            "Selection corrections": corrections,
            "Unexpected changes": unexpected,
            "Control (1–7)": control,
            "Usefulness (1–7)": useful,
          }).map(([label, value], i) => (
            <label key={label}>
              {label}
              <input
                type="number"
                min={i < 2 ? 0 : 1}
                max={i < 2 ? undefined : 7}
                value={value}
                onChange={(e) =>
                  [setCorrections, setUnexpected, setControl, setUseful][i](+e.target.value)
                }
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={returned}
              onChange={(e) => setReturned(e.target.checked)}
            />
            Returned to context
          </label>
          <label>
            <input type="checkbox" checked={faster} onChange={(e) => setFaster(e.target.checked)} />
            Conventional faster
          </label>
          <button
            disabled={
              !trial.start ||
              !recording ||
              control < 1 ||
              control > 7 ||
              useful < 1 ||
              useful > 7 ||
              unexpected < 0 ||
              corrections < 0
            }
            onClick={save}
          >
            Save timed trial locally
          </button>
        </>
      )}
    </section>
  );
}
