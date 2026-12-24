import { open, save } from "@tauri-apps/plugin-dialog";
import { BROWSER_API_BASE } from "./backend";
import { isBrowserRuntime } from "./runtime";

/**
 * File access that works in both hosts.
 *
 * The rest of the app works with *paths*: the native shell's dialogs return
 * real filesystem paths, and every backend command takes one. In browser mode
 * there is no filesystem path to give, so files are uploaded to the
 * browser-mode server, which stores them in its sandboxed workspace and names
 * them by a *workspace path* (for example `uploads/<id>/song.mid`). Commands
 * accept those paths exactly as they accept native ones, and written files
 * (exports, saved sessions) are handed back to the user as downloads.
 */

export interface FileFilter {
  readonly name: string;
  readonly extensions: readonly string[];
}

/** Which workspace area a browser-mode save lands in. */
export type SaveArea = "exports" | "sessions";

/** The dialog plugin's filter type wants mutable arrays; copy rather than cast. */
function toDialogFilters(filters: readonly FileFilter[]) {
  return filters.map((filter) => ({ name: filter.name, extensions: [...filter.extensions] }));
}

function acceptAttribute(filters: readonly FileFilter[]): string {
  return filters
    .flatMap((filter) => filter.extensions.map((extension) => `.${extension}`))
    .join(",");
}

/** Uploads one browser `File` and resolves its workspace path. */
export async function uploadFileToWorkspace(file: File): Promise<string> {
  const response = await fetch(
    `${BROWSER_API_BASE}/uploads?name=${encodeURIComponent(file.name)}`,
    { method: "POST", body: file },
  );
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok || typeof body !== "object" || body === null || !("path" in body)) {
    throw body ?? { code: "UPLOAD_FAILED", message: "The file could not be uploaded." };
  }
  return String(body.path);
}

function chooseBrowserFile(filters: readonly FileFilter[]): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = acceptAttribute(filters);
    input.style.display = "none";
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) {
        return;
      }
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => finish(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => finish(null));
    document.body.append(input);
    input.click();
  });
}

/** A file on its way: natively its path is known at once, in a browser after the upload. */
export interface ArrivingFile {
  readonly name: string;
  readonly path: Promise<string>;
}

/** Asks the user for one existing file, and answers as soon as it is chosen. */
export async function chooseFile(filters: readonly FileFilter[]): Promise<ArrivingFile | null> {
  if (!isBrowserRuntime()) {
    const selected = await open({ multiple: false, filters: toDialogFilters(filters) });
    return selected === null
      ? null
      : { name: selected.split(/[\\/]/).pop() ?? selected, path: Promise.resolve(selected) };
  }
  const file = await chooseBrowserFile(filters);
  return file && { name: file.name, path: uploadFileToWorkspace(file) };
}

/**
 * Asks the user for one existing file. Resolves a path the backend can read,
 * or `null` if the user cancelled.
 */
export async function pickFile(filters: readonly FileFilter[]): Promise<string | null> {
  return (await chooseFile(filters))?.path ?? null;
}

function uniqueFolder(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Asks where to write a new file. Native: a save dialog (`null` on cancel).
 * Browser: a fresh workspace path under `area`; the browser's own download
 * flow (see {@link deliverSavedFile}) is where the user chooses the location.
 */
export async function chooseSaveTarget(
  defaultName: string,
  filters: readonly FileFilter[],
  area: SaveArea,
): Promise<string | null> {
  if (!isBrowserRuntime()) {
    const selected = await save({ defaultPath: defaultName, filters: toDialogFilters(filters) });
    return selected === null ? null : selected;
  }
  return `${area}/${uniqueFolder()}/${defaultName}`;
}

/** The URL that downloads a workspace file from the browser-mode server. */
export function workspaceFileUrl(workspacePath: string): string {
  return `${BROWSER_API_BASE}/files/${workspacePath.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * After a backend command has written `path`, gives the file to the user.
 * Native: nothing to do, the file is already where they chose. Browser: starts
 * a download of the server's copy.
 */
export function deliverSavedFile(path: string): void {
  if (!isBrowserRuntime()) {
    return;
  }
  const link = document.createElement("a");
  link.href = workspaceFileUrl(path);
  link.download = path.split("/").pop() ?? "download";
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
}
