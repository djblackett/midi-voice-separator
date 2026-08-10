import type { ArpeggioFigure } from "../../domain/midi/arpeggioFigures";
import {
  LOW_CONFIDENCE_THRESHOLD,
  type MidiNote,
  type MidiProject,
} from "../../domain/midi/midiProject";
import type { PitchMarker } from "../../domain/midi/rangeRules";
import type { PianoRollViewport } from "../../domain/midi/viewport";
import { pitchToY, tickToX } from "./coordinates";
import {
  createPianoViewGeometry,
  PIANO_VIEW_GUTTER_WIDTH,
  type ScreenRect,
  type ViewGeometry,
} from "./viewGeometry";
import type { VoiceThreadSegment } from "./voiceThreads";

/** @deprecated Prefer the active view geometry's `gutterWidth`. */
export { PIANO_VIEW_GUTTER_WIDTH as PIANO_ROLL_LABEL_WIDTH } from "./viewGeometry";
const VOICE_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#f472b6",
  "#fb923c",
  "#a3e635",
  "#22d3ee",
  "#818cf8",
  "#e879f9",
  "#2dd4bf",
];
/** Fallback for the changed-note edge cue when the previous voice isn't known (e.g. the note didn't exist on the compared side). */
const DEFAULT_CHANGE_EDGE_COLOR = "#facc15";
const CHANGE_EDGE_WIDTH_PX = 3;
/** The same-voice-overlap underline (spellcheck-style, along the note's bottom edge). */
const CONFLICT_UNDERLINE_COLOR = "#ef4444";
const CONFLICT_UNDERLINE_HEIGHT_PX = 2;
export const TIME_RULER_HEIGHT = 20;
const VOICE_STROKES = [
  "#7dd3fc",
  "#c4b5fd",
  "#86efac",
  "#fde68a",
  "#fda4af",
  "#f9a8d4",
  "#fdba74",
  "#bef264",
  "#67e8f9",
  "#a5b4fc",
  "#f0abfc",
  "#5eead6",
];

/**
 * Maps a voice id to a stable small index, shared by color (here) and
 * playback waveform (`scheduledNotes.ts`) so a voice stays recognizable
 * by ear the same way it's recognizable by eye.
 */
export function voiceColorIndex(voiceId: string): number {
  const voiceNumber = Number.parseInt(voiceId.replace("voice-", ""), 10);
  return Number.isFinite(voiceNumber) && voiceNumber > 0
    ? (voiceNumber - 1) % VOICE_COLORS.length
    : 0;
}

export function getVoiceFillColor(voiceId: string): string {
  return VOICE_COLORS[voiceColorIndex(voiceId)];
}

export function getVoiceStrokeColor(voiceId: string): string {
  return VOICE_STROKES[voiceColorIndex(voiceId)];
}

/**
 * The confidence-heatmap ("X-ray") color scale: red (confidence 0, worth
 * a look) through amber to green (confidence 1, certain/locked). Hue-only
 * interpolation keeps every step equally saturated so nothing on the dark
 * background reads as "dimmed" rather than "uncertain".
 */
export function confidenceHeatColor(confidence: number): string {
  const clamped = Math.max(0, Math.min(1, confidence));
  return `hsl(${Math.round(clamped * 140)}, 85%, 55%)`;
}

export function confidenceHeatStrokeColor(confidence: number): string {
  const clamped = Math.max(0, Math.min(1, confidence));
  return `hsl(${Math.round(clamped * 140)}, 85%, 72%)`;
}

export interface TickWindow {
  startTick: number;
  endTick: number;
}

export interface PitchWindow {
  lowestPitch: number;
  highestPitch: number;
}

