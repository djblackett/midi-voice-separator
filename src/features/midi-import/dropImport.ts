import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { UnlistenFn } from "@tauri-apps/api/event";
import { uploadFileToWorkspace } from "../../platform/files";
import { isBrowserRuntime } from "../../platform/runtime";
import { REFERENCE_AUDIO_EXTENSIONS } from "../reference-audio/referenceFormats";

export interface FileDropHandlers {
  /** Called whenever a drag carrying files enters/moves over the window, or leaves/completes it. */
  onDragActive: (isActive: boolean) => void;
  /** Called with the first dropped path that has a `.mid`/`.midi` extension. */
  onDrop: (path: string) => void;
  /** Called with the first dropped `.cvsproj` path, when no MIDI file was dropped. */
  onDropSession?: (path: string) => void;
  /**
   * Called at once with the first dropped recording, when neither of the others was
   * dropped. In a browser its path follows when it is uploaded, which can take a while.
   */
  onDropAudio?: (name: string, path: Promise<string>) => void;
  /** Called if a browser-mode drop could not be uploaded to the local server. */
  onError?: (error: unknown) => void;
}

function isMidiPath(path: string): boolean {
  const lowerCasePath = path.toLowerCase();
  return lowerCasePath.endsWith(".mid") || lowerCasePath.endsWith(".midi");
}

function isSessionPath(path: string): boolean {
  return path.toLowerCase().endsWith(".cvsproj");
}

const isAudioPath = (path: string) =>
  REFERENCE_AUDIO_EXTENSIONS.some((extension) => path.toLowerCase().endsWith(`.${extension}`));

type Dropped = { readonly kind: "midi" | "session" | "audio"; readonly path: string };

/** Hands a drop to the handler for its kind. */
function deliver(kind: Dropped["kind"], path: string, handlers: FileDropHandlers): void {
  switch (kind) {
    case "midi":
      return handlers.onDrop(path);
    case "session":
      return handlers.onDropSession?.(path);
    case "audio":
      return handlers.onDropAudio?.(path.split(/[\\/]/).pop() ?? path, Promise.resolve(path));
  }
}

/**
 * Resolves one drop payload to a single action. A MIDI file wins over a session
 * file when both are present, matching the toolbar order (import is the primary
 * action) rather than silently doing both.
 */
export function resolveDroppedPath(paths: readonly string[]): Dropped | null {
  const midiPath = paths.find(isMidiPath);
  if (midiPath) {
    return { kind: "midi", path: midiPath };
  }
  const sessionPath = paths.find(isSessionPath);
  if (sessionPath) {
    return { kind: "session", path: sessionPath };
  }
  const audioPath = paths.find(isAudioPath);
  return audioPath ? { kind: "audio", path: audioPath } : null;
}

/**
 * Listens for native OS file drag-and-drop over the app window. Tauri 2
 * intercepts drag-and-drop at the webview level (see `onDragDropEvent`)
 * rather than firing ordinary HTML5 `dragover`/`drop` DOM events with real
 * filesystem paths, so this is the supported way to get an absolute path
 * back from a drop rather than a browser `File` with no path.
 *
 * Mirrors the "Import MIDI" button's own dialog filter (`extensions: ["mid", "midi"]`)
 * by silently ignoring a drop that contains no MIDI file, instead of
 * forwarding it to `import_midi` for the backend to reject -- the button
 * path structurally can't produce a non-MIDI selection, so drop shouldn't
 * surface an error for one either.
 */
export function listenForMidiFileDrop(handlers: FileDropHandlers): Promise<UnlistenFn> {
  return isBrowserRuntime()
    ? listenForBrowserFileDrop(handlers)
    : listenForNativeFileDrop(handlers);
}

function listenForNativeFileDrop(handlers: FileDropHandlers): Promise<UnlistenFn> {
  return getCurrentWebview().onDragDropEvent((event) => {
    switch (event.payload.type) {
      case "enter":
      case "over":
        handlers.onDragActive(true);
        break;
      case "drop": {
        handlers.onDragActive(false);
        const dropped = resolveDroppedPath(event.payload.paths);
        if (dropped) deliver(dropped.kind, dropped.path, handlers);
        break;
      }
      case "leave":
        handlers.onDragActive(false);
        break;
    }
  });
}

function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

/**
 * Browser-mode equivalent: ordinary HTML5 drag-and-drop over the window. The
 * browser yields `File` objects rather than paths, so the chosen file is
 * uploaded to the local server first and the handlers receive its workspace
 * path, exactly as they receive a filesystem path in the native app.
 */
function listenForBrowserFileDrop(handlers: FileDropHandlers): Promise<UnlistenFn> {
  // dragenter/dragleave fire for every child element crossed; count them so
  // the overlay only clears when the drag really leaves the window.
  let depth = 0;

  const onDragEnter = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    depth += 1;
    handlers.onDragActive(true);
  };
  const onDragOver = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    // Required, or the browser opens the dropped file itself.
    event.preventDefault();
  };
  const onDragLeave = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) handlers.onDragActive(false);
  };
  const onDrop = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    depth = 0;
    handlers.onDragActive(false);

    const files = Array.from(event.dataTransfer?.files ?? []);
    const dropped = resolveDroppedPath(files.map((file) => file.name));
    const file = dropped ? files.find((candidate) => candidate.name === dropped.path) : undefined;
    if (!dropped || !file) return;

    if (dropped.kind === "audio") {
      const path = uploadFileToWorkspace(file);
      // The receiver reports a failure, unless it has no use for the file.
      path.catch(() => {});
      handlers.onDropAudio?.(file.name, path);
      return;
    }
    void uploadFileToWorkspace(file)
      .then((path) => deliver(dropped.kind, path, handlers))
      .catch((error: unknown) => handlers.onError?.(error));
  };

  window.addEventListener("dragenter", onDragEnter);
  window.addEventListener("dragover", onDragOver);
  window.addEventListener("dragleave", onDragLeave);
  window.addEventListener("drop", onDrop);

  return Promise.resolve(() => {
    window.removeEventListener("dragenter", onDragEnter);
    window.removeEventListener("dragover", onDragOver);
    window.removeEventListener("dragleave", onDragLeave);
    window.removeEventListener("drop", onDrop);
  });
}
