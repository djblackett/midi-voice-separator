import { useState } from "react";
import { formatPitchName } from "../../domain/midi/midiProject";
import { anchorAt, currentTick, isEdge, momentAt } from "./pinnedStretch";
import type { OpenStretch, StretchTool } from "./useStretchTool";

export const STRETCH_STRIP_HEIGHT = 32;

/** What the stretch does and how to hear it, in one line above the notes. */
export function StretchStrip(props: {
  readonly tool: StretchTool;
  readonly session: OpenStretch;
  readonly formatTick: (tick: number) => string;
}) {
  const { tool, session, formatTick } = props;
  const { passage, shown } = session;
  const { active } = tool;
  const note = active?.noteId ? passage.notes.find(({ id }) => id === active.noteId) : undefined;
  const anchor = active ? anchorAt(shown, active.source) : null;
  const heldStarts = new Set(shown.anchors.filter(({ held }) => held).map(({ source }) => source));
  const held = passage.notes.filter(
    ({ id, startTick }) => shown.heldEnds.has(id) || heldStarts.has(momentAt(passage, startTick)),
  ).length;
  const startHeld = anchor?.held ?? false;
  const endHeld = note !== undefined && shown.heldEnds.has(note.id);
  const moved = active ? currentTick(shown, active.source) - active.source : 0;
  const notices = [
    tool.message,
    tool.newOverlaps > 0
      ? `${tool.newOverlaps} new same-pitch overlap${tool.newOverlaps === 1 ? "" : "s"}`
      : "",
    session.unheldChanges > 0
      ? `Tempo or meter changes ${session.unheldChanges} times in here; none is held`
      : "",
  ].filter(Boolean);
  return (
    <div
      className="stretch-strip"
      role="group"
      aria-label="Stretch time"
      style={{ height: STRETCH_STRIP_HEIGHT }}
      onClick={(event) => {
        // Space and the arrow keys stay with the workspace after a click.
        const target = event.target as HTMLElement;
        if (event.detail > 0 && target instanceof HTMLButtonElement) target.blur();
      }}
    >
      <strong title="Experimental. Moves these notes only: the tempo and the bars stay as they are">
        Stretch
      </strong>
      <span data-testid="stretch-summary">
        {shown.times.size.toLocaleString()} of {passage.notes.length.toLocaleString()} change
        {held > 0 ? `, ${held.toLocaleString()} held` : ""}
      </span>
      {active ? (
        <span className="stretch-active">
          <span data-testid="stretch-active">
            {note
              ? `${formatPitchName(note.pitch)} at ${formatTick(note.startTick)}`
              : isEdge(shown, active.source)
                ? active.source === passage.startTick
                  ? "Passage start"
                  : "Passage end"
                : formatTick(active.source)}
          </span>
          {note ? (
            <span className="stretch-group" role="group" aria-label="Hold this note">
              <span>Hold</span>
              <button
                type="button"
                aria-pressed={startHeld}
                title="Its start stays where it was written, with everything that starts there. Its length may still change"
                onClick={() => tool.toggleNote(note, "start")}
              >
                Start
              </button>
              <button
                type="button"
                aria-pressed={endHeld}
                title="Its end stays where it was written. Its start, and other notes, may still move"
                onClick={() => tool.toggleNote(note, "end")}
              >
                End
              </button>
              <button
                type="button"
                aria-pressed={startHeld && endHeld}
                title="Start and end both stay: the note does not change at all"
                onClick={() => tool.toggleWhole(note)}
              >
                Whole
              </button>
            </span>
          ) : (
            <button
              type="button"
              aria-pressed={startHeld}
              title="Nothing moves across this time, and what starts here stays"
              onClick={() => tool.toggleMoment(active.source)}
            >
              Hold
            </button>
          )}
          <TicksField
            value={moved}
            disabled={startHeld}
            onTake={(ticks) => tool.placeActive(active.source + ticks)}
          />
          {anchor && !anchor.held && moved !== 0 ? (
            <button
              type="button"
              title="Let this moment go back between its neighbours (Delete)"
              onClick={tool.letGo}
            >
              Let go
            </button>
          ) : null}
        </span>
      ) : null}
      <label title="Follow: ends move with the time around them, so joined notes stay joined. Keep: every note keeps its length">
        <select
          aria-label="Note lengths"
          value={shown.lengths}
          onChange={({ target }) => tool.setLengths(target.value === "keep" ? "keep" : "follow")}
        >
          <option value="follow">Lengths follow</option>
          <option value="keep">Keep lengths</option>
        </select>
      </label>
      <span
        className="stretch-notice"
        role="status"
        data-testid="stretch-notice"
        title={notices.join(" · ")}
      >
        {notices.join(" · ")}
      </span>
      <span className="stretch-end">
        <button
          type="button"
          aria-pressed={tool.looping}
          title="Repeat the whole bars around what changes (C). Your own loop is kept and comes back"
          onClick={tool.toggleLoop}
        >
          Loop <kbd>C</kbd>
        </button>
        <button
          type="button"
          aria-pressed={tool.original}
          title="Hold to hear and see the original, in the same place. A tap stays on it until the next (Shift+O)"
          onPointerDown={(event) => {
            if (event.button === 0) tool.pressOriginal();
          }}
          onPointerUp={() => tool.releaseOriginal()}
          onPointerCancel={() => tool.releaseOriginal(true)}
          onPointerLeave={() => tool.releaseOriginal()}
          // Enter or Space on the focused button; a pointer has been dealt with.
          onClick={(event) => {
            if (event.detail === 0) tool.pressOriginal(false);
          }}
        >
          Original <kbd>⇧O</kbd>
        </button>
        <button type="button" title="Leave without changing anything (Esc)" onClick={tool.cancel}>
          Cancel
        </button>
        <button
          type="button"
          className="stretch-apply"
          disabled={session.settled.times.size === 0}
          title="Change these notes, as one step to undo (Enter)"
          onClick={tool.apply}
        >
          Apply <kbd>↵</kbd>
        </button>
      </span>
    </div>
  );
}

/** How far the moment has moved. What is typed counts on Enter or on leaving the field. */
function TicksField(props: {
  readonly value: number;
  readonly disabled: boolean;
  readonly onTake: (ticks: number) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const take = () => {
    const ticks = Number(typed?.replace("−", "-"));
    if (typed !== null && typed.trim() !== "" && Number.isInteger(ticks) && ticks !== props.value) {
      props.onTake(ticks);
    }
    setTyped(null);
  };
  return (
    <label title="Ticks this moment has moved from where it was written">
      Moved
      <input
        type="text"
        inputMode="numeric"
        aria-label="Moved by, ticks"
        disabled={props.disabled}
        value={typed ?? String(props.value)}
        onChange={({ target }) => setTyped(target.value)}
        onBlur={take}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            event.stopPropagation();
            setTyped(null);
          }
        }}
      />
    </label>
  );
}
