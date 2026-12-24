import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  audioAt,
  scaleAt,
  type ReferenceMap,
  type SyncPoint,
} from "../../domain/audio/referenceAlignment";
import { secondsToTick, tickToSeconds, type TempoMap } from "../../domain/midi/tempoMap";
import {
  clampWaveformHeight,
  COMPACT_WAVEFORM_HEIGHT,
  EXPANDED_WAVEFORM_HEIGHT,
  MAX_WAVEFORM_HEIGHT,
  MIN_WAVEFORM_HEIGHT,
} from "../extraction/extractionSettings";
import {
  pixelToTick,
  tickToPixel,
  visibleGridLines,
  type MusicalGrid,
  type TimelineWindow,
} from "../extraction/timeline";
import { useCanvas } from "../extraction/useCanvas";
import { waveformColumns } from "./recordingAnalysis";
import type { LoadedRecording } from "./referenceLoader";

const BACKGROUND = "#0d1526";
const NO_SOUND = "#0a101d";
const BAR_LINE = "#33415c";
const WAVE = "#d8649f";
const DRAG_THRESHOLD_PX = 3;
/** Quiet recordings are drawn larger, but noise is not blown up to fill the lane. */
const MAX_DRAWN_GAIN = 8;

interface WaveformLaneProps {
  readonly width: number;
  readonly height: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  readonly tempoMap: TempoMap;
  readonly audio: LoadedRecording;
  readonly map: ReferenceMap;
  readonly points: readonly SyncPoint[];
  readonly aligning: boolean;
  readonly pointIndex: number;
  readonly formatTick: (tick: number) => string;
  readonly onSeek: (tick: number) => void;
  readonly onSelectPoint: (tick: number | null) => void;
  /** Recording seconds by which the waveform was dragged to the right. */
  readonly onDrag: (laterBySeconds: number) => void;
  readonly onDragEnd: (laterBySeconds: number) => void;
  readonly onDragCancel: () => void;
  readonly onNudge: (milliseconds: number) => void;
  readonly onGestureActive: (active: boolean) => void;
}

/** The largest sample value, which is what the drawing is scaled to. */
export function drawnGain({ analysis }: LoadedRecording): number {
  let peak = 0;
  for (const value of analysis.levels[analysis.levels.length - 1].values) {
    peak = Math.max(peak, Math.abs(value));
  }
  return Math.min(MAX_DRAWN_GAIN, 1 / Math.max(peak, 1 / MAX_DRAWN_GAIN));
}

/**
 * The recording on the roll's own time axis. Every pixel column asks the same mapping as
 * the sound does which part of the recording belongs there, tempo changes included.
 */
export function drawWaveform(
  context: CanvasRenderingContext2D,
  options: Pick<WaveformLaneProps, "width" | "height" | "grid" | "tempoMap" | "audio" | "map"> & {
    readonly view: TimelineWindow;
    readonly pixelRatio: number;
  },
): void {
  const { width, height, grid, tempoMap, audio, map, view, pixelRatio } = options;
  const { buffer, analysis } = audio;
  const count = Math.max(1, Math.floor(width * pixelRatio));
  const edges = Float64Array.from({ length: count + 1 }, (_, column) =>
    audioAt(map, tickToSeconds(tempoMap, pixelToTick((column / count) * width, view, width))),
  );
  context.fillStyle = BACKGROUND;
  context.fillRect(0, 0, width, height);
  const columnAt = (seconds: number) => {
    let [low, high] = [0, count];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (edges[middle] < seconds) low = middle + 1;
      else high = middle;
    }
    return (low / count) * width;
  };
  const from = columnAt(0);
  const to = columnAt(buffer.duration);
  context.fillStyle = NO_SOUND;
  context.fillRect(0, 0, from, height);
  context.fillRect(to, 0, width - to, height);
  context.fillStyle = BAR_LINE;
  for (const line of visibleGridLines(grid, view, width)) {
    context.globalAlpha = line.kind === "bar" ? 0.9 : 0.35;
    context.fillRect(Math.round(tickToPixel(line.tick, view, width)), 0, 1, height);
  }
  context.globalAlpha = 1;
  const middle = (height - 1) / 2;
  const scale = middle * 0.94 * drawnGain(audio);
  const columns = waveformColumns(buffer, analysis, edges);
  context.fillStyle = WAVE;
  context.beginPath();
  for (let column = 0; column < count; column += 1) {
    const low = columns[column * 2];
    if (Number.isNaN(low)) continue;
    const top = middle - Math.min(middle, columns[column * 2 + 1] * scale);
    const bottom = middle - Math.max(-middle, low * scale);
    context.rect(
      column / pixelRatio,
      top - 0.25,
      1 / pixelRatio,
      Math.max(0.75, bottom - top + 0.5),
    );
  }
  context.fill();
  context.fillStyle = BAR_LINE;
  context.fillRect(0, height - 1, width, 1);
}

