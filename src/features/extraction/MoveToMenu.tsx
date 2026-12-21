import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { focusOriginOf } from "../../app/keyboard/focusPolicy";
import type { DestinationTrack } from "../../domain/midi/partExtraction";
import { UNASSIGNED_COLOR } from "./extractionView";

/** Where the selection should go: a track id, nobody, or a new track. */
export type MoveTarget = { readonly trackId: string | null } | "new";

interface MoveToMenuProps {
  readonly tracks: readonly DestinationTrack[];
  readonly selectionCount: number;
  /** Selected notes per owner; `null` is Unassigned. */
  readonly ownerCounts: ReadonlyMap<string | null, number>;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onMove: (target: MoveTarget) => void;
}

interface Item {
  readonly key: string;
  readonly hint: string;
  readonly label: string;
  readonly color: string | null;
  readonly here: number;
  readonly target: MoveTarget;
}

/**
 * One place to give the selection any owner. A menu rather than a `<select>`,
 * because arrow keys on a closed select would move notes while browsing.
 */
export function MoveToMenu(props: MoveToMenuProps) {
  const { tracks, selectionCount, ownerCounts, open, onOpenChange, onMove } = props;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: 0, top: 0, maxHeight: 0 });

  const items: Item[] = [
    ...tracks.map((track, index) => ({
      key: track.id,
      hint: index < 9 ? String(index + 1) : "",
      label: track.name,
      color: track.color,
      here: ownerCounts.get(track.id) ?? 0,
      target: { trackId: track.id },
    })),
    {
      key: "unassigned",
      hint: "U",
      label: "Unassigned",
      color: UNASSIGNED_COLOR,
      here: ownerCounts.get(null) ?? 0,
      target: { trackId: null },
    },
    { key: "new", hint: "N", label: "New track", color: null, here: 0, target: "new" },
  ];

  const buttons = () => [
    ...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not([aria-disabled=true])") ??
      []),
  ];

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const bounds = buttonRef.current.getBoundingClientRect();
    setPlace({
      left: Math.max(8, Math.min(bounds.left, window.innerWidth - 248)),
      top: bounds.bottom + 4,
      maxHeight: Math.max(120, window.innerHeight - bounds.bottom - 16),
    });
    buttons()[0]?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
        onOpenChange(false);
      }
    };
    const close = () => onOpenChange(false);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", close);
    };
  }, [open, onOpenChange]);

  // Someone tabbing through the bar goes back to the button. After a click or
  // the shortcut, focus returns to the page so Space plays instead of reopening.
  const returnToButton = useRef(false);
  useEffect(() => {
    // However it closed, the next opening decides afresh.
    if (!open) returnToButton.current = false;
  }, [open]);

  function close() {
    onOpenChange(false);
    if (returnToButton.current) buttonRef.current?.focus();
  }

  function choose(item: Item) {
    if (item.here === selectionCount) return;
    close();
    onMove(item.target);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.ctrlKey || event.metaKey) {
      close();
      return;
    }
    // While it is open every plain key belongs to the menu.
    event.stopPropagation();
    const key = event.key.toLowerCase();
    if (key === "escape" || key === "tab") {
      event.preventDefault();
      close();
      return;
    }
    const list = buttons();
    const index = list.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      key === "arrowdown"
        ? (index + 1) % list.length
        : key === "arrowup"
          ? (index - 1 + list.length) % list.length
          : key === "home"
            ? 0
            : key === "end"
              ? list.length - 1
              : null;
    if (next !== null) {
      event.preventDefault();
      list[next]?.focus();
      return;
    }
    const item = items.find(({ hint }) => hint !== "" && hint.toLowerCase() === key);
    if (item && !event.repeat) {
      event.preventDefault();
      choose(item);
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="extraction-move-to"
        aria-label="Move to…"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={selectionCount === 0}
        title="Give the selected notes to any track, a new track or Unassigned (T)"
        onClick={(event) => {
          returnToButton.current = focusOriginOf(event.currentTarget) === "keyboard";
          onOpenChange(!open);
        }}
      >
        Move to… <kbd>T</kbd>
      </button>
      {open ? (
        <div
          ref={menuRef}
          className="extraction-move-menu"
          role="menu"
          aria-label="Move the selected notes to"
          // A click on its padding must not send the menu's keys to the page.
          tabIndex={-1}
          style={place}
          onKeyDown={onKeyDown}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              aria-label={item.label}
              // Not `disabled`: clicking it would drop focus out of the menu.
              aria-disabled={item.here === selectionCount}
              onClick={() => choose(item)}
            >
              <span
                className="extraction-swatch"
                style={{ background: item.color ?? "transparent" }}
              />
              <span className="extraction-move-name">{item.label}</span>
              {item.here > 0 ? (
                <span className="extraction-count">{item.here.toLocaleString()} here</span>
              ) : null}
              <kbd>{item.hint}</kbd>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
