import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { focusOriginOf } from "../../app/keyboard/focusPolicy";
import type { HarmonyReading } from "../../domain/midi/harmonyReading";
import type { ChordAnnotation, TickRange, TonalSegment } from "../../domain/midi/harmonyState";
import { drawHarmonyLane } from "./drawExtraction";
import { laneChords, laneTonalities, type LaneChord, type LaneTonality } from "./harmonyLaneItems";
import { formatLoop, formatLoopTick, nudgeLoop, resolveLoopDrag, snapUnitFor } from "./passageLoop";
import { pixelToTick, tickToPixel, type MusicalGrid, type TimelineWindow } from "./timeline";
import { useCanvas } from "./useCanvas";

const TONAL_HEIGHT = 16;
export const HARMONY_LANE_HEIGHT = 40;
/** Anything narrower is only a mark; zooming in makes it a chord to click. */
const MIN_ITEM_PX = 18;
const MIN_HANDLES_PX = 26;
const DRAG_THRESHOLD_PX = 3;

type Edge = "start" | "end";
/** A span the musician owns, and may therefore drag. */
export interface OwnedSpan {
  readonly kind: "chord" | "region";
  readonly id: string;
}

interface HarmonyLaneProps {
  readonly width: number;
  readonly ppq: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  readonly segments: readonly TonalSegment[];
  readonly chords: readonly ChordAnnotation[];
  readonly reading: HarmonyReading | null;
  /** The notes changed since; the reading shown is about to be replaced. */
  readonly stale: boolean;
  /** Key of the item whose details are open. */
  readonly activeKey: string | null;
  /** `fromKeyboard` so that the details may take the focus. */
  readonly onOpenChord: (chord: LaneChord, anchor: HTMLElement, fromKeyboard: boolean) => void;
  readonly onOpenTonality: (
    tonality: LaneTonality,
    anchor: HTMLElement,
    fromKeyboard: boolean,
  ) => void;
  readonly onLoop: (range: TickRange) => void;
  readonly onSpanChange: (span: OwnedSpan, range: TickRange) => void;
  readonly onGestureActive: (active: boolean) => void;
}

interface EdgeDrag {
  readonly pointerId: number;
  readonly owned: OwnedSpan;
  readonly edge: Edge;
  readonly originX: number;
  readonly region: TickRange;
  moved: boolean;
}

/** Items at least partly in view, with their place cut to it. */
function placed<T extends TickRange>(
  items: readonly T[],
  view: TimelineWindow,
  width: number,
): { readonly item: T; readonly left: number; readonly width: number }[] {
  const end = view.startTick + view.spanTicks;
  return items.flatMap((item) => {
    if (item.endTick <= view.startTick || item.startTick >= end) return [];
    const left = Math.max(0, tickToPixel(item.startTick, view, width));
    const right = Math.min(width, tickToPixel(item.endTick, view, width));
    return right - left >= MIN_ITEM_PX ? [{ item, left, width: right - left }] : [];
  });
}

/**
 * Two rows on the roll's own time axis: tonalities above, chords below. A click opens
 * details, a double-click loops the passage. Nothing here moves the playhead; that
 * is what the ruler right above is for.
 */
