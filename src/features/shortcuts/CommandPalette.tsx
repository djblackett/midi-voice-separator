import { useEffect, useMemo, useRef, useState } from "react";
import { buildPaletteRows } from "./commandCatalog";
import type {
  CommandAvailabilityContext,
  KeyboardCommandId,
} from "../../app/keyboard/keyboardCommands";

interface CommandPaletteProps {
  context: CommandAvailabilityContext;
  mac: boolean;
  onRun: (command: KeyboardCommandId) => void;
  onClose: () => void;
}

/**
 * The `Ctrl+K` palette. It runs the same command ids the keyboard resolver
 * produces, through the same permission gates, so anything it offers is
 * something the corresponding chord would also have done.
 *
 * Unavailable commands are listed after the runnable ones with the reason they
 * are blocked, rather than being filtered out -- a palette that silently omits
 * "Edit side B" teaches nothing.
 */
export function CommandPalette({ context, mac, onRun, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const rows = useMemo(() => buildPaletteRows(context, query, mac), [context, query, mac]);
  // Availability sorts first, so the runnable rows are exactly the prefix --
  // which lets arrow navigation stay inside them with one clamp.
  const runnableCount = rows.findIndex((row) => !row.available);
  const lastRunnable = (runnableCount === -1 ? rows.length : runnableCount) - 1;
  const activeIndex = Math.min(highlightIndex, Math.max(lastRunnable, 0));
  const activeRow = lastRunnable >= 0 ? rows[activeIndex] : undefined;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    listRef.current?.querySelector("[data-active='true']")?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, query]);

  function move(delta: number) {
    if (lastRunnable < 0) {
      return;
    }
    setHighlightIndex((current) => {
      const next = Math.min(current, lastRunnable) + delta;
      // Wrap, so Up from the top lands on the last runnable entry.
      return next < 0 ? lastRunnable : next > lastRunnable ? 0 : next;
    });
  }

  function run(command: KeyboardCommandId) {
    onClose();
    onRun(command);
  }

  return (
    <div
      className="overlay-backdrop"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
            return;
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            move(1);
            return;
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            move(-1);
            return;
          }
          if (event.key === "Enter" && activeRow) {
            event.preventDefault();
            run(activeRow.id);
          }
        }}
      >
        <input
          ref={inputRef}
          type="text"
          className="command-palette-input"
          placeholder="Type a command..."
          aria-label="Search commands"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-palette-list"
          aria-activedescendant={activeRow ? `command-palette-option-${activeRow.id}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlightIndex(0);
          }}
        />
        <ul id="command-palette-list" className="command-palette-list" role="listbox" ref={listRef}>
          {rows.map((row, index) => {
            const isActive = row.available && index === activeIndex;
            return (
              <li
                key={row.id}
                id={`command-palette-option-${row.id}`}
                role="option"
                aria-selected={isActive}
                aria-disabled={!row.available}
                data-active={isActive}
                className={
                  row.available
                    ? isActive
                      ? "command-palette-row active"
                      : "command-palette-row"
                    : "command-palette-row unavailable"
                }
                onPointerMove={() => {
                  if (row.available) {
                    setHighlightIndex(index);
                  }
                }}
                onClick={() => {
                  if (row.available) {
                    run(row.id);
                  }
                }}
              >
                <span className="command-palette-label">{row.label}</span>
                <span className="command-palette-group">{row.group}</span>
                {row.available ? (
                  row.chordText && <kbd>{row.chordText}</kbd>
                ) : (
                  <span className="command-palette-reason">{row.unavailableReason}</span>
                )}
              </li>
            );
          })}
          {rows.length === 0 ? (
            <li className="command-palette-empty">No matching command</li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}