interface Drag {
  readonly pointerId: number;
  readonly originX: number;
  readonly originSeconds: number;
  /** Recording seconds per score second where it was taken hold of. */
  readonly scale: number;
  moved: boolean;
  later: number;
}

/**
 * Outside alignment a click moves the playhead, as on the ruler, and a drag does nothing.
 * Only in alignment does a drag move the recording; a click then does nothing. So neither
 * can be mistaken for the other, and the loop is never edited here.
 */
export const WaveformLane = memo(function WaveformLane(props: WaveformLaneProps) {
  const { width, height, grid, window: view, tempoMap, audio, map, points, aligning } = props;
  const latest = useRef(props);
  latest.current = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [isDragging, setDragging] = useState(false);
  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawWaveform(context, {
        width,
        height,
        grid,
        view,
        tempoMap,
        audio,
        map,
        pixelRatio: Math.min(2, globalThis.devicePixelRatio || 1),
      }),
    [width, height, grid, view, tempoMap, audio, map],
  );
  const canvasRef = useCanvas(width, height, draw);

  const tickUnder = (clientX: number) =>
    pixelToTick(
      clientX - (rootRef.current?.getBoundingClientRect().left ?? 0),
      latest.current.window,
      latest.current.width,
    );
  const secondsUnder = (clientX: number) =>
    tickToSeconds(latest.current.tempoMap, tickUnder(clientX));

  function endDrag(): Drag | null {
    const state = drag.current;
    if (!state) return null;
    drag.current = null;
    setDragging(false);
    latest.current.onGestureActive(false);
    const root = rootRef.current;
    if (root?.hasPointerCapture(state.pointerId)) root.releasePointerCapture(state.pointerId);
    return state;
  }

  function abandon() {
    if (endDrag()) latest.current.onDragCancel();
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && drag.current) {
        abandon();
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    globalThis.addEventListener("keydown", onKeyDown, true);
    return () => globalThis.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const start = secondsToTick(tempoMap, scoreStart(map));
  return (
    <div
      ref={rootRef}
      className={`waveform-lane${aligning ? " aligning" : ""}${isDragging ? " dragging" : ""}`}
      data-testid="waveform-lane"
      data-start-seconds={scoreStart(map).toFixed(4)}
      style={{ width, height }}
      title={
        aligning
          ? props.pointIndex >= 0
            ? "Drag to move the selected point (Shift: finer)"
            : "Drag to move the recording against the notes (Shift: finer)"
          : "The recording. Click to move the playhead"
      }
      onPointerDown={(event) => {
        if (event.button !== 0 || drag.current) return;
        if (!aligning) {
          props.onSeek(Math.max(0, tickUnder(event.clientX)));
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        const originSeconds = secondsUnder(event.clientX);
        drag.current = {
          pointerId: event.pointerId,
          originX: event.clientX,
          originSeconds,
          scale: scaleAt(map, originSeconds),
          moved: false,
          later: 0,
        };
        props.onGestureActive(true);
      }}
      onPointerMove={(event) => {
        const state = drag.current;
        if (!state || state.pointerId !== event.pointerId) return;
        state.moved ||= Math.abs(event.clientX - state.originX) > DRAG_THRESHOLD_PX;
        if (!state.moved) return;
        setDragging(true);
        const distance = (secondsUnder(event.clientX) - state.originSeconds) * state.scale;
        state.later = distance * (event.shiftKey ? 0.1 : 1);
        props.onDrag(state.later);
      }}
      onPointerUp={(event) => {
        if (drag.current?.pointerId !== event.pointerId) return;
        const state = endDrag();
        if (state?.moved) props.onDragEnd(state.later);
        // The arrow keys go back to the notes after a drag with the mouse.
        handleRef.current?.blur();
      }}
      onPointerCancel={abandon}
      onLostPointerCapture={abandon}
    >
      <canvas
        ref={canvasRef}
        style={{ width, height }}
        role="img"
        aria-label="Waveform of the recording"
      />
      {aligning ? (
        // Beside the points and not around them: a slider hides what it contains.
        <div
          ref={handleRef}
          className="waveform-handle"
          role="slider"
          tabIndex={0}
          aria-label="Position of the recording"
          aria-valuemin={Math.round(-audio.buffer.duration * 1000)}
          aria-valuemax={Math.round(tickToSeconds(tempoMap, grid.endTick) * 1000)}
          aria-valuenow={Math.round(scoreStart(map) * 1000)}
          aria-valuetext={`starts at ${scoreStart(map).toFixed(3)} seconds, ${props.formatTick(start)}`}
          onKeyDown={(event) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
            if (direction === 0) return;
            event.preventDefault();
            event.stopPropagation();
            props.onNudge(direction * (event.shiftKey ? 10 : 1));
          }}
        />
      ) : null}
      {points.map(({ tick }, index) => {
        const x = tickToPixel(tick, view, width);
        if (x < 0 || x > width) return null;
        const name = `Sync point ${index + 1} at ${props.formatTick(tick)}`;
        return aligning ? (
          <button
            key={tick}
            type="button"
            className="sync-point"
            style={{ left: x }}
            aria-label={name}
            aria-pressed={index === props.pointIndex}
            title={`${name}. Select it to move only this point`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              props.onSelectPoint(index === props.pointIndex ? null : tick);
              if (event.detail > 0) event.currentTarget.blur();
            }}
          />
        ) : (
          <div key={tick} className="sync-point" style={{ left: x }} title={name} />
        );
      })}
    </div>
  );
});