export const HarmonyLane = memo(function HarmonyLane(props: HarmonyLaneProps) {
  const { width, grid, window: view, segments, reading, activeKey } = props;
  const latest = useRef(props);
  latest.current = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const drag = useRef<EdgeDrag | null>(null);
  const [draft, setDraft] = useState<{ owned: OwnedSpan; range: TickRange } | null>(null);
  const [rover, setRover] = useState<string | null>(null);

  const allChords = useMemo(
    () => laneChords(reading, props.chords, segments),
    [reading, props.chords, segments],
  );
  const allTonalities = useMemo(() => laneTonalities(segments, reading), [segments, reading]);
  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawHarmonyLane(context, width, HARMONY_LANE_HEIGHT, TONAL_HEIGHT, grid, view, allChords),
    [width, grid, view, allChords],
  );
  const canvasRef = useCanvas(width, HARMONY_LANE_HEIGHT, draw);

  const withDraft = <T extends TickRange>(item: T, owned: OwnedSpan | null): T =>
    draft && owned && draft.owned.kind === owned.kind && draft.owned.id === owned.id
      ? { ...item, ...draft.range }
      : item;
  const chordOwner = (chord: LaneChord): OwnedSpan | null =>
    chord.annotation ? { kind: "chord", id: chord.annotation.id } : null;
  const tonalOwner = (item: LaneTonality): OwnedSpan | null =>
    item.regionId === null ? null : { kind: "region", id: item.regionId };
  const chords = placed(
    allChords.map((chord) => withDraft(chord, chordOwner(chord))),
    view,
    width,
  );
  const tonalities = placed(
    allTonalities.map((item) => withDraft(item, tonalOwner(item))),
    view,
    width,
  );
  // One stop for the Tab key per row; the arrow keys go from item to item.
  const stops = [tonalities, chords].map(
    (row) => (row.find(({ item }) => item.key === (activeKey ?? rover)) ?? row[0])?.item.key,
  );

  function endDrag(): EdgeDrag | null {
    const state = drag.current;
    if (!state) return null;
    drag.current = null;
    setDraft(null);
    latest.current.onGestureActive(false);
    const root = rootRef.current;
    if (root?.hasPointerCapture(state.pointerId)) root.releasePointerCapture(state.pointerId);
    if (root?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    return state;
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && endDrag()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    globalThis.addEventListener("keydown", onKeyDown, true);
    return () => globalThis.removeEventListener("keydown", onKeyDown, true);
  }, []);

  function rangeAt(state: EdgeDrag, clientX: number, exact: boolean): TickRange {
    const left = rootRef.current?.getBoundingClientRect().left ?? 0;
    const tick = pixelToTick(Math.max(0, Math.min(width, clientX - left)), view, width);
    const unit = exact ? null : snapUnitFor(grid, view, width);
    const origin = state.edge === "start" ? state.region.startTick : state.region.endTick;
    return resolveLoopDrag(
      { part: state.edge, originTick: origin, region: state.region },
      tick,
      unit,
      grid,
      props.ppq,
    );
  }

  function onRowKey(event: React.KeyboardEvent<HTMLButtonElement>, keys: readonly string[]) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Up and down would otherwise reach past the lane and transpose the selection.
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const at = keys.indexOf(event.currentTarget.dataset.laneItem ?? "");
    const next =
      event.key === "ArrowLeft"
        ? at - 1
        : event.key === "ArrowRight"
          ? at + 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? keys.length - 1
              : at;
    const key = keys[Math.max(0, Math.min(keys.length - 1, next))];
    setRover(key);
    rootRef.current?.querySelector<HTMLElement>(`[data-lane-item="${key}"]`)?.focus();
  }

  const handles = (
    owned: OwnedSpan | null,
    item: TickRange & { readonly key: string; readonly label: string },
    size: number,
  ) =>
    owned === null || size < MIN_HANDLES_PX
      ? null
      : (["start", "end"] as const).map((edge) => {
          const tick = edge === "start" ? item.startTick : item.endTick;
          const inView = tick >= view.startTick && tick <= view.startTick + view.spanTicks;
          return inView ? (
            <div
              key={edge}
              className={`harmony-edge ${edge}`}
              role="slider"
              tabIndex={activeKey === item.key ? 0 : -1}
              aria-label={`${edge === "start" ? "Start" : "End"} of ${item.label}`}
              aria-valuemin={0}
              aria-valuemax={grid.endTick}
              aria-valuenow={tick}
              aria-valuetext={`bar ${formatLoopTick(grid, tick)}`}
              title={`Drag to move the ${edge} (Alt: exact)`}
              onKeyDown={(event) => {
                const direction =
                  event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : null;
                if (direction === null || event.ctrlKey || event.metaKey || event.altKey) return;
                event.preventDefault();
                event.stopPropagation();
                const unit = event.shiftKey ? "bar" : "beat";
                const { startTick, endTick } = item;
                props.onSpanChange(
                  owned,
                  nudgeLoop({ startTick, endTick }, edge, direction, unit, grid, props.ppq),
                );
              }}
              onPointerDown={(event) => {
                if (event.button !== 0 || drag.current) return;
                event.stopPropagation();
                rootRef.current?.setPointerCapture(event.pointerId);
                drag.current = {
                  pointerId: event.pointerId,
                  owned,
                  edge,
                  originX: event.clientX,
                  region: { startTick: item.startTick, endTick: item.endTick },
                  moved: false,
                };
                props.onGestureActive(true);
              }}
            />
          ) : null;
        });

  const itemButton = (
    item: TickRange & { readonly key: string; readonly label: string },
    left: number,
    size: number,
    row: { readonly className: string; readonly keys: readonly string[]; readonly stop?: string },
    title: string,
    open: (anchor: HTMLElement, fromKeyboard: boolean) => void,
    owned: OwnedSpan | null,
  ) => (
    <div key={item.key} className="harmony-item-box" style={{ left, width: size }}>
      <button
        type="button"
        data-lane-item={item.key}
        className={`harmony-item ${row.className}${activeKey === item.key ? " active" : ""}`}
        tabIndex={row.stop === item.key ? 0 : -1}
        aria-haspopup="dialog"
        aria-expanded={activeKey === item.key}
        aria-label={`${title}, bars ${formatLoop(grid, item)}`}
        title={`${title} · ${formatLoop(grid, item)}. Double-click to loop`}
        onKeyDown={(event) => onRowKey(event, row.keys)}
        onClick={(event) => {
          const button = event.currentTarget;
          const fromKeyboard = event.detail === 0 && focusOriginOf(button) === "keyboard";
          // The second click of a double-click loops; it must not close what it opened.
          if (event.detail <= 1) open(button, fromKeyboard);
          if (!fromKeyboard) button.blur();
        }}
        onDoubleClick={() => props.onLoop({ startTick: item.startTick, endTick: item.endTick })}
      >
        <span>{item.label}</span>
      </button>
      {handles(owned, item, size)}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`harmony-lane${props.stale ? " stale" : ""}`}
      style={{ width, height: HARMONY_LANE_HEIGHT }}
      data-testid="harmony-lane"
      onPointerMove={(event) => {
        const state = drag.current;
        if (!state || state.pointerId !== event.pointerId) return;
        state.moved ||= Math.abs(event.clientX - state.originX) > DRAG_THRESHOLD_PX;
        if (state.moved) {
          setDraft({ owned: state.owned, range: rangeAt(state, event.clientX, event.altKey) });
        }
      }}
      onPointerUp={(event) => {
        const state = drag.current;
        if (!state || state.pointerId !== event.pointerId) return;
        const range = state.moved ? rangeAt(state, event.clientX, event.altKey) : null;
        endDrag();
        if (range) props.onSpanChange(state.owned, range);
      }}
      onPointerCancel={() => endDrag()}
      onLostPointerCapture={() => endDrag()}
    >
      <canvas ref={canvasRef} style={{ width, height: HARMONY_LANE_HEIGHT }} aria-hidden="true" />
      <div
        className="harmony-row tonal"
        role="group"
        aria-label="Tonalities"
        style={{ top: 0, height: TONAL_HEIGHT }}
      >
        {tonalities.map(({ item, left, width: size }) =>
          itemButton(
            item,
            left,
            size,
            {
              className: item.kind,
              keys: tonalities.map(({ item: { key } }) => key),
              stop: stops[0],
            },
            item.kind === "suggested"
              ? `${item.label.replace("?", "")}, suggested by the notes, not declared`
              : `${item.label}, declared`,
            (anchor, fromKeyboard) => props.onOpenTonality(item, anchor, fromKeyboard),
            tonalOwner(item),
          ),
        )}
      </div>
      <div
        className="harmony-row chords"
        role="group"
        aria-label="Chords"
        style={{ top: TONAL_HEIGHT, height: HARMONY_LANE_HEIGHT - TONAL_HEIGHT }}
      >
        {chords.map(({ item, left, width: size }) =>
          itemButton(
            item,
            left,
            size,
            { className: item.kind, keys: chords.map(({ item: { key } }) => key), stop: stops[1] },
            item.kind === "named"
              ? `${item.label}, named by you`
              : item.kind === "unclear"
                ? `${item.label.replace("?", "")}, one of several likely readings`
                : `${item.label}, read from the notes`,
            (anchor, fromKeyboard) => props.onOpenChord(item, anchor, fromKeyboard),
            chordOwner(item),
          ),
        )}
      </div>
    </div>
  );
});
