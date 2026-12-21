import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { LoopRegion } from "../playback/scheduledNotes";
import { hasCrossedMarqueeThreshold } from "../piano-roll/selection";
import { drawRuler } from "./drawExtraction";
import {
  formatLoop,
  formatLoopTick,
  nudgeLoop,
  resolveLoopDrag,
  snapUnitFor,
  type LoopDrag,
  type LoopPart,
} from "./passageLoop";
import { pixelToTick, tickToPixel, type MusicalGrid, type TimelineWindow } from "./timeline";
import { useCanvas } from "./useCanvas";

const DRAG_THRESHOLD_PX = 4;
/** The grab width of a boundary. It lies outside the loop, so a short loop keeps a middle to grab. */
const HANDLE_PX = 11;

interface PassageRulerProps {
  readonly width: number;
  readonly height: number;
  readonly ppq: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  /** The loop as drawn, which during a drag is where releasing would put it. */
  readonly loop: LoopRegion | null;
  readonly loopEnabled: boolean;
  readonly onSeek: (tick: number) => void;
  /** The drag's current result, or `null` when it is abandoned. */
  readonly onLoopDraft: (region: LoopRegion | null) => void;
  /** `isNew` when the drag made the region rather than adjusting it. */
  readonly onLoopCommit: (region: LoopRegion, isNew: boolean) => void;
  readonly onGestureActive: (active: boolean) => void;
}

interface Press {
  readonly pointerId: number;
  readonly originX: number;
  readonly drag: LoopDrag;
  clientX: number;
  exact: boolean;
  moved: boolean;
}

const PART_LABEL: Readonly<Record<LoopPart, string>> = {
  start: "Loop start",
  end: "Loop end",
  move: "Loop",
};

/**
 * The bar ruler with the passage loop on it. A click moves the playhead; a drag
 * makes a loop; the loop's top strip moves it and its two brackets resize it. The
 * press is kept as a musical position, so the view may scroll or zoom under it.
 */
