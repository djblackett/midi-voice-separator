import { formatPitchName, type MidiNote } from "../../domain/midi/midiProject";
import { isOutside, segmentAt, type TonalSegment } from "../../domain/midi/harmonyState";
import type { OutsideNotes } from "../../domain/midi/chromaticReview";
import { isInTonality } from "../../domain/midi/tonality";
import { PIANO_VIEW_GUTTER_WIDTH } from "../piano-roll/viewGeometry";
import { drawAnnotations, type RollAnnotations } from "./drawAnnotations";
import type { RollContents } from "./extractionView";
import { tickToPixel, visibleGridLines, type MusicalGrid, type TimelineWindow } from "./timeline";

export type { RollAnnotations };

export const ROLL_GUTTER = PIANO_VIEW_GUTTER_WIDTH;

const BACKGROUND = "#0b1120";
const BLACK_KEY_ROW = "#0e1628";
const LANE_BACKGROUND = "#0d1526";
const BAR_LINE = "#33415c";
const BEAT_LINE = "#1b2740";
const TEXT = "#94a3b8";
const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);
const FONT = "11px ui-sans-serif, system-ui, sans-serif";

function isVisible(note: MidiNote, window: TimelineWindow): boolean {
  return note.endTick >= window.startTick && note.startTick <= window.startTick + window.spanTicks;
}

function drawGridLines(
  context: CanvasRenderingContext2D,
  grid: MusicalGrid,
  window: TimelineWindow,
  left: number,
  width: number,
  height: number,
): void {
  for (const line of visibleGridLines(grid, window, width)) {
    context.fillStyle = line.kind === "bar" ? BAR_LINE : BEAT_LINE;
    context.fillRect(Math.round(left + tickToPixel(line.tick, window, width)), 0, 1, height);
  }
}

export interface RollDrawing {
  readonly width: number;
  readonly height: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  readonly lowestPitch: number;
  readonly highestPitch: number;
  readonly contents: RollContents;
  readonly selectedNoteIds: ReadonlySet<string>;
  readonly previewNotes: readonly MidiNote[];
  /** Selected notes a pending length split would drop, drawn faded. */
  readonly dimmedNoteIds: ReadonlySet<string>;
  /**
   * Notes that will not sound with the current listening settings (muted,
   * outside the source, excluded from an audition): drawn dimmed, never hidden.
   */
  readonly silentNoteIds?: ReadonlySet<string> | null;
  /** W2: an edit in progress. Its notes are drawn where they will land. */
  readonly editPreview?: EditPreview | null;
  /** The box being dragged: the notes releasing it would pick up or drop. */
  readonly marquee?: MarqueePreview | null;
  /** One track fills the roll: context recedes further, a silent track less. */
  readonly focused?: boolean;
  /** The declared collections, as far as they are to be shown. */
  readonly scale?: ScaleDrawing | null;
  readonly annotations?: RollAnnotations | null;
}

export interface ScaleDrawing {
  readonly segments: readonly TonalSegment[];
  /** Shade the rows of the collection. */
  readonly rows: boolean;
  readonly tonic: boolean;
  /** Notes that get a mark, or `null` for none. Ghosts never get one. */
  readonly outside: OutsideNotes | null;
}

export interface MarqueePreview {
  readonly noteIds: ReadonlySet<string>;
  readonly removes: boolean;
}

export interface EditPreview {
  /** The notes as they will be after the edit. */
  readonly notes: readonly MidiNote[];
  /** The same notes where they are now, drawn faintly behind the preview. */
  readonly hiddenIds: ReadonlySet<string>;
}

const SELECTION_HALO = "#f97316";
/** Silent notes stay visible and clickable, just quieter on screen. */
const SILENT_ALPHA = 0.38;
/** A muted track in focus is still the one being edited, so it stays dominant. */
const FOCUSED_SILENT_ALPHA = 0.68;
const GHOST_ALPHA = 0.27;
const FOCUSED_GHOST_ALPHA = 0.22;
const REMOVAL = "#f87171";
const SELECTION_OUTLINE = "#f8fafc";

