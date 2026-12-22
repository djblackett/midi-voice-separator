import { memo, useRef, useState } from "react";
import {
  pitchScrollbarLayout,
  pitchWindowForThumbOffset,
  scrollPitchBy,
} from "../piano-roll/pitchScrollbar";
import {
  visiblePitchRange,
  type PitchRange,
  type PitchViewportWindow,
} from "../piano-roll/pitchViewportWindow";
import { useWheel } from "./useCanvas";

/** Wide enough to grab, and the width the roll keeps clear beside its canvas. */
export const PITCH_SCROLLBAR_WIDTH = 14;

interface PitchScrollbarProps {
  /** Space above the track, where the roll has its ruler. */
  readonly top: number;
  /** The track's height, which is the roll's. */
  readonly height: number;
  readonly fullSpan: PitchRange;
  readonly window: PitchViewportWindow;
  readonly onChange: (change: (current: PitchViewportWindow) => PitchViewportWindow) => void;
  /** The same wheel handling as over the roll, so the bar and the canvas agree. */
  readonly onWheel: (event: WheelEvent) => void;
}

interface Drag {
  readonly pointerId: number;
  readonly grabOffset: number;
  readonly thumbPixels: number;
}

/**
 * A conventional vertical scrollbar for the pitch range. It draws from, and
 * writes to, the workspace's single pitch window, so it cannot drift from the
 * wheel, the pitch buttons, the zoom controls or the canvas.
 */
export const PitchScrollbar = memo(function PitchScrollbar(props: PitchScrollbarProps) {
  const { height, fullSpan, window: view } = props;
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  useWheel(trackRef, props.onWheel);

  const layout = pitchScrollbarLayout(fullSpan, view, height);
  const range = visiblePitchRange(fullSpan, view);
  const rows = range.highestPitch - range.lowestPitch + 1;

  function trackTop(): number {
    return trackRef.current?.getBoundingClientRect().top ?? 0;
  }

  return (
    <div
      ref={trackRef}
      className={layout.scrollable ? "pitch-scrollbar" : "pitch-scrollbar inactive"}
      style={{ width: PITCH_SCROLLBAR_WIDTH, height, marginTop: props.top }}
      role="scrollbar"
      aria-label="Pitch range"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(layout.position * 100)}
      aria-valuetext={`Pitches ${range.lowestPitch} to ${range.highestPitch}`}
      aria-disabled={!layout.scrollable}
      tabIndex={layout.scrollable ? 0 : -1}
      data-testid="pitch-scrollbar"
      data-full-lowest-pitch={fullSpan.lowestPitch}
      data-full-highest-pitch={fullSpan.highestPitch}
      onPointerDown={(event) => {
        // A press on the track (not the thumb) pages toward the pointer.
        if (event.button !== 0 || !layout.scrollable || event.target !== event.currentTarget) {
          return;
        }
        // The mouse borrows the bar, it does not take the arrow keys from the notes.
        event.preventDefault();
        const above = event.clientY - trackTop() < layout.offsetPixels;
        props.onChange((current) =>
          scrollPitchBy(current, fullSpan, (above ? 1 : -1) * (rows - 1)),
        );
      }}
      onKeyDown={(event) => {
        const step =
          event.key === "ArrowUp"
            ? 1
            : event.key === "ArrowDown"
              ? -1
              : event.key === "PageUp"
                ? rows - 1
                : event.key === "PageDown"
                  ? -(rows - 1)
                  : 0;
        if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          event.stopPropagation();
          props.onChange((current) =>
            scrollPitchBy(current, fullSpan, event.key === "Home" ? 1000 : -1000),
          );
        } else if (step !== 0) {
          // The arrow keys edit notes elsewhere; here, reached with Tab, they scroll.
          event.preventDefault();
          event.stopPropagation();
          props.onChange((current) => scrollPitchBy(current, fullSpan, step));
        }
      }}
    >
      {layout.scrollable ? (
        <div
          className="pitch-scrollbar-thumb"
          data-testid="pitch-scrollbar-thumb"
          style={{ height: layout.thumbPixels, transform: `translateY(${layout.offsetPixels}px)` }}
          onPointerDown={(event) => {
            if (event.button !== 0) {
              return;
            }
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setDrag({
              pointerId: event.pointerId,
              grabOffset: event.clientY - trackTop() - layout.offsetPixels,
              thumbPixels: layout.thumbPixels,
            });
          }}
          onPointerMove={(event) => {
            if (drag === null || drag.pointerId !== event.pointerId) {
              return;
            }
            const offset = event.clientY - trackTop() - drag.grabOffset;
            props.onChange((current) =>
              pitchWindowForThumbOffset(current, fullSpan, height, drag.thumbPixels, offset),
            );
          }}
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
          onLostPointerCapture={() => setDrag(null)}
        />
      ) : null}
    </div>
  );
});
