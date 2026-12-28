import { useMemo, type RefObject } from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  MUSICAL_OBJECTS,
  relatedNotes,
  type MusicalObjectId,
  type ObjectContext,
} from "./musicalObjects";
import {
  COMBINATIONS,
  SELECTION_TOOLS,
  type Combination,
  type SelectionToolState,
} from "./selectionTool";
import type { SelectionToolId } from "./selectionTool";
import { usePopupMenu } from "./usePopupMenu";

/** What a menu item does that is not an object, a tool or a combination. */
export type SelectAction = "grow" | "back" | "top-line" | "bottom-line" | "loop" | "view" | "rule";

export interface SelectMenuRequest {
  /** Where the pointer was, or `null` to open under the button. */
  readonly at: { readonly x: number; readonly y: number } | null;
  /** The notes the objects grow from. */
  readonly seeds: readonly MidiNote[];
  /** What they are, for the heading. */
  readonly title: string;
}

interface SelectMenuProps {
  readonly buttonRef: RefObject<HTMLButtonElement | null>;
  readonly request: SelectMenuRequest | null;
  readonly context: ObjectContext;
  readonly state: SelectionToolState;
  readonly selectionCount: number;
  readonly canStepBack: boolean;
  readonly hasLoop: boolean;
  readonly onClose: () => void;
  readonly onPreview: (notes: readonly MidiNote[] | null) => void;
  readonly onObject: (object: MusicalObjectId, seeds: readonly MidiNote[]) => void;
  readonly onTool: (tool: SelectionToolId) => void;
  readonly onCombination: (combination: Combination) => void;
  readonly onAction: (action: SelectAction) => void;
}

export const SELECT_ACTIONS: readonly {
  readonly id: SelectAction;
  readonly key: string;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "grow", key: "+", label: "Grow to the next object", hint: "Shift+E does the same" },
  { id: "back", key: "-", label: "Step back", hint: "The selection before growing. Shift+Z" },
  {
    id: "top-line",
    key: "U",
    label: "Keep the highest sounding line…",
    hint: "Of the selection: a held top note stays while others start under it",
  },
  {
    id: "bottom-line",
    key: "D",
    label: "Keep the lowest sounding line…",
    hint: "Of the selection: usually the bass",
  },
  {
    id: "loop",
    key: "I",
    label: "Notes in the loop",
    hint: "Every shown note starting in the loop",
  },
  { id: "view", key: "V", label: "Notes in view", hint: "Every shown note on screen" },
  {
    id: "rule",
    key: "Q",
    label: "Find notes by rule…",
    hint: "Pitch, bars, length, velocity, channel, scale, arpeggios or automatic voice",
  },
];

/**
 * Everything that chooses notes by music rather than by shape, in one list: opened on a
 * note with the right button, or for the selection with Z. Each object says how many
 * notes it would cover and shows them on the roll before it is chosen.
 */
export function SelectMenu(props: SelectMenuProps) {
  const { request, context, state } = props;
  const open = request !== null;
  const seeds = request?.seeds;
  const objects = useMemo(
    () =>
      seeds === undefined || seeds.length === 0
        ? []
        : MUSICAL_OBJECTS.map((kind) => ({ kind, found: relatedNotes(kind.id, seeds, context) })),
    [seeds, context],
  );

  const isDisabled = (action: SelectAction) =>
    (action === "loop" && !props.hasLoop) ||
    (action === "back" && !props.canStepBack) ||
    ((action === "grow" || action === "top-line" || action === "bottom-line") &&
      props.selectionCount === 0);

  const menu = usePopupMenu({
    open,
    at: request?.at ?? null,
    buttonRef: props.buttonRef,
    onOpenChange: (next) => {
      if (!next) props.onClose();
    },
    onKey: (key) => {
      const letter = key.toUpperCase();
      const object = objects.find(({ kind }) => kind.key === letter);
      const tool = SELECTION_TOOLS.find((entry) => entry.key === letter);
      const action = SELECT_ACTIONS.find((entry) => entry.key === letter || (key === "=" && entry.key === "+")); // prettier-ignore
      const combination = COMBINATIONS[Number(key) - 1];
      if (object) choose(() => props.onObject(object.kind.id, seeds ?? []));
      else if (tool) choose(() => props.onTool(tool.id));
      else if (action && !isDisabled(action.id)) choose(() => props.onAction(action.id));
      else if (combination) props.onCombination(combination.id);
      else return false;
      return true;
    },
  });

  function choose(act: () => void) {
    menu.close();
    act();
  }

  if (!request) return null;
  return (
    <div
      ref={menu.menuRef}
      className="extraction-move-menu select-menu"
      role="menu"
      aria-label="Select notes"
      tabIndex={-1}
      style={menu.place}
      onKeyDown={menu.onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
      onPointerLeave={() => props.onPreview(null)}
    >
      <p className="select-menu-title">{request.title}</p>
      <div className="extraction-segments" role="group" aria-label="Combine with the selection">
        {COMBINATIONS.map((entry, index) => (
          <button
            key={entry.id}
            type="button"
            role="menuitemradio"
            aria-checked={state.combination === entry.id}
            aria-pressed={state.combination === entry.id}
            aria-label={entry.label}
            title={`${entry.hint} (${index + 1})`}
            onClick={() => props.onCombination(entry.id)}
          >
            {entry.symbol}
          </button>
        ))}
      </div>
      {objects.map(({ kind, found }) => {
        const alone = found.notes.length <= request.seeds.length;
        return (
          <button
            key={kind.id}
            type="button"
            role="menuitem"
            className={alone ? "nothing-more" : undefined}
            aria-label={`${kind.label}, ${found.notes.length} notes`}
            title={`${kind.hint}${found.remark ? `. ${found.remark}` : ""}`}
            onClick={() => choose(() => props.onObject(kind.id, request.seeds))}
            onPointerEnter={() => props.onPreview(found.notes)}
            onFocus={() => props.onPreview(found.notes)}
            onBlur={() => props.onPreview(null)}
          >
            <span className="extraction-move-name">{kind.label}</span>
            <span className="extraction-count">
              {alone ? "no more" : found.notes.length.toLocaleString()}
            </span>
            <kbd>{kind.key}</kbd>
          </button>
        );
      })}
      <hr />
      {SELECT_ACTIONS.map((action) => (
        <button
          key={action.id}
          type="button"
          role="menuitem"
          aria-disabled={isDisabled(action.id)}
          title={action.hint}
          onClick={() => {
            if (!isDisabled(action.id)) choose(() => props.onAction(action.id));
          }}
          onPointerEnter={() => props.onPreview(null)}
        >
          <span className="extraction-move-name">{action.label}</span>
          <kbd>{action.key === "-" ? "−" : action.key}</kbd>
        </button>
      ))}
      {request.at === null ? (
        <>
          <hr />
          <div className="extraction-segments" role="group" aria-label="Selection tool">
            {SELECTION_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                role="menuitemradio"
                aria-checked={state.tool === tool.id}
                aria-pressed={state.tool === tool.id}
                aria-label={tool.label}
                title={`${tool.label}: ${tool.hint} (${tool.key})`}
                onClick={() => choose(() => props.onTool(tool.id))}
              >
                {tool.key}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
