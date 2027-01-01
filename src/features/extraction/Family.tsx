import { useMemo, useState } from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import type { PatternReport } from "../../domain/midi/patternProposals";
import {
  align,
  checkBatch,
  correction,
  type Index,
  type Row,
  type Snapshot,
  type Write,
} from "./benchPlans";

interface Props {
  report: PatternReport;
  index: Index;
  live: Snapshot;
  rejected: ReadonlySet<number>;
  select: (notes: MidiNote[]) => void;
  listen: (notes: MidiNote[]) => void;
  preview: (note: MidiNote) => void;
  commit: (moves: Map<number, string[]>) => void;
  review: (accepted: boolean) => void;
}
export function Family({
  report,
  index,
  live,
  rejected,
  select,
  listen,
  preview,
  commit,
  review,
}: Props) {
  // Decisions are row-specific and only valid against this immutable review.
  const [snapshot] = useState(live);
  const [column, setColumn] = useState(report.seedIds.length > 1 ? 1 : 0);
  const [includeSeed, setIncludeSeed] = useState(false);
  const [anchor, setAnchor] = useState(0);
  const [delta, setDelta] = useState(1);
  const [interval, setMatchInterval] = useState(report.seedIds.length > 1);
  const [decisions, setDecisions] = useState<Record<number, string>>({});
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState("");
  const { seed, rows, allowed } = useMemo(() => {
    const seed = report.seedIds
      .map((id) => index.get(id)!)
      .sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
    return {
      seed,
      rows: report.matches.map((match) => align(match, seed, index)),
      allowed: new Map(live.scope.map((n) => [n.id, n])),
    };
  }, [report, index, live.scope]);
  if (
    snapshot.notes !== live.notes ||
    snapshot.ownership !== live.ownership ||
    snapshot.scope !== live.scope ||
    snapshot.documentId !== live.documentId
  )
    return <p>Review expired. Check focus and ownership, then reopen Align or search again.</p>;
  const source = seed[column];
  const valid =
    source &&
    (!interval || column !== anchor) &&
    Number.isInteger(delta) &&
    delta !== 0 &&
    source.pitch + delta >= 0 &&
    source.pitch + delta <= 127;
  function reset() {
    setIncludeSeed(false);
    setDecisions({});
    setMessage("");
  }
  const protectedIds = new Set(report.seedIds);
  const writes: Write[] = [];
  if (includeSeed && valid) {
    protectedIds.delete(source.id);
    writes.push({ id: source.id, before: source.pitch, after: source.pitch + delta });
  }
  const plans = rows.map((row, i) => {
    const result = row && valid ? correction(seed, row, column, anchor, delta, interval) : null;
    const decision = decisions[i] ?? (rejected.has(i) ? "Exclude" : "");
    if (decision === "Protect" || decision === "Exclude")
      row?.forEach((note) => {
        if (note) protectedIds.add(note.id);
      });
    if (result?.write && decision === "Accept") writes.push(result.write);
    else if (row?.[column]) protectedIds.add(row[column]!.id);
    if (interval && row?.[anchor]) protectedIds.add(row[anchor]!.id);
    if (row && decision === "Accept")
      row.forEach((n, j) => {
        if (n && j !== column) protectedIds.add(n.id);
      });
    return { decision, result };
  });
  const checked = checkBatch(snapshot, live, writes, protectedIds, allowed);
  function apply() {
    // Rebuild the selectable index synchronously for the whole batch, even across pages.
    const batch = checkBatch(snapshot, live, writes, protectedIds);
    if (batch.moves?.size) commit(batch.moves);
    else setMessage(batch.error ?? "Nothing approved");
  }
  function show(row: Row, i: number) {
    const notes = row.filter((n): n is MidiNote => !!n && allowed.has(n.id));
    const plan = plans[i];
    const attack = row[column];
    const write = plan?.result?.write;
    const match = report.matches[i];
    const pairs = new Map(match?.pairs.map((pair) => [pair.sourceId, pair]));
    return (
      <tr key={i}>
        <th scope="row">
          <strong>{plan?.decision || (plan ? "Unreviewed" : "")}</strong>{" "}
          {i < 0 ? (
            "Seed"
          ) : (
            <>
              {i + 1} · {match.exactStructure ? "exact" : "? verify"} ·{" "}
              {Math.round(match.coverage * 100)}% mapped / shift {match.transposition} st / time x
              {Number(match.rhythmicScale.toFixed(2))} · {match.additionalNoteCount} extra
            </>
          )}
          <div>
            <button disabled={!notes.length} onClick={() => select(notes)}>
              Reveal
            </button>
            <button disabled={!notes.length} onClick={() => listen(notes)}>
              Hear row
            </button>
          </div>
          {plan && (
            <>
              <p>
                {write
                  ? attack?.id + " · " + write.before + " → " + write.after
                  : (plan.result?.reason ?? "Choose a valid correction")}
              </p>
              {write && attack && allowed.has(attack.id) && (
                <div>
                  <button onClick={() => preview(attack)}>Before</button>
                  <button onClick={() => preview({ ...attack, pitch: write.after })}>After</button>
                </div>
              )}
              {["Accept", "Reject", "Protect", "Exclude"].map((action) => (
                <button
                  key={action}
                  disabled={
                    action === "Accept" &&
                    (!write ||
                      !attack ||
                      !allowed.has(attack.id) ||
                      !allowed.has(source.id) ||
                      (interval &&
                        (!allowed.has(seed[anchor].id) || !allowed.has(row[anchor]!.id))))
                  }
                  aria-pressed={plan.decision === action}
                  onClick={() => {
                    setDecisions({ ...decisions, [i]: action });
                    review(action === "Accept");
                  }}
                >
                  {action}
                </button>
              ))}
            </>
          )}
        </th>
        {row.map((note, j) => {
          if (!note) return <td key={j}>— Missing</td>;
          const pair = pairs.get(seed[j].id);
          return (
            <td key={j} className={j === column ? "target" : j === anchor ? "anchor" : ""}>
              <button disabled={!allowed.has(note.id)} onClick={() => select([note])}>
                {note.pitch} @ {note.startTick}
              </button>
              <br />
              Length {note.durationTicks} · v{note.velocity}
              {pair && (
                <p>
                  Δ pitch {note.pitch - seed[j].pitch} · onset error {pair.onsetErrorTicks} · Δ
                  length {note.durationTicks - seed[j].durationTicks} · Δ v{" "}
                  {note.velocity - seed[j].velocity}
                  {pair.pitchError || pair.durationErrorTicks || pair.onsetErrorTicks ? " · ?" : ""}
                </p>
              )}
              {!allowed.has(note.id) && "Outside scope"}
            </td>
          );
        })}
      </tr>
    );
  }
  return (
    <>
      <p>
        Pitch @ tick · length in ticks. ? indicates variation. Verify every mapping. Reveal and Hear
        use selectable notes only.
      </p>
      <label>
        Correct event{" "}
        <select
          value={column}
          onChange={(e) => {
            setColumn(+e.target.value);
            reset();
          }}
        >
          {seed.map((n, j) => (
            <option key={n.id} value={j}>
              {j + 1} · {n.pitch}
            </option>
          ))}
        </select>
      </label>
      <label>
        Anchor{" "}
        <select
          value={anchor}
          onChange={(e) => {
            setAnchor(+e.target.value);
            reset();
          }}
        >
          {seed.map((n, j) => (
            <option key={n.id} value={j}>
              {j + 1} · {n.pitch}
            </option>
          ))}
        </select>
      </label>
      <label>
        Semitones{" "}
        <input
          type="number"
          min="-127"
          max="127"
          value={delta || ""}
          onChange={(e) => {
            setDelta(+e.target.value);
            reset();
          }}
        />
      </label>
      <select
        aria-label="Carry rule"
        value={interval ? "interval" : "shift"}
        onChange={(e) => {
          setMatchInterval(e.target.value === "interval");
          reset();
        }}
      >
        <option value="interval">Match corrected interval</option>
        <option value="shift">Same chromatic shift</option>
      </select>
      <p>
        {valid
          ? "Seed preview: " + source.pitch + " → " + (source.pitch + delta)
          : "Choose distinct events and a legal nonzero shift."}{" "}
        Only approved pitches change. Reject or protect a variation to block overlapping writes.
      </p>
      <label>
        <input
          type="checkbox"
          disabled={!valid || !allowed.has(source.id)}
          checked={includeSeed}
          onChange={(e) => {
            setIncludeSeed(e.target.checked);
            review(e.target.checked);
          }}
        />{" "}
        Include seed correction
      </label>
      <p>
        Changes clear the review when you adjust the rule, target, anchor or shift. Protect and
        Exclude also guard shared notes across rows.
      </p>
      <button onClick={reset}>Clear review</button>
      <button disabled={!checked.moves?.size} onClick={apply}>
        Apply reviewed pitches ({checked.moves ? [...checked.moves.values()].flat().length : 0})
      </button>
      <p role="status">{checked.error || message}</p>
      <button disabled={!page} onClick={() => setPage(page - 1)}>
        Earlier rows
      </button>{" "}
      {rows.length} results {report.limited ? "· limited" : ""}{" "}
      <button disabled={(page + 1) * 8 >= rows.length} onClick={() => setPage(page + 1)}>
        Later rows
      </button>
      <div className="alignment">
        <table>
          <thead>
            <tr>
              <th>Occurrence</th>
              {seed.map((n, j) => (
                <th key={n.id}>
                  <button
                    onClick={() =>
                      select([
                        ...new Set(
                          rows.flatMap((row, i) => {
                            const note = row?.[j];
                            return note &&
                              plans[i].decision !== "Exclude" &&
                              plans[i].decision !== "Protect" &&
                              allowed.has(note.id)
                              ? [note]
                              : [];
                          }),
                        ),
                      ])
                    }
                  >
                    Select column {j + 1}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {show(seed, -1)}
            {rows.slice(page * 8, page * 8 + 8).map((row, k) =>
              row ? (
                show(row, page * 8 + k)
              ) : (
                <tr key={k}>
                  <td>Ambiguous duplicate mapping · blocked</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