export function buildViewport(
  project: MidiProject | null,
  width: number,
  height: number,
  tickWindow?: TickWindow,
  pitchWindow?: PitchWindow,
): PianoRollViewport {
  if (!project || project.notes.length === 0) {
    return {
      width,
      height,
      startTick: tickWindow?.startTick ?? 0,
      endTick: tickWindow?.endTick ?? Math.max(1, project?.durationTicks ?? 1920),
      lowestPitch: pitchWindow?.lowestPitch ?? 48,
      highestPitch: pitchWindow?.highestPitch ?? 72,
    };
  }

  const pitches = project.notes.map((note) => note.pitch);
  const lowestPitch = pitchWindow?.lowestPitch ?? Math.max(0, Math.min(...pitches) - 2);
  const highestPitch = pitchWindow?.highestPitch ?? Math.min(127, Math.max(...pitches) + 2);

  return {
    width,
    height,
    startTick: tickWindow?.startTick ?? 0,
    endTick: tickWindow?.endTick ?? Math.max(1, project.durationTicks),
    lowestPitch,
    highestPitch,
  };
}

/**
 * Computes a project's full pitch span (lowest/highest note pitch, padded
 * by 2 semitones) — the same bounds `buildViewport` falls back to when no
 * `pitchWindow` is given. Exposed so `PianoRoll.tsx` can resolve a
 * `PitchViewportWindow` against the same span `buildViewport` would
 * otherwise compute itself, keeping the two in agreement.
 */
export function computeFullPitchSpan(project: MidiProject | null): PitchWindow {
  if (!project || project.notes.length === 0) {
    return { lowestPitch: 48, highestPitch: 72 };
  }

  const pitches = project.notes.map((note) => note.pitch);
  return {
    lowestPitch: Math.max(0, Math.min(...pitches) - 2),
    highestPitch: Math.min(127, Math.max(...pitches) + 2),
  };
}

export interface MarqueeRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function drawMarquee(context: CanvasRenderingContext2D, marqueeRect: MarqueeRect | null): void {
  if (!marqueeRect) {
    return;
  }

  const left = Math.min(marqueeRect.x0, marqueeRect.x1);
  const top = Math.min(marqueeRect.y0, marqueeRect.y1);
  const width = Math.abs(marqueeRect.x1 - marqueeRect.x0);
  const height = Math.abs(marqueeRect.y1 - marqueeRect.y0);

  context.fillStyle = "rgba(56, 189, 248, 0.15)";
  context.fillRect(left, top, width, height);
  context.strokeStyle = "#38bdf8";
  context.lineWidth = 1;
  context.setLineDash([4, 3]);
  context.strokeRect(left, top, width, height);
  context.setLineDash([]);
}

export interface NoteRenderStyle {
  fillColor: string;
  strokeColor: string;
  isSelected: boolean;
  isDimmed: boolean;
  isLowConfidence: boolean;
  isChanged: boolean;
  /**
   * Whether the changed-note edge cue should actually render. `isChanged`
   * is a plain fact (is this note id in `changedNoteIds`); this is the
   * fact after precedence — selection suppresses it, since the selection
   * stroke already owns the note's border.
   */
  showChangedEdge: boolean;
  /**
   * Whether the low-confidence dashed outline should actually render.
   * Selection and the changed-note edge cue both suppress it — all three
   * (selection stroke, changed edge, confidence dash) would otherwise
   * compete for the same border, so only the highest-precedence one wins.
   */
  showLowConfidenceDash: boolean;
  /** The previous voice's fill color, for the changed-note edge cue. `null` when the note has no known previous voice (e.g. it didn't exist on the compared side) even though `showChangedEdge` is true. */
  changeEdgeColor: string | null;
  /**
   * Whether the same-voice-overlap underline renders. An independent
   * channel (the note's bottom edge), never suppressed by the border
   * cues — a conflict is severe enough to always show.
   */
  showConflictUnderline: boolean;
}

