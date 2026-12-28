/**
 * The musician's own record of how the tools do on real music. Off until switched on, and
 * kept by this browser (or native window) only: it never leaves it except as a file the
 * musician saves. It holds note ids and a fingerprint of the notes, and no file name,
 * track name or music.
 */
export const VERDICTS = [
  { id: "correct", label: "Correct" },
  { id: "partial", label: "Partly correct" },
  { id: "excess", label: "Too many unrelated notes" },
  { id: "missing", label: "Expected notes missing" },
  { id: "useful-anyway", label: "Useful despite mistakes" },
  { id: "not-useful", label: "Not musically useful" },
  { id: "no-result", label: "No result" },
] as const;
export type Verdict = (typeof VERDICTS)[number]["id"];

/** Asked apart from correctness: a wrong answer can save work, a right one can be no help. */
export const USEFULNESS = [
  { id: "saved", label: "Saved me work" },
  { id: "neutral", label: "Made no difference" },
  { id: "cost", label: "Cost me work" },
] as const;
export type Usefulness = (typeof USEFULNESS)[number]["id"];

export interface RunContext {
  readonly focused: boolean;
  readonly playing: boolean;
  readonly looping: boolean;
  readonly selectedBefore: number;
  readonly tracks: number;
  readonly unassigned: number;
}

/** What a tool was asked and what it answered. */
export interface ToolRun {
  /** "select:connected", "suggestion:repeats". */
  readonly tool: string;
  readonly version: string;
  /** Which notes the tool could see: "all", "focused track". */
  readonly scope: string;
  readonly parameters: Readonly<Record<string, string | number | boolean>>;
  readonly seedIds: readonly string[];
  readonly noteIds: readonly string[];
  readonly milliseconds: number;
  /** Runs about the same thing replace each other until one is rated. */
  readonly subject: string;
}

export interface RunOutcome {
  readonly kind: "assigned" | "dismissed";
  /** Found notes that went to a track, and how that differs from what was found. */
  readonly accepted: number;
  readonly addedIds: readonly string[];
  readonly leftOutIds: readonly string[];
}

export interface Observation extends ToolRun {
  readonly id: number;
  readonly at: string;
  /** Fingerprint of the notes the tool ran on. */
  readonly document: string;
  readonly context: RunContext;
  /** The list of ids is cut at a limit; this is not. */
  readonly noteCount: number;
  readonly outcome: RunOutcome | null;
  readonly verdict: Verdict | null;
  readonly usefulness: Usefulness | null;
  readonly comment: string;
}

export interface ToolLog {
  readonly recording: boolean;
  readonly nextId: number;
  readonly observations: readonly Observation[];
}

export const EMPTY_LOG: ToolLog = { recording: false, nextId: 1, observations: [] };
export const MAX_OBSERVATIONS = 300;
export const MAX_IDS = 400;
const MAX_COMMENT = 500;

export const isRated = ({ verdict, usefulness, comment }: Observation) =>
  verdict !== null || usefulness !== null || comment !== "";

const lastRun = ({ observations }: ToolLog): Observation | undefined =>
  observations[observations.length - 1];

/** Drops the oldest unrated runs first, as those say the least. */
function trimmed(observations: readonly Observation[]): readonly Observation[] {
  let excess = observations.length - MAX_OBSERVATIONS;
  if (excess <= 0) return observations;
  const kept = observations.filter((entry) => {
    if (excess <= 0 || isRated(entry)) return true;
    excess -= 1;
    return false;
  });
  return kept.slice(-MAX_OBSERVATIONS);
}

export function recordRun(
  log: ToolLog,
  run: ToolRun,
  about: { readonly at: string; readonly document: string; readonly context: RunContext },
): ToolLog {
  if (!log.recording) return log;
  const last = lastRun(log);
  const replaces =
    last !== undefined &&
    !isRated(last) &&
    last.outcome === null &&
    last.tool === run.tool &&
    last.subject === run.subject &&
    last.document === about.document;
  const entry: Observation = {
    ...run,
    seedIds: run.seedIds.slice(0, MAX_IDS),
    noteIds: run.noteIds.slice(0, MAX_IDS),
    noteCount: run.noteIds.length,
    id: log.nextId,
    ...about,
    outcome: null,
    verdict: null,
    usefulness: null,
    comment: "",
  };
  const before = replaces ? log.observations.slice(0, -1) : log.observations;
  return { ...log, nextId: log.nextId + 1, observations: trimmed([...before, entry]) };
}

/** Notes went to a track: the last run about some of them is what led there. */
export function settleRun(log: ToolLog, noteIds: readonly string[], document: string): ToolLog {
  if (!log.recording) return log;
  const last = lastRun(log);
  if (!last || last.outcome !== null || last.document !== document) return log;
  // A list that was cut short cannot say what was left out.
  if (last.noteCount > last.noteIds.length) return log;
  const moved = new Set(noteIds);
  const found = new Set(last.noteIds);
  const accepted = last.noteIds.filter((id) => moved.has(id)).length;
  if (accepted === 0) return log;
  return withEntry(log, last.id, {
    outcome: {
      kind: "assigned",
      accepted,
      addedIds: noteIds.filter((id) => !found.has(id)).slice(0, MAX_IDS),
      leftOutIds: last.noteIds.filter((id) => !moved.has(id)),
    },
  });
}

