import { barLengthTicks, buildBarGrid } from "../../domain/midi/barGrid";
import type { MidiProject, TimeSignature } from "../../domain/midi/midiProject";

/**
 * The one horizontal axis of the extraction workspace. The ruler, every
 * arrangement lane and the piano roll map ticks to pixels through the same
 * `TimelineWindow` and width, so they cannot drift apart.
 *
 * Everything is in ticks, the project's canonical time. Tempo only matters for
 * clock readouts and playback, and is never applied to a position.
 */
export interface TimelineWindow {
  readonly startTick: number;
  readonly spanTicks: number;
}

export interface GridBar {
  readonly index: number;
  readonly startTick: number;
  readonly endTick: number;
  readonly beatTicks: number;
}

/** A tempo or meter change, shown at its exact tick. */
export interface TimelineMark {
  readonly tick: number;
  readonly label: string;
}

export interface MusicalGrid {
  readonly bars: readonly GridBar[];
  /** End of the last bar: the furthest the timeline scrolls. */
  readonly endTick: number;
  readonly marks: readonly TimelineMark[];
}

const DEFAULT_SIGNATURE: TimeSignature = { tick: 0, numerator: 4, denominator: 4 };
const OPENING_BARS = 16;
/** Closest zoom: one sixteenth note of a quarter-note beat across the view. */
const MIN_SPAN_QUARTERS = 0.25;

export function buildMusicalGrid(
  project: Pick<MidiProject, "ppq" | "timeSignatures" | "tempoChanges" | "durationTicks">,
): MusicalGrid {
  const signatures = [...project.timeSignatures].sort((left, right) => left.tick - right.tick);
  let next = 0;
  let signature = DEFAULT_SIGNATURE;
  const bars = buildBarGrid(project).map((bar) => {
    while (next < signatures.length && signatures[next].tick <= bar.startTick) {
      signature = signatures[next];
      next += 1;
    }
    const beatTicks = barLengthTicks({ ...signature, numerator: 1 }, project.ppq);
    return { ...bar, beatTicks };
  });
  return {
    bars,
    endTick: Math.max(bars[bars.length - 1].endTick, project.durationTicks),
    marks: [
      ...signatures.map(({ tick, numerator, denominator }) => ({
        tick,
        label: `${numerator}/${denominator}`,
      })),
      ...project.tempoChanges.map(({ tick, microsecondsPerQuarter }) => ({
        tick,
        label: `${Math.round(60_000_000 / Math.max(1, microsecondsPerQuarter))} bpm`,
      })),
    ].sort((left, right) => left.tick - right.tick),
  };
}

/** Index of the last bar starting at or before `tick`. */
export function barIndexAt(grid: MusicalGrid, tick: number): number {
  let low = 0;
  let high = grid.bars.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (grid.bars[middle].startTick <= tick) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

/** Musical position as `bar.beat`, both counted from one. */
export function formatMusicalPosition(grid: MusicalGrid, tick: number): string {
  const bar = grid.bars[barIndexAt(grid, tick)];
  const beat = Math.floor((Math.max(bar.startTick, tick) - bar.startTick) / bar.beatTicks);
  return `${bar.index + 1}.${beat + 1}`;
}

export interface GridLine {
  readonly tick: number;
  readonly kind: "bar" | "beat";
  /** Bar number, or `bar.beat` for a beat, where there is room for one. */
  readonly label: string | null;
}

/** Narrowest beat that still has room for its own "12.3". */
const BEAT_LABEL_PIXELS = 36;

/** The lines worth drawing at this zoom, thinned so they never merge. */
export function visibleGridLines(
  grid: MusicalGrid,
  window: TimelineWindow,
  width: number,
): GridLine[] {
  const pixelsPerTick = width / window.spanTicks;
  const endTick = window.startTick + window.spanTicks;
  const first = barIndexAt(grid, window.startTick);
  const barPixels =
    Math.max(1, grid.bars[first].endTick - grid.bars[first].startTick) * pixelsPerTick;
  const stepFor = (minimumPixels: number) => {
    let step = 1;
    while (barPixels * step < minimumPixels) {
      step *= 2;
    }
    return step;
  };
  const lineStep = stepFor(7);
  const labelStep = stepFor(38);

  const lines: GridLine[] = [];
  for (let index = first; index < grid.bars.length; index += 1) {
    const bar = grid.bars[index];
    if (bar.startTick >= endTick) {
      break;
    }
    if (bar.index % lineStep === 0) {
      lines.push({
        tick: bar.startTick,
        kind: "bar",
        label: bar.index % labelStep === 0 ? String(bar.index + 1) : null,
      });
    }
    if (bar.beatTicks * pixelsPerTick >= 9) {
      const labelled = bar.beatTicks * pixelsPerTick >= BEAT_LABEL_PIXELS;
      let beat = 2;
      for (let tick = bar.startTick + bar.beatTicks; tick < bar.endTick; tick += bar.beatTicks) {
        lines.push({ tick, kind: "beat", label: labelled ? `${bar.index + 1}.${beat}` : null });
        beat += 1;
      }
    }
  }
  return lines;
}

export function clampWindow(window: TimelineWindow, endTick: number, ppq: number): TimelineWindow {
  const spanTicks = Math.min(endTick, Math.max(ppq * MIN_SPAN_QUARTERS, window.spanTicks));
  const startTick = Math.max(0, Math.min(endTick - spanTicks, window.startTick));
  return { startTick, spanTicks };
}

/** The whole piece when it is short, otherwise its opening bars. */
export function openingWindow(grid: MusicalGrid): TimelineWindow {
  const lastBar = grid.bars[Math.min(OPENING_BARS, grid.bars.length) - 1];
  return {
    startTick: 0,
    spanTicks: grid.bars.length <= OPENING_BARS ? grid.endTick : lastBar.endTick,
  };
}

/** Zooms so that `anchorTick` keeps its place on screen. */
export function zoomWindow(
  window: TimelineWindow,
  factor: number,
  anchorTick: number,
  endTick: number,
  ppq: number,
): TimelineWindow {
  const spanTicks = clampWindow(
    { startTick: 0, spanTicks: window.spanTicks / factor },
    endTick,
    ppq,
  ).spanTicks;
  const ratio = (anchorTick - window.startTick) / window.spanTicks;
  return clampWindow({ startTick: anchorTick - ratio * spanTicks, spanTicks }, endTick, ppq);
}

/** Scrolls by the least change that shows the range; `window` itself if it is visible. */
export function revealInWindow(
  window: TimelineWindow,
  startTick: number,
  endTick: number,
  timelineEnd: number,
  ppq: number,
): TimelineWindow {
  const margin = window.spanTicks * 0.08;
  if (startTick >= window.startTick && endTick <= window.startTick + window.spanTicks) {
    return window;
  }
  const nextStart =
    startTick < window.startTick || endTick - startTick > window.spanTicks - margin
      ? startTick - margin
      : endTick + margin - window.spanTicks;
  return clampWindow({ ...window, startTick: nextStart }, timelineEnd, ppq);
}

export function tickToPixel(tick: number, window: TimelineWindow, width: number): number {
  return ((tick - window.startTick) / window.spanTicks) * width;
}

export function pixelToTick(x: number, window: TimelineWindow, width: number): number {
  return window.startTick + (x / Math.max(1, width)) * window.spanTicks;
}