export interface NoteRenderContext {
  selectedNoteIds: ReadonlySet<string>;
  soloVoiceId: string | null;
  paintPreview: ReadonlyMap<string, string>;
  /** Note ids the active diff comparison reports as reassigned (Slice 4's `AssignmentDiff.changedNoteIds`). */
  changedNoteIds: ReadonlySet<string>;
  /** noteId -> voiceId on the diff's compared ("before") side, for the changed-note edge cue's color. */
  previousVoiceId: ReadonlyMap<string, string>;
  /** When true, fill/stroke show `assignmentConfidence` heat instead of voice color. */
  confidenceHeatmap?: boolean;
  /** Note ids involved in a same-voice overlap (`voiceConflicts.ts`). */
  conflictNoteIds?: ReadonlySet<string>;
  /**
   * voiceId -> presentation key (M10). A note's fill/stroke color is derived
   * from its voice's presentation key so a matched B voice renders in its A
   * partner's color. Empty = identity (color straight from the voice id).
   */
  presentationKeyByVoiceId?: ReadonlyMap<string, string>;
}

/**
 * Pure per-note render decision, extracted from the draw loop so the
 * selection/solo/paint-preview/confidence/changed-note logic is
 * unit-testable without a canvas. `drawPianoRoll` just issues the canvas
 * calls this describes.
 *
 * Cue precedence, where cues would otherwise compete for the same visual
 * channel (the note's own border): selection > changed-note edge >
 * low-confidence dash. Paint-preview (the fill/stroke base color) and solo
 * dimming (opacity) are independent channels, never suppressed by this
 * ordering — a note can be paint-previewed and dimmed and show the
 * changed-edge cue all at once.
 */
export function resolveNoteRenderStyle(
  note: MidiNote,
  {
    selectedNoteIds,
    soloVoiceId,
    paintPreview,
    changedNoteIds,
    previousVoiceId,
    confidenceHeatmap = false,
    conflictNoteIds = new Set(),
    presentationKeyByVoiceId = new Map(),
  }: NoteRenderContext,
): NoteRenderStyle {
  const effectiveVoiceId = paintPreview.get(note.id) ?? note.voiceId;
  const colorVoiceKey = presentationKeyByVoiceId.get(effectiveVoiceId) ?? effectiveVoiceId;
  const isSelected = selectedNoteIds.has(note.id);
  const isDimmed = soloVoiceId !== null && effectiveVoiceId !== soloVoiceId;
  const isLowConfidence = note.assignmentConfidence < LOW_CONFIDENCE_THRESHOLD;
  const isChanged = changedNoteIds.has(note.id);

  const showChangedEdge = isChanged && !isSelected;
  const showLowConfidenceDash = isLowConfidence && !isSelected && !showChangedEdge;

  const previousVoice = previousVoiceId.get(note.id);
  const changeEdgeColor =
    showChangedEdge && previousVoice
      ? getVoiceFillColor(presentationKeyByVoiceId.get(previousVoice) ?? previousVoice)
      : null;

  // In heat view a note's color answers "how sure was the assignment?"
  // instead of "which voice?". An in-progress paint stroke still previews
  // in the target voice's color — live stroke feedback beats the heatmap.
  const useHeat = confidenceHeatmap && !paintPreview.has(note.id);

  return {
    fillColor: useHeat
      ? confidenceHeatColor(note.assignmentConfidence)
      : getVoiceFillColor(colorVoiceKey),
    strokeColor: isSelected
      ? "#f8fafc"
      : useHeat
        ? confidenceHeatStrokeColor(note.assignmentConfidence)
        : getVoiceStrokeColor(colorVoiceKey),
    isSelected,
    isDimmed,
    isLowConfidence,
    isChanged,
    showChangedEdge,
    showLowConfidenceDash,
    changeEdgeColor,
    showConflictUnderline: conflictNoteIds.has(note.id),
  };
}

