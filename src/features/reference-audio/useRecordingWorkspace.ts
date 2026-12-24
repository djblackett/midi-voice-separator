import { useEffect, useMemo, useRef, useState } from "react";
import {
  addSyncPoint,
  alignPlaces,
  buildReferenceMap,
  isUnaligned,
  moveSyncPoint,
  removeSyncPoint,
  scaleAt,
  scoreAt,
  shiftAlignment,
  UNALIGNED,
  usableAlignment,
  type ReferenceAlignment,
} from "../../domain/audio/referenceAlignment";
import { tickToSeconds, type TempoMap } from "../../domain/midi/tempoMap";
import type { RecordingSettings } from "../extraction/extractionSettings";
import { NO_RECORDING, type TransportRecording } from "../playback/usePlaybackEngine";
import type { Monitor } from "./monitor";
import type { ReferenceSource } from "./referenceVoice";
import { phaseText } from "./RecordingControls";
import type { ReferenceAudio } from "./useReferenceAudio";

/** The sound follows a drag or a held key at this pace; each change is a crossfade. */
const LIVE_ALIGNMENT_MS = 150;

const MONITOR_NAMES: Readonly<Record<Monitor, string>> = {
  midi: "MIDI only",
  both: "recording and MIDI together",
  recording: "recording only",
};

/** The latest value, at most every `ms`, and always the last one in the end. */
function usePaced<T>(value: T, ms: number): T {
  const [paced, setPaced] = useState(value);
  const last = useRef(-Infinity);
  useEffect(() => {
    if (value === paced) return;
    const wait = Math.max(0, last.current + ms - performance.now());
    const timer = setTimeout(() => {
      last.current = performance.now();
      setPaced(value);
    }, wait);
    return () => clearTimeout(timer);
  }, [value, paced, ms]);
  return paced;
}

interface Inputs {
  readonly reference: ReferenceAudio;
  readonly settings: RecordingSettings;
  readonly onSettings: (settings: RecordingSettings) => void;
  readonly tempoMap: TempoMap;
  /** Start of the earliest note, or `null` without notes. */
  readonly firstNoteTick: number | null;
  readonly formatTick: (tick: number) => string;
  /** Something else borrows the transport and plays without the recording. */
  readonly suspended: boolean;
  readonly setStatus: (status: string) => void;
}

/**
 * The recording as the reconstruction workspace uses it: what the transport is given, and
 * the listening and alignment commands behind the buttons and keys.
 */
