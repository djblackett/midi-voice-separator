import type { RefObject } from "react";
import type { RecordingSettings } from "../extraction/extractionSettings";
import {
  COMPACT_WAVEFORM_HEIGHT,
  EXPANDED_WAVEFORM_HEIGHT,
} from "../extraction/extractionSettings";
import { Popover } from "../extraction/Popover";
import { focusOriginOf } from "../../app/keyboard/focusPolicy";
import type { Monitor } from "./monitor";
import type { ReferencePhase } from "./referenceLoader";
import type { ReferenceAudio } from "./useReferenceAudio";

const MONITORS: readonly {
  readonly id: Monitor;
  readonly label: string;
  readonly short: string;
  readonly hint: string;
}[] = [
  { id: "midi", label: "MIDI", short: "MIDI", hint: "Hear the notes only (A switches)" },
  {
    id: "both",
    label: "Both",
    short: "Both",
    hint: "Hear recording and notes together, each at half level so that they cannot clip (Shift+A)",
  },
  {
    id: "recording",
    label: "Recording",
    short: "Rec",
    hint: "Hear the recording only (A switches)",
  },
];

const LOADING_STEPS = {
  finding: "Looking for",
  receiving: "Receiving",
  reading: "Reading",
  decoding: "Decoding",
  drawing: "Measuring",
} as const;

/** One line about the state of the file, for the button, the lane and the panel. */
export function phaseText(phase: ReferencePhase, fileName: string | null): string {
  switch (phase.kind) {
    case "loading":
      return `${LOADING_STEPS[phase.step]} ${fileName ?? "the recording"}…`;
    case "missing":
      return `${fileName ?? "The recording"} was not found`;
    case "failed":
      return `${fileName ?? "The recording"}: ${phase.message}`;
    default:
      return fileName ?? "";
  }
}

/** On the transport row: which of the two sources is heard, or how to get a second one. */
export function MonitorControl(props: {
  readonly reference: ReferenceAudio;
  readonly monitor: Monitor;
  readonly disabled: boolean;
  readonly panelOpen: boolean;
  readonly panelButton: RefObject<HTMLButtonElement | null>;
  readonly onMonitor: (monitor: Monitor) => void;
  readonly onPanel: (fromKeyboard: boolean) => void;
}) {
  const { reference, monitor, panelOpen } = props;
  const { phase, link, audio, fileName, canRestore } = reference.state;
  const openPanel = (event: React.MouseEvent<HTMLElement>) =>
    props.onPanel(event.detail === 0 && focusOriginOf(event.currentTarget) === "keyboard");
  if (link === null) {
    const needsPanel = canRestore || phase.kind !== "none";
    return (
      <button
        ref={props.panelButton}
        type="button"
        className="attach-recording"
        aria-label="Attach recording"
        aria-haspopup={needsPanel ? "dialog" : undefined}
        aria-expanded={needsPanel ? panelOpen : undefined}
        title={
          phase.kind === "none"
            ? "Attach the original recording, to hear and see it along with the notes. You can also drop an audio file on the window"
            : phaseText(phase, fileName)
        }
        onClick={needsPanel ? openPanel : reference.choose}
      >
        {phase.kind === "loading" ? (
          "Loading…"
        ) : (
          <>
            <span>Attach </span>recording
          </>
        )}
      </button>
    );
  }
  return (
    <div className="monitor-control" role="group" aria-label="Hear">
      {audio ? (
        MONITORS.map(({ id, label, short, hint }) => (
          <button
            key={id}
            type="button"
            className={id}
            aria-label={label}
            aria-pressed={!props.disabled && monitor === id}
            disabled={props.disabled}
            title={props.disabled ? "Pattern preview plays its own notes" : hint}
            onClick={() => props.onMonitor(id)}
          >
            <span className="long">{label}</span>
            <span className="short">{short}</span>
          </button>
        ))
      ) : (
        <button
          type="button"
          className="unavailable"
          title={phaseText(phase, fileName)}
          onClick={openPanel}
        >
          {phase.kind === "loading" ? "Loading recording…" : "Recording missing"}
        </button>
      )}
      <button
        ref={props.panelButton}
        type="button"
        className="monitor-menu"
        aria-label="Recording settings"
        aria-haspopup="dialog"
        aria-expanded={panelOpen}
        title="Levels, alignment, waveform and file of the recording"
        onClick={openPanel}
      >
        ▾
      </button>
    </div>
  );
}