function drawNoteRect(
  context: CanvasRenderingContext2D,
  note: MidiNote,
  rect: ScreenRect,
  renderContext: NoteRenderContext,
): void {
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  const style = resolveNoteRenderStyle(note, renderContext);

  context.globalAlpha = style.isDimmed ? 0.25 : 1;
  context.fillStyle = style.fillColor;
  context.fillRect(rect.left, rect.top, width, height);
  context.strokeStyle = style.strokeColor;
  context.lineWidth = style.isSelected ? 3 : 1;
  if (style.showLowConfidenceDash) {
    context.setLineDash([3, 2]);
  }
  context.strokeRect(rect.left, rect.top, width, height);
  context.setLineDash([]);
  context.lineWidth = 1;

  if (style.showChangedEdge) {
    context.fillStyle = style.changeEdgeColor ?? DEFAULT_CHANGE_EDGE_COLOR;
    context.fillRect(rect.left, rect.top, Math.min(CHANGE_EDGE_WIDTH_PX, width), height);
  }

  if (style.showConflictUnderline) {
    context.fillStyle = CONFLICT_UNDERLINE_COLOR;
    context.fillRect(
      rect.left,
      rect.top + Math.max(0, height - CONFLICT_UNDERLINE_HEIGHT_PX),
      width,
      CONFLICT_UNDERLINE_HEIGHT_PX,
    );
  }

  context.globalAlpha = 1;
}

export function drawPianoRoll(
  context: CanvasRenderingContext2D,
  project: MidiProject | null,
  viewport: PianoRollViewport,
  selectedNoteIds: ReadonlySet<string> = new Set(),
  marqueeRect: MarqueeRect | null = null,
  soloVoiceId: string | null = null,
  paintPreview: ReadonlyMap<string, string> = new Map(),
  pitchMarkers: readonly PitchMarker[] = [],
  playheadTick: number | null = null,
  changedNoteIds: ReadonlySet<string> = new Set(),
  previousVoiceId: ReadonlyMap<string, string> = new Map(),
  onlyChangedNotes: boolean = false,
  confidenceHeatmap: boolean = false,
  conflictNoteIds: ReadonlySet<string> = new Set(),
  timeRangeSelection: TickWindow | null = null,
  presentationKeyByVoiceId: ReadonlyMap<string, string> = new Map(),
  arpeggioFigures: readonly ArpeggioFigure[] = [],
  voiceThreadSegments: readonly VoiceThreadSegment[] = [],
): void {
  context.clearRect(0, 0, viewport.width, viewport.height);
  context.fillStyle = "#111827";
  context.fillRect(0, 0, viewport.width, viewport.height);

  const geometry = createPianoViewGeometry(project, viewport);
  const gutterWidth = geometry.gutterWidth;
  const rollViewport = {
    ...viewport,
    width: Math.max(1, viewport.width - gutterWidth),
  };
  const pitchCount = rollViewport.highestPitch - rollViewport.lowestPitch + 1;
  const rowHeight = viewport.height / Math.max(1, pitchCount);

  for (let pitch = rollViewport.lowestPitch; pitch <= rollViewport.highestPitch; pitch += 1) {
    const y = pitchToY(pitch, rollViewport);
    const pitchClass = pitch % 12;
    const isBlackKey = [1, 3, 6, 8, 10].includes(pitchClass);
    context.fillStyle = isBlackKey ? "#172033" : "#111827";
    context.fillRect(gutterWidth, y, rollViewport.width, rowHeight + 1);

    if (pitchClass === 0) {
      context.strokeStyle = "#334155";
      context.beginPath();
      context.moveTo(gutterWidth, y);
      context.lineTo(viewport.width, y);
      context.stroke();
      context.fillStyle = "#cbd5e1";
      context.font = "12px system-ui";
      context.fillText(`C${Math.floor(pitch / 12) - 1}`, 8, y + 14);
    }
  }

  const beatTicks = Math.max(1, project?.ppq ?? 480);
  // Start at the nearest beat at-or-before the visible window, not
  // unconditionally at tick 0 — once the window can be a zoomed-in
  // sub-range of a long project, looping from the very start every frame
  // would scan far more beats than are ever drawn.
  const firstBeatTick = Math.floor(rollViewport.startTick / beatTicks) * beatTicks;
  for (let tick = firstBeatTick; tick <= rollViewport.endTick; tick += beatTicks) {
    const x = gutterWidth + tickToX(tick, rollViewport);
    context.strokeStyle = tick % (beatTicks * 4) === 0 ? "#475569" : "#263244";
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, viewport.height);
    context.stroke();
  }

  context.fillStyle = "#0f172a";
  context.fillRect(0, 0, gutterWidth, viewport.height);
  context.strokeStyle = "#475569";
  context.beginPath();
  context.moveTo(gutterWidth, 0);
  context.lineTo(gutterWidth, viewport.height);
  context.stroke();

  if (timeRangeSelection) {
    const left = gutterWidth + tickToX(timeRangeSelection.startTick, rollViewport);
    const right = gutterWidth + tickToX(timeRangeSelection.endTick, rollViewport);
    context.fillStyle = "rgba(56, 189, 248, 0.18)";
    context.fillRect(Math.min(left, right), 0, Math.abs(right - left), viewport.height);
  }

  if (!project || project.notes.length === 0) {
    context.fillStyle = "#94a3b8";
    context.font = "14px system-ui";
    context.fillText("No notes loaded", gutterWidth + 24, 40);
    return;
  }

  const sortedNotes = [...project.notes]
    .filter((note) => !onlyChangedNotes || changedNoteIds.has(note.id))
    .sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
  context.save();
  context.beginPath();
  context.rect(gutterWidth, 0, Math.max(0, viewport.width - gutterWidth), viewport.height);
  context.clip();
  drawArpeggioFigures(context, rollViewport, gutterWidth, rowHeight, arpeggioFigures);
  // Under the notes. An earlier version drew them on top, arguing a line
  // that disappears behind every note it touches cannot read as one
  // contour. On a real eight-voice file that was wrong: the threads
  // competed with the notes, and the notes are the data.
  drawVoiceThreads(
    context,
    geometry,
    voiceThreadSegments,
    new Map(sortedNotes.map((note) => [note.id, note])),
    soloVoiceId,
    presentationKeyByVoiceId,
  );
  for (const note of sortedNotes) {
    const rect = geometry.noteRect(note);
    if (!rect) {
      continue;
    }
    drawNoteRect(context, note, rect, {
      selectedNoteIds,
      soloVoiceId,
      paintPreview,
      changedNoteIds,
      previousVoiceId,
      confidenceHeatmap,
      conflictNoteIds,
      presentationKeyByVoiceId,
    });
  }
  context.restore();

  drawPitchMarkers(context, viewport, gutterWidth, pitchMarkers);
  drawPlayhead(context, rollViewport, gutterWidth, viewport.height, playheadTick);
  drawMarquee(context, marqueeRect);
}

