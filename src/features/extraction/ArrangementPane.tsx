import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { MidiNote } from "../../domain/midi/midiProject";
import {
  MAX_TRACK_NAME_LENGTH,
  TRACK_COLORS,
  type DestinationTrack,
} from "../../domain/midi/partExtraction";
import type { LoopRegion } from "../playback/scheduledNotes";
import { drawLane, drawOverview } from "./drawExtraction";
import type { NoteLayer } from "./extractionView";
import { PassageRuler, RULER_HEIGHT } from "./PassageRuler";
import type { MusicalGrid, TimelineWindow } from "./timeline";
import { useCanvas, useWheel } from "./useCanvas";

function noteCount(count: number): string {
  return `${count} note${count === 1 ? "" : "s"}`;
}

const LANE_HEIGHT = 38;
const LANE_BORDER = 1;
const OVERVIEW_HEIGHT = 26;

/** The overview alone, which is what stays while a track is focused: the ruler is then on the roll. */
export const OVERVIEW_STRIP_HEIGHT = OVERVIEW_HEIGHT + LANE_BORDER;
export const TIME_STRIP_HEIGHT = RULER_HEIGHT + OVERVIEW_STRIP_HEIGHT;

export function fitArrangementHeight(trackCount: number): number {
  return TIME_STRIP_HEIGHT + (trackCount + 1) * (LANE_HEIGHT + LANE_BORDER);
}

interface LaneCanvasProps {
  readonly width: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  readonly notes: readonly MidiNote[];
  readonly color: string;
}

/** Memoised per lane: one extraction redraws only the two lanes it touched. */
const LaneCanvas = memo(function LaneCanvas(props: LaneCanvasProps) {
  const { width, grid, window, notes, color } = props;
  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawLane(context, width, LANE_HEIGHT, grid, window, notes, color),
    [width, grid, window, notes, color],
  );
  const ref = useCanvas(width, LANE_HEIGHT, draw);
  return <canvas ref={ref} style={{ width, height: LANE_HEIGHT }} aria-hidden="true" />;
});

interface TimeStripProps {
  readonly width: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
}

interface OverviewProps extends TimeStripProps {
  readonly layers: readonly NoteLayer[];
  readonly lowestPitch: number;
  readonly highestPitch: number;
  readonly onCenter: (tick: number) => void;
  readonly loop: LoopRegion | null;
  readonly loopEnabled: boolean;
}

const Overview = memo(function Overview(props: OverviewProps) {
  const { width, grid, window, layers, lowestPitch, highestPitch, onCenter, loop } = props;
  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawOverview(context, width, OVERVIEW_HEIGHT, grid, layers, lowestPitch, highestPitch),
    [width, grid, layers, lowestPitch, highestPitch],
  );
  const ref = useCanvas(width, OVERVIEW_HEIGHT, draw);
  // Grabbing the box moves it from where it was taken, not to the pointer.
  const grabOffset = useRef(0);
  const tickAt = (event: React.PointerEvent) =>
    ((event.clientX - event.currentTarget.getBoundingClientRect().left) / Math.max(1, width)) *
    grid.endTick;
  return (
    <div
      className="extraction-overview"
      style={{ width, height: OVERVIEW_HEIGHT }}
      role="img"
      aria-label="Whole piece. Drag to scroll the timeline."
      onPointerDown={(event) => {
        const tick = tickAt(event);
        const centre = window.startTick + window.spanTicks / 2;
        const inside = Math.abs(tick - centre) <= window.spanTicks / 2;
        grabOffset.current = inside ? tick - centre : 0;
        event.currentTarget.setPointerCapture(event.pointerId);
        onCenter(tick - grabOffset.current);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          onCenter(tickAt(event) - grabOffset.current);
        }
      }}
    >
      <canvas ref={ref} style={{ width, height: OVERVIEW_HEIGHT }} aria-hidden="true" />
      {loop ? (
        <div
          className={props.loopEnabled ? "extraction-overview-loop on" : "extraction-overview-loop"}
          style={{
            left: `${(loop.startTick / grid.endTick) * 100}%`,
            width: `${((loop.endTick - loop.startTick) / grid.endTick) * 100}%`,
          }}
        />
      ) : null}
      <div
        className="extraction-overview-window"
        style={{
          left: `${(window.startTick / grid.endTick) * 100}%`,
          width: `${(window.spanTicks / grid.endTick) * 100}%`,
        }}
      />
    </div>
  );
});