function formatLength(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function RecordingPanel(props: {
  readonly anchor: HTMLElement;
  readonly takeFocus: boolean;
  readonly reference: ReferenceAudio;
  readonly settings: RecordingSettings;
  readonly alignmentText: string;
  /** The piano roll is high enough to show the waveform above the notes. */
  readonly waveformFits: boolean;
  readonly onSettings: (settings: RecordingSettings) => void;
  readonly onAlign: () => void;
  readonly onClose: () => void;
}) {
  const { reference, settings, onSettings, onClose } = props;
  const { state, loader } = reference;
  const { phase, link, audio, fileName, notice, removedName } = state;
  const thenClose = (action: () => void) => () => {
    onClose();
    action();
  };
  const volume = (source: "recording" | "midi", label: string) => (
    <label className="recording-volume">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(settings.volumes[source] * 100)}
        aria-label={`${label} level`}
        onChange={(event) =>
          onSettings({
            ...settings,
            volumes: { ...settings.volumes, [source]: Number(event.target.value) / 100 },
          })
        }
      />
      <output>{Math.round(settings.volumes[source] * 100)}%</output>
    </label>
  );
  const isLarge =
    settings.waveformHeight > (COMPACT_WAVEFORM_HEIGHT + EXPANDED_WAVEFORM_HEIGHT) / 2;
  return (
    <Popover
      anchor={props.anchor}
      takeFocus={props.takeFocus}
      label="Reference recording"
      className="recording-panel"
      onClose={onClose}
    >
      <header>
        <strong title={link?.foundAt ?? link?.path}>{fileName ?? "Reference recording"}</strong>
        {audio ? <span>{formatLength(audio.buffer.duration)}</span> : null}
        <button type="button" aria-label="Close recording settings" onClick={onClose}>
          ×
        </button>
      </header>
      {phase.kind === "none" ? (
        <p>
          {removedName === null
            ? "No recording is attached."
            : `${removedName} was removed from this session. The file itself is untouched.`}
        </p>
      ) : phase.kind === "ready" ? null : (
        <p className={phase.kind === "loading" ? undefined : "recording-problem"} role="status">
          {phaseText(phase, fileName)}
          {phase.kind === "missing"
            ? ". It may have been moved or renamed. The alignment is kept, and everything else works without it."
            : ""}
        </p>
      )}
      {notice ? (
        <p className="recording-problem">
          {notice}{" "}
          <button type="button" onClick={loader.dismissNotice}>
            OK
          </button>
        </p>
      ) : null}
      {audio ? (
        <>
          {volume("recording", "Recording")}
          {volume("midi", "MIDI")}
          <p>
            {props.alignmentText}{" "}
            <button
              type="button"
              data-first-focus
              title="Move the recording against the notes"
              onClick={thenClose(props.onAlign)}
            >
              Align…
            </button>
          </p>
          <p className="recording-view">
            <label>
              <input
                type="checkbox"
                checked={settings.waveform}
                onChange={(event) => onSettings({ ...settings, waveform: event.target.checked })}
              />
              Show waveform (B)
            </label>
            <button
              type="button"
              disabled={!settings.waveform}
              aria-pressed={isLarge}
              onClick={() =>
                onSettings({
                  ...settings,
                  waveformHeight: isLarge ? COMPACT_WAVEFORM_HEIGHT : EXPANDED_WAVEFORM_HEIGHT,
                })
              }
            >
              Large
            </button>
          </p>
          {settings.waveform && !props.waveformFits ? (
            <p>Make the piano roll taller to see the waveform.</p>
          ) : null}
        </>
      ) : null}
      <footer>
        {link !== null && audio === null && phase.kind !== "loading" ? (
          <button type="button" className="primary" onClick={thenClose(reference.locate)}>
            Locate file…
          </button>
        ) : null}
        {link !== null && audio === null && phase.kind !== "loading" ? (
          <button type="button" title="Look for the file again" onClick={reference.retry}>
            Try again
          </button>
        ) : null}
        <button type="button" onClick={thenClose(reference.choose)}>
          {link === null ? "Attach recording…" : "Replace…"}
        </button>
        {removedName !== null && link === null ? (
          <button type="button" onClick={thenClose(loader.restore)}>
            Bring back {removedName}
          </button>
        ) : null}
        {phase.kind === "loading" ? (
          <button type="button" onClick={thenClose(loader.remove)}>
            Cancel
          </button>
        ) : link !== null ? (
          <button
            type="button"
            title="Take the recording out of this session. The file is not deleted"
            onClick={thenClose(loader.remove)}
          >
            Remove
          </button>
        ) : null}
      </footer>
    </Popover>
  );
}
