import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import { ownerOf, type NoteOwnership } from "../../domain/midi/noteOwnership";
import { hasCrossedMarqueeThreshold } from "../piano-roll/selection";
import { repairHitKindAtPoint } from "../piano-roll/noteRepairGeometry";
import { planDraw, planMove, planResize, snapDeltaTicks, type SnapSettings } from "./noteEditing";
import { selectCluster } from "../piano-roll/smartSelect";
import {
  createPianoViewGeometry,
  hitTestNoteAtPoint,
  hitTestNotesInRect,
} from "../piano-roll/viewGeometry";
import {
  drawRoll,
  ROLL_GUTTER,
  type EditPreview,
  type MarqueePreview,
  type RollAnnotations,
  type ScaleDrawing,
} from "./drawExtraction";
import {
  marqueeEffect,
  selectionModes,
  type RollContents,
  type SelectionGesture,
  type SelectionMode,
} from "./extractionView";
import { toleranceTicks, type ObjectContext } from "./musicalObjects";
import {
  musicalPoint,
  notesFromTool,
  notesInLasso,
  notesUnderBrush,
  screenPoint,
  type MusicalPoint,
  type RollView,
  type SelectionToolState,
} from "./selectionTool";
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
  readonly ownership: NoteOwnership;
  /** Gestures extract immediately instead of selecting. */
  readonly rapid: boolean;
  readonly onGesture: (gesture: SelectionGesture) => void;
  readonly onWheel: (event: WheelEvent, gutter: number) => void;
  readonly onPanTime: (pixels: number) => void;
  /** `ghost` is true for a context note, which is described but never picked. */
  readonly onHover: (note: MidiNote | null, ghost: boolean) => void;
  /** A click landed on a context note. The click itself already acted as empty space. */
  readonly onGhostClick: (note: MidiNote) => void;
  /** A piano key was clicked with Ctrl; `add` with Shift as well. */
  readonly onPitchKey: (pitch: number, add: boolean) => void;
  readonly onPitchKeyHover: (pitch: number) => void;
  readonly onGestureActive: (active: boolean) => void;
  readonly silentNoteIds: ReadonlySet<string> | null;
  /** W2: dragging edits note content instead of selecting. */
  readonly editTool: boolean;
  readonly snap: SnapSettings;
  readonly onEdit: (edit: RollEdit) => void;
  /** One track fills the roll; everything else is read-only context. */
  readonly focused: boolean;
  readonly scale: ScaleDrawing | null;
  readonly selectionTool: SelectionToolState;
  /** What the connected and line tools search, with their settings. */
  readonly objectContext: ObjectContext;
  /** A change to the selection being considered elsewhere, such as a menu item. */
  readonly pendingChange: MarqueePreview | null;
  /** The right button, or its equivalent, on a note or on empty space. */
  readonly onContextMenu: (request: RollContextRequest) => void;
  /** Analysis results and other marks over the notes. */
  readonly annotations: RollAnnotations | null;
  /** Notes a tool over the roll is reshaping: drawn faint, as where they came from. */
  readonly reshaping: ReadonlySet<string> | null;
}

export interface RollContextRequest {
  readonly clientX: number;
  readonly clientY: number;
  readonly noteId: string | null;
}

/** A finished edit gesture, already snapped and limited exactly as previewed. */
export type RollEdit =
  | {
      readonly kind: "move";
      readonly noteIds: readonly string[];
      readonly deltaTicks: number;
      readonly deltaPitch: number;
      readonly limited: boolean;
    }
  | {
      readonly kind: "resize";
      readonly noteIds: readonly string[];
      readonly deltaTicks: number;
      readonly limited: boolean;
    }
  | {
      readonly kind: "draw";
      readonly pitch: number;
      readonly startTick: number;
      readonly endTick: number;
    };