function TrackName({
  track,
  onRename,
}: {
  readonly track: DestinationTrack;
  readonly onRename: (name: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <span
        className="extraction-track-name"
        title={`${track.name} — double-click to rename`}
        onDoubleClick={(event) => {
          event.stopPropagation();
          setDraft(track.name);
        }}
      >
        {track.name}
        <button
          type="button"
          className="extraction-rename"
          aria-label={`Rename ${track.name}`}
          title="Rename"
          onClick={(event) => {
            event.stopPropagation();
            setDraft(track.name);
          }}
        >
          ✎
        </button>
      </span>
    );
  }
  const finish = (save: boolean) => {
    if (save) {
      onRename(draft);
    }
    setDraft(null);
  };
  return (
    <input
      className="extraction-track-name-input"
      aria-label={`New name for ${track.name}`}
      value={draft}
      maxLength={MAX_TRACK_NAME_LENGTH}
      autoFocus
      onFocus={(event) => event.currentTarget.select()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          finish(true);
        } else if (event.key === "Escape") {
          finish(false);
        }
      }}
    />
  );
}

export interface ArrangementPaneProps {
  readonly scrollRef: RefObject<HTMLDivElement | null>;
  readonly laneWidth: number;
  readonly grid: MusicalGrid;
  readonly window: TimelineWindow;
  readonly unassigned: NoteLayer;
  readonly trackLayers: readonly NoteLayer[];
  readonly tracks: readonly DestinationTrack[];
  readonly activeTrackId: string | null;
  readonly silenced: ReadonlySet<string>;
  readonly muted: ReadonlySet<string>;
  readonly soloed: ReadonlySet<string>;
  readonly hasSelection: boolean;
  readonly lowestPitch: number;
  readonly highestPitch: number;
  readonly timeControls: ReactNode;
  readonly ppq: number;
  /** The passage loop as drawn: a drag in progress shows where it would land. */
  readonly loop: LoopRegion | null;
  readonly loopEnabled: boolean;
  readonly onLoopDraft: (region: LoopRegion | null) => void;
  readonly onLoopCommit: (region: LoopRegion, isNew: boolean) => void;
  readonly onGestureActive: (active: boolean) => void;
  readonly scrub: boolean;
  readonly onSeek: (tick: number) => void;
  readonly onCenter: (tick: number) => void;
  readonly onWheel: (event: WheelEvent) => void;
  readonly onActivate: (trackId: string) => void;
  readonly onToggleMute: (laneId: string) => void;
  readonly onToggleSolo: (laneId: string) => void;
  readonly onRename: (trackId: string, name: string) => void;
  readonly onRecolor: (trackId: string, color: string) => void;
  readonly onMove: (trackId: string, direction: -1 | 1) => void;
  readonly onDelete: (trackId: string) => void;
  readonly onSendSelection: (trackId: string | null) => void;
  readonly onFocusTrack: (trackId: string) => void;
  /** A double-click, whose first click has already made the track the destination. */
  readonly onFocusLane: (trackId: string) => void;
  /** A focused track has the room: the lanes keep their place but are not shown. */
  readonly lanesHidden: boolean;
}