/** Within a declared passage these rows take the place of the black-key rows. */
const SCALE_ROW = "#121c31";
const OFF_SCALE_ROW = "#080c17";
/** The tonic's row: a line under it and a little more light, no colour of its own. */
const TONIC_ROW = "#1b2843";
const TONIC_LINE = "#3d5170";
const TONIC_KEY = "#e2e8f0";
const MARK = "#f8fafc";
const MARK_EDGE = "#020617";

function drawScaleRows(
  context: CanvasRenderingContext2D,
  drawing: RollDrawing,
  scale: ScaleDrawing,
  rollWidth: number,
  rowHeight: number,
): void {
  const { window, lowestPitch, highestPitch } = drawing;
  const from = window.startTick;
  const to = window.startTick + window.spanTicks;
  for (const { startTick, endTick, tonality } of scale.segments) {
    if (tonality === null || endTick <= from || startTick >= to) continue;
    const left =
      ROLL_GUTTER + Math.round(tickToPixel(Math.max(from, startTick), window, rollWidth));
    const right = ROLL_GUTTER + Math.round(tickToPixel(Math.min(to, endTick), window, rollWidth));
    for (let pitch = lowestPitch; pitch <= highestPitch; pitch += 1) {
      const top = (highestPitch - pitch) * rowHeight;
      const isTonic = scale.tonic && pitch % 12 === tonality.tonic;
      if (scale.rows) {
        context.fillStyle = isInTonality(tonality, pitch) ? SCALE_ROW : OFF_SCALE_ROW;
        context.fillRect(left, top, right - left, rowHeight);
      }
      if (isTonic) {
        context.fillStyle = TONIC_ROW;
        context.fillRect(left, top, right - left, rowHeight);
        context.fillStyle = TONIC_LINE;
        context.fillRect(left, Math.round(top + rowHeight) - 1, right - left, 1);
      }
    }
  }
}

/** Room the mark takes from a note's name. */
const MARK_ROOM = 9;

/**
 * A small pale diamond at the note's start: solid for a note outside the declared
 * collection, hollow once it is marked as intentional. The note keeps its colour.
 */
function drawOutsideMark(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  noteWidth: number,
  noteHeight: number,
  intentional: boolean,
): void {
  const size = Math.min(3.5, noteHeight / 2 - 0.5, noteWidth / 2);
  if (size < 1.6) {
    // Too small for a shape: a light tip says that there is something to see.
    context.fillStyle = MARK;
    context.globalAlpha *= intentional ? 0.45 : 1;
    context.fillRect(left, top, Math.min(1.5, noteWidth), Math.max(1.5, noteHeight));
    return;
  }
  const x = left + Math.min(noteWidth / 2, size + 2);
  const y = top + noteHeight / 2;
  context.beginPath();
  context.moveTo(x, y - size);
  context.lineTo(x + size, y);
  context.lineTo(x, y + size);
  context.lineTo(x - size, y);
  context.closePath();
  context.lineWidth = 1;
  if (intentional) {
    context.fillStyle = MARK_EDGE;
    context.globalAlpha *= 0.75;
    context.fill();
    context.strokeStyle = MARK;
  } else {
    context.fillStyle = MARK;
    context.fill();
    context.strokeStyle = MARK_EDGE;
  }
  context.stroke();
}

