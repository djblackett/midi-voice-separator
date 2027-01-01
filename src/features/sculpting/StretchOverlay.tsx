import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { snapDeltaTicks, snapStepTicks, type SnapSettings } from "../extraction/noteEditing";
import {
  barIndexAt,
  pixelToTick,
  tickToPixel,
  type MusicalGrid,
  type TimelineWindow,
} from "../extraction/timeline";
import { useCanvas, useWheel } from "../extraction/useCanvas";
import { drawRail, drawStretch, noteUnder, type StretchView } from "./drawStretch";
import {
  currentTick,
  isEdge,
  momentAt,
  moveMoment,
  type Anchor,
  type Outcome,
  type Stretch,
} from "./pinnedStretch";
import type { OpenStretch, StretchTool } from "./useStretchTool";

export const STRETCH_RAIL_HEIGHT = 20;
const DRAG_THRESHOLD_PX = 3;
/** Beats closer together than this on screen are not marked on the rail. */
const MIN_BEAT_PX = 5;

interface Drag {
  readonly pointerId: number;
  readonly source: number;
  readonly noteId: string | null;
  /** Which end a click would hold; null on a handle. */
  readonly part: "start" | "end" | null;
  readonly before: Stretch;
  /** In ticks, so that zooming during a drag keeps the pointer on its moment. */
  readonly originTick: number;
  readonly originX: number;
  /** What snaps: where the grabbed note or moment was. */
  readonly grabbedTick: number;
  readonly startTarget: number;
  clientX: number;
  alt: boolean;
  moved: boolean;
}

/**
 * The handles and proposed notes, over the roll and its piano keys' right. The roll
 * underneath draws the originals and is not redrawn while something is dragged here.
 */