/** Track headers and note previews, under one ruler and overview. */
export const ArrangementPane = memo(function ArrangementPane(props: ArrangementPaneProps) {
  const { laneWidth, grid, window: view, unassigned, trackLayers, tracks, scrollRef } = props;
  const overviewLayers = useMemo(() => [unassigned, ...trackLayers], [unassigned, trackLayers]);
  const [palette, setPalette] = useState<{ trackId: string; x: number; y: number } | null>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  useWheel(paneRef, props.onWheel);
  // Hidden lanes keep their last window, so scrolling a focused track does not
  // redraw every lane, and they are current again the moment they return.
  const shownView = useRef(view);
  if (!props.lanesHidden) shownView.current = view;
  const laneView = props.lanesHidden ? shownView.current : view;

  const { activeTrackId, lanesHidden } = props;
  // A new destination is scrolled into view once. A change made while the lanes
  // are hidden is only noted, so they return scrolled exactly as they were left.
  const revealed = useRef<string | null>(null);
  useEffect(() => {
    if (activeTrackId === null) revealed.current = null;
    if (activeTrackId === null || revealed.current === activeTrackId) return;
    if (lanesHidden) {
      if (revealed.current !== null) revealed.current = activeTrackId;
      return;
    }
    const lane = scrollRef.current?.querySelector(`[data-lane-id="${activeTrackId}"]`);
    if (!lane) return;
    lane.scrollIntoView({ block: "nearest", inline: "nearest" });
    revealed.current = activeTrackId;
  }, [activeTrackId, tracks.length, lanesHidden, scrollRef]);

  // The pane grows back under the pointer, so the second click of a double-click on
  // "← Reconstruction" would otherwise press whatever zoom or lane button is there.
  // A repeated click counts here only if its first click was also here.
  const firstClickHere = useRef(false);
  useLayoutEffect(() => {
    firstClickHere.current = false;
  }, [lanesHidden]);
  const ignoreStrayClick = (event: React.MouseEvent) => {
    if (event.detail === 1) firstClickHere.current = true;
    else if (event.detail > 1 && !firstClickHere.current) event.stopPropagation();
  };

  const laneButtons = (laneId: string, name: string) => (
    <>
      <button
        type="button"
        className="extraction-lane-button mute"
        aria-label={`Mute ${name}`}
        aria-pressed={props.muted.has(laneId)}
        title="Mute in the tracks mix"
        onClick={() => props.onToggleMute(laneId)}
      >
        M
      </button>
      <button
        type="button"
        className="extraction-lane-button solo"
        aria-label={`Solo ${name}`}
        aria-pressed={props.soloed.has(laneId)}
        title="Solo in the tracks mix"
        onClick={() => props.onToggleSolo(laneId)}
      >
        S
      </button>
    </>
  );

  const laneClass = (laneId: string, extra = "") =>
    [
      "extraction-lane",
      extra,
      laneId === activeTrackId ? "active" : "",
      props.silenced.has(laneId) ? "silenced" : "",
    ].join(" ");

  return (
    <div
      className="extraction-arrangement"
      ref={paneRef}
      onClickCapture={ignoreStrayClick}
      onDoubleClickCapture={ignoreStrayClick}
    >
      <div className="extraction-strip">
        <div className="extraction-strip-head">{props.timeControls}</div>
        <div>
          <Overview
            width={laneWidth}
            grid={grid}
            window={view}
            layers={overviewLayers}
            lowestPitch={props.lowestPitch}
            highestPitch={props.highestPitch}
            onCenter={props.onCenter}
            loop={props.loop}
            loopEnabled={props.loopEnabled}
          />
          {lanesHidden ? null : (
            <PassageRuler
              width={laneWidth}
              ppq={props.ppq}
              grid={grid}
              window={view}
              loop={props.loop}
              loopEnabled={props.loopEnabled}
              scrub={props.scrub}
              onSeek={props.onSeek}
              onLoopDraft={props.onLoopDraft}
              onLoopCommit={props.onLoopCommit}
              onGestureActive={props.onGestureActive}
            />
          )}
        </div>
      </div>
      <div
        className={lanesHidden ? "extraction-lanes hidden" : "extraction-lanes"}
        ref={scrollRef}
        role="list"
        aria-label="Tracks"
      >
        <div
          className={laneClass(unassigned.laneId, "unassigned")}
          role="listitem"
          aria-label={`Unassigned, ${noteCount(unassigned.notes.length)}`}
          data-lane-id={unassigned.laneId}
        >
          <div className="extraction-lane-head">
            <div className="extraction-lane-title">
              <span className="extraction-swatch" style={{ background: unassigned.color }} />
              <span className="extraction-track-name">Unassigned</span>
              <span className="extraction-count">{unassigned.notes.length.toLocaleString()}</span>
            </div>
            <div className="extraction-lane-actions">
              {laneButtons(unassigned.laneId, "Unassigned")}
              <button
                type="button"
                className="extraction-lane-button"
                aria-label="Return selection to Unassigned"
                title="Return the selected notes here"
                disabled={!props.hasSelection}
                onClick={() => props.onSendSelection(null)}
              >
                ⤵
              </button>
            </div>
          </div>
          <LaneCanvas
            width={laneWidth}
            grid={grid}
            window={laneView}
            notes={unassigned.notes}
            color={unassigned.color}
          />
        </div>
        {tracks.map((track, index) => (
          <div
            key={track.id}
            className={laneClass(track.id)}
            style={{ "--track-color": track.color } as React.CSSProperties}
            role="listitem"
            aria-label={`${track.name}, ${noteCount(trackLayers[index].notes.length)}`}
            aria-current={track.id === activeTrackId ? "true" : undefined}
            data-lane-id={track.id}
            onClick={() => props.onActivate(track.id)}
            onDoubleClick={() => props.onFocusLane(track.id)}
          >
            <div className="extraction-lane-head">
              <div className="extraction-lane-title">
                <button
                  type="button"
                  className="extraction-swatch"
                  style={{ background: track.color }}
                  aria-label={`Colour of ${track.name}`}
                  title="Change colour"
                  onClick={(event) => {
                    event.stopPropagation();
                    const bounds = event.currentTarget.getBoundingClientRect();
                    setPalette({ trackId: track.id, x: bounds.left, y: bounds.bottom + 4 });
                  }}
                />
                <TrackName track={track} onRename={(name) => props.onRename(track.id, name)} />
                <span className="extraction-count">
                  {trackLayers[index].notes.length.toLocaleString()}
                </span>
                <button
                  type="button"
                  className="extraction-lane-button focus"
                  aria-label={`Focus ${track.name}`}
                  title="Edit this track alone in the large piano roll (F, or double-click its lane)"
                  onClick={(event) => {
                    event.stopPropagation();
                    props.onFocusTrack(track.id);
                  }}
                >
                  ⤢
                </button>
              </div>
              {/* These act on their own track without changing the destination. */}
              <div
                className="extraction-lane-actions"
                onClick={(event) => event.stopPropagation()}
                onDoubleClick={(event) => event.stopPropagation()}
              >
                {laneButtons(track.id, track.name)}
                <button
                  type="button"
                  className="extraction-lane-button"
                  aria-label={`Move selection to ${track.name}`}
                  title="Move the selected notes here"
                  disabled={!props.hasSelection}
                  onClick={() => props.onSendSelection(track.id)}
                >
                  ⤵
                </button>
                <span className="extraction-lane-spacer" />
                <button
                  type="button"
                  className="extraction-lane-button"
                  aria-label={`Move ${track.name} up`}
                  title="Move up"
                  disabled={index === 0}
                  onClick={() => props.onMove(track.id, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="extraction-lane-button"
                  aria-label={`Move ${track.name} down`}
                  title="Move down"
                  disabled={index === tracks.length - 1}
                  onClick={() => props.onMove(track.id, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="extraction-lane-button delete"
                  aria-label={`Delete ${track.name}`}
                  title="Delete; its notes return to Unassigned"
                  onClick={() => props.onDelete(track.id)}
                >
                  ✕
                </button>
              </div>
            </div>
            <LaneCanvas
              width={laneWidth}
              grid={grid}
              window={laneView}
              notes={trackLayers[index].notes}
              color={track.color}
            />
          </div>
        ))}
        {tracks.length === 0 ? (
          <p className="extraction-empty">
            No destination tracks yet. Press <kbd>N</kbd> to create one, select notes below, then
            press <kbd>X</kbd> to move them there.
          </p>
        ) : null}
      </div>
      {palette ? (
        <div className="extraction-palette-backdrop" onPointerDown={() => setPalette(null)}>
          <div
            className="extraction-palette"
            role="group"
            aria-label="Track colours"
            style={{ left: palette.x, top: palette.y }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            {TRACK_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                style={{ background: color }}
                aria-label={`Colour ${color}`}
                onClick={() => {
                  props.onRecolor(palette.trackId, color);
                  setPalette(null);
                }}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
});
