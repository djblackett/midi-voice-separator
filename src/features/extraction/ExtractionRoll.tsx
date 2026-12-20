import { memo, useCallback, useEffect, useRef } from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import { hasCrossedMarqueeThreshold } from "../piano-roll/selection";
import { chordToleranceTicks, selectCluster } from "../piano-roll/smartSelect";
import {
  createPianoViewGeometry,
  hitTestNoteAtPoint,
  hitTestNotesInRect,
} from "../piano-roll/viewGeometry";
import { drawRoll, ROLL_GUTTER } from "./drawExtraction";
import type { RollContents, SelectionGesture, SelectionMode } from "./extractionView";
import { pixelToTick, tickToPixel, type MusicalGrid, type TimelineWindow } from "./timeline";
import { useCanvas, useWheel } from "./useCanvas";

const MARQUEE_THRESHOLD_PX = 4;
/** A second click this soon in one place is a double-click, not a new gesture. */
const REPEAT_CLICK_MS = 350;

interface ExtractionRollProps {
  readonly width: number;
  readonly height: number;
  readonly ppq: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  readonly lowestPitch: number;
  readonly highestPitch: number;
  readonly contents: RollContents;
  readonly selectedNoteIds: ReadonlySet<string>;
  readonly previewNotes: readonly MidiNote[];
  readonly dimmedNoteIds: ReadonlySet<string>;
  /** Gestures extract immediately instead of selecting. */
  readonly rapid: boolean;
  readonly onGesture: (gesture: SelectionGesture) => void;
  readonly onWheel: (event: WheelEvent, gutter: number) => void;
  readonly onPanTime: (pixels: number) => void;
  readonly onHover: (note: MidiNote | null) => void;
  readonly onGestureActive: (active: boolean) => void;
}

/** The drag origin is musical, so scrolling mid-drag keeps it on its note. */
interface Drag {
  readonly pointerId: number;
  readonly originX: number;
  readonly originY: number;
  readonly tick: number;
  readonly pitchFromTop: number;
  readonly mode: SelectionMode;
  readonly marqueeMode: SelectionMode;
  x: number;
  y: number;
  isMarquee: boolean;
  lastMoveAt: number;
}

