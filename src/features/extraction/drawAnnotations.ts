import type { MidiNote } from "../../domain/midi/midiProject";
import { tickToPixel, type TimelineWindow } from "./timeline";

/**
 * Marks over the notes: what an analysis found, or how a line runs. They describe and
 * never take part in hit testing, selection or playback.
 */
export interface RollAnnotations {
  /** Bands along the top edge, one row per `row`, such as chords and tonal areas. */
  readonly spans: readonly {
    readonly startTick: number;
    readonly endTick: number;
    readonly label: string;
    readonly color: string;
    readonly row: number;
    readonly dashed?: boolean;
  }[];
  /** A frame around each group of notes, such as one occurrence of a figure. */
  readonly frames: readonly {
    readonly startTick: number;
    readonly endTick: number;
    readonly lowestPitch: number;
    readonly highestPitch: number;
    readonly color: string;
    readonly dashed?: boolean;
  }[];
  readonly links: readonly {
    readonly from: MidiNote;
    readonly to: MidiNote;
    readonly color: string;
    readonly arrow?: boolean;
  }[];
  readonly outlines: readonly { readonly notes: readonly MidiNote[]; readonly color: string }[];
}

export interface AnnotationSpace {
  readonly left: number;
  readonly rollWidth: number;
  readonly height: number;
  readonly rowHeight: number;
  readonly window: TimelineWindow;
  readonly lowestPitch: number;
  readonly highestPitch: number;
}

const SPAN_HEIGHT = 14;

export function drawAnnotations(
  context: CanvasRenderingContext2D,
  annotations: RollAnnotations,
  space: AnnotationSpace,
): void {
  const { left, rollWidth, height, rowHeight, window, highestPitch } = space;
  const from = window.startTick;
  const to = window.startTick + window.spanTicks;
  const x = (tick: number) => left + tickToPixel(tick, window, rollWidth);
  const middle = (pitch: number) => (highestPitch - pitch + 0.5) * rowHeight;
  context.save();
  context.font = "10px ui-sans-serif, system-ui, sans-serif";
  context.textBaseline = "middle";

  context.lineWidth = 1.5;
  for (const { from: a, to: b, color, arrow } of annotations.links) {
    if (b.startTick < from || a.endTick > to) continue;
    const y0 = middle(a.pitch);
    const y1 = middle(b.pitch);
    if (Math.max(y0, y1) < 0 || Math.min(y0, y1) > height) continue;
    // From where the first note stops being struck to where the next one is.
    const x0 = x(Math.min(a.endTick, b.startTick));
    const x1 = x(b.startTick);
    context.strokeStyle = color;
    context.beginPath();
    context.moveTo(x0, y0);
    context.lineTo(x1, y1);
    if (arrow) {
      const direction = y1 >= y0 ? 1 : -1;
      context.moveTo(x1 - 3, y1 - 6 * direction);
      context.lineTo(x1, y1);
      context.lineTo(x1 + 3, y1 - 6 * direction);
    }
    context.stroke();
  }

  for (const frame of annotations.frames) {
    if (frame.endTick < from || frame.startTick > to) continue;
    const top = (highestPitch - frame.highestPitch) * rowHeight - 3;
    const bottom = (highestPitch - frame.lowestPitch + 1) * rowHeight + 3;
    if (bottom < 0 || top > height) continue;
    const start = x(frame.startTick) - 3;
    context.strokeStyle = frame.color;
    context.lineWidth = 1.5;
    context.setLineDash(frame.dashed ? [5, 4] : []);
    context.strokeRect(start, top, Math.max(6, x(frame.endTick) + 3 - start), bottom - top);
  }
  context.setLineDash([]);

  context.lineWidth = 2;
  for (const { notes, color } of annotations.outlines) {
    context.strokeStyle = color;
    for (const note of notes) {
      if (note.endTick < from || note.startTick > to) continue;
      const start = x(note.startTick);
      context.strokeRect(
        start - 1,
        (highestPitch - note.pitch) * rowHeight,
        Math.max(2, x(note.endTick) - start) + 2,
        rowHeight,
      );
    }
  }

  for (const span of annotations.spans) {
    if (span.endTick <= from || span.startTick >= to) continue;
    const start = Math.max(left, x(span.startTick));
    const width = Math.min(left + rollWidth, x(span.endTick)) - start;
    if (width < 1) continue;
    const top = 2 + span.row * (SPAN_HEIGHT + 2);
    context.fillStyle = "rgba(2, 6, 23, 0.82)";
    context.fillRect(start, top, width, SPAN_HEIGHT);
    context.strokeStyle = span.color;
    context.lineWidth = 1;
    context.setLineDash(span.dashed ? [4, 3] : []);
    context.strokeRect(start + 0.5, top + 0.5, Math.max(1, width - 1), SPAN_HEIGHT - 1);
    const labelWidth = context.measureText(span.label).width;
    if (labelWidth + 8 <= width) {
      context.fillStyle = "#e2e8f0";
      context.fillText(span.label, start + 4, top + SPAN_HEIGHT / 2 + 0.5);
    }
  }
  context.restore();
}
