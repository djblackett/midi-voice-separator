import { useState } from "react";
import { isRated, USEFULNESS, VERDICTS, type Usefulness, type Verdict } from "./toolLog";
import type { ToolLogState } from "./useToolLog";

/** "select:connected" as "connected notes" is not worth a table: the ids are readable. */
const toolName = (tool: string) => tool.replace(":", ": ").replace(/-/g, " ");

/**
 * One quiet line while recording: what the last tool found, and room for a verdict.
 * Nothing waits for an answer.
 */
export function RatingBar({ evaluation }: { readonly evaluation: ToolLogState }) {
  const { observations } = evaluation.log;
  const [chosen, setChosen] = useState<number | null>(null);
  const latest = observations[observations.length - 1] ?? null;
  // Browsing earlier runs ends as soon as another tool is used.
  const [seen, setSeen] = useState(latest?.id);
  if (seen !== latest?.id) {
    setSeen(latest?.id);
    setChosen(null);
  }
  const index =
    chosen === null ? observations.length - 1 : observations.findIndex(({ id }) => id === chosen);
  const entry = observations[index] ?? null;
  const step = (by: number) => setChosen(observations[index + by]?.id ?? null);
  return (
    <div className="rating-bar" role="group" aria-label="Rate the last tool">
      <span className="rating-dot" title="Tool runs are being recorded on this computer only">
        ●
      </span>
      {entry ? (
        <>
          <button
            type="button"
            aria-label="Earlier run"
            disabled={index <= 0}
            onClick={() => step(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Later run"
            disabled={index >= observations.length - 1}
            onClick={() => step(1)}
          >
            ›
          </button>
          <span data-testid="rated-run" className={isRated(entry) ? "rated" : ""}>
            <strong>{toolName(entry.tool)}</strong> {entry.noteCount.toLocaleString()} notes
            {entry.outcome
              ? entry.outcome.kind === "dismissed"
                ? ", dismissed"
                : `, ${entry.outcome.accepted.toLocaleString()} taken`
              : ""}
          </span>
          <select
            aria-label="How correct was it?"
            value={entry.verdict ?? ""}
            onChange={({ target }) =>
              evaluation.rate(entry.id, { verdict: (target.value || null) as Verdict | null })
            }
          >
            <option value="">Correct?</option>
            {VERDICTS.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Did it help?"
            value={entry.usefulness ?? ""}
            onChange={({ target }) =>
              evaluation.rate(entry.id, { usefulness: (target.value || null) as Usefulness | null })
            }
          >
            <option value="">Helpful?</option>
            {USEFULNESS.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="text"
            aria-label="Comment"
            placeholder="Comment"
            maxLength={500}
            value={entry.comment}
            onChange={({ target }) => evaluation.rate(entry.id, { comment: target.value })}
          />
        </>
      ) : (
        <span>Recording. Use a selection tool, an analysis or a suggestion, then rate it here</span>
      )}
    </div>
  );
}
