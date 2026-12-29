import type { MidiNote } from "../../domain/midi/midiProject";
import type { PianoRollViewport } from "../../domain/midi/viewport";
import {
  clampBrushRadius,
  DEFAULT_BRUSH_RADIUS,
  MAX_BRUSH_RADIUS,
  MIN_BRUSH_RADIUS,
  stepBrushRadius,
} from "../piano-roll/paintBrush";
import {
  createPianoViewGeometry,
  notesInBrushStampForView,
  notesInLassoPathForView,
  type ScreenPoint,
} from "../piano-roll/viewGeometry";
import type { SelectionMode } from "./extractionView";
import {
  DEFAULT_OBJECT_SETTINGS,
  relatedNotes,
  type MusicalObjectId,
  type ObjectContext,
  type ObjectSettings,
} from "./musicalObjects";
import { followLineWithin } from "../piano-roll/followLine";
import { connection } from "./musicalObjects";
import { ROLL_GUTTER } from "./drawExtraction";
import { tickToPixel, type TimelineWindow } from "./timeline";

/** What a drag on the roll covers. View state: never saved, never undoable. */
export type SelectionToolId = "box" | "lasso" | "brush" | "connected" | "line";

export const SELECTION_TOOLS: readonly {
  readonly id: SelectionToolId;
  readonly label: string;
  readonly hint: string;
  readonly key: string;
}[] = [
  { id: "box", label: "Box", hint: "Drag a box; click for one note", key: "M" },
  { id: "lasso", label: "Lasso", hint: "Draw around the notes you want", key: "L" },
  { id: "brush", label: "Brush", hint: "Sweep over the notes you want", key: "B" },
  {
    id: "connected",
    label: "Connected notes",
    hint: "Point at a note to see everything it is connected to; click to take it",
    key: "W",
  },
  {
    id: "line",
    label: "Follow line",
    hint: "Click a note for the whole line through it, or drag along to take a part of it",
    key: "F",
  },
];

/** How what a tool or object finds joins the selection. Modifier keys override it. */
export const COMBINATIONS: readonly {
  readonly id: Exclude<SelectionMode, "toggle">;
  readonly symbol: string;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "replace", symbol: "New", label: "New selection", hint: "Replaces the selection" },
  { id: "add", symbol: "+", label: "Add to selection", hint: "Adds to it (or hold Shift or Ctrl)" },
  {
    id: "remove",
    symbol: "−",
    label: "Remove from selection",
    hint: "Takes notes out of it (or hold Alt)",
  },
  {
    id: "common",
    symbol: "∩",
    label: "Keep common notes",
    hint: "Keeps only the selected notes that are also covered",
  },
];

export type Combination = (typeof COMBINATIONS)[number]["id"];

export interface SelectionToolState {
  readonly tool: SelectionToolId;
  readonly combination: Combination;
  readonly brushRadius: number;
  readonly objects: ObjectSettings;
}

export const DEFAULT_SELECTION_TOOL: SelectionToolState = {
  tool: "box",
  combination: "replace",
  brushRadius: DEFAULT_BRUSH_RADIUS,
  objects: DEFAULT_OBJECT_SETTINGS,
};

export { clampBrushRadius, MAX_BRUSH_RADIUS, MIN_BRUSH_RADIUS };
export const MAX_PITCH_JUMP = 12;

/** One step wider or narrower, in whatever the tool in hand measures. */
export function stepReach(state: SelectionToolState, direction: 1 | -1): SelectionToolState {
  if (state.tool === "brush") {
    return { ...state, brushRadius: stepBrushRadius(state.brushRadius, direction) };
  }
  const maxPitchJump = Math.max(
    1,
    Math.min(MAX_PITCH_JUMP, state.objects.maxPitchJump + direction),
  );
  return { ...state, objects: { ...state.objects, maxPitchJump } };
}

/** The part of the music the roll shows. */
export interface RollView {
  readonly width: number;
  readonly height: number;
  readonly window: TimelineWindow;
  readonly lowestPitch: number;
  readonly highestPitch: number;
}

/** A place on the roll that stays on its note when the view scrolls or zooms. */
export interface MusicalPoint {
  readonly tick: number;
  /** Counted down from the top edge of a pitch's row, so it includes where in the row. */
  readonly pitch: number;
}

