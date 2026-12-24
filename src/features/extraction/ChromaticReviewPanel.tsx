import { memo, useState } from "react";
import {
  stepReview,
  type ChromaticGroup,
  type ChromaticReview,
  type ChromaticSection,
  type ReviewPosition,
} from "../../domain/midi/chromaticReview";
import { formatPitchName, type MidiNote } from "../../domain/midi/midiProject";
import { pitchClassName, tonalityLabel } from "../../domain/midi/tonality";
import { barIndexAt, formatMusicalPosition, type MusicalGrid } from "./timeline";

export type ReviewScope = "view" | "selection" | "loop" | "unassigned" | "project";

export interface ReviewActions {
  readonly scope: (scope: ReviewScope) => void;
  readonly select: (notes: readonly MidiNote[]) => void;
  /** Selects the notes and plays only them; again to hear everything. */
  readonly hear: (notes: readonly MidiNote[]) => void;
  readonly show: (note: MidiNote) => void;
  readonly mark: (notes: readonly MidiNote[]) => void;
  readonly clear: (notes: readonly MidiNote[]) => void;
  readonly declare: (regionId: string | null, anchor: HTMLElement) => void;
  readonly close: () => void;
}

interface ChromaticReviewPanelProps {
  readonly review: ChromaticReview;
  readonly declared: boolean;
  readonly grid: MusicalGrid;
  readonly scope: ReviewScope;
  /** Names for the scopes as they are now; `null` for one that does not apply. */
  readonly scopes: Readonly<Record<ReviewScope, string | null>>;
  readonly ownerName: (owner: string | null) => string;
  readonly ownerColor: (owner: string | null) => string;
  readonly regionRange: (regionId: string) => string;
  /** Key of the notes being auditioned alone, or `null`. */
  readonly heardIds: ReadonlySet<string> | null;
  readonly actions: ReviewActions;
}

const MAX_BARS = 6;

/** "3, 5, 9–12 +4": where the notes are, short enough to scan. */
export function describeBars(notes: readonly MidiNote[], grid: MusicalGrid): string {
  const bars = [...new Set(notes.map(({ startTick }) => barIndexAt(grid, startTick) + 1))];
  const runs: [number, number][] = [];
  for (const bar of bars) {
    const last = runs[runs.length - 1];
    if (last && bar === last[1] + 1) last[1] = bar;
    else runs.push([bar, bar]);
  }
  const shown = runs.slice(0, MAX_BARS).map(([from, to]) => (from === to ? from : `${from}–${to}`));
  const rest = runs.length - shown.length;
  return `${bars.length === 1 ? "bar" : "bars"} ${shown.join(", ")}${rest > 0 ? ` +${rest}` : ""}`;
}

const count = (value: number) => `${value.toLocaleString()} note${value === 1 ? "" : "s"}`;

function GroupRow(props: {
  readonly section: ChromaticSection;
  readonly group: ChromaticGroup;
  readonly notes: readonly MidiNote[];
  readonly marked: boolean;
  readonly grid: MusicalGrid;
  readonly heard: boolean;
  readonly actions: ReviewActions;
}) {
  const { section, group, notes, marked, grid, heard, actions } = props;
  const [at, setAt] = useState<ReviewPosition | null>(null);
  const name = pitchClassName(group.pitchClass, section.tonality);
  const what = `${name}${marked ? ", intentional" : ""}`;
  // A note that was corrected or marked is no longer in the row, and nothing is shown
  // in its place until the next step.
  const index = at === null ? -1 : notes.findIndex(({ id }) => id === at.id);
  const current = index < 0 ? null : notes[index];
  const step = (offset: -1 | 1) => {
    const next = stepReview(notes, at, offset);
    if (!next) return;
    setAt({ id: next.id, startTick: next.startTick, pitch: next.pitch });
    actions.show(next);
  };
  return (
    <li className={marked ? "marked" : undefined}>
      <button
        type="button"
        className="chromatic-name"
        aria-label={`Select every ${what}: ${count(notes.length)}`}
        title={`Select ${notes.length === 1 ? "this note" : "all of these notes"}`}
        onClick={() => {
          setAt(null);
          actions.select(notes);
        }}
      >
        <strong>{name}</strong>
        <span>
          {current
            ? `${formatPitchName(current.pitch)} at ${formatMusicalPosition(grid, current.startTick)}`
            : `${notes.length.toLocaleString()} · ${describeBars(notes, grid)}`}
        </span>
      </button>
      <span className="chromatic-steps">
        <button type="button" aria-label={`Previous ${what}`} onClick={() => step(-1)}>
          ‹
        </button>
        <output aria-label={`Position among ${what}`}>
          {index < 0 ? "–" : index + 1}/{notes.length}
        </output>
        <button type="button" aria-label={`Next ${what}`} onClick={() => step(1)}>
          ›
        </button>
      </span>
      <button
        type="button"
        aria-pressed={heard}
        aria-label={`Hear only ${what}`}
        title={heard ? "Hear everything again" : "Select these notes and hear only them"}
        onClick={() => actions.hear(notes)}
      >
        Hear
      </button>
      <button
        type="button"
        aria-label={
          marked ? `Clear the intentional mark on ${name}` : `Mark every ${name} as intentional`
        }
        title={
          marked
            ? "Put these notes back among those to look at"
            : "These are meant to be there. The notes do not change; they leave this list"
        }
        onClick={() => (marked ? actions.clear(notes) : actions.mark(notes))}
      >
        {marked ? "Clear" : "Intentional"}
      </button>
    </li>
  );
}