export function useRecordingWorkspace(inputs: Inputs) {
  const { reference, settings, tempoMap, setStatus } = inputs;
  const { state, loader } = reference;
  const { audio, link } = state;

  // --- Alignment ---
  const [isAligning, setAligning] = useState(false);
  /** The selected sync point; without one, everything moves together. */
  const [pointTick, setPointTick] = useState<number | null>(null);
  /** Where a drag has the recording now. It becomes the alignment on release. */
  const [draft, setDraft] = useState<ReferenceAlignment | null>(null);
  const saved = link?.alignment ?? UNALIGNED;
  const settled = useMemo(() => usableAlignment(saved, tempoMap), [saved, tempoMap]);
  const alignment = draft ?? settled;
  const map = useMemo(() => buildReferenceMap(alignment, tempoMap), [alignment, tempoMap]);
  const isReady = audio !== null;
  const aligning = isAligning && isReady;
  const pointIndex = alignment.points.findIndex(({ tick }) => tick === pointTick);

  useEffect(() => {
    setDraft(null);
    if (!audio) setAligning(false);
  }, [audio]);

  const current = useMemo<ReferenceSource | null>(
    () => audio && { recording: audio.buffer, attacks: audio.analysis.attacks, map },
    [audio, map],
  );
  const paced = usePaced(current, LIVE_ALIGNMENT_MS);
  // Only the alignment is paced. Another recording, or none, is heard at once.
  const source = paced?.recording === current?.recording ? paced : current;
  const { volumes } = settings;
  const monitor: Monitor = isReady ? settings.monitor : "midi";
  const transport = useMemo<TransportRecording>(
    () =>
      source === null
        ? NO_RECORDING
        : inputs.suspended
          ? { source: null, monitor: "midi", volumes }
          : { source, monitor, volumes },
    [source, monitor, volumes, inputs.suspended],
  );

  // What became of a file is said once, when it happens.
  const { phase, fileName, notice } = state;
  const lastPhase = useRef(phase.kind);
  useEffect(() => {
    const before = lastPhase.current;
    lastPhase.current = phase.kind;
    if (notice) setStatus(notice);
    else if (before === phase.kind) return;
    else if (phase.kind === "missing" || phase.kind === "failed") {
      setStatus(phaseText(phase, fileName));
    } else if (phase.kind === "ready" && before === "loading") {
      setStatus(`${fileName ?? "Recording"} is ready. A switches between it and the MIDI`);
    }
  }, [phase, fileName, notice, setStatus]);

  // --- Listening ---
  const lastSingle = useRef<Monitor>("midi");
  function choose(next: Monitor) {
    if (!isReady) {
      setStatus(
        link === null
          ? "No recording is attached. Drop an audio file here, or press Attach recording"
          : state.phase.kind === "loading"
            ? "The recording is still loading"
            : "The recording is not available; open its panel to locate it",
      );
      return;
    }
    if (monitor !== "both") lastSingle.current = monitor;
    inputs.onSettings({ ...settings, monitor: next });
    setStatus(`Hearing: ${MONITOR_NAMES[next]}`);
  }
  const switchMonitor = () => choose(monitor === "recording" ? "midi" : "recording");
  const toggleBoth = () => choose(monitor === "both" ? lastSingle.current : "both");

  function toggleWaveform() {
    if (link === null) return choose(monitor);
    const waveform = !settings.waveform;
    inputs.onSettings({ ...settings, waveform });
    if (!waveform) setAligning(false);
    setStatus(waveform ? "Waveform shown" : "Waveform hidden (B shows it)");
  }

  function setMode(on: boolean) {
    setAligning(on);
    setDraft(null);
    setPointTick(null);
    if (on && !settings.waveform) inputs.onSettings({ ...settings, waveform: true });
    setStatus(
      on ? "Align: drag the waveform until it matches the notes; Escape ends it" : "Alignment done",
    );
  }

  /** The alignment after moving by recording seconds; positive is later in the score. */
  function moved(from: ReferenceAlignment, laterBySeconds: number) {
    const index = from.points.findIndex(({ tick }) => tick === pointTick);
    if (index < 0) return { alignment: shiftAlignment(from, laterBySeconds), limited: false };
    return moveSyncPoint(
      from,
      index,
      from.points[index].audioSeconds - laterBySeconds,
      tempoMap,
      audio!.buffer.duration,
    );
  }

  function commit(next: ReferenceAlignment, message: string, gesture: string | null = null) {
    setDraft(null);
    loader.align(next, gesture);
    setStatus(message);
  }

  const describe = (next: ReferenceAlignment) => {
    const at = scoreAt(buildReferenceMap(next, tempoMap), 0);
    return `Recording starts at ${at.toFixed(3)} s`;
  };

  const align = {
    isOpen: aligning,
    alignment,
    pointIndex,
    canStepBack: state.canStepBack,
    summary: isUnaligned(alignment)
      ? "Starts with the piece."
      : `${describe(alignment)}${
          alignment.points.length > 0
            ? `, held by ${alignment.points.length} sync point${alignment.points.length === 1 ? "" : "s"}`
            : ""
        }.`,
    isUnaligned: isUnaligned(alignment),
    canMatchFirst: audio?.analysis.firstSoundSeconds != null && inputs.firstNoteTick !== null,
    open: () => setMode(true),
    close: () => setMode(false),
    selectPoint: setPointTick,
    /** A drag of the waveform, by the distance from where it began. */
    drag(laterBySeconds: number) {
      setDraft(moved(settled, laterBySeconds).alignment);
    },
    cancelDrag: () => setDraft(null),
    endDrag(laterBySeconds: number) {
      const { alignment: next, limited } = moved(settled, laterBySeconds);
      commit(
        next,
        limited ? "The point cannot go further: its neighbours hold it" : describe(next),
      );
    },
    nudge(milliseconds: number) {
      const { alignment: next, limited } = moved(settled, milliseconds / 1000);
      commit(
        next,
        limited ? "The point cannot go further: its neighbours hold it" : describe(next),
        `nudge-${pointTick}-${Math.abs(milliseconds)}`,
      );
    },
    /** Puts the start of the recording, or the selected point, at an exact place. */
    setSeconds(seconds: number) {
      const change =
        pointIndex >= 0
          ? alignment.points[pointIndex].audioSeconds - seconds
          : (seconds - scoreAt(map, 0)) * scaleAt(map, scoreAt(map, 0));
      const { alignment: next, limited } = moved(settled, change);
      commit(
        next,
        limited ? "The point cannot go further: its neighbours hold it" : describe(next),
      );
    },
    matchFirst() {
      const first = audio?.analysis.firstSoundSeconds;
      if (first == null || inputs.firstNoteTick === null) return;
      const next = alignPlaces(
        settled,
        tickToSeconds(tempoMap, inputs.firstNoteTick),
        first,
        tempoMap,
      );
      commit(
        next,
        `The first sound is at the first note, ${inputs.formatTick(inputs.firstNoteTick)}`,
      );
    },
    addPoint(tick: number) {
      const result = addSyncPoint(settled, tick, tempoMap, audio!.buffer.duration);
      if (!result.ok) {
        setStatus(`No point here: ${result.reason}`);
        return;
      }
      setPointTick(result.alignment.points[result.index].tick);
      commit(
        result.alignment,
        `Sync point at ${inputs.formatTick(tick)}. Drag the waveform to move this point only`,
      );
    },
    removePoint() {
      if (pointIndex < 0) return;
      setPointTick(null);
      commit(removeSyncPoint(settled, pointIndex, tempoMap), "Sync point removed");
    },
    stepBack() {
      setDraft(null);
      loader.stepBack();
      setStatus("Alignment: one step back");
    },
    reset() {
      setPointTick(null);
      commit(UNALIGNED, "Alignment reset: the recording starts with the piece");
    },
  };

  return {
    isReady,
    transport,
    monitor,
    /** Something other than the notes is meant to be heard. */
    isHeard: !inputs.suspended && monitor !== "midi",
    map,
    choose,
    switchMonitor,
    toggleBoth,
    toggleWaveform,
    align,
  };
}

export type RecordingWorkspace = ReturnType<typeof useRecordingWorkspace>;