/** Score seconds at which the recording starts. */
function scoreStart({ knots, scales }: ReferenceMap): number {
  return knots[0].score - knots[0].audio / scales[0];
}

/** The lower edge of the waveform: drag, arrow keys, or a double-click between two heights. */
export function WaveformResizer(props: {
  readonly height: number;
  readonly onHeight: (height: number) => void;
}) {
  const { height, onHeight } = props;
  const drag = useRef<{ readonly y: number; readonly height: number } | null>(null);
  return (
    <div
      className="waveform-resizer"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize the waveform"
      aria-valuemin={MIN_WAVEFORM_HEIGHT}
      aria-valuemax={MAX_WAVEFORM_HEIGHT}
      aria-valuenow={height}
      title="Drag to resize; double-click for compact or large"
      tabIndex={0}
      onDoubleClick={() =>
        onHeight(
          height > (COMPACT_WAVEFORM_HEIGHT + EXPANDED_WAVEFORM_HEIGHT) / 2
            ? COMPACT_WAVEFORM_HEIGHT
            : EXPANDED_WAVEFORM_HEIGHT,
        )
      }
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { y: event.clientY, height };
      }}
      onPointerMove={(event) => {
        if (drag.current) {
          onHeight(clampWaveformHeight(drag.current.height + event.clientY - drag.current.y));
        }
      }}
      onLostPointerCapture={(event) => {
        drag.current = null;
        event.currentTarget.blur();
      }}
      onKeyDown={(event) => {
        const change = event.key === "ArrowUp" ? -12 : event.key === "ArrowDown" ? 12 : 0;
        if (change === 0) return;
        event.preventDefault();
        event.stopPropagation();
        onHeight(clampWaveformHeight(height + change));
      }}
    />
  );
}