/** What a pointer-down in the edit tool started. */
interface EditDrag {
  readonly kind: "move" | "resize" | "draw";
  readonly notes: readonly MidiNote[];
  /** The note under the pointer: its start (move) or end (resize) snaps. */
  readonly anchorTick: number;
  readonly pitch: number;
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
  readonly edit: EditDrag | null;
  readonly covers: Coverage;
}

/** How a selection drag decides which notes it covers. Read once, when it starts. */
type Coverage =
  | { readonly tool: "box" }
  | { readonly tool: "lasso"; readonly path: MusicalPoint[] }
  | { readonly tool: "brush"; at: MusicalPoint; readonly reached: Map<string, MidiNote> }
  | { readonly tool: "connected" | "line"; readonly anchor: MidiNote };

/** Lasso corners closer than this add nothing but work. */
const LASSO_STEP_PX = 4;

export const ExtractionRoll = memo(function ExtractionRoll(props: ExtractionRollProps) {
  const { width, height, grid, window: view, lowestPitch, highestPitch } = props;
  const { contents, selectedNoteIds, previewNotes, dimmedNoteIds } = props;
  const latest = useRef(props);
  latest.current = props;
  const drag = useRef<Drag | null>(null);
  const lastClick = useRef({ time: -Infinity, x: 0, y: 0 });
  const marqueeRef = useRef<HTMLDivElement>(null);
  const loopRef = useRef<SVGPolygonElement>(null);
  const brushRef = useRef<SVGCircleElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  /** The note whose connected notes or line are shown before any click. */
  const hoverPreview = useRef<string | null>(null);
  const [editPreview, setEditPreview] = useState<EditPreview | null>(null);
  const [marqueePreview, setMarqueePreview] = useState<
    (MarqueePreview & { readonly sign: string }) | null
  >(null);
  const previewFrame = useRef<number | null>(null);
  const { reshaping } = props;
  const edited = useMemo<EditPreview | null>(
    () => editPreview ?? (reshaping ? { notes: [], hiddenIds: reshaping } : null),
    [editPreview, reshaping],
  );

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
        silentNoteIds: props.silentNoteIds,
        editPreview: edited,
        marquee: marqueePreview ?? props.pendingChange,
        annotations: props.annotations,
        focused: props.focused,
        scale: props.scale,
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
      props.silentNoteIds,
      props.focused,
      props.scale,
      edited,
      marqueePreview,
      props.pendingChange,
      props.annotations,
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

  function noteAt(
    x: number,
    y: number,
    notes: readonly MidiNote[] = latest.current.contents.selectable,
  ): MidiNote | null {
    const current = latest.current;
    const rollWidth = current.width - ROLL_GUTTER;
    const tick = pixelToTick(x - ROLL_GUTTER, current.window, rollWidth);
    // The shared hit test sorts its input, so hand it only what is near.
    const slack = (3 / rollWidth) * current.window.spanTicks;
    const near = notes.filter(
      (note) => note.startTick <= tick + slack && note.endTick >= tick - slack,
    );
    return hitTestNoteAtPoint({ x, y }, near, geometry());
  }

  /** The context note under the pointer, to name it. It is never part of a gesture. */
  function ghostAt(x: number, y: number): MidiNote | null {
    const { ghosts } = latest.current.contents;
    // Later layers are painted over earlier ones.
    for (let index = ghosts.length - 1; index >= 0; index -= 1) {
      const note = noteAt(x, y, ghosts[index].notes);
      if (note) return note;
    }
    return null;
  }

  function hover(x: number, y: number) {
    const note = noteAt(x, y);
    const ghost = note === null && x >= ROLL_GUTTER ? ghostAt(x, y) : null;
    props.onHover(note ?? ghost, ghost !== null);
    return note;
  }

  function rollView(): RollView {
    const { width, height, window, lowestPitch, highestPitch } = latest.current;
    return { width, height, window, lowestPitch, highestPitch };
  }

  /** The notes the drag has covered so far, whatever the tool. */
  function coveredNotes(state: Drag): readonly MidiNote[] {
    const { covers } = state;
    const current = latest.current;
    switch (covers.tool) {
      case "box":
        return state.isMarquee ? marqueeNotes(state) : [];
      case "lasso":
        return notesInLasso(covers.path, current.contents.selectable, rollView());
      case "brush":
        return [...covers.reached.values()];
      default:
        return notesFromTool(
          covers.tool,
          covers.anchor,
          current.objectContext,
          state.isMarquee ? tickAt(state.x) : null,
        );
    }
  }

  /** Takes the pointer's place into the path of a lasso or brush. */
  function extendPath(state: Drag) {
    const { covers } = state;
    const view = rollView();
    const x = Math.max(ROLL_GUTTER, Math.min(view.width, state.x));
    const y = Math.max(0, Math.min(view.height, state.y));
    const point = musicalPoint(view, { x, y });
    if (covers.tool === "lasso") {
      const last = screenPoint(view, covers.path[covers.path.length - 1]);
      if (Math.hypot(last.x - x, last.y - y) >= LASSO_STEP_PX) covers.path.push(point);
    } else if (covers.tool === "brush") {
      const { brushRadius } = latest.current.selectionTool;
      const { selectable } = latest.current.contents;
      for (const note of notesUnderBrush(covers.at, point, brushRadius, selectable, view)) {
        covers.reached.set(note.id, note);
      }
      covers.at = point;
    }
  }

  function showPreview(covered: readonly MidiNote[], chosen: SelectionMode) {
    const current = latest.current;
    // Rapid extraction has no selection: a gesture takes what it covers.
    const mode = current.rapid && chosen !== "remove" ? "replace" : chosen;
    const next = {
      ...marqueeEffect(
        current.selectedNoteIds,
        // It also takes only unassigned notes, whatever else is shown.
        (current.rapid
          ? covered.filter((note) => ownerOf(current.ownership, note.id) === null)
          : covered
        ).map((note) => note.id),
        mode,
      ),
      sign: mode === "remove" || mode === "common" ? "−" : mode === "add" ? "+" : "",
    };
    setMarqueePreview((previous) =>
      previous !== null &&
      previous.removes === next.removes &&
      previous.noteIds.size === next.noteIds.size &&
      [...next.noteIds].every((id) => previous.noteIds.has(id))
        ? previous
        : next,
    );
  }

  /** What a click would take, shown while the pointer rests on a note. */
  function previewUnderPointer(note: MidiNote | null, event: React.PointerEvent) {
    const { tool, combination } = props.selectionTool;
    const smart = (tool === "connected" || tool === "line") && !props.editTool;
    const id = smart ? (note?.id ?? null) : null;
    placeCount(event.nativeEvent.offsetX, event.nativeEvent.offsetY);
    const mode = selectionModes(event, props.rapid ? "replace" : combination).marquee;
    const key = id === null ? null : `${id}|${mode}`;
    if (key === hoverPreview.current) return;
    hoverPreview.current = key;
    if (id === null || note === null) setMarqueePreview(null);
    else {
      showPreview(
        notesFromTool(tool as "connected" | "line", note, props.objectContext, null),
        mode,
      );
    }
  }

  function forgetHoverPreview() {
    if (hoverPreview.current === null) return;
    hoverPreview.current = null;
    if (!drag.current) setMarqueePreview(null);
  }

  function placeCount(x: number, y: number) {
    const element = countRef.current;
    if (!element) return;
    const { width } = latest.current;
    element.style.left = `${Math.min(width - 56, x + 14)}px`;
    element.style.top = `${Math.max(0, y - 26)}px`;
  }

  /** The brush's ring, wherever the pointer is; hidden for every other tool. */
  function placeBrush(point: { x: number; y: number } | null) {
    const ring = brushRef.current;
    if (!ring) return;
    const { tool, brushRadius } = latest.current.selectionTool;
    const shown = point !== null && tool === "brush" && !(latest.current.editTool && !drag.current);
    ring.style.display = shown && point!.x >= ROLL_GUTTER ? "" : "none";
    if (!shown) return;
    ring.setAttribute("cx", String(point!.x));
    ring.setAttribute("cy", String(point!.y));
    ring.setAttribute("r", String(brushRadius));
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

  /**
   * Shows what releasing the box would change, at most once per frame. It lives
   * in this component alone, so dragging never touches the real selection,
   * history or playback, and abandoning the drag has nothing to undo.
   */
  function schedulePreview() {
    if (previewFrame.current !== null) return;
    previewFrame.current = requestAnimationFrame(() => {
      previewFrame.current = null;
      const state = drag.current;
      if (!state || state.edit || !isCovering(state)) return;
      showPreview(coveredNotes(state), state.marqueeMode);
    });
  }

  /** The box and the lasso need a drag; the others cover something from the press on. */
  function isCovering(state: Drag): boolean {
    return state.isMarquee || (state.covers.tool !== "box" && state.covers.tool !== "lasso");
  }

  function paintMarquee() {
    const element = marqueeRef.current;
    const state = drag.current;
    if (!element) {
      return;
    }
    const covers = state && !state.edit ? state.covers : null;
    const loop = covers?.tool === "lasso" && state?.isMarquee ? covers.path : null;
    if (loopRef.current) {
      loopRef.current.style.display = loop ? "" : "none";
      if (loop) {
        const view = rollView();
        loopRef.current.setAttribute(
          "points",
          loop
            .map((point) => screenPoint(view, point))
            .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
            .join(" "),
        );
        loopRef.current.dataset.mode = state!.marqueeMode;
      }
    }
    if (state && covers && isCovering(state)) placeCount(state.x, state.y);
    if (state && covers && covers.tool !== "box" && isCovering(state)) {
      placeBrush(state);
      schedulePreview();
    }
    if (!state?.isMarquee || covers?.tool !== "box") {
      element.hidden = true;
      return;
    }
    const rect = marqueeRect(state);
    schedulePreview();
    element.hidden = false;
    element.dataset.mode = state.marqueeMode;
    element.style.left = `${Math.min(rect.x0, rect.x1)}px`;
    element.style.top = `${Math.min(rect.y0, rect.y1)}px`;
    element.style.width = `${Math.abs(rect.x1 - rect.x0)}px`;
    element.style.height = `${Math.abs(rect.y1 - rect.y0)}px`;
  }

  function endDrag(): Drag | null {
    const state = drag.current;
    if (state) {
      drag.current = null;
      if (state.edit) setEditPreview(null);
      if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
      previewFrame.current = null;
      hoverPreview.current = null;
      setMarqueePreview(null);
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
  useEffect(() => {
    // The music moved under a resting pointer, which a brush or lasso follows.
    if (drag.current?.isMarquee && !drag.current.edit) extendPath(drag.current);
    paintMarquee();
  }, [view, lowestPitch, highestPitch, width, height]);

  // A preview made with other settings, tools or notes must not outlive them.
  const { selectionTool, objectContext } = props;
  useEffect(() => {
    forgetHoverPreview();
    placeBrush(null);
  }, [selectionTool, objectContext, props.editTool]);

  // Panning beyond the canvas edge extends a single musical marquee. Keep the
  // origin in ticks, and stop immediately on release, cancel or unmount.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const state = drag.current;
      // Edit drags do not pan: the preview follows the pointer, not the view.
      if (!state?.isMarquee || state.edit || performance.now() - state.lastMoveAt < 180) return;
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

  useEffect(
    () => () => {
      if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
    },
    [],
  );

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

  function tickAt(x: number): number {
    const current = latest.current;
    return pixelToTick(x - ROLL_GUTTER, current.window, current.width - ROLL_GUTTER);
  }

  function pitchAt(y: number): number {
    const current = latest.current;
    const rowHeight = current.height / (current.highestPitch - current.lowestPitch + 1);
    return Math.max(0, Math.min(127, Math.round(current.highestPitch - y / rowHeight + 0.5)));
  }

  /** Which part of a note the pointer is on: its body moves it, its right edge resizes. */
  function editHit(x: number, y: number): { note: MidiNote; kind: "body" | "resize" } | null {
    const note = noteAt(x, y);
    if (!note) return null;
    const current = latest.current;
    const rollWidth = current.width - ROLL_GUTTER;
    const rowHeight = current.height / (current.highestPitch - current.lowestPitch + 1);
    const left = ROLL_GUTTER + tickToPixel(note.startTick, current.window, rollWidth);
    const right = ROLL_GUTTER + tickToPixel(note.endTick, current.window, rollWidth);
    const top = (current.highestPitch - note.pitch) * rowHeight;
    // Notes narrower than two handles are moved, not resized, from their body.
    const kind =
      right - left < 16
        ? "body"
        : repairHitKindAtPoint({ x, y }, { left, right, top, bottom: top + rowHeight });
    return { note, kind: kind ?? "body" };
  }

  /** Resolves the edit for the pointer's current place, as preview and commit share it. */
  function resolveEdit(
    state: Drag,
    event: { shiftKey: boolean; altKey: boolean },
  ): RollEdit | null {
    const edit = state.edit;
    if (!edit) return null;
    const current = latest.current;
    const rawTicks = tickAt(state.x) - state.tick;
    const rawPitch = pitchAt(state.y) - edit.pitch;
    // Shift keeps the move on its main axis.
    const horizontal = Math.abs(state.x - state.originX) >= Math.abs(state.y - state.originY);
    const ticks = event.shiftKey && !horizontal ? 0 : rawTicks;
    const pitch = event.shiftKey && horizontal ? 0 : rawPitch;
    const ids = edit.notes.map((note) => note.id);
    if (edit.kind === "draw") {
      const span = planDraw(
        state.tick,
        state.tick + rawTicks,
        current.ppq,
        current.snap,
        event.altKey,
      );
      return { kind: "draw", pitch: edit.pitch, ...span };
    }
    const delta = snapDeltaTicks(edit.anchorTick, ticks, current.ppq, current.snap, event.altKey);
    if (edit.kind === "move") {
      const plan = planMove(edit.notes, delta, pitch);
      return { kind: "move", noteIds: ids, ...plan };
    }
    const plan = planResize(edit.notes, delta);
    return { kind: "resize", noteIds: ids, ...plan };
  }

  function previewOf(edit: RollEdit, state: Drag): EditPreview {
    if (edit.kind === "draw") {
      return {
        hiddenIds: new Set(),
        notes: [
          {
            id: "draw-preview",
            voiceId: "",
            sourceTrackIndex: -1,
            channel: 0,
            pitch: edit.pitch,
            velocity: 100,
            startTick: edit.startTick,
            endTick: edit.endTick,
            durationTicks: edit.endTick - edit.startTick,
            assignmentConfidence: 1,
            assignmentReason: "USER_LOCKED",
          },
        ],
      };
    }
    const notes = state.edit?.notes ?? [];
    return {
      hiddenIds: new Set(notes.map((note) => note.id)),
      notes: notes.map((note) =>
        edit.kind === "move"
          ? {
              ...note,
              pitch: note.pitch + edit.deltaPitch,
              startTick: note.startTick + edit.deltaTicks,
              endTick: note.endTick + edit.deltaTicks,
            }
          : {
              ...note,
              endTick: note.endTick + edit.deltaTicks,
              durationTicks: note.durationTicks + edit.deltaTicks,
            },
      ),
    };
  }

  function updateEdit(state: Drag, event: { shiftKey: boolean; altKey: boolean }) {
    if (!state.isMarquee) {
      // Below the drag threshold nothing is edited: a click only selects.
      setEditPreview(null);
      return;
    }
    const edit = resolveEdit(state, event);
    setEditPreview(edit ? previewOf(edit, state) : null);
  }

  function position(event: React.PointerEvent | React.MouseEvent) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  return (
    <div
      className={props.rapid ? "extraction-roll rapid" : "extraction-roll"}
      data-tool={props.editTool ? "edit" : selectionTool.tool}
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
        data-ghost-count={contents.ghosts.reduce((sum, layer) => sum + layer.notes.length, 0)}
        onPointerDown={(event) => {
          const { x, y } = position(event);
          if (event.button !== 0 || drag.current) {
            return;
          }
          if (x < ROLL_GUTTER) {
            if (event.ctrlKey || event.metaKey) props.onPitchKey(pitchAt(y), event.shiftKey);
            return;
          }
          const rowHeight = height / (highestPitch - lowestPitch + 1);
          // Rapid extraction has no selection to combine with.
          const modes = selectionModes(event, props.rapid ? "replace" : selectionTool.combination);
          const isPlain = selectionModes(event).marquee === "replace";
          // The edit tool edits only from a plain press: a modifier keeps the
          // ordinary selection gestures, so selecting never moves a note.
          let edit: EditDrag | null = null;
          if (props.editTool && !props.rapid && isPlain) {
            const hit = editHit(x, y);
            if (hit) {
              const targets = selectedNoteIds.has(hit.note.id)
                ? contents.selectable.filter((note) => selectedNoteIds.has(note.id))
                : [hit.note];
              if (!selectedNoteIds.has(hit.note.id)) {
                props.onGesture({ noteIds: [hit.note.id], mode: "replace" });
              }
              edit = {
                kind: hit.kind === "resize" ? "resize" : "move",
                notes: targets,
                anchorTick: hit.kind === "resize" ? hit.note.endTick : hit.note.startTick,
                pitch: hit.note.pitch,
              };
            } else {
              edit = { kind: "draw", notes: [], anchorTick: 0, pitch: pitchAt(y) };
            }
          }
          const point = musicalPoint(rollView(), { x, y });
          const tool = selectionTool.tool;
          const anchor =
            edit === null && (tool === "connected" || tool === "line") ? noteAt(x, y) : null;
          // From empty space these two have nothing to start from, so a drag is a box.
          const covers: Coverage =
            tool === "lasso"
              ? { tool, path: [point] }
              : tool === "brush"
                ? { tool, at: point, reached: new Map() }
                : anchor && (tool === "connected" || tool === "line")
                  ? { tool, anchor }
                  : { tool: "box" };
          drag.current = {
            pointerId: event.pointerId,
            originX: x,
            originY: y,
            tick: pixelToTick(x - ROLL_GUTTER, view, width - ROLL_GUTTER),
            pitchFromTop: highestPitch - y / rowHeight,
            mode: modes.click,
            marqueeMode: modes.marquee === "toggle" && tool !== "box" ? "add" : modes.marquee,
            x,
            y,
            isMarquee: false,
            lastMoveAt: performance.now(),
            edit,
            covers,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          props.onGestureActive(true);
          if (edit === null && covers.tool === "brush") extendPath(drag.current);
          paintMarquee();
        }}
        onPointerMove={(event) => {
          const { x, y } = position(event);
          const state = drag.current;
          if (!state) {
            if (x < ROLL_GUTTER) {
              forgetHoverPreview();
              placeBrush(null);
              props.onPitchKeyHover(pitchAt(y));
              event.currentTarget.style.cursor = "default";
              return;
            }
            previewUnderPointer(hover(x, y), event);
            placeBrush({ x, y });
            if (props.editTool && !props.rapid) {
              const hit = editHit(x, y);
              event.currentTarget.style.cursor =
                hit === null ? "crosshair" : hit.kind === "resize" ? "ew-resize" : "grab";
            } else {
              event.currentTarget.style.cursor = "";
            }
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
          if (state.edit) {
            updateEdit(state, event);
            return;
          }
          if (state.covers.tool === "lasso") {
            // Several places can arrive with one event; a loop needs its corners.
            for (const step of event.nativeEvent.getCoalescedEvents?.() ?? []) {
              const bounds = event.currentTarget.getBoundingClientRect();
              extendPath({ ...state, x: step.clientX - bounds.left, y: step.clientY - bounds.top });
            }
          }
          extendPath(state);
          paintMarquee();
        }}
        onPointerUp={(event) => {
          if (drag.current?.pointerId !== event.pointerId) {
            return;
          }
          const covered = drag.current.edit ? [] : coveredNotes(drag.current);
          const state = endDrag();
          if (!state) {
            return;
          }
          if (state.edit) {
            const edit = state.isMarquee ? resolveEdit(state, event) : null;
            if (edit) {
              props.onEdit(edit);
            } else if (state.edit.kind === "draw") {
              // A click on empty space with the edit tool clears the selection,
              // as it does without it. Drawing needs a drag.
              props.onGesture({ noteIds: [], mode: "replace" });
            }
            return;
          }
          const { tool } = state.covers;
          if (
            state.isMarquee ||
            tool === "connected" ||
            tool === "line" ||
            (tool === "brush" && covered.length > 0)
          ) {
            // A dab of the brush is a click with a wide tip, so it toggles like one.
            const mode = !state.isMarquee && tool === "brush" ? state.mode : state.marqueeMode;
            const seedId =
              !state.isMarquee && "anchor" in state.covers ? state.covers.anchor.id : undefined;
            props.onGesture({ noteIds: covered.map((note) => note.id), mode, tool, seedId });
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
          const ghost = note ? null : ghostAt(x, y);
          if (ghost) props.onGhostClick(ghost);
        }}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onPointerLeave={() => {
          props.onHover(null, false);
          forgetHoverPreview();
          if (!drag.current) placeBrush(null);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          if (drag.current) return;
          const { x, y } = position(event);
          if (x < ROLL_GUTTER) return;
          forgetHoverPreview();
          props.onContextMenu({
            clientX: event.clientX,
            clientY: event.clientY,
            noteId: noteAt(x, y)?.id ?? null,
          });
        }}
        onDoubleClick={(event) => {
          const { x, y } = position(event);
          // The two smart tools have already taken more than a chord with the first click.
          const smart = selectionTool.tool === "connected" || selectionTool.tool === "line";
          const anchor = props.rapid || (smart && !props.editTool) ? null : noteAt(x, y);
          if (anchor) {
            const cluster = selectCluster(
              anchor,
              contents.selectable,
              toleranceTicks(props.ppq, objectContext.settings),
              event.altKey ? "onset" : event.shiftKey ? "release" : "chord",
            );
            props.onGesture({
              noteIds: cluster.map((note) => note.id),
              mode: selectionTool.combination === "remove" ? "remove" : "add",
            });
          }
        }}
      />
      <svg className="extraction-tool-overlay" width={width} height={height} aria-hidden="true">
        <polygon ref={loopRef} className="extraction-lasso" style={{ display: "none" }} />
        <circle ref={brushRef} className="extraction-brush" style={{ display: "none" }} />
      </svg>
      <div ref={marqueeRef} className="extraction-marquee" hidden />
      <span
        ref={countRef}
        className="extraction-marquee-count"
        data-testid="marquee-count"
        hidden={!marqueePreview || marqueePreview.noteIds.size === 0}
      >
        {marqueePreview
          ? `${marqueePreview.sign}${marqueePreview.noteIds.size.toLocaleString()}`
          : ""}
      </span>
    </div>
  );
});
