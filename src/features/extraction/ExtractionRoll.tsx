import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import { ownerOf, type NoteOwnership } from "../../domain/midi/noteOwnership";
import { hasCrossedMarqueeThreshold } from "../piano-roll/selection";
import { repairHitKindAtPoint } from "../piano-roll/noteRepairGeometry";
import { planDraw, planMove, planResize, snapDeltaTicks, type SnapSettings } from "./noteEditing";
import { chordToleranceTicks, selectCluster } from "../piano-roll/smartSelect";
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
  type ScaleDrawing,
} from "./drawExtraction";
import {
  marqueeEffect,
  selectionModes,
  type RollContents,
  type SelectionGesture,
  type SelectionMode,
} from "./extractionView";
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
}

export const ExtractionRoll = memo(function ExtractionRoll(props: ExtractionRollProps) {
  const { width, height, grid, window: view, lowestPitch, highestPitch } = props;
  const { contents, selectedNoteIds, previewNotes, dimmedNoteIds } = props;
  const latest = useRef(props);
  latest.current = props;
  const drag = useRef<Drag | null>(null);
  const lastClick = useRef({ time: -Infinity, x: 0, y: 0 });
  const marqueeRef = useRef<HTMLDivElement>(null);
  const [editPreview, setEditPreview] = useState<EditPreview | null>(null);
  const [marqueePreview, setMarqueePreview] = useState<
    (MarqueePreview & { readonly sign: string }) | null
  >(null);
  const previewFrame = useRef<number | null>(null);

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
        editPreview,
        marquee: marqueePreview,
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
      editPreview,
      marqueePreview,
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
      if (!state?.isMarquee || state.edit) return;
      const current = latest.current;
      // Rapid extraction has no selection: a box takes what it covers.
      const mode = current.rapid && state.marqueeMode !== "remove" ? "replace" : state.marqueeMode;
      const covered = marqueeNotes(state);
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
        sign: mode === "remove" ? "−" : mode === "add" ? "+" : "",
      };
      setMarqueePreview((previous) =>
        previous !== null &&
        previous.removes === next.removes &&
        previous.noteIds.size === next.noteIds.size &&
        [...next.noteIds].every((id) => previous.noteIds.has(id))
          ? previous
          : next,
      );
    });
  }

  function paintMarquee() {
    const element = marqueeRef.current;
    const state = drag.current;
    if (!element) {
      return;
    }
    if (!state?.isMarquee || state.edit) {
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
  useEffect(paintMarquee, [view, lowestPitch, highestPitch, width, height]);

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
          const modes = selectionModes(event);
          // The edit tool edits only from a plain press: a modifier keeps the
          // ordinary selection gestures, so selecting never moves a note.
          let edit: EditDrag | null = null;
          if (props.editTool && !props.rapid && modes.marquee === "replace") {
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
          drag.current = {
            pointerId: event.pointerId,
            originX: x,
            originY: y,
            tick: pixelToTick(x - ROLL_GUTTER, view, width - ROLL_GUTTER),
            pitchFromTop: highestPitch - y / rowHeight,
            mode: modes.click,
            marqueeMode: modes.marquee,
            x,
            y,
            isMarquee: false,
            lastMoveAt: performance.now(),
            edit,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          props.onGestureActive(true);
        }}
        onPointerMove={(event) => {
          const { x, y } = position(event);
          const state = drag.current;
          if (!state) {
            if (x < ROLL_GUTTER) {
              props.onPitchKeyHover(pitchAt(y));
              event.currentTarget.style.cursor = "default";
              return;
            }
            hover(x, y);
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
          paintMarquee();
        }}
        onPointerUp={(event) => {
          if (drag.current?.pointerId !== event.pointerId) {
            return;
          }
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
          if (state.isMarquee) {
            const notes = marqueeNotes(state);
            props.onGesture({ noteIds: notes.map((note) => note.id), mode: state.marqueeMode });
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
        onPointerLeave={() => props.onHover(null, false)}
        onDoubleClick={(event) => {
          const { x, y } = position(event);
          const anchor = props.rapid ? null : noteAt(x, y);
          if (anchor) {
            const cluster = selectCluster(
              anchor,
              contents.selectable,
              chordToleranceTicks(props.ppq),
              event.altKey ? "onset" : event.shiftKey ? "release" : "chord",
            );
            props.onGesture({ noteIds: cluster.map((note) => note.id), mode: "add" });
          }
        }}
      />
      <div ref={marqueeRef} className="extraction-marquee" hidden>
        {marqueePreview && marqueePreview.noteIds.size > 0 ? (
          <span className="extraction-marquee-count" data-testid="marquee-count">
            {marqueePreview.sign}
            {marqueePreview.noteIds.size.toLocaleString()}
          </span>
        ) : null}
      </div>
    </div>
  );
});