/** Same rectangles as the shared piano geometry, which hit testing uses. */
export function drawRoll(context: CanvasRenderingContext2D, drawing: RollDrawing): void {
  const { width, height, grid, window, lowestPitch, highestPitch, contents } = drawing;
  const rollWidth = Math.max(1, width - ROLL_GUTTER);
  const rowHeight = height / (highestPitch - lowestPitch + 1);

  context.fillStyle = BACKGROUND;
  context.fillRect(0, 0, width, height);
  context.fillStyle = BLACK_KEY_ROW;
  for (let pitch = lowestPitch; pitch <= highestPitch; pitch += 1) {
    if (BLACK_KEYS.has(pitch % 12)) {
      context.fillRect(ROLL_GUTTER, (highestPitch - pitch) * rowHeight, rollWidth, rowHeight);
    }
  }
  const scale = drawing.scale ?? null;
  if (scale && (scale.rows || scale.tonic)) {
    drawScaleRows(context, drawing, scale, rollWidth, rowHeight);
  }
  drawGridLines(context, grid, window, ROLL_GUTTER, rollWidth, height);

  context.save();
  context.beginPath();
  context.rect(ROLL_GUTTER, 0, rollWidth, height);
  context.clip();
  context.font = FONT;
  context.textBaseline = "middle";

  const noteHeight = Math.max(2, rowHeight - 2);
  const marks = scale?.outside ?? null;
  /** Follows the note's own transparency, so a silent note's mark is quiet too. */
  const drawMark = (note: MidiNote) => {
    if (!marks?.outside.has(note.id)) return;
    const left = ROLL_GUTTER + tickToPixel(note.startTick, window, rollWidth);
    const right = ROLL_GUTTER + tickToPixel(note.endTick, window, rollWidth);
    const top = (highestPitch - note.pitch) * rowHeight + 1;
    const alpha = context.globalAlpha;
    const fill = context.fillStyle;
    drawOutsideMark(
      context,
      left,
      top,
      Math.max(2, right - left),
      noteHeight,
      marks.intentional.has(note.id),
    );
    context.globalAlpha = alpha;
    context.fillStyle = fill;
  };
  const drawNote = (note: MidiNote, outline: boolean, label: boolean) => {
    const left = ROLL_GUTTER + tickToPixel(note.startTick, window, rollWidth);
    const right = ROLL_GUTTER + tickToPixel(note.endTick, window, rollWidth);
    const top = (highestPitch - note.pitch) * rowHeight + 1;
    const noteWidth = Math.max(2, right - left);
    context.fillRect(left, top, noteWidth, noteHeight);
    // A darker leading edge keeps repeated and overlapping notes countable.
    if (outline && noteWidth > 5) {
      context.save();
      context.fillStyle = "rgba(2, 6, 23, 0.55)";
      context.fillRect(left, top, 1.5, noteHeight);
      if (label) {
        const marked = marks?.outside.has(note.id) && left > ROLL_GUTTER - MARK_ROOM;
        context.fillText(
          formatPitchName(note.pitch),
          Math.max(left, ROLL_GUTTER) + 4 + (marked ? MARK_ROOM : 0),
          top + noteHeight / 2,
        );
      }
      context.restore();
    }
  };

  // A translucent note over a ghost at the same pitch and time would take on the
  // ghost's colour, so its place is cleared first and the editable note wins.
  const clearGhosts = (note: MidiNote) => {
    if (contents.ghosts.length === 0) return;
    const fill = context.fillStyle;
    const alpha = context.globalAlpha;
    context.fillStyle = BACKGROUND;
    context.globalAlpha = 1;
    drawNote(note, false, false);
    context.fillStyle = fill;
    context.globalAlpha = alpha;
  };

  context.globalAlpha = drawing.focused ? FOCUSED_GHOST_ALPHA : GHOST_ALPHA;
  for (const layer of contents.ghosts) {
    context.fillStyle = layer.color;
    for (const note of layer.notes) {
      if (isVisible(note, window) && note.pitch >= lowestPitch && note.pitch <= highestPitch) {
        drawNote(note, false, false);
      }
    }
  }

  context.globalAlpha = 1;
  const pixelsPerTick = rollWidth / window.spanTicks;
  const canLabel = noteHeight >= 11;
  const selected: { note: MidiNote; color: string }[] = [];
  const editing = drawing.editPreview?.hiddenIds;
  const silentAlpha = drawing.focused ? FOCUSED_SILENT_ALPHA : SILENT_ALPHA;
  const pending = drawing.marquee;
  const picking: MidiNote[] = [];
  for (const layer of contents.layers) {
    context.fillStyle = layer.color;
    for (const note of layer.notes) {
      if (!isVisible(note, window) || note.pitch < lowestPitch || note.pitch > highestPitch) {
        continue;
      }
      if (pending && !pending.removes && pending.noteIds.has(note.id)) picking.push(note);
      if (editing?.has(note.id)) {
        // The original place of a note being edited, faint behind its preview.
        context.globalAlpha = 0.25;
        drawNote(note, false, false);
        context.globalAlpha = 1;
      } else if (drawing.selectedNoteIds.has(note.id)) {
        selected.push({ note, color: layer.color });
      } else if (drawing.silentNoteIds?.has(note.id)) {
        clearGhosts(note);
        context.globalAlpha = silentAlpha;
        drawNote(note, true, false);
        drawMark(note);
        context.globalAlpha = 1;
      } else {
        drawNote(note, true, canLabel && note.durationTicks * pixelsPerTick > 30);
        drawMark(note);
      }
    }
  }
  // Selected notes last, so one can never hide under an unselected unison.
  // They keep their track's colour, so selecting never hides which part a
  // note is in; a halo and a light outline mark the selection.
  for (const { note, color } of selected) {
    const left = ROLL_GUTTER + tickToPixel(note.startTick, window, rollWidth);
    const noteWidth = Math.max(2, note.durationTicks * pixelsPerTick);
    const top = (highestPitch - note.pitch) * rowHeight + 1;
    clearGhosts(note);
    if (pending?.removes && pending.noteIds.has(note.id)) {
      // About to leave the selection: struck out instead of marked selected.
      context.globalAlpha = 0.5;
      context.fillStyle = color;
      drawNote(note, true, false);
      context.globalAlpha = 1;
      context.fillStyle = REMOVAL;
      context.fillRect(left - 2, top + noteHeight / 2 - 1, noteWidth + 4, 2);
      context.strokeStyle = REMOVAL;
      context.lineWidth = 1;
      context.strokeRect(left - 0.5, top - 0.5, noteWidth + 1, noteHeight + 1);
      continue;
    }
    context.globalAlpha =
      drawing.dimmedNoteIds.has(note.id) || drawing.silentNoteIds?.has(note.id) ? 0.3 : 1;
    context.fillStyle = SELECTION_HALO;
    context.fillRect(left - 2, top - 2, noteWidth + 4, noteHeight + 4);
    context.fillStyle = color;
    drawNote(note, true, canLabel && noteWidth > 30);
    context.strokeStyle = SELECTION_OUTLINE;
    context.lineWidth = 1.5;
    context.strokeRect(
      left + 0.75,
      top + 0.75,
      Math.max(0.5, noteWidth - 1.5),
      Math.max(0.5, noteHeight - 1.5),
    );
    drawMark(note);
  }
  context.globalAlpha = 1;
  if (picking.length > 0) {
    context.strokeStyle = SELECTION_OUTLINE;
    context.lineWidth = 2;
    for (const note of picking) {
      const left = ROLL_GUTTER + tickToPixel(note.startTick, window, rollWidth);
      const top = (highestPitch - note.pitch) * rowHeight + 1;
      const noteWidth = Math.max(2, note.durationTicks * pixelsPerTick);
      context.strokeRect(left - 1, top - 1, noteWidth + 2, noteHeight + 2);
    }
  }
  if (drawing.editPreview) {
    for (const note of drawing.editPreview.notes) {
      if (!isVisible(note, window)) continue;
      const left = ROLL_GUTTER + tickToPixel(note.startTick, window, rollWidth);
      const noteWidth = Math.max(2, (note.endTick - note.startTick) * pixelsPerTick);
      const top = (highestPitch - note.pitch) * rowHeight + 1;
      context.fillStyle = "rgba(248, 250, 252, 0.85)";
      context.fillRect(left, top, noteWidth, noteHeight);
      context.strokeStyle = SELECTION_HALO;
      context.lineWidth = 2;
      context.strokeRect(left - 1, top - 1, noteWidth + 2, noteHeight + 2);
      // Where the note would land decides, before it is released there.
      if (marks && note.channel !== 9 && isOutside(scale!.segments, note)) {
        drawOutsideMark(context, left, top, noteWidth, noteHeight, false);
      }
    }
  }
  if (drawing.annotations) {
    const space = { left: ROLL_GUTTER, rollWidth, height, rowHeight, window };
    drawAnnotations(context, drawing.annotations, { ...space, lowestPitch, highestPitch });
  }
  // Proposals are a separate visual layer and never participate in hit testing.
  for (const note of drawing.previewNotes) {
    if (!isVisible(note, window)) continue;
    const left = ROLL_GUTTER + tickToPixel(note.startTick, window, rollWidth);
    const top = (highestPitch - note.pitch) * rowHeight + 1;
    const noteWidth = Math.max(2, note.durationTicks * pixelsPerTick);
    context.fillStyle = "#2dd4bf";
    drawNote(note, true, canLabel && noteWidth > 30);
    context.strokeStyle = "#f0fdfa";
    context.lineWidth = 1;
    context.strokeRect(left - 1, top - 1, noteWidth + 2, noteHeight + 2);
  }
  context.restore();

  context.fillStyle = "#111a2e";
  context.fillRect(0, 0, ROLL_GUTTER, height);
  context.font = FONT;
  context.textBaseline = "middle";
  context.textAlign = "right";
  const labelEverySemitone = rowHeight >= 12;
  for (let pitch = lowestPitch; pitch <= highestPitch; pitch += 1) {
    const top = (highestPitch - pitch) * rowHeight;
    const blackKey = BLACK_KEYS.has(pitch % 12);
    context.fillStyle = blackKey ? "#172235" : "#3b4b61";
    context.fillRect(0, top, ROLL_GUTTER, rowHeight - 0.5);
    if (blackKey) {
      context.fillStyle = "#0b1120";
      context.fillRect(0, top, ROLL_GUTTER * 0.45, rowHeight - 0.5);
    }
    if (pitch % 12 === 0) {
      context.fillStyle = BAR_LINE;
      context.fillRect(0, Math.round(top + rowHeight), ROLL_GUTTER, 1);
    }
  }
  // The keys show the tonic of the first bar in view; the rows show each passage's own.
  const tonic = scale?.tonic ? segmentAt(scale.segments, window.startTick).tonality?.tonic : null;
  if (tonic !== null && tonic !== undefined) {
    context.fillStyle = TONIC_KEY;
    for (let pitch = lowestPitch; pitch <= highestPitch; pitch += 1) {
      if (pitch % 12 !== tonic) continue;
      const top = (highestPitch - pitch) * rowHeight;
      context.fillRect(ROLL_GUTTER - 4, top + 0.5, 3, Math.max(1.5, rowHeight - 1.5));
    }
  }
  // Paint labels after every key background so octave names remain readable
  // even when one semitone is only a few pixels high.
  for (let pitch = lowestPitch; pitch <= highestPitch; pitch += 1) {
    if (pitch % 12 !== 0 && !labelEverySemitone) continue;
    const y = Math.max(6, Math.min(height - 6, (highestPitch - pitch + 0.5) * rowHeight));
    context.fillStyle = pitch % 12 === 0 ? "#e2e8f0" : TEXT;
    context.fillText(formatPitchName(pitch), ROLL_GUTTER - 8, y);
  }
  context.textAlign = "left";
  context.fillStyle = BAR_LINE;
  context.fillRect(ROLL_GUTTER - 1, 0, 1, height);
}