export function dismissRun(log: ToolLog, subject: string): ToolLog {
  const last = lastRun(log);
  if (!last || last.subject !== subject || last.outcome !== null) return log;
  return withEntry(log, last.id, {
    outcome: { kind: "dismissed", accepted: 0, addedIds: [], leftOutIds: last.noteIds },
  });
}

function withEntry(log: ToolLog, id: number, changes: Partial<Observation>): ToolLog {
  return {
    ...log,
    observations: log.observations.map((entry) =>
      entry.id === id ? { ...entry, ...changes } : entry,
    ),
  };
}

export function rateRun(
  log: ToolLog,
  id: number,
  rating: Partial<Pick<Observation, "verdict" | "usefulness" | "comment">>,
): ToolLog {
  const { comment } = rating;
  return withEntry(
    log,
    id,
    comment === undefined ? rating : { ...rating, comment: comment.slice(0, MAX_COMMENT) },
  );
}

/** Per tool: how often it was rated, and how. Counts only; a handful of runs is no statistic. */
export function summarize(observations: readonly Observation[]) {
  const tools = new Map<
    string,
    { runs: number; rated: number; verdicts: Partial<Record<Verdict, number>>; saved: number }
  >();
  for (const entry of observations) {
    const row = tools.get(entry.tool) ?? { runs: 0, rated: 0, verdicts: {}, saved: 0 };
    row.runs += 1;
    if (isRated(entry)) row.rated += 1;
    if (entry.verdict) row.verdicts[entry.verdict] = (row.verdicts[entry.verdict] ?? 0) + 1;
    if (entry.usefulness === "saved") row.saved += 1;
    tools.set(entry.tool, row);
  }
  return Object.fromEntries([...tools].sort(([a], [b]) => a.localeCompare(b)));
}

/** The laboratory's report file, holding tool observations instead of an analysis. */
export function toolReport({ observations }: ToolLog, createdAt: string): string {
  return JSON.stringify(
    {
      kind: "chiptune-voice-separator.analysis-report",
      schemaVersion: 1,
      createdAt,
      section: "tool-observations",
      note: "Personal observations, not ground truth. Note ids refer to the MIDI file whose notes have the given fingerprint.",
      summary: summarize(observations),
      observations: observations,
    },
    null,
    2,
  );
}

const STORAGE_KEY = "chiptune-voice-separator.tool-log";
const EXPERIMENTS_KEY = "chiptune-voice-separator.experiments";

/** Storage can be missing or refuse (private windows, policy). */
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isObservation = (value: unknown): value is Observation => {
  const entry = value as Partial<Observation> | null;
  return (
    typeof entry === "object" &&
    entry !== null &&
    typeof entry.id === "number" &&
    typeof entry.tool === "string" &&
    typeof entry.document === "string" &&
    typeof entry.noteCount === "number" &&
    typeof entry.comment === "string" &&
    Array.isArray(entry.noteIds) &&
    Array.isArray(entry.seedIds)
  );
};

export function loadToolLog(from: Pick<Storage, "getItem"> | null = storage()): ToolLog {
  try {
    const saved = JSON.parse(from?.getItem(STORAGE_KEY) ?? "null") as Partial<ToolLog> | null;
    if (!saved || !Array.isArray(saved.observations)) return EMPTY_LOG;
    const observations = saved.observations.filter(isObservation).slice(-MAX_OBSERVATIONS);
    return {
      recording: saved.recording === true,
      nextId: observations.reduce((next, { id }) => Math.max(next, id + 1), 1),
      observations,
    };
  } catch {
    return EMPTY_LOG;
  }
}

/** Whether it could be kept; if not, the log lasts until the application closes. */
export function saveToolLog(
  log: ToolLog,
  to: Pick<Storage, "setItem"> | null = storage(),
): boolean {
  try {
    if (!to) return false;
    to.setItem(STORAGE_KEY, JSON.stringify(log));
    return true;
  } catch {
    return false;
  }
}

/** Whether tools that have not proven themselves are offered at all. Off by default. */
export function loadExperiments(from: Pick<Storage, "getItem"> | null = storage()): boolean {
  try {
    return from?.getItem(EXPERIMENTS_KEY) === "on";
  } catch {
    return false;
  }
}

export function saveExperiments(
  on: boolean,
  to: Pick<Storage, "setItem"> | null = storage(),
): void {
  try {
    to?.setItem(EXPERIMENTS_KEY, on ? "on" : "off");
  } catch {
    // It still applies until the application closes.
  }
}
