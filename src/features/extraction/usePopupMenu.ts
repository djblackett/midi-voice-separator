import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { focusOriginOf } from "../../app/keyboard/focusPolicy";

/** Matches the width in `.extraction-move-menu`, plus a margin. */
const MENU_WIDTH = 248;

/**
 * The behaviour shared by the workspace's popup menus: placement under the button,
 * arrow keys, and closing by Escape, Tab, a press elsewhere or a resize.
 *
 * Someone tabbing through the bar goes back to the button when it closes. After a
 * click or a shortcut, focus returns to the page so Space plays instead of reopening.
 */
export function usePopupMenu(options: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** A key the menu itself does not use, in lower case. Returns whether it was used. */
  readonly onKey?: (key: string) => boolean;
  /** Opened at a point, such as a right click, instead of under the button. */
  readonly at?: { readonly x: number; readonly y: number } | null;
  /** The button, when it is rendered elsewhere. */
  readonly buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { open, onOpenChange, onKey, at = null } = options;
  const ownButton = useRef<HTMLButtonElement>(null);
  const buttonRef = options.buttonRef ?? ownButton;
  const menuRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: 0, top: 0, maxHeight: 0 });
  const returnToButton = useRef(false);

  const buttons = () => [
    ...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not([aria-disabled=true])") ??
      []),
  ];

  useLayoutEffect(() => {
    if (!open) return;
    if (at) {
      // Beside the pointer, moved up as far as needed to show the whole list.
      const height = menuRef.current?.scrollHeight ?? 0;
      setPlace({
        left: Math.max(8, Math.min(at.x + 2, window.innerWidth - MENU_WIDTH)),
        top: Math.max(8, Math.min(at.y + 2, window.innerHeight - height - 12)),
        maxHeight: window.innerHeight - 20,
      });
      menuRef.current?.focus();
      return;
    }
    if (!buttonRef.current) return;
    const bounds = buttonRef.current.getBoundingClientRect();
    setPlace({
      left: Math.max(8, Math.min(bounds.left, window.innerWidth - MENU_WIDTH)),
      top: bounds.bottom + 4,
      maxHeight: Math.max(120, window.innerHeight - bounds.bottom - 16),
    });
    // A menu may start below its header controls.
    const list = buttons();
    (list.find((button) => button.getAttribute("role") === "menuitem") ?? list[0])?.focus();
  }, [open, at]);

  useEffect(() => {
    if (!open) {
      // However it closed, the next opening decides afresh.
      returnToButton.current = false;
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
        onOpenChange(false);
      }
    };
    const onResize = () => onOpenChange(false);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, onOpenChange]);

  function close() {
    onOpenChange(false);
    if (returnToButton.current) buttonRef.current?.focus();
  }

  function toggle(event: React.MouseEvent) {
    returnToButton.current = focusOriginOf(event.currentTarget) === "keyboard";
    onOpenChange(!open);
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
          ? (Math.max(index, 0) - 1 + list.length) % list.length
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
    if (!event.repeat && onKey?.(key)) event.preventDefault();
  }

  return { buttonRef, menuRef, place, close, toggle, onKeyDown };
}