/** Previews use the part's own register, so a narrow bass line still has a shape. */
function previewPitchRange(notes: readonly MidiNote[]): { low: number; high: number } {
  let low = 127;
  let high = 0;
  for (const note of notes) {
    low = Math.min(low, note.pitch);
    high = Math.max(high, note.pitch);
  }
  const padding = Math.max(1, Math.ceil((24 - (high - low)) / 2));
  return { low: low - padding, high: high + padding };
}

export function drawLane(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  grid: MusicalGrid,
  window: TimelineWindow,
  notes: readonly MidiNote[],
  color: string,
): void {
  context.fillStyle = LANE_BACKGROUND;
  context.fillRect(0, 0, width, height);
  drawGridLines(context, grid, window, 0, width, height);
  if (notes.length === 0) {
    return;
  }
  const { low, high } = previewPitchRange(notes);
  const inset = 3;
  const rowHeight = (height - inset * 2) / (high - low + 1);
  const noteHeight = Math.max(2, rowHeight);
  context.fillStyle = color;
  for (const note of notes) {
    if (isVisible(note, window)) {
      const left = tickToPixel(note.startTick, window, width);
      const right = tickToPixel(note.endTick, window, width);
      context.fillRect(
        left,
        inset + (high - note.pitch) * rowHeight,
        Math.max(1, right - left - 0.5),
        noteHeight,
      );
    }
  }
}

