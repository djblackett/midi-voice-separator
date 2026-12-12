import { invoke } from "@tauri-apps/api/core";
import { isBrowserRuntime } from "./runtime";

/** Base path of the browser-mode server's API (same origin; Vite proxies it in dev). */
export const BROWSER_API_BASE = "/api";

/**
 * Runs one backend command. Tauri gets the call through IPC; in browser mode
 * the same command name and camelCase argument object are POSTed to the
 * localhost server, which dispatches to the same engine operation the native
 * shell would. A rejected promise always carries the backend's
 * `{ code, message }` error shape when the backend produced one.
 */
export async function invokeBackend<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (!isBrowserRuntime()) {
    return args === undefined ? invoke<T>(command) : invoke<T>(command, args);
  }

  let response: Response;
  try {
    response = await fetch(`${BROWSER_API_BASE}/invoke/${encodeURIComponent(command)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args ?? {}),
    });
  } catch {
    throw {
      code: "BACKEND_UNREACHABLE",
      message:
        "The browser-mode server is not reachable. Start it with `npm run browser` (or `npm run browser:dev`).",
    };
  }

  const text = await response.text();
  let body: unknown = null;
  if (text.length > 0) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    throw (
      body ?? {
        code: "BACKEND_ERROR",
        message: `The browser-mode server returned HTTP ${response.status}.`,
      }
    );
  }
  return body as T;
}
