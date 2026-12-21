import type { DestinationTrack } from "../../domain/midi/partExtraction";
import { UNASSIGNED_COLOR } from "./extractionView";
import { usePopupMenu } from "./usePopupMenu";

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

  const menu = usePopupMenu({
    open,
    onOpenChange,
    onKey: (key) => {
      const item = items.find(({ hint }) => hint !== "" && hint.toLowerCase() === key);
      if (item) choose(item);
      return item !== undefined;
    },
  });

  function choose(item: Item) {
    if (item.here === selectionCount) return;
    menu.close();
    onMove(item.target);
  }

  return (
    <>
      <button
        ref={menu.buttonRef}
        type="button"
        className="extraction-move-to"
        aria-label="Move to…"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={selectionCount === 0}
        title="Give the selected notes to any track, a new track or Unassigned (T)"
        onClick={menu.toggle}
      >
        Move to… <kbd>T</kbd>
      </button>
      {open ? (
        <div
          ref={menu.menuRef}
          className="extraction-move-menu"
          role="menu"
          aria-label="Move the selected notes to"
          // A click on its padding must not send the menu's keys to the page.
          tabIndex={-1}
          style={menu.place}
          onKeyDown={menu.onKeyDown}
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