/**
 * `laneHeight` is the strip along the top that belongs to the loop. A ruler without
 * room for tempo and meter marks leaves them to the one that has it.
 */
export function drawRuler(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  grid: MusicalGrid,
  window: TimelineWindow,
  laneHeight: number,
  showMarks: boolean,
): void {
  context.fillStyle = "#111a2e";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#0b1220";
  context.fillRect(0, 0, width, laneHeight);
  context.fillStyle = BEAT_LINE;
  context.fillRect(0, laneHeight, width, 1);
  context.font = FONT;
  context.textBaseline = "middle";
  const labelAt = laneHeight + (height - laneHeight) / 2 + 1;
  for (const line of visibleGridLines(grid, window, width)) {
    const x = Math.round(tickToPixel(line.tick, window, width));
    const tall = line.kind === "bar" && line.label !== null;
    context.fillStyle = line.kind === "bar" ? "#64748b" : BAR_LINE;
    context.fillRect(x, tall ? laneHeight : height - 5, 1, tall ? height - laneHeight : 5);
    if (line.label !== null) {
      context.fillStyle = line.kind === "bar" ? "#cbd5e1" : "#64748b";
      context.fillText(line.label, x + 4, labelAt);
    }
  }
  if (!showMarks) return;

  // Meter and tempo changes sit above the bar numbers, at their exact ticks.
  let clearFrom = 0;
  const visible = grid.marks.filter(
    (mark) => mark.tick >= window.startTick && mark.tick <= window.startTick + window.spanTicks,
  );
  for (let index = 0; index < visible.length; index += 1) {
    const { tick } = visible[index];
    let label = visible[index].label;
    while (visible[index + 1]?.tick === tick) {
      index += 1;
      label += `  ${visible[index].label}`;
    }
    const x = tickToPixel(tick, window, width);
    if (x < clearFrom) {
      continue;
    }
    context.fillStyle = "#fbbf24";
    context.fillText(label, x + 4, laneHeight / 2 + 1);
    clearFrom = x + context.measureText(label).width + 10;
  }
}

