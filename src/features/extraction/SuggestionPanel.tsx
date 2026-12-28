import type { DestinationTrack } from "../../domain/midi/partExtraction";
import type { Suggestion } from "./partSuggestions";
import type { Suggestions } from "./useSuggestions";

export interface SuggestionActions {
  readonly show: (suggestion: Suggestion) => void;
  readonly hear: (suggestion: Suggestion) => void;
  readonly select: (suggestion: Suggestion) => void;
  readonly dismiss: (suggestion: Suggestion) => void;
  /** `null` makes a new track of them. */
  readonly accept: (suggestion: Suggestion, trackId: string | null) => void;
  readonly close: () => void;
}

/**
 * Hints about unassigned notes, one list per kind of reason. Looking at one shows it on
 * the roll; only the last button moves notes, and it says where.
 */
export function SuggestionPanel(props: {
  readonly suggestions: Suggestions;
  readonly tracks: readonly DestinationTrack[];
  readonly destination: DestinationTrack | null;
  readonly unassignedCount: number;
  readonly hearing: boolean;
  readonly actions: SuggestionActions;
}) {
  const { suggestions: model, tracks, destination, actions } = props;
  const { separator, active, source } = model;
  const hint = model.sources.find(({ id }) => id === source)?.hint;
  const needsTracks = source === "repeats" || source === "continue";
  return (
    <section className="pattern-panel structure-panel" aria-label="Suggestions">
      <div className="pattern-panel-header">
        <strong>Suggestions for {props.unassignedCount.toLocaleString()} unassigned notes</strong>
        <button type="button" onClick={actions.close}>
          Close
        </button>
        <select
          aria-label="Kind of suggestion"
          value={source}
          onChange={(event) => model.setSource(event.target.value as typeof source)}
        >
          {model.sources.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <p className="structure-status">{hint}. Nothing moves until you say so</p>
      {source === "continue" && tracks.length > 0 ? (
        <div className="structure-actions">
          {separator.running ? (
            <button type="button" onClick={separator.cancel}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="extraction-commit"
              disabled={props.unassignedCount === 0}
              onClick={() => void separator.run()}
            >
              {separator.done ? "Run again" : "Run the separator"}
            </button>
          )}
          <span role="status">
            {separator.running
              ? "Separating…"
              : separator.outdated
                ? "Your tracks have changed since this run"
                : ""}
          </span>
        </div>
      ) : null}
      {source === "continue" && separator.error ? <p role="alert">{separator.error}</p> : null}
      {model.suggestions.length === 0 ? (
        <p>
          {props.unassignedCount === 0
            ? "Every note is in a track."
            : needsTracks && tracks.length === 0
              ? "Extract a few notes to a track first; these suggestions build on it."
              : source === "continue" && !separator.done
                ? ""
                : "No suggestion of this kind."}
        </p>
      ) : null}
      <ol className="structure-list" aria-label="Suggestions found">
        {model.suggestions.map((suggestion) => {
          const isActive = active?.id === suggestion.id;
          const track = tracks.find(({ id }) => id === suggestion.trackId) ?? null;
          const target = track ?? destination;
          return (
            <li
              key={suggestion.id}
              style={{ "--mark": track?.color ?? "#2dd4bf" } as React.CSSProperties}
            >
              <button
                type="button"
                aria-expanded={isActive}
                onClick={() => (isActive ? model.setActive(null) : actions.show(suggestion))}
              >
                <strong>{suggestion.title}</strong>
                <span>{suggestion.noteIds.length.toLocaleString()} notes</span>
              </button>
              {isActive ? (
                <div
                  className="structure-details"
                  role="group"
                  aria-label={`${suggestion.title}: details`}
                >
                  <p>{suggestion.reasons.join(" · ")}</p>
                  <div className="structure-actions">
                    <button
                      type="button"
                      aria-pressed={props.hearing}
                      title="Play only these notes"
                      onClick={() => actions.hear(suggestion)}
                    >
                      {props.hearing ? "Stop" : "Hear"}
                    </button>
                    <button
                      type="button"
                      title="Select them, to correct the choice before moving anything"
                      onClick={() => actions.select(suggestion)}
                    >
                      Select
                    </button>
                    <button type="button" onClick={() => actions.dismiss(suggestion)}>
                      Dismiss
                    </button>
                    {target ? (
                      <button
                        type="button"
                        className="extraction-commit"
                        title="Move exactly these unassigned notes. Undo brings them back"
                        onClick={() => actions.accept(suggestion, target.id)}
                      >
                        Move to {target.name}
                      </button>
                    ) : null}
                    {track ? null : (
                      <button type="button" onClick={() => actions.accept(suggestion, null)}>
                        New track
                      </button>
                    )}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      {model.dismissedCount > 0 ? (
        <button type="button" onClick={model.restore}>
          Show {model.dismissedCount.toLocaleString()} dismissed
        </button>
      ) : null}
    </section>
  );
}