export const ExtractionRoll = memo(function ExtractionRoll(props: ExtractionRollProps) {
  const { width, height, grid, window: view, lowestPitch, highestPitch } = props;
  const { contents, selectedNoteIds, previewNotes, dimmedNoteIds } = props;
  const latest = useRef(props);
  latest.current = props;
  const drag = useRef<Drag | null>(null);
  const lastClick = useRef({ time: -Infinity, x: 0, y: 0 });
  const marqueeRef = useRef<HTMLDivElement>(null);

  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawRoll(context, {
        width,
        height,
        grid,
        window: view,
        lowestPitch,
        highestPitch,
        contents,
        selectedNoteIds,
        previewNotes,
        dimmedNoteIds,
      }),
    [
      width,
      height,
      grid,
      view,
      lowestPitch,
      highestPitch,
      contents,
      selectedNoteIds,
      previewNotes,
      dimmedNoteIds,
    ],
  );
  const canvasRef = useCanvas(width, height, draw);
  useWheel(canvasRef, (event) => props.onWheel(event, ROLL_GUTTER));

  function geometry(window = latest.current.window, width = latest.current.width) {
    const current = latest.current;
    return createPianoViewGeometry(null, {
      width,
      height: current.height,
      startTick: window.startTick,
      endTick: window.startTick + window.spanTicks,
      lowestPitch: current.lowestPitch,
      highestPitch: current.highestPitch,
    });
  }

  function noteAt(x: number, y: number): MidiNote | null {
    const current = latest.current;
    const rollWidth = current.width - ROLL_GUTTER;
    const tick = pixelToTick(x - ROLL_GUTTER, current.window, rollWidth);
    // The shared hit test sorts its input, so hand it only what is near.
    const slack = (3 / rollWidth) * current.window.spanTicks;
    const near = current.contents.selectable.filter(
      (note) => note.startTick <= tick + slack && note.endTick >= tick - slack,
    );
    return hitTestNoteAtPoint({ x, y }, near, geometry());
  }

  function marqueeRect(state: Drag) {
    const current = latest.current;
    const rowHeight = current.height / (current.highestPitch - current.lowestPitch + 1);
    return {
      x0: ROLL_GUTTER + tickToPixel(state.tick, current.window, current.width - ROLL_GUTTER),
      y0: (current.highestPitch - state.pitchFromTop) * rowHeight,
      // Only what is on screen can be caught by the moving corner.
      x1: Math.max(ROLL_GUTTER, Math.min(current.width, state.x)),
      y1: Math.max(0, Math.min(current.height, state.y)),
    };
  }

  /** Use an expanded virtual viewport when panning has moved the origin offscreen.
   * The hit test retains the original pixel scale and includes the swept notes. */
  function marqueeNotes(state: Drag) {
    const current = latest.current;
    const rect = marqueeRect(state);
    const offset = Math.max(0, ROLL_GUTTER - rect.x0);
    const span = current.window.spanTicks;
    const pixelsPerTick = (current.width - ROLL_GUTTER) / span;
    const extraTicks = offset / pixelsPerTick;
    const expanded = {
      startTick: current.window.startTick - extraTicks,
      spanTicks: span + extraTicks,
    };
    return hitTestNotesInRect(
      { ...rect, x0: rect.x0 + offset, x1: rect.x1 + offset },
      current.contents.selectable,
      geometry(expanded, current.width + offset),
    );
  }

  function paintMarquee() {
    const element = marqueeRef.current;
    const state = drag.current;
    if (!element) {
      return;
    }
    if (!state?.isMarquee) {
      element.hidden = true;
      return;
    }
    const rect = marqueeRect(state);
    element.hidden = false;
    element.style.left = `${Math.min(rect.x0, rect.x1)}px`;
    element.style.top = `${Math.min(rect.y0, rect.y1)}px`;
    element.style.width = `${Math.abs(rect.x1 - rect.x0)}px`;
    element.style.height = `${Math.abs(rect.y1 - rect.y0)}px`;
  }

  function endDrag(): Drag | null {
    const state = drag.current;
    if (state) {
      drag.current = null;
      paintMarquee();
      latest.current.onGestureActive(false);
      const canvas = canvasRef.current;
      if (canvas?.hasPointerCapture(state.pointerId)) {
        canvas.releasePointerCapture(state.pointerId);
      }
    }
    return state;
  }

  // Scrolling or zooming during a drag moves the origin on screen.
  useEffect(paintMarquee, [view, lowestPitch, highestPitch, width, height]);

  // Panning beyond the canvas edge extends a single musical marquee. Keep the
  // origin in ticks, and stop immediately on release, cancel or unmount.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const state = drag.current;
      if (!state?.isMarquee || performance.now() - state.lastMoveAt < 180) return;
      const current = latest.current;
      const edge = 12;
      const overflow =
        state.x < ROLL_GUTTER + edge
          ? state.x - ROLL_GUTTER - edge
          : Math.max(0, state.x - current.width + edge);
      if (overflow !== 0)
        current.onPanTime(Math.sign(overflow) * Math.min(60, 8 + Math.abs(overflow) / 3));
    }, 50);
    return () => window.clearInterval(timer);
  }, []);

  // Escape abandons the gesture before any other Escape binding sees the key.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && endDrag()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  function position(event: React.PointerEvent | React.MouseEvent) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  return (
    <div
      className={props.rapid ? "extraction-roll rapid" : "extraction-roll"}
      style={{ width, height }}
    >
      <canvas
        ref={canvasRef}
        className="extraction-roll-canvas"
        style={{ width, height }}
        aria-label="Extraction piano roll"
        role="img"
        data-start-tick={view.startTick}
        data-end-tick={view.startTick + view.spanTicks}
        data-lowest-pitch={lowestPitch}
        data-highest-pitch={highestPitch}
        data-gutter={ROLL_GUTTER}
        data-preview-count={previewNotes.length}
        onPointerDown={(event) => {
          const { x, y } = position(event);
          if (event.button !== 0 || drag.current || x < ROLL_GUTTER) {
            return;
          }
          const rowHeight = height / (highestPitch - lowestPitch + 1);
          const additive = event.shiftKey || event.ctrlKey || event.metaKey;
          drag.current = {
            pointerId: event.pointerId,
            originX: x,
            originY: y,
            tick: pixelToTick(x - ROLL_GUTTER, view, width - ROLL_GUTTER),
            pitchFromTop: highestPitch - y / rowHeight,
            mode: event.altKey ? "remove" : additive ? "toggle" : "replace",
            marqueeMode: event.altKey ? "remove" : additive ? "add" : "replace",
            x,
            y,
            isMarquee: false,
            lastMoveAt: performance.now(),
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          props.onGestureActive(true);
        }}
        onPointerMove={(event) => {
          const { x, y } = position(event);
          const state = drag.current;
          if (!state) {
            props.onHover(noteAt(x, y));
            return;
          }
          if (state.pointerId !== event.pointerId) {
            return;
          }
          state.x = x;
          state.y = y;
          state.lastMoveAt = performance.now();
          state.isMarquee = hasCrossedMarqueeThreshold(
            { x: state.originX, y: state.originY },
            { x, y },
            MARQUEE_THRESHOLD_PX,
            state.isMarquee,
          );
          paintMarquee();
        }}
        onPointerUp={(event) => {
          if (drag.current?.pointerId !== event.pointerId) {
            return;
          }
          const state = endDrag();
          if (!state) {
            return;
          }
          if (state.isMarquee) {
            const notes = marqueeNotes(state);
            props.onGesture({ noteIds: notes.map((note) => note.id), mode: state.marqueeMode });
            return;
          }
          const { x, y } = position(event);
          const previous = lastClick.current;
          const isRepeat =
            event.timeStamp - previous.time < REPEAT_CLICK_MS &&
            Math.abs(x - previous.x) < MARQUEE_THRESHOLD_PX &&
            Math.abs(y - previous.y) < MARQUEE_THRESHOLD_PX;
          lastClick.current = { time: event.timeStamp, x, y };
          // Otherwise a double-click would also extract a unison underneath.
          if (props.rapid && isRepeat) {
            return;
          }
          const note = noteAt(x, y);
          props.onGesture({ noteIds: note ? [note.id] : [], mode: state.mode });
        }}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onPointerLeave={() => props.onHover(null)}
        onDoubleClick={(event) => {
          const { x, y } = position(event);
          const anchor = props.rapid ? null : noteAt(x, y);
          if (anchor) {
            const cluster = selectCluster(
              anchor,
              contents.selectable,
              chordToleranceTicks(props.ppq),
              event.altKey ? "onset" : event.shiftKey ? "release" : "chord",
            );
            props.onGesture({ noteIds: cluster.map((note) => note.id), mode: "add" });
          }
        }}
      />
      <div ref={marqueeRef} className="extraction-marquee" hidden />
    </div>
  );
});
