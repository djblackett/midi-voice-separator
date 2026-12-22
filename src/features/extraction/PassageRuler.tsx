import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { LoopRegion } from "../playback/scheduledNotes";
import { hasCrossedMarqueeThreshold } from "../piano-roll/selection";
import { drawRuler } from "./drawExtraction";
import {
  formatLoop,
  formatLoopTick,
  nudgeLoop,
  resolveLoopDrag,
  seekTickNearLoop,
  snapUnitFor,
  type LoopDrag,
  type LoopPart,
} from "./passageLoop";
import { pixelToTick, tickToPixel, type MusicalGrid, type TimelineWindow } from "./timeline";
import { useCanvas } from "./useCanvas";

const DRAG_THRESHOLD_PX = 4;
/** Making a loop replaces the one there is, so it takes a more deliberate movement. */
const CREATE_THRESHOLD_PX = 8;
/** A drag that never got further than this and changed nothing was a click. */
const SLIP_PX = 10;
/** The grab width of a boundary. It lies outside the loop, so a short loop keeps a middle to grab. */
const HANDLE_PX = 11;
/** A click this close to a boundary means the boundary. */
const EDGE_PX = 4;

export const RULER_HEIGHT = 34;
export const COMPACT_RULER_HEIGHT = 24;

interface PassageRulerProps {
  readonly width: number;
  /** The small ruler on the piano roll: the same gestures, without tempo and meter marks. */
  readonly compact?: boolean;
  readonly ppq: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  /** The loop as drawn, which during a drag is where releasing would put it. */
  readonly loop: LoopRegion | null;
  readonly loopEnabled: boolean;
  /** Dragging along the ruler moves a resting playhead; a running one goes where it was sent. */
  readonly scrub: boolean;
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
  furthest: number;
}

const PART_LABEL: Readonly<Record<LoopPart, string>> = {
  start: "Loop start",
  end: "Loop end",
  move: "Loop",
};

/**
 * A bar ruler in two zones, one above the other. The bar numbers only ever move the
 * playhead. Only a drag in the strip above them edits the passage loop: one makes a
 * loop, its two brackets resize it and its body moves it. A click moves the playhead in
 * either zone, and a slip of the hand does not turn it into a loop edit.
 *
 * Several rulers may show the same loop. Each reports to the same owner and draws what
 * it is given, so a drag in one is seen in all. The press is kept as a musical
 * position, so the view may scroll or zoom under it.
 */
export const PassageRuler = memo(function PassageRuler(props: PassageRulerProps) {
  const { width, compact = false, ppq, grid, window: view, loop } = props;
  const height = compact ? COMPACT_RULER_HEIGHT : RULER_HEIGHT;
  const laneHeight = compact ? 10 : 14;
  const latest = useRef(props);
  latest.current = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const seeking = useRef<{ readonly pointerId: number; clientX: number } | null>(null);
  const [active, setActive] = useState<LoopDrag["part"] | null>(null);
  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawRuler(context, width, height, grid, view, laneHeight, !compact),
    [width, height, grid, view, laneHeight, compact],
  );
  const canvasRef = useCanvas(width, height, draw);

  function tickAt(clientX: number): number {
    const current = latest.current;
    const left = rootRef.current?.getBoundingClientRect().left ?? 0;
    // Only what is on screen can be pointed at; scroll to reach further.
    const x = Math.max(0, Math.min(current.width, clientX - left));
    return Math.max(0, pixelToTick(x, current.window, current.width));
  }

  function seekAt(clientX: number) {
    const current = latest.current;
    const tolerance = (EDGE_PX / Math.max(1, current.width)) * current.window.spanTicks;
    current.onSeek(
      seekTickNearLoop(tickAt(clientX), current.loopEnabled ? current.loop : null, tolerance),
    );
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

  function abandon() {
    seeking.current = null;
    endPress();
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
      aria-label={compact ? `${PART_LABEL[part]} on the piano roll` : PART_LABEL[part]}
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
        compact ? "compact" : "",
        props.loopEnabled ? "looping" : "",
        active === null ? "" : `dragging-${active}`,
      ].join(" ")}
      style={{ width, height }}
      onPointerDown={(event) => {
        if (event.button !== 0 || press.current || seeking.current) return;
        const target = event.target as HTMLElement;
        event.currentTarget.setPointerCapture(event.pointerId);
        if (!target.closest(".loop-lane")) {
          seeking.current = { pointerId: event.pointerId, clientX: event.clientX };
          seekAt(event.clientX);
          return;
        }
        const part = target.dataset.loopPart as LoopPart | undefined;
        press.current = {
          pointerId: event.pointerId,
          originX: event.clientX,
          clientX: event.clientX,
          exact: event.altKey,
          moved: false,
          furthest: 0,
          drag: {
            part: part ?? "create",
            originTick: tickAt(event.clientX),
            region: part ? loop : null,
          },
        };
        props.onGestureActive(true);
      }}
      onPointerMove={(event) => {
        const seek = seeking.current;
        if (seek?.pointerId === event.pointerId) {
          if (props.scrub && event.clientX !== seek.clientX) {
            seek.clientX = event.clientX;
            seekAt(event.clientX);
          }
          return;
        }
        const state = press.current;
        if (!state || state.pointerId !== event.pointerId) return;
        state.clientX = event.clientX;
        state.exact = event.altKey;
        state.furthest = Math.max(state.furthest, Math.abs(event.clientX - state.originX));
        state.moved = hasCrossedMarqueeThreshold(
          { x: state.originX, y: 0 },
          { x: event.clientX, y: 0 },
          state.drag.part === "create" ? CREATE_THRESHOLD_PX : DRAG_THRESHOLD_PX,
          state.moved,
        );
        if (state.moved) {
          if (active === null) setActive(state.drag.part);
          props.onLoopDraft(resolved(state));
        }
      }}
      onPointerUp={(event) => {
        if (seeking.current?.pointerId === event.pointerId) {
          seeking.current = null;
          return;
        }
        const state = press.current;
        if (!state || state.pointerId !== event.pointerId) return;
        const region = state.moved ? resolved(state) : null;
        endPress();
        const before = state.drag.region;
        const slipped =
          region !== null &&
          state.furthest < SLIP_PX &&
          region.startTick === before?.startTick &&
          region.endTick === before.endTick;
        if (region && !slipped) props.onLoopCommit(region, state.drag.part === "create");
        else seekAt(state.originX);
      }}
      onPointerCancel={abandon}
      onLostPointerCapture={abandon}
    >
      <canvas
        ref={canvasRef}
        style={{ width, height }}
        role="img"
        aria-label={
          compact
            ? "Piano roll ruler. Click to move the playhead; drag along its top edge to loop a passage."
            : "Bar ruler. Click to move the playhead; drag along its top edge to loop a passage."
        }
      />
      <div
        className="loop-lane"
        style={{ height: laneHeight }}
        title={loop ? undefined : "Drag here to loop a passage"}
      >
        {loop && end > 0 && start < width ? (
          <>
            <div
              className="loop-band"
              data-testid={compact ? "roll-loop-band" : "loop-band"}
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
      {loop
        ? [start, end].map((x, index) =>
            x >= 0 && x <= width ? (
              <div key={index} className="loop-edge" style={{ left: Math.min(x, width - 1) }} />
            ) : null,
          )
        : null}
    </div>
  );
});
