import type { LoopRegion } from "../playback/scheduledNotes";
import {
  barIndexAt,
  formatMusicalPosition,
  type GridBar,
  type MusicalGrid,
  type TimelineWindow,
} from "./timeline";

/**
 * The shape of the passage loop: how a selection or a drag on the ruler becomes a
 * region. A region is half-open, `[startTick, endTick)`, and says only when playback
 * happens. Nothing here reads or changes what is selected, shown, owned or heard.
 */

/** How closely a loop made from a selection fits it. */
export type LoopFit = "exact" | "beats" | "bars" | "extraBar";

export const LOOP_FITS: readonly { readonly id: LoopFit; readonly label: string }[] = [
  { id: "exact", label: "Exactly" },
  { id: "beats", label: "Whole beats" },
  { id: "bars", label: "Whole bars" },
  { id: "extraBar", label: "Whole bars, one more each side" },
];

/**
 * Whole beats keep the pulse steady when the passage repeats, which an exact fit
 * to transcribed notes does not, and add the least that does so.
 */
export const DEFAULT_LOOP_FIT: LoopFit = "beats";

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export type SnapUnit = "beat" | "bar";

/** A drag cannot make a loop shorter than a 32nd note. */
export function minimumLoopTicks(ppq: number): number {
  return Math.max(1, Math.round(ppq / 8));
}

interface Cell {
  readonly startTick: number;
  readonly endTick: number;
}

/** The beat or bar that holds `tick`. A bar cut short by a new meter ends its last beat early. */
export function cellAt(grid: MusicalGrid, tick: number, unit: SnapUnit): Cell {
  const bar: GridBar = grid.bars[barIndexAt(grid, tick)];
  if (unit === "bar") {
    return bar;
  }
  const beat = Math.max(0, Math.floor((tick - bar.startTick) / bar.beatTicks));
  const startTick = Math.min(bar.startTick + beat * bar.beatTicks, bar.endTick);
  return { startTick, endTick: Math.min(startTick + bar.beatTicks, bar.endTick) };
}

/** The nearest beat or bar line; `tick` itself, whole, without a unit. */
export function snapToGrid(grid: MusicalGrid, tick: number, unit: SnapUnit | null): number {
  const inside = Math.max(0, Math.min(grid.endTick, tick));
  if (unit === null) {
    return Math.round(inside);
  }
  const cell = cellAt(grid, inside, unit);
  return inside - cell.startTick < cell.endTick - inside ? cell.startTick : cell.endTick;
}

/** The next line strictly before or after `tick`. */
export function stepOnGrid(
  grid: MusicalGrid,
  tick: number,
  direction: -1 | 1,
  unit: SnapUnit,
): number {
  if (direction > 0) {
    return tick >= grid.endTick ? grid.endTick : cellAt(grid, tick, unit).endTick;
  }
  return tick <= 0 ? 0 : cellAt(grid, Math.ceil(tick) - 1, unit).startTick;
}

/** Drags land on beats, or on bars once beats are too close together to aim at. */
export function snapUnitFor(grid: MusicalGrid, window: TimelineWindow, width: number): SnapUnit {
  const bar = grid.bars[barIndexAt(grid, window.startTick)];
  return (bar.beatTicks / window.spanTicks) * width >= 8 ? "beat" : "bar";
}

/** The loop around `notes`, from the earliest onset to the latest end, widened to fit. */
export function loopAroundNotes(
  notes: readonly { readonly startTick: number; readonly endTick: number }[],
  fit: LoopFit,
  grid: MusicalGrid,
  ppq: number,
): LoopRegion | null {
  if (notes.length === 0) {
    return null;
  }
  let first = Infinity;
  let last = 0;
  for (const note of notes) {
    first = Math.min(first, note.startTick);
    last = Math.max(last, note.endTick);
  }
  // A note edited past the last bar still belongs to the piece.
  const pieceEnd = Math.max(grid.endTick, last);
  let startTick = first;
  let endTick = last;
  if (fit !== "exact") {
    const unit = fit === "beats" ? "beat" : "bar";
    const firstCell = cellAt(grid, first, unit);
    startTick = Math.min(first, firstCell.startTick);
    // An end exactly on a line is already whole: look at the last tick inside.
    const lastCell = cellAt(grid, Math.max(first, last - 1), unit);
    endTick = Math.max(last, lastCell.endTick);
    // Played music leans over the lines. A chord that rings a little into the next
    // bar, or is struck a little early, should not add a whole silent-looking bar.
    const earlyLine = firstCell.endTick;
    const lateLine = lastCell.startTick;
    const leansIn = notes.every(
      (note) => note.startTick >= earlyLine || note.endTick > earlyLine + ppq / 16,
    );
    if (earlyLine - first <= ppq / 16 && earlyLine <= lateLine && leansIn) {
      startTick = earlyLine;
    }
    const ringsOver = notes.every((note) => note.endTick <= lateLine || note.startTick < lateLine);
    if (last - lateLine <= ppq / 4 && lateLine > startTick && ringsOver) {
      endTick = lateLine;
    }
    if (fit === "extraBar") {
      startTick = stepOnGrid(grid, startTick, -1, "bar");
      endTick = Math.max(endTick, stepOnGrid(grid, endTick, 1, "bar"));
    }
  }
  return {
    startTick,
    endTick: Math.min(pieceEnd, Math.max(endTick, startTick + minimumLoopTicks(ppq))),
  };
}

export type LoopPart = "start" | "end" | "move";

