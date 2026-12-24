import { describe, expect, it, vi } from "vitest";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { listenForMidiFileDrop, resolveDroppedPath } from "./dropImport";

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: vi.fn(),
}));

type DragDropHandler = (event: { payload: unknown }) => void;

function setUpWebviewMock() {
  let capturedHandler: DragDropHandler | undefined;
  const onDragDropEvent = vi.fn((handler: DragDropHandler) => {
    capturedHandler = handler;
    return Promise.resolve(vi.fn());
  });
  vi.mocked(getCurrentWebview).mockReturnValue({ onDragDropEvent } as never);

  return {
    fire: (payload: unknown) => capturedHandler?.({ payload }),
  };
}

describe("listenForMidiFileDrop", () => {
  it("reports drag-active on enter and over", async () => {
    const webview = setUpWebviewMock();
    const onDragActive = vi.fn();
    await listenForMidiFileDrop({ onDragActive, onDrop: vi.fn() });

    webview.fire({ type: "enter", paths: ["C:\\music\\song.mid"], position: {} });
    webview.fire({ type: "over", position: {} });

    expect(onDragActive).toHaveBeenNthCalledWith(1, true);
    expect(onDragActive).toHaveBeenNthCalledWith(2, true);
  });

  it("clears drag-active and imports the dropped MIDI path", async () => {
    const webview = setUpWebviewMock();
    const onDragActive = vi.fn();
    const onDrop = vi.fn();
    await listenForMidiFileDrop({ onDragActive, onDrop });

    webview.fire({ type: "drop", paths: ["C:\\music\\song.mid"], position: {} });

    expect(onDragActive).toHaveBeenCalledWith(false);
    expect(onDrop).toHaveBeenCalledWith("C:\\music\\song.mid");
  });

  it("ignores a drop with no MIDI file, without calling onDrop", async () => {
    const webview = setUpWebviewMock();
    const onDrop = vi.fn();
    await listenForMidiFileDrop({ onDragActive: vi.fn(), onDrop });

    webview.fire({ type: "drop", paths: ["C:\\images\\cover.png"], position: {} });

    expect(onDrop).not.toHaveBeenCalled();
  });

  it("picks the first MIDI path (case-insensitive extension) among several dropped files", async () => {
    const webview = setUpWebviewMock();
    const onDrop = vi.fn();
    await listenForMidiFileDrop({ onDragActive: vi.fn(), onDrop });

    webview.fire({
      type: "drop",
      paths: ["C:\\readme.txt", "C:\\music\\SONG.MIDI", "C:\\music\\other.mid"],
      position: {},
    });

    expect(onDrop).toHaveBeenCalledWith("C:\\music\\SONG.MIDI");
  });

  it("opens a dropped session file instead of importing it", async () => {
    const webview = setUpWebviewMock();
    const onDrop = vi.fn();
    const onDropSession = vi.fn();
    await listenForMidiFileDrop({ onDragActive: vi.fn(), onDrop, onDropSession });

    webview.fire({ type: "drop", paths: ["C:\\work\\boss.cvsproj"], position: {} });

    expect(onDrop).not.toHaveBeenCalled();
    expect(onDropSession).toHaveBeenCalledWith("C:\\work\\boss.cvsproj");
  });

  it("ignores a dropped session file when no session handler is provided", async () => {
    const webview = setUpWebviewMock();
    const onDrop = vi.fn();
    await listenForMidiFileDrop({ onDragActive: vi.fn(), onDrop });

    expect(() =>
      webview.fire({ type: "drop", paths: ["C:\\work\\boss.cvsproj"], position: {} }),
    ).not.toThrow();
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("reports drag-active false on leave", async () => {
    const webview = setUpWebviewMock();
    const onDragActive = vi.fn();
    await listenForMidiFileDrop({ onDragActive, onDrop: vi.fn() });

    webview.fire({ type: "leave" });

    expect(onDragActive).toHaveBeenCalledWith(false);
  });
});

describe("resolveDroppedPath", () => {
  it("returns nothing for a drop the app cannot act on", () => {
    expect(resolveDroppedPath(["C:\\images\\cover.png"])).toBeNull();
    expect(resolveDroppedPath([])).toBeNull();
  });

  it("recognizes both file kinds case-insensitively", () => {
    expect(resolveDroppedPath(["C:\\a\\SONG.MIDI"])).toEqual({
      kind: "midi",
      path: "C:\\a\\SONG.MIDI",
    });
    expect(resolveDroppedPath(["C:\\a\\Work.CVSProj"])).toEqual({
      kind: "session",
      path: "C:\\a\\Work.CVSProj",
    });
  });

  it("takes a recording when nothing else was dropped", async () => {
    expect(resolveDroppedPath(["C:\\a\\Theme.FLAC"])).toEqual({
      kind: "audio",
      path: "C:\\a\\Theme.FLAC",
    });
    expect(resolveDroppedPath(["C:\\a\\song.mp3", "C:\\a\\work.cvsproj"])?.kind).toBe("session");
    const webview = setUpWebviewMock();
    const [onDrop, onDropAudio] = [vi.fn(), vi.fn()];
    await listenForMidiFileDrop({ onDragActive: vi.fn(), onDrop, onDropAudio });
    webview.fire({ type: "drop", paths: ["C:\\a\\song.mp3"], position: {} });
    expect(onDropAudio).toHaveBeenCalledWith("song.mp3", expect.any(Promise));
    await expect(onDropAudio.mock.calls[0][1]).resolves.toBe("C:\\a\\song.mp3");
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("prefers a MIDI file when a drop carries both kinds", () => {
    expect(resolveDroppedPath(["C:\\a\\work.cvsproj", "C:\\a\\song.mid"])).toEqual({
      kind: "midi",
      path: "C:\\a\\song.mid",
    });
  });
});
