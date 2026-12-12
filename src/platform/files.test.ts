import { save } from "@tauri-apps/plugin-dialog";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseSaveTarget, uploadFileToWorkspace, workspaceFileUrl } from "./files";

vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(save).mockReset();
});

describe("chooseSaveTarget", () => {
  it("uses the native save dialog in Tauri", async () => {
    vi.mocked(save).mockResolvedValue("EXAMPLE_DIR/song-voices.mid");
    await expect(
      chooseSaveTarget("song-voices.mid", [{ name: "MIDI", extensions: ["mid"] }], "exports"),
    ).resolves.toBe("EXAMPLE_DIR/song-voices.mid");
    expect(save).toHaveBeenCalledWith({
      defaultPath: "song-voices.mid",
      filters: [{ name: "MIDI", extensions: ["mid"] }],
    });
  });

  it("returns a fresh workspace path in the requested area in browser mode", async () => {
    vi.stubGlobal("window", {});
    const target = await chooseSaveTarget("song-voices.mid", [], "exports");
    expect(target).toMatch(/^exports\/[^/]+\/song-voices\.mid$/);
    expect(save).not.toHaveBeenCalled();
  });
});

describe("uploadFileToWorkspace", () => {
  it("uploads the file bytes with its name and returns the workspace path", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ path: "uploads/x/my song.mid" })));
    vi.stubGlobal("fetch", fetchMock);
    const file = new File([new Uint8Array([1, 2, 3])], "my song.mid");

    await expect(uploadFileToWorkspace(file)).resolves.toBe("uploads/x/my song.mid");
    expect(fetchMock).toHaveBeenCalledWith("/api/uploads?name=my%20song.mid", {
      method: "POST",
      body: file,
    });
  });
});

describe("workspaceFileUrl", () => {
  it("encodes each path segment", () => {
    expect(workspaceFileUrl("exports/a b/song #1.mid")).toBe(
      "/api/files/exports/a%20b/song%20%231.mid",
    );
  });
});
