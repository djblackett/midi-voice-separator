import { formatPitchName, type MidiNote } from "../../domain/midi/midiProject";
import type {
  PatternMatch,
  PatternProposalSet,
  PatternVariation,
} from "../../domain/midi/patternProposals";
import { formatMusicalPosition, type MusicalGrid } from "./timeline";

interface PatternPanelProps {
  readonly seedCount: number;
  readonly variation: PatternVariation;
  readonly proposal: PatternProposalSet | null;
  readonly searching: boolean;
  readonly error: string;
  readonly activeIndex: number | null;
  readonly previewing: "Seed" | "Match" | null;
  readonly rejected: ReadonlySet<number>;
  readonly notesById: ReadonlyMap<string, MidiNote>;
  readonly grid: MusicalGrid;
  readonly destinationName: string | null;
  readonly writes: { noteIds: string[]; blockedReason: string | null } | null;
  readonly onVariation: (variation: PatternVariation) => void;
  readonly onSearch: () => void;
  readonly onBench: () => void;
  readonly onClose: () => void;
  readonly onSeed: (audition: boolean) => void;
  readonly onMatch: (index: number, audition: boolean) => void;
  readonly onReject: (index: number) => void;
  readonly onAccept: () => void;
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function describeMatch(match: PatternMatch): string {
  const shift = match.transposition > 0 ? `+${match.transposition}` : match.transposition;
  return `${match.exactStructure ? "Exact structure" : "Approximate"} · ${shift} st · ×${Number(match.rhythmicScale.toFixed(2))}`;
}

export function PatternPanel(props: PatternPanelProps) {
  const { proposal, activeIndex, notesById, grid } = props;
  const report = proposal?.report;
  const match = activeIndex === null ? null : report?.matches[activeIndex];
  const location = (tick: number) => formatMusicalPosition(grid, tick);
  const describeNote = (id: string) => {
    const note = notesById.get(id);
    return note
      ? `${formatPitchName(note.pitch)} · ${location(note.startTick)} · tick ${note.startTick}`
      : id;
  };
  const remaining = report?.matches.filter((_, index) => !props.rejected.has(index)).length ?? 0;

  return (
    <section className="pattern-panel" aria-label="Pattern search">
      <div className="pattern-panel-header">
        <strong>Pattern search · {props.seedCount} seed notes</strong>
        {props.proposal && (
          <button
            type="button"
            title="Align occurrences and review pitch changes"
            onClick={props.onBench}
          >
            Workbench
          </button>
        )}
        <button type="button" onClick={props.onClose}>
          Close search
        </button>
        <select
          aria-label="Pattern variation"
          disabled={props.searching}
          value={props.variation}
          onChange={(event) => props.onVariation(event.target.value as PatternVariation)}
        >
          <option value="exact">Exact repetition</option>
          <option value="transposed">Allow transposition</option>
          <option value="varied">Allow timing and rhythm variation</option>
          <option value="experimental">Experimental · allow one changed or missing note</option>
        </select>
        <button type="button" onClick={props.onSearch} disabled={props.searching}>
          Search again
        </button>
        <button type="button" onClick={() => props.onSeed(false)} disabled={!proposal}>
          Show seed
        </button>
        <button type="button" onClick={() => props.onSeed(true)} disabled={!proposal}>
          Audition seed
        </button>
      </div>
      {props.searching ? <p role="status">Searching the full MIDI timeline…</p> : null}
      {props.error ? <p role="alert">{props.error}</p> : null}
      {report ? (
        <>
          <p className="pattern-summary" role="status">
            {report.matches.length === 0
              ? "No meaningful matches found"
              : remaining === 0
                ? "No remaining matches"
                : `${remaining} ranked ${remaining === 1 ? "match" : "matches"}`}
            {report.limited ? " · showing the strongest 100" : ""}
            {report.shortSeed
              ? " · Short or single-onset seed: coincidental matches are likely."
              : ""}
            {" · Similarity scores are heuristic."}
            {props.previewing ? ` · ${props.previewing} highlighted in teal` : ""}
          </p>
          <div className="pattern-panel-body">
            <ol className="pattern-results" aria-label="Ranked pattern matches">
              {report.matches.map((candidate, index) =>
                props.rejected.has(index) ? null : (
                  <li key={index}>
                    <button
                      type="button"
                      aria-pressed={index === activeIndex}
                      onClick={() => props.onMatch(index, false)}
                    >
                      <strong>
                        {location(candidate.startTick)} · {percent(candidate.score)}
                      </strong>
                      <span>{describeMatch(candidate)}</span>
                    </button>
                  </li>
                ),
              )}
            </ol>
            {match && activeIndex !== null ? (
              <div className="pattern-details" aria-label="Match evidence">
                <div className="pattern-detail-actions">
                  <strong>
                    {location(match.startTick)}–{location(match.endTick)} · {describeMatch(match)}
                  </strong>
                  <button type="button" onClick={() => props.onMatch(activeIndex, true)}>
                    Audition match
                  </button>
                  <button type="button" onClick={() => props.onReject(activeIndex)}>
                    Reject match
                  </button>
                  <button
                    type="button"
                    className="extraction-commit"
                    disabled={!props.writes || !!props.writes.blockedReason}
                    onClick={props.onAccept}
                  >
                    Extract match to {props.destinationName ?? "…"}
                  </button>
                </div>
                {props.writes?.blockedReason ? <p>{props.writes.blockedReason}</p> : null}
                <p>
                  Coverage {percent(match.coverage)} · Pitch {percent(match.pitchFit)} · Timing{" "}
                  {percent(match.timingFit)} · Articulation {percent(match.durationFit)} ·{" "}
                  {match.additionalNoteCount} other notes in interval
                </p>
                <table>
                  <thead>
                    <tr>
                      <th>Seed note</th>
                      <th>Match note</th>
                      <th>Pitch Δ</th>
                      <th>Onset Δ (ticks)</th>
                      <th>Length Δ (ticks)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {match.pairs.map((pair) => (
                      <tr key={pair.sourceId}>
                        <td title={pair.sourceId}>{describeNote(pair.sourceId)}</td>
                        <td title={pair.targetId}>{describeNote(pair.targetId)}</td>
                        <td>{pair.pitchError}</td>
                        <td>{Number(pair.onsetErrorTicks.toFixed(1))}</td>
                        <td>{Number(pair.durationErrorTicks.toFixed(1))}</td>
                      </tr>
                    ))}
                    {match.missingSourceIds.map((id) => (
                      <tr key={id}>
                        <td>{describeNote(id)}</td>
                        <td colSpan={4}>Missing</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {match.additionalNoteCount > 0 ? (
                  <details>
                    <summary>Other notes in the interval</summary>
                    <p>
                      {match.additionalNoteIds.map(describeNote).join(", ")}
                      {match.additionalNoteCount > match.additionalNoteIds.length ? " …" : ""}
                    </p>
                  </details>
                ) : null}
              </div>
            ) : (
              <p>Select a result to preview its corresponding notes in teal.</p>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