/**
 * Behind the harmony lane's labels: bar lines, and a mark for every chord change, so
 * that chords too narrow to name can still be seen.
 */
export function drawHarmonyLane(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  tonalHeight: number,
  grid: MusicalGrid,
  window: TimelineWindow,
  chords: readonly { readonly startTick: number; readonly endTick: number }[],
): void {
  context.fillStyle = LANE_BACKGROUND;
  context.fillRect(0, 0, width, height);
  for (const line of visibleGridLines(grid, window, width)) {
    if (line.kind !== "bar") continue;
    context.fillStyle = BEAT_LINE;
    context.fillRect(Math.round(tickToPixel(line.tick, window, width)), 0, 1, height);
  }
  context.fillStyle = "#475569";
  const end = window.startTick + window.spanTicks;
  let drawnAt = -1;
  for (const { startTick, endTick } of chords) {
    if (endTick <= window.startTick || startTick >= end) continue;
    const x = Math.round(tickToPixel(startTick, window, width));
    if (x === drawnAt || x < 0) continue;
    drawnAt = x;
    context.fillRect(x, tonalHeight + 6, 1, height - tonalHeight - 12);
  }
  context.fillStyle = BAR_LINE;
  context.fillRect(0, height - 1, width, 1);
}

/** Static whole-piece image. The viewport indicator is drawn independently. */
export function drawOverview(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  grid: MusicalGrid,
  layers: readonly { readonly color: string; readonly notes: readonly MidiNote[] }[],
  lowestPitch: number,
  highestPitch: number,
): void {
  const whole = { startTick: 0, spanTicks: grid.endTick };
  const rowHeight = (height - 4) / (highestPitch - lowestPitch + 1);
  context.fillStyle = "#070c18";
  context.fillRect(0, 0, width, height);
  for (const layer of layers) {
    context.fillStyle = layer.color;
    for (const note of layer.notes) {
      context.fillRect(
        tickToPixel(note.startTick, whole, width),
        2 + (highestPitch - note.pitch) * rowHeight,
        Math.max(0.75, (note.durationTicks / grid.endTick) * width),
        Math.max(1, rowHeight),
      );
    }
  }
}