export function StretchOverlay(props: {
  readonly tool: StretchTool;
  readonly session: OpenStretch;
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly window: TimelineWindow;
  readonly lowestPitch: number;
  readonly highestPitch: number;
  readonly ppq: number;
  readonly grid: MusicalGrid;
  readonly snap: SnapSettings;
  readonly formatTick: (tick: number) => string;
  readonly onWheel: (event: WheelEvent, gutter: number) => void;
  readonly onGestureActive: (active: boolean) => void;
}) {
  const { tool, session, width, height, window: view, lowestPitch, highestPitch, grid } = props;
  const { passage } = session;
  const latest = useRef(props);
  latest.current = props;
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef<number | null>(null);
  /** The proposal under the pointer, on every frame of a drag. */
  const [dragged, setDragged] = useState<Outcome | null>(null);
  const [hover, setHover] = useState<{ noteId: string; part: "start" | "end" } | null>(null);
  const stretch = dragged?.stretch ?? session.settled;
  const blockedBy = dragged ? (dragged.problem?.tick ?? null) : tool.blockedBy;

  const area: StretchView = useMemo(
    () => ({ width, height, window: view, lowestPitch, highestPitch }),
    [width, height, view, lowestPitch, highestPitch],
  );
  const activeSource = tool.active?.source ?? null;
  const activeNoteId = tool.active?.noteId ?? null;
  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawStretch(context, {
        ...area,
        passage,
        stretch,
        original: tool.original,
        activeSource,
        activeNoteId,
        blockedBy,
        hover,
      }),
    [area, passage, stretch, tool.original, activeSource, activeNoteId, blockedBy, hover],
  );
  const canvas = useCanvas(width, height, draw);

  const beats = useMemo(() => {
    const ticks: number[] = [];
    for (let index = barIndexAt(grid, passage.startTick); index < grid.bars.length; index += 1) {
      const bar = grid.bars[index];
      if (bar.startTick > passage.endTick) break;
      const wide = (bar.beatTicks / view.spanTicks) * width >= MIN_BEAT_PX;
      const step = wide ? bar.beatTicks : bar.endTick - bar.startTick;
      for (let tick = bar.startTick; tick < bar.endTick; tick += step) ticks.push(tick);
    }
    return ticks;
  }, [grid, passage, view.spanTicks, width]);
  const paintRail = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawRail(context, {
        width,
        height: STRETCH_RAIL_HEIGHT,
        window: view,
        passage,
        stretch,
        beats,
      }),
    [width, view, passage, stretch, beats],
  );
  const railCanvas = useCanvas(width, STRETCH_RAIL_HEIGHT, paintRail);
  useWheel(layer, (event) => props.onWheel(event, 0));
  useWheel(railCanvas, (event) => props.onWheel(event, 0));

  const tickAt = (clientX: number) => {
    const { window: now, width: wide } = latest.current;
    return pixelToTick(clientX - layer.current!.getBoundingClientRect().left, now, wide);
  };

  /** One pointer position, one answer: the preview and the release both ask here. */
  function resolve(state: Drag): Outcome {
    const { ppq, snap, session: now } = latest.current;
    const raw = tickAt(state.clientX) - state.originTick;
    const delta = snapDeltaTicks(state.grabbedTick, raw, ppq, snap, state.alt);
    return moveMoment(now.passage, state.before, state.source, state.startTarget + delta);
  }

  function begin(
    event: React.PointerEvent,
    source: number,
    from: Pick<Drag, "noteId" | "part" | "grabbedTick">,
  ) {
    if (event.button !== 0 || drag.current) return;
    event.stopPropagation();
    layer.current!.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      source,
      ...from,
      before: session.settled,
      originTick: tickAt(event.clientX),
      originX: event.clientX,
      startTarget: currentTick(session.settled, source),
      clientX: event.clientX,
      alt: event.altKey,
      moved: false,
    };
    tool.setActive({ source, noteId: from.noteId });
    setHover(null);
    props.onGestureActive(true);
  }

  function end(): Drag | null {
    const state = drag.current;
    if (!state) return null;
    drag.current = null;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setDragged(null);
    latest.current.onGestureActive(false);
    if (layer.current?.hasPointerCapture(state.pointerId)) {
      layer.current.releasePointerCapture(state.pointerId);
    }
    return state;
  }

  /** Puts everything back as it was before the drag. */
  function abandon() {
    if (end()) latest.current.tool.endPreview();
  }

  // Escape abandons the drag before any other Escape binding sees the key.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !drag.current) return;
      abandon();
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      abandon();
    };
  }, []);

  function under(event: React.PointerEvent) {
    const bounds = layer.current!.getBoundingClientRect();
    return noteUnder(
      area,
      passage.notes,
      session.settled,
      event.clientX - bounds.left,
      event.clientY - bounds.top,
    );
  }

  /** A click on the rail holds the time there, on the grid the Snap setting names. */
  function holdTime(event: React.MouseEvent) {
    const tick = tickAt(event.clientX);
    const { snap, ppq } = props;
    const bar = grid.bars[barIndexAt(grid, Math.max(0, tick))];
    const step = snapStepTicks(ppq, snap);
    const snapped =
      snap.mode === "off" || event.altKey
        ? Math.round(tick)
        : bar.startTick + Math.round((tick - bar.startTick) / step) * step;
    const source = momentAt(passage, snapped);
    if (source > passage.startTick && source < passage.endTick) tool.toggleMoment(source);
  }

  const gripName = ({ source, target, held }: Anchor) => {
    const place = props.formatTick(source);
    if (held) return `Held at ${place}`;
    if (isEdge(stretch, source)) {
      return source === passage.startTick ? "Start of the passage" : "End of the passage";
    }
    return `Moved from ${place} to ${props.formatTick(target)}`;
  };

  return (
    <>
      <div
        className="stretch-rail"
        style={{ height: STRETCH_RAIL_HEIGHT, paddingLeft: props.left }}
        title="Click to hold a time: the stretch will not move anything across it"
      >
        <canvas
          ref={railCanvas}
          style={{ width, height: STRETCH_RAIL_HEIGHT }}
          data-testid="stretch-rail"
          onClick={holdTime}
        />
        {stretch.anchors.map((anchor) => {
          const x = tickToPixel(anchor.target, view, width);
          if (x < -8 || x > width + 8) return null;
          return (
            <div
              key={anchor.source}
              role="slider"
              tabIndex={0}
              className={[
                "stretch-grip",
                anchor.held ? "held" : isEdge(stretch, anchor.source) ? "edge" : "",
                anchor.source === activeSource ? "active" : "",
                anchor.source === blockedBy ? "blocking" : "",
              ].join(" ")}
              style={{ left: props.left + x }}
              aria-label={gripName(anchor)}
              aria-valuenow={anchor.target}
              aria-valuetext={props.formatTick(anchor.target)}
              data-source={anchor.source}
              data-target={anchor.target}
              data-held={anchor.held}
              title={
                anchor.held
                  ? "Held where it was written. Click to let it go"
                  : "Drag to move this moment. Arrow keys nudge it, with Shift by one tick"
              }
              onFocus={() => tool.setActive({ source: anchor.source, noteId: null })}
              onPointerDown={(event) =>
                begin(event, anchor.source, {
                  noteId: null,
                  part: null,
                  grabbedTick: anchor.target,
                })
              }
              onKeyDown={(event) => {
                const side = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
                if (!side || event.ctrlKey || event.metaKey) return;
                event.preventDefault();
                event.stopPropagation();
                tool.moveActive(side * (event.shiftKey ? 1 : snapStepTicks(props.ppq, props.snap)));
              }}
            />
          );
        })}
      </div>
      <div
        ref={layer}
        className="stretch-layer"
        data-testid="stretch-layer"
        data-changed={stretch.times.size}
        style={{ top: STRETCH_RAIL_HEIGHT, left: props.left, width, height }}
        onPointerDown={(event) => {
          const hit = under(event);
          if (!hit) {
            if (event.button === 0) tool.setActive(null);
            return;
          }
          const { note, part } = hit;
          const { startTick } = session.settled.times.get(note.id) ?? note;
          begin(event, momentAt(passage, note.startTick), {
            noteId: note.id,
            part,
            grabbedTick: startTick,
          });
        }}
        onPointerMove={(event) => {
          const state = drag.current;
          if (!state) {
            const hit = under(event);
            event.currentTarget.style.cursor = hit ? "grab" : "default";
            setHover((now) =>
              now?.noteId === hit?.note.id && now?.part === hit?.part
                ? now
                : hit && { noteId: hit.note.id, part: hit.part },
            );
            return;
          }
          if (state.pointerId !== event.pointerId) return;
          state.clientX = event.clientX;
          state.alt = event.altKey;
          state.moved ||= Math.abs(event.clientX - state.originX) >= DRAG_THRESHOLD_PX;
          if (!state.moved || frame.current !== null) return;
          event.currentTarget.style.cursor = "grabbing";
          frame.current = requestAnimationFrame(() => {
            frame.current = null;
            if (!drag.current) return;
            const outcome = resolve(drag.current);
            setDragged(outcome);
            latest.current.tool.preview(outcome);
          });
        }}
        onPointerUp={(event) => {
          if (drag.current?.pointerId !== event.pointerId) return;
          drag.current.clientX = event.clientX;
          drag.current.alt = event.altKey;
          const state = end()!;
          if (state.moved) {
            tool.take(resolve(state));
            return;
          }
          const note = passage.notes.find(({ id }) => id === state.noteId);
          if (note && state.part) tool.toggleNote(note, state.part);
          // A handle that was moved stays where it was put; only a pin comes off.
          else if (session.settled.anchors.some((a) => a.source === state.source && a.held)) {
            tool.toggleMoment(state.source);
          }
        }}
        onPointerCancel={abandon}
        onLostPointerCapture={abandon}
        onPointerLeave={() => setHover(null)}
        onContextMenu={(event) => event.preventDefault()}
      >
        <canvas ref={canvas} style={{ width, height }} aria-hidden="true" />
      </div>
    </>
  );
}