export const PassageRuler = memo(function PassageRuler(props: PassageRulerProps) {
  const { width, height, ppq, grid, window: view, loop } = props;
  const latest = useRef(props);
  latest.current = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const [active, setActive] = useState<LoopDrag["part"] | null>(null);
  const draw = useCallback(
    (context: CanvasRenderingContext2D) => drawRuler(context, width, height, grid, view),
    [width, height, grid, view],
  );
  const canvasRef = useCanvas(width, height, draw);

  function tickAt(clientX: number): number {
    const current = latest.current;
    const left = rootRef.current?.getBoundingClientRect().left ?? 0;
    // Only what is on screen can be pointed at; scroll to reach further.
    const x = Math.max(0, Math.min(current.width, clientX - left));
    return Math.max(0, pixelToTick(x, current.window, current.width));
  }

  function resolved(state: Press): LoopRegion {
    const { grid: bars, window: shown, width: pixels, ppq: resolution } = latest.current;
    const unit = state.exact ? null : snapUnitFor(bars, shown, pixels);
    return resolveLoopDrag(state.drag, tickAt(state.clientX), unit, bars, resolution);
  }

  function endPress(): Press | null {
    const state = press.current;
    if (!state) return null;
    press.current = null;
    setActive(null);
    latest.current.onLoopDraft(null);
    latest.current.onGestureActive(false);
    const root = rootRef.current;
    if (root?.hasPointerCapture(state.pointerId)) root.releasePointerCapture(state.pointerId);
    // Space and the arrow keys go back to the workspace, not to a dragged bracket.
    if (root?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    return state;
  }

  // The pointer may rest while the wheel scrolls or zooms the ruler beneath it.
  useEffect(() => {
    if (press.current?.moved) latest.current.onLoopDraft(resolved(press.current));
  }, [view, width]);

  // Escape abandons the drag before any other Escape binding sees the key.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && endPress()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    globalThis.addEventListener("keydown", onKeyDown, true);
    return () => globalThis.removeEventListener("keydown", onKeyDown, true);
  }, []);

  function onHandleKey(event: React.KeyboardEvent, part: LoopPart) {
    if (event.ctrlKey || event.metaKey || event.altKey || !loop) return;
    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : null;
    if (direction === null) return;
    event.preventDefault();
    event.stopPropagation();
    const unit = event.shiftKey ? "bar" : "beat";
    props.onLoopCommit(nudgeLoop(loop, part, direction, unit, grid, ppq), false);
  }

  const start = loop ? tickToPixel(loop.startTick, view, width) : 0;
  const end = loop ? tickToPixel(loop.endTick, view, width) : 0;
  // A boundary at the edge of the view keeps its whole grab area inside it.
  const startLeft = start >= 0 && start < HANDLE_PX ? start : start - HANDLE_PX;
  const endLeft = end <= width && end > width - HANDLE_PX ? end - HANDLE_PX : end;
  const handle = (part: LoopPart, left: number, size: number, tick: number) => (
    <div
      className={`loop-handle ${part}${active === part ? " active" : ""}`}
      data-loop-part={part}
      style={{ left, width: size }}
      role="slider"
      tabIndex={0}
      aria-label={PART_LABEL[part]}
      aria-valuemin={0}
      aria-valuemax={grid.endTick}
      aria-valuenow={tick}
      aria-valuetext={
        part === "move" && loop
          ? `bars ${formatLoop(grid, loop)}`
          : `bar ${formatLoopTick(grid, tick)}`
      }
      title={
        part === "move"
          ? "Drag to move the loop; its length stays the same (Alt: exact)"
          : `Drag to move the ${part === "start" ? "start" : "end"} of the loop (Alt: exact)`
      }
      onKeyDown={(event) => onHandleKey(event, part)}
    />
  );

  return (
    <div
      ref={rootRef}
      className={[
        "extraction-ruler",
        props.loopEnabled ? "looping" : "",
        active === null ? "" : `dragging-${active}`,
      ].join(" ")}
      style={{ width, height }}
      onPointerDown={(event) => {
        if (event.button !== 0 || press.current) return;
        const part = (event.target as HTMLElement).dataset.loopPart as LoopPart | undefined;
        press.current = {
          pointerId: event.pointerId,
          originX: event.clientX,
          clientX: event.clientX,
          exact: event.altKey,
          moved: false,
          drag: {
            part: part ?? "create",
            originTick: tickAt(event.clientX),
            region: part ? loop : null,
          },
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        props.onGestureActive(true);
      }}
      onPointerMove={(event) => {
        const state = press.current;
        if (!state || state.pointerId !== event.pointerId) return;
        state.clientX = event.clientX;
        state.exact = event.altKey;
        state.moved = hasCrossedMarqueeThreshold(
          { x: state.originX, y: 0 },
          { x: event.clientX, y: 0 },
          DRAG_THRESHOLD_PX,
          state.moved,
        );
        if (state.moved) {
          if (active === null) setActive(state.drag.part);
          props.onLoopDraft(resolved(state));
        }
      }}
      onPointerUp={(event) => {
        const state = press.current;
        if (!state || state.pointerId !== event.pointerId) return;
        const region = state.moved ? resolved(state) : null;
        endPress();
        if (region) props.onLoopCommit(region, state.drag.part === "create");
        else props.onSeek(state.drag.originTick);
      }}
      onPointerCancel={endPress}
      onLostPointerCapture={endPress}
    >
      <canvas
        ref={canvasRef}
        style={{ width, height }}
        role="img"
        aria-label="Bar ruler. Click to move the playhead, drag to loop a passage."
      />
      {loop && end > 0 && start < width ? (
        <>
          <div
            className="loop-band"
            data-testid="loop-band"
            data-start-tick={loop.startTick}
            data-end-tick={loop.endTick}
            style={{ left: start, width: end - start }}
          />
          {handle("move", start, end - start, loop.startTick)}
          {start >= 0 ? handle("start", startLeft, HANDLE_PX, loop.startTick) : null}
          {end <= width ? handle("end", endLeft, HANDLE_PX, loop.endTick) : null}
        </>
      ) : null}
    </div>
  );
});