/** A press on the ruler that may become a loop edit. */
export interface LoopDrag {
  readonly part: LoopPart | "create";
  /** The musical place of the press, so scrolling or zooming mid-drag cannot shift it. */
  readonly originTick: number;
  /** The region when the drag began; `null` only while creating one. */
  readonly region: LoopRegion | null;
}

/** The region the drag would leave if released at `tick`. */
export function resolveLoopDrag(
  drag: LoopDrag,
  tick: number,
  unit: SnapUnit | null,
  grid: MusicalGrid,
  ppq: number,
): LoopRegion {
  const minimum = minimumLoopTicks(ppq);
  if (drag.part === "create" || drag.region === null) {
    const from = snapToGrid(grid, drag.originTick, unit);
    const to = snapToGrid(grid, tick, unit);
    if (Math.abs(to - from) >= minimum) {
      return { startTick: Math.min(from, to), endTick: Math.max(from, to) };
    }
    if (unit !== null) {
      // Within one beat or bar: that one is what was pointed at.
      const at = Math.max(0, Math.min(grid.endTick - 1, drag.originTick));
      const cell = cellAt(grid, at, unit);
      return { startTick: cell.startTick, endTick: cell.endTick };
    }
    const startTick = Math.max(
      0,
      Math.min(tick < drag.originTick ? from - minimum : from, grid.endTick - minimum),
    );
    return { startTick, endTick: startTick + minimum };
  }
  const { startTick, endTick } = drag.region;
  if (drag.part === "move") {
    // By the snapped distance, not to a line, so a loop keeps its place within the
    // beat, and going back to where the drag began changes nothing.
    const delta = snapToGrid(grid, tick, unit) - snapToGrid(grid, drag.originTick, unit);
    const length = endTick - startTick;
    const latest = Math.max(0, grid.endTick - length);
    const pointed = startTick + tick - drag.originTick;
    // Dragged past either end of the piece, it goes all the way there.
    const moved =
      pointed <= 0
        ? 0
        : pointed >= latest
          ? latest
          : Math.max(0, Math.min(latest, startTick + delta));
    return { startTick: moved, endTick: moved + length };
  }
  const edge = drag.part === "start" ? startTick : endTick;
  const wanted = edge + (tick - drag.originTick);
  return moveLoopEdge(drag.region, drag.part, snapToGrid(grid, wanted, unit), ppq);
}

/** Sets one boundary; it stops short of the other rather than passing it. */
export function moveLoopEdge(
  region: LoopRegion,
  part: "start" | "end",
  tick: number,
  ppq: number,
): LoopRegion {
  const minimum = minimumLoopTicks(ppq);
  return part === "start"
    ? { ...region, startTick: Math.max(0, Math.min(tick, region.endTick - minimum)) }
    : { ...region, endTick: Math.max(tick, region.startTick + minimum) };
}

/** One keyboard step of a boundary, or of the whole loop. */
export function nudgeLoop(
  region: LoopRegion,
  part: LoopPart,
  direction: -1 | 1,
  unit: SnapUnit,
  grid: MusicalGrid,
  ppq: number,
): LoopRegion {
  if (part !== "move") {
    const edge = part === "start" ? region.startTick : region.endTick;
    return moveLoopEdge(region, part, stepOnGrid(grid, edge, direction, unit), ppq);
  }
  const length = region.endTick - region.startTick;
  const startTick = Math.max(
    0,
    Math.min(
      Math.max(0, grid.endTick - length),
      stepOnGrid(grid, region.startTick, direction, unit),
    ),
  );
  return { startTick, endTick: startTick + length };
}

/**
 * Where a click at `tick` on the ruler points. A boundary is a line one pixel wide, so
 * a click within `toleranceTicks` of it means the boundary itself. The start is inside
 * the loop and the end is not, so a click on either does one predictable thing instead
 * of depending on which side of the line the pixel fell.
 */
export function seekTickNearLoop(
  tick: number,
  loop: LoopRegion | null,
  toleranceTicks: number,
): number {
  if (loop === null) return tick;
  const toStart = Math.abs(tick - loop.startTick);
  const toEnd = Math.abs(tick - loop.endTick);
  if (Math.min(toStart, toEnd) > toleranceTicks) return tick;
  return toStart <= toEnd ? loop.startTick : loop.endTick;
}

export function isInsideLoop(tick: number, loop: LoopRegion): boolean {
  return tick >= loop.startTick && tick < loop.endTick;
}

/** `bar.beat` of a tick that may be the very end of the piece. */
export function formatLoopTick(grid: MusicalGrid, tick: number): string {
  const last = grid.bars[grid.bars.length - 1];
  return tick >= last.endTick ? `${last.index + 2}.1` : formatMusicalPosition(grid, tick);
}

/** "5.1 – 9.1": from the first beat heard to the beat that would come next. */
export function formatLoop(grid: MusicalGrid, region: LoopRegion): string {
  return `${formatLoopTick(grid, region.startTick)} – ${formatLoopTick(grid, region.endTick)}`;
}

export function stepSpeed(speed: PlaybackSpeed, direction: -1 | 1): PlaybackSpeed {
  const index = PLAYBACK_SPEEDS.indexOf(speed) + direction;
  return PLAYBACK_SPEEDS[Math.max(0, Math.min(PLAYBACK_SPEEDS.length - 1, index))];
}

export function formatSpeed(speed: number): string {
  return `${Math.round(speed * 100)}%`;
}
