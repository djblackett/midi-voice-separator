import type { MidiNote } from "../../domain/midi/midiProject";
import { tickToPixel, type TimelineWindow } from "../extraction/timeline";
import { anchorAt, momentAt, warp, type Passage, type Stretch } from "./pinnedStretch";

/** Proposals are teal wherever this workspace shows them. */
const PROPOSED = "#5eead4";
const PROPOSED_EDGE = "#0f766e";
const UNCHANGED = "rgba(148, 163, 184, 0.75)";
const HELD = "#f8fafc";
const OUTLINE = "#020617";

export interface StretchView {
  readonly width: number;
  readonly height: number;
  readonly window: TimelineWindow;
  readonly lowestPitch: number;
  readonly highestPitch: number;
}

/** Where a note is drawn, at its proposed time. */
export function noteBox(view: StretchView, note: MidiNote, stretch: Stretch) {
  const { startTick, endTick } = stretch.times.get(note.id) ?? note;
  const row = view.height / (view.highestPitch - view.lowestPitch + 1);
  const left = tickToPixel(startTick, view.window, view.width);
  return {
    left,
    width: Math.max(2, tickToPixel(endTick, view.window, view.width) - left),
    top: (view.highestPitch - note.pitch) * row + 1,
    height: Math.max(2, row - 2),
  };
}

/** The note under the pointer, and which half of it: the half says which end is meant. */
export function noteUnder(
  view: StretchView,
  notes: readonly MidiNote[],
  stretch: Stretch,
  x: number,
  y: number,
): { readonly note: MidiNote; readonly part: "start" | "end" } | null {
  const row = view.height / (view.highestPitch - view.lowestPitch + 1);
  const pitch = Math.ceil(view.highestPitch - y / row);
  let found: { note: MidiNote; part: "start" | "end"; width: number } | null = null;
  for (const note of notes) {
    if (note.pitch !== pitch) continue;
    const { left, width } = noteBox(view, note, stretch);
    // A short note is given a little more to hit, and wins over a long one under it.
    const slack = width < 8 ? 3 : 0;
    if (x < left - slack || x > left + width + slack || (found && found.width <= width)) continue;
    found = { note, part: x < left + width / 2 ? "start" : "end", width };
  }
  return found;
}

export function drawStretch(
  context: CanvasRenderingContext2D,
  view: StretchView & {
    readonly passage: Passage;
    readonly stretch: Stretch;
    /** The original is being heard: the roll shows it, and the proposal steps back. */
    readonly original: boolean;
    readonly activeSource: number | null;
    readonly activeNoteId: string | null;
    readonly blockedBy: number | null;
    readonly hover: { readonly noteId: string; readonly part: "start" | "end" } | null;
  },
): void {
  const { width, height, window, passage, stretch, original } = view;
  const x = (tick: number) => tickToPixel(tick, window, width);
  context.clearRect(0, 0, width, height);
  context.globalAlpha = original ? 0.25 : 1;

  for (const { source, target, held } of stretch.anchors) {
    const at = Math.round(x(target)) + 0.5;
    context.lineWidth = source === view.activeSource ? 2 : 1;
    context.strokeStyle =
      source === view.blockedBy
        ? "#f87171"
        : held
          ? HELD
          : source === target
            ? "#94a3b8"
            : PROPOSED;
    context.setLineDash([]);
    context.beginPath();
    context.moveTo(at, 0);
    context.lineTo(at, height);
    context.stroke();
    if (source !== target) {
      const from = Math.round(x(source)) + 0.5;
      context.lineWidth = 1;
      context.setLineDash([3, 4]);
      context.beginPath();
      context.moveTo(from, 0);
      context.lineTo(from, height);
      // How far, and which way.
      context.moveTo(from, 5);
      context.lineTo(at, 5);
      context.stroke();
    }
  }
  context.setLineDash([]);

  const end = window.startTick + window.spanTicks;
  for (const note of passage.notes) {
    const time = stretch.times.get(note.id) ?? note;
    if (
      time.endTick < window.startTick ||
      time.startTick > end ||
      note.pitch < view.lowestPitch ||
      note.pitch > view.highestPitch
    ) {
      continue;
    }
    const box = noteBox(view, note, stretch);
    const changes = stretch.times.has(note.id);
    if (original) {
      if (changes) {
        context.strokeStyle = PROPOSED;
        context.lineWidth = 1;
        context.strokeRect(box.left + 0.5, box.top + 0.5, box.width - 1, box.height - 1);
      }
      continue;
    }
    context.fillStyle = changes ? PROPOSED : UNCHANGED;
    context.fillRect(box.left, box.top, box.width, box.height);
    // On low rows and short notes an outline would paint over the note itself.
    if (box.height >= 5 && box.width >= 5) {
      context.strokeStyle = changes ? PROPOSED_EDGE : OUTLINE;
      context.lineWidth = 1;
      context.strokeRect(box.left + 0.5, box.top + 0.5, box.width - 1, box.height - 1);
    }

    const startHeld = anchorAt(stretch, momentAt(passage, note.startTick))?.held ?? false;
    const endHeld = stretch.heldEnds.has(note.id);
    const hover = view.hover?.noteId === note.id ? view.hover.part : null;
    if (startHeld || hover === "start") {
      drawPost(context, box.left, box.top, box.height, 1, startHeld);
    }
    if (endHeld || hover === "end") {
      drawPost(context, box.left + box.width, box.top, box.height, -1, endHeld);
    }
    if (note.id === view.activeNoteId) {
      context.strokeStyle = HELD;
      context.lineWidth = 1;
      context.strokeRect(box.left - 1.5, box.top - 1.5, box.width + 3, box.height + 3);
    }
  }
  context.globalAlpha = 1;
}

/** A post with a foot at each end, like a bracket that grips one end of the note. */
function drawPost(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  height: number,
  inward: 1 | -1,
  held: boolean,
) {
  const alpha = context.globalAlpha;
  context.globalAlpha = held ? alpha : alpha * 0.55;
  const draw = (color: string, grow: number) => {
    context.fillStyle = color;
    const bar = (from: number, at: number, length: number, thick: number) =>
      context.fillRect(
        (inward > 0 ? from : from - length) - grow,
        at - grow,
        length + 2 * grow,
        thick + 2 * grow,
      );
    bar(x - inward * 2, top - 2, 3, height + 4);
    bar(x - inward * 2, top - 2, 7, 2);
    bar(x - inward * 2, top + height, 7, 2);
  };
  draw(OUTLINE, 1);
  draw(HELD, 0);
  context.globalAlpha = alpha;
}

/** The beats as the stretch spaces them, so that where time gives way can be seen. */
export function drawRail(
  context: CanvasRenderingContext2D,
  view: {
    readonly width: number;
    readonly height: number;
    readonly window: TimelineWindow;
    readonly passage: Passage;
    readonly stretch: Stretch;
    readonly beats: readonly number[];
  },
): void {
  const { width, height, window, passage, stretch, beats } = view;
  const { anchors } = stretch;
  const x = (tick: number) => tickToPixel(tick, window, width);
  context.clearRect(0, 0, width, height);
  const left = x(anchors[0].target);
  const right = x(anchors[anchors.length - 1].target);
  context.fillStyle = "#134e4a";
  context.fillRect(left, 0, right - left, height);
  context.fillStyle = "#2dd4bf";
  for (const beat of beats) {
    if (beat <= passage.startTick || beat >= passage.endTick) continue;
    context.fillRect(Math.round(x(warp(anchors, beat))), height - 6, 1, 6);
  }
}
