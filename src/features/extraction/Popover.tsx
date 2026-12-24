import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { classifyControl, focusOriginOf } from "../../app/keyboard/focusPolicy";

interface PopoverProps {
  /** What it belongs to. A press on it does not close the popover; its own click may. */
  readonly anchor: HTMLElement;
  readonly label: string;
  readonly className?: string;
  /** Opened with the keyboard: focus goes inside, and back to where it was. */
  readonly takeFocus: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

const MARGIN = 8;
const GAP = 4;

/**
 * Details on demand, next to what they describe. It never blocks the workspace: opened
 * with the mouse it leaves the keyboard to the notes and the transport, and Escape or a
 * press elsewhere closes it.
 */
export function Popover(props: PopoverProps) {
  const { anchor, onClose, takeFocus } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  // Measured once per anchor: a chord may scroll away while its details are being read.
  const bounds = useMemo(() => anchor.getBoundingClientRect(), [anchor]);
  // The height changes with the contents, so the place is checked after every render.
  useLayoutEffect(() => {
    const box = rootRef.current?.getBoundingClientRect();
    if (!box) return;
    const within = (value: number, size: number, limit: number) =>
      Math.round(Math.max(MARGIN, Math.min(limit - size - MARGIN, value)));
    const fitsBelow = bounds.bottom + GAP + box.height + MARGIN <= window.innerHeight;
    const top = fitsBelow ? bounds.bottom + GAP : bounds.top - GAP - box.height;
    const next = {
      left: within(bounds.left, box.width, window.innerWidth),
      top: within(top, box.height, window.innerHeight),
    };
    setPlace((current) =>
      current?.left === next.left && current.top === next.top ? current : next,
    );
  });

  useEffect(() => {
    if (!takeFocus) return;
    // Opened by a shortcut, the focus goes back to the page and not to the button, or
    // the next Space would open it again.
    const before = document.activeElement;
    // A control that was only clicked has no claim to Space or the arrow keys.
    const returns =
      before instanceof HTMLElement &&
      before !== document.body &&
      focusOriginOf(before) === "keyboard";
    rootRef.current
      ?.querySelector<HTMLElement>("[data-first-focus]")
      ?.focus({ preventScroll: true });
    return () => {
      // Only if the focus is still ours to give back.
      const active = document.activeElement;
      const lost = active === null || active === document.body;
      if (lost && returns) before.focus({ preventScroll: true });
    };
  }, [anchor, takeFocus]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !anchor.contains(target)) close.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close.current();
    };
    const onResize = () => close.current();
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
    };
  }, [anchor]);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label={props.label}
      className={`harmony-popover ${props.className ?? ""}`}
      style={place ?? { left: 0, top: 0, opacity: 0 }}
      onClick={() => {
        // A pressed button must not keep Space and the arrow keys from the workspace.
        const active = document.activeElement;
        if (
          active instanceof HTMLElement &&
          rootRef.current?.contains(active) &&
          focusOriginOf(active) === "pointer" &&
          classifyControl(active) !== "text" &&
          !(active instanceof HTMLSelectElement)
        ) {
          active.blur();
        }
      }}
    >
      {props.children}
    </div>
  );
}