export function drawTimeRuler(
  context: CanvasRenderingContext2D,
  viewport: PianoRollViewport,
  ppq: number,
  playheadTick: number | null = null,
  timeRangeSelection: TickWindow | null = null,
  gutterWidth: number = PIANO_VIEW_GUTTER_WIDTH,
  loopRegion: TickWindow | null = null,
): void {
  context.clearRect(0, 0, viewport.width, TIME_RULER_HEIGHT);
  context.fillStyle = "#0f172a";
  context.fillRect(0, 0, viewport.width, TIME_RULER_HEIGHT);

  const rollViewport = {
    ...viewport,
    width: Math.max(1, viewport.width - gutterWidth),
  };

  context.fillStyle = "#111827";
  context.fillRect(gutterWidth, 0, rollViewport.width, TIME_RULER_HEIGHT);

  if (timeRangeSelection) {
    const left = gutterWidth + tickToX(timeRangeSelection.startTick, rollViewport);
    const right = gutterWidth + tickToX(timeRangeSelection.endTick, rollViewport);
    context.fillStyle = "rgba(56, 189, 248, 0.28)";
    context.fillRect(Math.min(left, right), 0, Math.abs(right - left), TIME_RULER_HEIGHT);
  }

  // The loop band sits under the beat grid and uses amber rather than the
  // selection's blue, so a loop and a time-range selection stay tellable apart
  // when both are on screen.
  if (loopRegion) {
    const left = gutterWidth + tickToX(loopRegion.startTick, rollViewport);
    const right = gutterWidth + tickToX(loopRegion.endTick, rollViewport);
    context.fillStyle = "rgba(251, 191, 36, 0.22)";
    context.fillRect(Math.min(left, right), 0, Math.abs(right - left), TIME_RULER_HEIGHT);
    context.strokeStyle = "#fbbf24";
    context.beginPath();
    context.moveTo(left, 0);
    context.lineTo(left, TIME_RULER_HEIGHT);
    context.moveTo(right, 0);
    context.lineTo(right, TIME_RULER_HEIGHT);
    context.stroke();
  }

  const beatTicks = Math.max(1, ppq);
  const firstBeatTick = Math.floor(rollViewport.startTick / beatTicks) * beatTicks;
  context.font = "11px system-ui";
  context.textBaseline = "top";
  for (let tick = firstBeatTick; tick <= rollViewport.endTick; tick += beatTicks) {
    const x = gutterWidth + tickToX(tick, rollViewport);
    const isBar = tick % (beatTicks * 4) === 0;
    context.strokeStyle = isBar ? "#64748b" : "#334155";
    context.beginPath();
    context.moveTo(x, isBar ? 2 : 8);
    context.lineTo(x, TIME_RULER_HEIGHT);
    context.stroke();
    if (isBar) {
      context.fillStyle = "#cbd5e1";
      context.fillText(String(Math.floor(tick / (beatTicks * 4)) + 1), x + 4, 3);
    }
  }

  context.strokeStyle = "#475569";
  context.beginPath();
  context.moveTo(gutterWidth, 0);
  context.lineTo(gutterWidth, TIME_RULER_HEIGHT);
  context.moveTo(0, TIME_RULER_HEIGHT - 0.5);
  context.lineTo(viewport.width, TIME_RULER_HEIGHT - 0.5);
  context.stroke();

  if (
    playheadTick !== null &&
    playheadTick >= rollViewport.startTick &&
    playheadTick <= rollViewport.endTick
  ) {
    const x = gutterWidth + tickToX(playheadTick, rollViewport);
    context.strokeStyle = "#f8fafc";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, TIME_RULER_HEIGHT);
    context.stroke();
    context.lineWidth = 1;
  }
}
export function drawVoiceLanes(
  context: CanvasRenderingContext2D,
  project: MidiProject | null,
  viewport: PianoRollViewport,
  geometry: ViewGeometry,
  selectedNoteIds: ReadonlySet<string> = new Set(),
  marqueeRect: MarqueeRect | null = null,
  soloVoiceId: string | null = null,
  paintPreview: ReadonlyMap<string, string> = new Map(),
  playheadTick: number | null = null,
  changedNoteIds: ReadonlySet<string> = new Set(),
  previousVoiceId: ReadonlyMap<string, string> = new Map(),
  onlyChangedNotes: boolean = false,
  confidenceHeatmap: boolean = false,
  conflictNoteIds: ReadonlySet<string> = new Set(),
  presentationKeyByVoiceId: ReadonlyMap<string, string> = new Map(),
): void {
  if (geometry.kind !== "voice-lanes" || geometry.laneRows === null) {
    throw new Error("drawVoiceLanes requires voice-lane geometry");
  }

  const gutterWidth = geometry.gutterWidth;
  context.clearRect(0, 0, viewport.width, viewport.height);
  context.fillStyle = "#111827";
  context.fillRect(0, 0, viewport.width, viewport.height);

  if (!project || project.notes.length === 0) {
    context.fillStyle = "#94a3b8";
    context.font = "14px system-ui";
    context.fillText("No notes loaded", gutterWidth + 24, 40);
    return;
  }

  const lanes = geometry.laneRows;
  const rollViewport = {
    ...viewport,
    width: Math.max(1, viewport.width - gutterWidth),
  };

  context.fillStyle = "#0f172a";
  context.fillRect(0, 0, gutterWidth, viewport.height);
  context.strokeStyle = "#475569";
  context.beginPath();
  context.moveTo(gutterWidth, 0);
  context.lineTo(gutterWidth, viewport.height);
  context.stroke();

  for (const lane of lanes) {
    const visibleTop = Math.max(0, lane.y);
    const visibleBottom = Math.min(viewport.height, lane.y + lane.height);
    const visibleHeight = visibleBottom - visibleTop;
    context.fillStyle = lane.rowIndex % 2 === 0 ? "#111827" : "#0f172a";
    context.fillRect(gutterWidth, visibleTop, rollViewport.width, visibleHeight);
    if (lane.y >= 0) {
      context.strokeStyle = "#263244";
      context.beginPath();
      context.moveTo(0, lane.y);
      context.lineTo(viewport.width, lane.y);
      context.stroke();
    }
    const labelBaseline = Math.min(visibleBottom - 4, visibleTop + 18);
    if (labelBaseline >= visibleTop + 8) {
      context.fillStyle = "#cbd5e1";
      context.font = "12px system-ui";
      context.fillText(lane.label, 8, labelBaseline);
    }
  }

  const beatTicks = Math.max(1, project.ppq);
  const firstBeatTick = Math.floor(rollViewport.startTick / beatTicks) * beatTicks;
  for (let tick = firstBeatTick; tick <= rollViewport.endTick; tick += beatTicks) {
    const x = gutterWidth + tickToX(tick, rollViewport);
    context.strokeStyle = tick % (beatTicks * 4) === 0 ? "#475569" : "#263244";
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, viewport.height);
    context.stroke();
  }

  const sortedNotes = [...project.notes]
    .filter((note) => !onlyChangedNotes || changedNoteIds.has(note.id))
    .sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
  for (const note of sortedNotes) {
    const rect = geometry.noteRect(note);
    if (!rect) {
      continue;
    }
    drawNoteRect(context, note, rect, {
      selectedNoteIds,
      soloVoiceId,
      paintPreview,
      changedNoteIds,
      previousVoiceId,
      confidenceHeatmap,
      conflictNoteIds,
      presentationKeyByVoiceId,
    });
  }

  drawPlayhead(context, rollViewport, gutterWidth, viewport.height, playheadTick);
  drawMarquee(context, marqueeRect);
}
function drawPlayhead(
  context: CanvasRenderingContext2D,
  rollViewport: PianoRollViewport,
  gutterWidth: number,
  height: number,
  playheadTick: number | null,
): void {
  if (
    playheadTick === null ||
    playheadTick < rollViewport.startTick ||
    playheadTick > rollViewport.endTick
  ) {
    return;
  }

  const x = gutterWidth + tickToX(playheadTick, rollViewport);
  context.globalAlpha = 1;
  context.strokeStyle = "#f8fafc";
  context.lineWidth = 2;
  context.setLineDash([]);
  context.beginPath();
  context.moveTo(x, 0);
  context.lineTo(x, height);
  context.stroke();
  context.lineWidth = 1;
}

