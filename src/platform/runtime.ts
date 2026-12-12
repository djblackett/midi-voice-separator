/**
 * Which host the frontend is running in.
 *
 * - `tauri`: the native desktop shell. Tauri injects `__TAURI_INTERNALS__`
 *   before any app script runs, so its presence is a reliable signal. The
 *   mocked-IPC Playwright suite (`e2e/fixtures/tauriMock.ts`) injects the same
 *   global and therefore exercises this path.
 * - `browser`: a plain browser talking to the localhost browser-mode server
 *   (`crates/browser-server`) over `/api`.
 *
 * Outside any window (unit tests under Node) the answer is `tauri`, so tests
 * that mock `@tauri-apps/*` keep exercising the code they were written for.
 */
export type PlatformRuntime = "tauri" | "browser";

export function detectRuntime(): PlatformRuntime {
  if (typeof window === "undefined") {
    return "tauri";
  }
  return "__TAURI_INTERNALS__" in window ? "tauri" : "browser";
}

export function isBrowserRuntime(): boolean {
  return detectRuntime() === "browser";
}