/**
 * The notes outside the declared collection, as things to look at and never as
 * errors. It shares the dock of the pattern search; every action works on the roll's
 * own selection, so the ordinary keys take over from here.
 */
export const ChromaticReviewPanel = memo(function ChromaticReviewPanel(
  props: ChromaticReviewPanelProps,
) {
  const { review, grid, scope, scopes, heardIds, actions } = props;
  const [showMarked, setShowMarked] = useState(false);
  const isHeard = (notes: readonly MidiNote[]) =>
    heardIds !== null &&
    heardIds.size === notes.length &&
    notes.every(({ id }) => heardIds.has(id));
  const listed = review.sections
    .map((section) => ({
      section,
      rows: section.groups.flatMap((group) => [
        ...(group.open.length > 0 ? [{ group, notes: group.open, marked: false }] : []),
        ...(showMarked && group.intentional.length > 0
          ? [{ group, notes: group.intentional, marked: true }]
          : []),
      ]),
    }))
    .filter(({ rows }) => rows.length > 0);
  return (
    <section className="pattern-panel chromatic-review" aria-label="Notes outside the scale">
      <div className="pattern-panel-header">
        <strong>Outside declared scale</strong>
        <button type="button" title="Close the review (W)" onClick={actions.close}>
          Close
        </button>
        <select
          aria-label="Review scope"
          value={scope}
          onChange={(event) => actions.scope(event.target.value as ReviewScope)}
        >
          {(Object.keys(scopes) as ReviewScope[]).map((id) => (
            <option key={id} value={id} disabled={scopes[id] === null}>
              {scopes[id] ?? (id === "selection" ? "Selection (none)" : "Loop (none set)")}
            </option>
          ))}
        </select>
      </div>
      {!props.declared ? (
        <p>
          Nothing is declared, so no note is outside anything.{" "}
          <button type="button" onClick={(event) => actions.declare(null, event.currentTarget)}>
            Declare a key or mode…
          </button>
        </p>
      ) : (
        <>
          <p className="chromatic-summary" role="status">
            {review.openCount === 0
              ? "Nothing left to look at"
              : `${count(review.openCount)} to look at`}
            {review.intentionalCount > 0 ? (
              <button
                type="button"
                aria-pressed={showMarked}
                onClick={() => setShowMarked(!showMarked)}
              >
                {review.intentionalCount.toLocaleString()} intentional
              </button>
            ) : null}
          </p>
          {review.doubtful.map(({ regionId, tonality, outside, judged }) => (
            <p key={regionId ?? "global"} className="chromatic-doubt">
              {Math.round((outside / judged) * 100)}% of the notes under {tonalityLabel(tonality)}{" "}
              {regionId ? `(${props.regionRange(regionId)}) ` : ""}
              are outside it. The declaration may not fit this music.{" "}
              <button
                type="button"
                onClick={(event) => actions.declare(regionId, event.currentTarget)}
              >
                Change…
              </button>
            </p>
          ))}
          {listed.map(({ section, rows }) => (
            <div key={section.key} className="chromatic-section">
              <h3>
                <span
                  className="extraction-swatch"
                  style={{ background: props.ownerColor(section.owner) }}
                />
                {props.ownerName(section.owner)}
                <small>
                  {tonalityLabel(section.tonality)}
                  {section.regionId ? ` · ${props.regionRange(section.regionId)}` : ""}
                </small>
              </h3>
              <ul>
                {rows.map(({ group, notes, marked }) => (
                  <GroupRow
                    key={`${group.key}|${marked}`}
                    section={section}
                    group={group}
                    notes={notes}
                    marked={marked}
                    grid={grid}
                    heard={isHeard(notes)}
                    actions={actions}
                  />
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
});