/**
 * Each voice's notes joined into a continuous thread, drawn from the right
 * edge of one note to the left edge of the next so the line lives in the
 * gaps rather than across the notes.
 *
 * Overlapping same-voice notes (already flagged separately as conflicts)
 * would otherwise draw a backwards segment, so the destination x is
 * clamped forward and the overlap reads as a vertical jump.
 */
function drawVoiceThreads(
  context: CanvasRenderingContext2D,
  geometry: ViewGeometry,
  segments: readonly VoiceThreadSegment[],
  noteById: ReadonlyMap<string, MidiNote>,
  soloVoiceId: string | null,
  presentationKeyByVoiceId: ReadonlyMap<string, string>,
): void {
  if (segments.length === 0) {
    return;
  }

  context.save();
  context.lineWidth = 1;
  context.lineJoin = "round";
  for (const segment of segments) {
    const from = noteById.get(segment.fromNoteId);
    const to = noteById.get(segment.toNoteId);
    if (!from || !to) {
      continue;
    }
    const fromRect = geometry.noteRect(from);
    const toRect = geometry.noteRect(to);
    if (!fromRect || !toRect) {
      continue;
    }

    context.globalAlpha = soloVoiceId && segment.voiceId !== soloVoiceId ? 0.08 : 0.45;
    context.strokeStyle = getVoiceStrokeColor(
      presentationKeyByVoiceId.get(segment.voiceId) ?? segment.voiceId,
    );
    // A collapsed arpeggio spans the whole figure, so it is dashed to say
    // "this is one gesture, not a move between two notes".
    context.setLineDash(segment.collapsedFigure ? [5, 3] : []);
    context.beginPath();
    context.moveTo(fromRect.right, (fromRect.top + fromRect.bottom) / 2);
    context.lineTo(Math.max(toRect.left, fromRect.right), (toRect.top + toRect.bottom) / 2);
    context.stroke();
  }
  context.setLineDash([]);
  context.restore();
}

