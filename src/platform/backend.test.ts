import { invoke } from "@tauri-apps/api/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { invokeBackend } from "./backend";
import { detectRuntime } from "./runtime";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(invoke).mockReset();
});

describe("detectRuntime", () => {
  it("is tauri outside a window and when the Tauri internals are present", () => {
    expect(detectRuntime()).toBe("tauri");
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    expect(detectRuntime()).toBe("tauri");
  });

  it("is browser in a plain browser window", () => {
    vi.stubGlobal("window", {});
    expect(detectRuntime()).toBe("browser");
  });
});

describe("invokeBackend", () => {
  it("uses Tauri IPC in the native runtime", async () => {
    vi.mocked(invoke).mockResolvedValue("ok");
    await expect(invokeBackend("import_midi", { path: "song.mid" })).resolves.toBe("ok");
    expect(invoke).toHaveBeenCalledWith("import_midi", { path: "song.mid" });
  });

  it("posts the same command and arguments to the browser-mode server", async () => {
    vi.stubGlobal("window", {});
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { status: "ready" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(invokeBackend("import_midi", { path: "uploads/a/song.mid" })).resolves.toEqual({
      status: "ready",
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/invoke/import_midi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "uploads/a/song.mid" }),
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("rejects with the engine's structured error", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(422, { code: "INVALID_MIDI", message: "Not a MIDI file." }),
        ),
    );

    await expect(invokeBackend("import_midi", { path: "uploads/a/x.mid" })).rejects.toEqual({
      code: "INVALID_MIDI",
      message: "Not a MIDI file.",
    });
  });

  it("reports an unreachable server with a helpful structured error", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(invokeBackend("backend_status")).rejects.toMatchObject({
      code: "BACKEND_UNREACHABLE",
    });
  });
});
