import {
  MAX_SYNC_POINTS,
  UNALIGNED,
  type ReferenceAlignment,
  type SyncPoint,
} from "../../domain/audio/referenceAlignment";

/**
 * What a session remembers of its recording: where the file is, how to recognize it, and
 * how it lies against the score. Never sound, decoded samples or waveform data.
 */
export interface ReferenceLink {
  /** The full path (native) or workspace path (browser) when it was attached or last saved. */
  readonly path: string;
  /** The same file as seen from the session's folder, `/`-separated. */
  readonly relativePath: string | null;
  readonly fileName: string;
  readonly byteLength: number;
  readonly sha256: string | null;
  readonly durationSeconds: number;
  readonly alignment: ReferenceAlignment;
  /**
   * Where opening the session found the file, if that is not `path`. Not written as
   * such, and no reason to call the session changed: the next save simply records it.
   */
  readonly foundAt?: string;
}

/** The link as a session saved at `sessionPath` should hold it. */
export function linkForSaving(link: ReferenceLink, sessionPath: string | null): ReferenceLink {
  const { foundAt, ...saved } = link;
  const path = foundAt ?? link.path;
  return {
    ...saved,
    path,
    relativePath: sessionPath === null ? link.relativePath : relativePathFrom(sessionPath, path),
  };
}

/** What makes two links different work. */
export const linkKey = (link: ReferenceLink | null | undefined): string =>
  link ? JSON.stringify([link.path, link.byteLength, link.sha256, link.alignment]) : "";

const ROOT = /^(?:[a-z]:[\\/]|[\\/]{2}[^\\/]+[\\/]+[^\\/]+|\/)/i;

function splitPath(path: string) {
  const root = ROOT.exec(path)?.[0] ?? "";
  // Only Windows paths have backslashes as separators and ignore case.
  const isWindows = root !== "/" && root !== "";
  return {
    root: root.replace(/[\\/]+$/, "").toLowerCase(),
    isWindows,
    parts: path
      .slice(root.length)
      .split(isWindows ? /[\\/]+/ : /\/+/)
      .filter((part) => part !== ""),
  };
}

/** `file` as seen from the folder of `sessionPath`, or `null` when they share no root. */
export function relativePathFrom(sessionPath: string, file: string): string | null {
  const from = splitPath(sessionPath);
  const to = splitPath(file);
  if (from.root !== to.root || from.isWindows !== to.isWindows) return null;
  const folder = from.parts.slice(0, -1);
  const same = (left: string, right: string) =>
    from.isWindows ? left.toLowerCase() === right.toLowerCase() : left === right;
  let shared = 0;
  while (
    shared < folder.length &&
    shared < to.parts.length - 1 &&
    same(folder[shared], to.parts[shared])
  ) {
    shared += 1;
  }
  return [...folder.slice(shared).map(() => ".."), ...to.parts.slice(shared)].join("/");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Damaged points are left out one by one. Whether the rest can be used depends on the
 * tempo map and is decided where that is known (`usableAlignment`).
 */
function readAlignment(value: unknown): ReferenceAlignment {
  if (!isRecord(value)) return UNALIGNED;
  const points: SyncPoint[] = [];
  const entries = (Array.isArray(value.points) ? value.points : [])
    .filter(isRecord)
    .sort((left, right) => Number(left.tick) - Number(right.tick));
  for (const { tick, audioSeconds } of entries) {
    const last = points[points.length - 1];
    if (
      Number.isSafeInteger(tick) &&
      (tick as number) >= 0 &&
      isNumber(audioSeconds) &&
      (!last || ((tick as number) > last.tick && audioSeconds > last.audioSeconds)) &&
      points.length < MAX_SYNC_POINTS
    ) {
      points.push({ tick: tick as number, audioSeconds });
    }
  }
  return { offsetSeconds: isNumber(value.offsetSeconds) ? value.offsetSeconds : 0, points };
}

/** `null` when there is no recording or nothing that could lead to one. */
export function readReferenceLink(value: unknown): ReferenceLink | null {
  if (!isRecord(value) || typeof value.path !== "string" || value.path.trim() === "") return null;
  const { path } = value;
  return {
    path,
    relativePath: typeof value.relativePath === "string" ? value.relativePath : null,
    fileName:
      typeof value.fileName === "string" && value.fileName !== ""
        ? value.fileName
        : (path.split(/[\\/]/).pop() ?? path),
    byteLength: isNumber(value.byteLength) ? value.byteLength : 0,
    sha256: typeof value.sha256 === "string" ? value.sha256 : null,
    durationSeconds: isNumber(value.durationSeconds) ? value.durationSeconds : 0,
    alignment: readAlignment(value.alignment),
  };
}
