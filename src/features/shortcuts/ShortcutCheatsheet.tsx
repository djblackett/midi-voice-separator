import { useEffect, useRef } from "react";
import { buildCheatsheetSections } from "./commandCatalog";
import type { CommandAvailabilityContext } from "../../app/keyboard/keyboardCommands";

interface ShortcutCheatsheetProps {
  context: CommandAvailabilityContext;
  mac: boolean;
  onClose: () => void;
}

/**
 * The `?` overlay: every keyboard command, grouped, generated from the registry.
 * It owns its own key handling while open -- the global handler stands down for
 * overlays, so `Esc` and `?` have to close it from here.
 */
export function ShortcutCheatsheet({ context, mac, onClose }: ShortcutCheatsheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sections = buildCheatsheetSections(context, mac);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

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
        className="shortcut-cheatsheet"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onKeyDown={(event) => {
          if (event.key === "Escape" || event.key === "?") {
            event.preventDefault();
            onClose();
          }
        }}
      >
        <header className="overlay-header">
          <h2>Keyboard shortcuts</h2>
          <button type="button" className="secondary-button" ref={closeRef} onClick={onClose}>
            Close
          </button>
        </header>
        <p className="overlay-hint">
          Dimmed shortcuts are unavailable right now. Press <kbd>{mac ? "Cmd" : "Ctrl"}+K</kbd> for
          the command palette.
        </p>
        <div className="cheatsheet-groups">
          {sections.map((section) => (
            <section key={section.group} className="cheatsheet-group">
              <h3>{section.group}</h3>
              <dl>
                {section.rows.map((row) => (
                  <div
                    key={row.id}
                    className={row.available ? "cheatsheet-row" : "cheatsheet-row unavailable"}
                    title={row.unavailableReason}
                  >
                    <dt>
                      <kbd>{row.chordText}</kbd>
                    </dt>
                    <dd>{row.label}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