/**
 * A translucent slab behind each detected arpeggio figure, spanning its
 * ticks and its pitch range, labelled with the harmony it implies.
 *
 * Drawn *behind* the notes so the individual notes still read normally —
 * the slab adds the grouping without taking away the detail. This is the
 * rendering that lets a figure be seen as one object, which is the whole
 * claim of the feature: without it, a correct arpeggio looks like a pile
 * of large leaps.
 */
function drawArpeggioFigures(
  context: CanvasRenderingContext2D,
  rollViewport: PianoRollViewport,
  gutterWidth: number,
  rowHeight: number,
  figures: readonly ArpeggioFigure[],
): void {
  if (figures.length === 0) {
    return;
  }

  context.save();
  for (const figure of figures) {
    if (figure.endTick < rollViewport.startTick || figure.startTick > rollViewport.endTick) {
      continue;
    }

    const left = gutterWidth + tickToX(figure.startTick, rollViewport);
    const right = gutterWidth + tickToX(figure.endTick, rollViewport);
    const highest = Math.max(...figure.pitches);
    const lowest = Math.min(...figure.pitches);
    const top = pitchToY(highest, rollViewport) - 2;
    const bottom = pitchToY(lowest, rollViewport) + rowHeight + 2;

    context.fillStyle = "rgba(168, 85, 247, 0.14)";
    context.fillRect(left, top, Math.max(1, right - left), Math.max(1, bottom - top));
    context.strokeStyle = "rgba(192, 132, 252, 0.55)";
    context.lineWidth = 1;
    context.strokeRect(left + 0.5, top + 0.5, Math.max(1, right - left) - 1, bottom - top - 1);

    // Only label a slab wide enough to hold the text; a cramped label
    // over a dense passage is worse than no label.
    context.font = "11px system-ui";
    const labelWidth = context.measureText(figure.label).width;
    if (right - left >= labelWidth + 10 && top >= 12) {
      context.fillStyle = "rgba(233, 213, 255, 0.95)";
      context.fillText(figure.label, left + 4, top - 3);
    }
  }
  context.restore();
}

function drawPitchMarkers(
  context: CanvasRenderingContext2D,
  viewport: PianoRollViewport,
  gutterWidth: number,
  pitchMarkers: readonly PitchMarker[],
): void {
  if (pitchMarkers.length === 0) {
    return;
  }

  for (const marker of pitchMarkers) {
    if (marker.pitch < viewport.lowestPitch || marker.pitch > viewport.highestPitch) {
      continue;
    }

    const y = pitchToY(marker.pitch, viewport);
    context.globalAlpha = 1;
    context.strokeStyle = "#f97316";
    context.lineWidth = 1;
    context.setLineDash([6, 4]);
    context.beginPath();
    context.moveTo(gutterWidth, y);
    context.lineTo(viewport.width, y);
    context.stroke();
    context.setLineDash([]);

    context.fillStyle = "#f97316";
    context.beginPath();
    context.moveTo(gutterWidth - 8, y);
    context.lineTo(gutterWidth - 1, y - 5);
    context.lineTo(gutterWidth - 1, y + 5);
    context.closePath();
    context.fill();

    context.fillStyle = "#fed7aa";
    context.font = "11px system-ui";
    context.fillText(`${marker.label}: ${marker.pitch}`, 6, Math.max(12, y - 7));
  }
}