export function musicalPoint(view: RollView, { x, y }: ScreenPoint): MusicalPoint {
  const rollWidth = view.width - ROLL_GUTTER;
  const rowHeight = view.height / (view.highestPitch - view.lowestPitch + 1);
  return {
    tick: view.window.startTick + ((x - ROLL_GUTTER) / rollWidth) * view.window.spanTicks,
    pitch: view.highestPitch - y / rowHeight,
  };
}

export function screenPoint(view: RollView, { tick, pitch }: MusicalPoint): ScreenPoint {
  const rowHeight = view.height / (view.highestPitch - view.lowestPitch + 1);
  return {
    x: ROLL_GUTTER + tickToPixel(tick, view.window, view.width - ROLL_GUTTER),
    y: (view.highestPitch - pitch) * rowHeight,
  };
}

/**
 * The shared geometry clips notes to the visible roll. A path may have left it, so the
 * roll is widened to the left until the whole path fits, at the same scale.
 */
function geometryCovering(view: RollView, leftmost: number) {
  const offset = Math.max(0, ROLL_GUTTER - leftmost);
  const ticksPerPixel = view.window.spanTicks / (view.width - ROLL_GUTTER);
  const viewport: PianoRollViewport = {
    width: view.width + offset,
    height: view.height,
    startTick: view.window.startTick - offset * ticksPerPixel,
    endTick: view.window.startTick + view.window.spanTicks,
    lowestPitch: view.lowestPitch,
    highestPitch: view.highestPitch,
  };
  return { offset, geometry: createPianoViewGeometry(null, viewport) };
}

function within(notes: readonly MidiNote[], from: number, to: number): MidiNote[] {
  return notes.filter((note) => note.startTick <= to && note.endTick >= from);
}

export function notesInLasso(
  path: readonly MusicalPoint[],
  notes: readonly MidiNote[],
  view: RollView,
): MidiNote[] {
  if (path.length < 3) return [];
  const points = path.map((point) => screenPoint(view, point));
  const { offset, geometry } = geometryCovering(view, Math.min(...points.map(({ x }) => x)));
  const ticks = path.map(({ tick }) => tick);
  // A note is drawn at least two pixels wide, so it reaches a little past its end.
  const slack = (3 / (view.width - ROLL_GUTTER)) * view.window.spanTicks;
  return notesInLassoPathForView(
    points.map(({ x, y }) => ({ x: x + offset, y })),
    within(notes, Math.min(...ticks) - slack, Math.max(...ticks) + slack),
    geometry,
  );
}

/** Notes a round brush touches on its way from one place to the next. */
export function notesUnderBrush(
  from: MusicalPoint,
  to: MusicalPoint,
  radius: number,
  notes: readonly MidiNote[],
  view: RollView,
): MidiNote[] {
  const a = screenPoint(view, from);
  const b = screenPoint(view, to);
  const { offset, geometry } = geometryCovering(view, Math.min(a.x, b.x) - radius);
  const reach = ((radius + 3) / (view.width - ROLL_GUTTER)) * view.window.spanTicks;
  return notesInBrushStampForView(
    { x: a.x + offset, y: a.y },
    { x: b.x + offset, y: b.y },
    radius,
    within(notes, Math.min(from.tick, to.tick) - reach, Math.max(from.tick, to.tick) + reach),
    geometry,
  );
}

/** The object a tool takes from a single note, if it is that kind of tool. */
export function toolObject(tool: SelectionToolId): MusicalObjectId | null {
  return tool === "connected" ? "connected" : tool === "line" ? "line" : null;
}

/**
 * What the connected and line tools take from a note. Dragging the line tool takes the
 * line only as far as the pointer; the connected notes have no such direction.
 */
export function notesFromTool(
  tool: "connected" | "line",
  anchor: MidiNote,
  context: ObjectContext,
  draggedTo: number | null,
): readonly MidiNote[] {
  if (tool === "line" && draggedTo !== null) {
    return followLineWithin(
      anchor,
      context.notes,
      { startTick: anchor.startTick, endTick: draggedTo },
      connection(context.ppq, context.settings),
    );
  }
  return relatedNotes(tool, [anchor], context).notes;
}
