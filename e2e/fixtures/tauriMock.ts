import type { Page } from "@playwright/test";
import type { MidiNote, MidiProject, MidiVoice } from "../../src/domain/midi/midiProject";
import type {
  AssignmentEvaluationRequest,
  AssignmentMetricComponent,
  AssignmentMetricReport,
} from "../../src/domain/midi/assignmentMetric";
import type {
  CrossImportComparisonRequest,
  CrossImportComparisonResponse,
  RoundTripVerificationReport,
} from "../../src/lib/tauri/commands";
import type { HarmonyReading } from "../../src/domain/midi/harmonyReading";

/**
 * Fakes the Tauri IPC boundary so Playwright can drive the real frontend
 * bundle (served by the Vite dev server) without a native Tauri window --
 * no `tauri-driver`/WebDriver is configured for this project. This matches
 * `@tauri-apps/api/core`'s `invoke(cmd, args)` -> `window.__TAURI_INTERNALS__.invoke(cmd, args)`
 * contract and `@tauri-apps/plugin-dialog`'s `plugin:dialog|open`/`|save`
 * commands.
 *
 * Only the native OS boundary (file dialog, Rust IPC) is substituted --
 * every test still exercises the real production frontend code. Register
 * this before `page.goto`, since it relies on `page.exposeFunction` and
 * `page.addInitScript` both being present for the page's first script
 * execution.
 */
export interface ReassignArgs {
  project: MidiProject;
  locked: Record<string, string>;
  maxVoiceCount: number | null;
  strategy: string;
  mode: string;
}

export interface CommandError {
  code: string;
  message: string;
}

export interface TauriMockOptions {
  importedProject: MidiProject;
  /** Called for the "Re-run separation" command; defaults to a no-op (returns the project unchanged). */
  reassign?: (args: ReassignArgs) => MidiProject | Promise<MidiProject>;
  /** Called for the derived assignment-cost command; defaults to a deterministic minimal report. */
  evaluateAssignment?: (
    request: AssignmentEvaluationRequest,
  ) => AssignmentMetricReport | Promise<AssignmentMetricReport>;
  compareExternal?: (
    request: CrossImportComparisonRequest,
  ) => CrossImportComparisonResponse | Promise<CrossImportComparisonResponse>;
  /** Answer to `read_harmony`; defaults to a reading that names nothing. */
  harmony?: HarmonyReading | CommandError;
  importPath?: string;
  exportPath?: string;
  /** Report returned by `export_midi`; defaults to a verified report for the mock project. */
  exportVerification?: RoundTripVerificationReport;
  /** When set, `import_midi` rejects with this instead of resolving `importedProject`. */
  importError?: CommandError;
  /** When set, `export_midi` rejects with this instead of resolving a success result. */
  exportError?: CommandError;
  /** When set, `reassign_voices` rejects with this instead of calling `reassign`. */
  reassignError?: CommandError;
  compareExternalError?: CommandError;
  /** Destination returned by the `.cvsproj` save dialog. */
  sessionSavePath?: string;
  /** Path returned by the `.cvsproj` open dialog; defaults to `sessionSavePath`. */
  sessionOpenPath?: string;
  /** Session files present before the test starts, keyed by path. */
  sessionFiles?: Record<string, string>;
  /** An autosave found on startup, in its own recovery slot (`mock-slot`). */
  recovery?: { sessionPath: string | null; savedAt: number; contents: string } | null;
  recentSessions?: readonly {
    path: string;
    fileName: string;
    savedAt: number;
    summary: {
      fileName: string;
      noteCount: number;
      voiceCount: number;
      snapshotCount: number;
      hasComparison: boolean;
    };
  }[];
  /** Recordings on disk, as base64 by path. The file dialog answers with the first one. */
  audioFiles?: Record<string, string>;
  /** When set, `save_session` rejects with this. */
  sessionSaveError?: CommandError;
  /**
   * Answer given to every native confirm dialog (the unsaved-changes guard).
   * Defaults to `true` (proceed), so specs that do not care about the guard
   * behave as they did before it existed.
   */
  confirmResponse?: boolean;
}

export async function installFakeTauri(page: Page, options: TauriMockOptions): Promise<void> {
  const importPath = options.importPath ?? "C:/fake/fixture.mid";
  const exportPath = options.exportPath ?? "C:/fake/out.mid";
  const sessionSavePath = options.sessionSavePath ?? "C:/fake/session.cvsproj";
  const sessionOpenPath = options.sessionOpenPath ?? sessionSavePath;

  await page.exposeFunction("__fakeReassign", (args: ReassignArgs) =>
    options.reassign ? options.reassign(args) : args.project,
  );
  await page.exposeFunction("__fakeEvaluateAssignment", (request: AssignmentEvaluationRequest) =>
    options.evaluateAssignment
      ? options.evaluateAssignment(request)
      : buildAssignmentMetricReport(request),
  );
  await page.exposeFunction("__fakeCompareExternal", (request: CrossImportComparisonRequest) => {
    if (!options.compareExternal) {
      throw new Error("Unhandled fake external comparison");
    }
    return options.compareExternal(request);
  });

  await page.addInitScript(
    ({
      importedProject,
      importPath,
      exportPath,
      exportVerification,
      importError,
      exportError,
      reassignError,
      compareExternalError,
      sessionSavePath,
      sessionOpenPath,
      sessionFiles,
      recovery,
      recentSessions,
      sessionSaveError,
      confirmResponse,
      harmony,
      audioFiles,
    }) => {
      // A real in-memory session filesystem, so a save followed by an open in
      // the same test round-trips the actual payload the app wrote rather than
      // a canned fixture. Backed by sessionStorage so it survives a
      // `page.reload()` the way a real filesystem would -- the init script
      // itself re-runs on every navigation.
      const STORE_KEY = "__fakeSessionFs";
      interface FakeRecovery {
        slotId: string;
        sessionPath: string | null;
        savedAt: number;
        contents: string;
        discardedAt: number | null;
      }
      interface FakeSessionFs {
        files: Record<string, string>;
        recoveries: Record<string, FakeRecovery>;
        recent: typeof recentSessions;
      }
      const readFs = (): FakeSessionFs => {
        try {
          const stored = window.sessionStorage.getItem(STORE_KEY);
          if (stored) {
            return JSON.parse(stored) as FakeSessionFs;
          }
        } catch {
          // Fall through to the seeded state.
        }
        return {
          files: { ...sessionFiles },
          recoveries: recovery
            ? { "mock-slot": { ...recovery, slotId: "mock-slot", discardedAt: null } }
            : {},
          recent: [...(recentSessions ?? [])],
        };
      };
      const writeFs = (next: FakeSessionFs) => {
        try {
          window.sessionStorage.setItem(STORE_KEY, JSON.stringify(next));
        } catch {
          // Storage is unavailable; the in-memory copy still serves this page.
        }
        fs = next;
      };
      let fs = readFs();
      writeFs(fs);

      const summarizeSession = (path: string) => {
        try {
          const parsed = JSON.parse(fs.files[path] ?? "") as {
            savedAt?: number;
            summary?: Record<string, unknown>;
          };
          return {
            savedAt: parsed.savedAt ?? 0,
            summary: parsed.summary ?? {
              fileName: "",
              noteCount: 0,
              voiceCount: 0,
              snapshotCount: 0,
              hasComparison: false,
            },
          };
        } catch {
          return {
            savedAt: 0,
            summary: {
              fileName: "",
              noteCount: 0,
              voiceCount: 0,
              snapshotCount: 0,
              hasComparison: false,
            },
          };
        }
      };

      // Exposed so specs can assert a guard actually asked, and what it asked.
      const confirmPrompts: string[] = [];
      (window as unknown as { __confirmPrompts: string[] }).__confirmPrompts = confirmPrompts;

      const isDialogFor = (args: unknown, extension: string) =>
        (args as { options?: { filters?: { extensions?: string[] }[] } })?.options?.filters?.some(
          (filter) => filter.extensions?.includes(extension),
        ) ?? false;
      const isSessionDialog = (args: unknown) => isDialogFor(args, "cvsproj");

      (
        window as unknown as { __TAURI_EVENT_PLUGIN_INTERNALS__: unknown }
      ).__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
      (
        window as unknown as {
          __TAURI_INTERNALS__: {
            transformCallback: (cb: unknown) => unknown;
            metadata: { currentWebview: { label: string }; currentWindow: { label: string } };
            invoke: (cmd: string, args: unknown) => Promise<unknown>;
          };
        }
      ).__TAURI_INTERNALS__ = {
        transformCallback: (cb) => cb,
        metadata: {
          currentWebview: { label: "main" },
          currentWindow: { label: "main" },
        },
        invoke: async (cmd, args) => {
          if (cmd === "backend_status") {
            return { status: "ready", application: "chiptune-voice-separator" };
          }
          if (cmd === "import_midi") {
            if (importError) {
              throw importError;
            }
            return {
              project: importedProject,
              provenance: { kind: "imported", algorithmVersion: 1 },
            };
          }
          if (cmd === "plugin:dialog|open" && isDialogFor(args, "flac")) {
            return Object.keys(audioFiles)[0] ?? null;
          }
          if (cmd === "locate_reference_audio") {
            const { path } = (args as { request: { path: string } }).request;
            const contents = audioFiles[path];
            return contents === undefined ? null : { path, byteLength: atob(contents).length };
          }
          if (cmd === "read_reference_audio") {
            const contents = audioFiles[(args as { path: string }).path];
            if (contents === undefined) {
              throw { code: "FILE_NOT_FOUND", message: "The recording could not be found." };
            }
            return Uint8Array.from(atob(contents), (char) => char.charCodeAt(0)).buffer;
          }
          if (cmd === "plugin:dialog|open") {
            return isSessionDialog(args) ? sessionOpenPath : importPath;
          }
          if (cmd === "plugin:dialog|save") {
            return isSessionDialog(args) ? sessionSavePath : exportPath;
          }
          if (cmd === "plugin:dialog|message") {
            // `confirm()` resolves true when the reply equals the OK label.
            confirmPrompts.push(String((args as { message?: string }).message ?? ""));
            return confirmResponse === false ? "Cancel" : "Ok";
          }
          if (cmd === "save_session") {
            if (sessionSaveError) {
              throw sessionSaveError;
            }
            const { path, contents } = args as { path: string; contents: string };
            writeFs({ ...fs, files: { ...fs.files, [path]: contents } });
            return { path, byteLength: contents.length };
          }
          if (cmd === "load_session") {
            const { path } = args as { path: string };
            const contents = fs.files[path];
            if (contents === undefined) {
              throw { code: "FILE_NOT_FOUND", message: "The session file could not be found." };
            }
            return contents;
          }
          if (cmd === "write_session_recovery") {
            const { slotId, sessionPath, contents } = args as {
              slotId: string;
              sessionPath: string | null;
              contents: string;
            };
            const savedAt = Date.now();
            writeFs({
              ...fs,
              recoveries: {
                ...fs.recoveries,
                [slotId]: { slotId, sessionPath, savedAt, contents, discardedAt: null },
              },
            });
            return { savedAt, byteLength: contents.length };
          }
          if (cmd === "list_session_recoveries") {
            return Object.values(fs.recoveries)
              .sort((left, right) => right.savedAt - left.savedAt)
              .map((entry) => {
                let summary = {
                  fileName: "",
                  noteCount: 0,
                  voiceCount: 0,
                  snapshotCount: 0,
                  hasComparison: false,
                };
                try {
                  summary = JSON.parse(entry.contents).summary ?? summary;
                } catch {
                  // An unparseable payload lists with an empty summary.
                }
                return {
                  slotId: entry.slotId,
                  sessionPath: entry.sessionPath,
                  sessionPathExists:
                    entry.sessionPath !== null && fs.files[entry.sessionPath] !== undefined,
                  savedAt: entry.savedAt,
                  byteLength: entry.contents.length,
                  summary,
                  status: "ok",
                  discardedAt: entry.discardedAt,
                };
              });
          }
          if (cmd === "read_session_recovery") {
            const { slotId } = args as { slotId: string };
            const entry = fs.recoveries[slotId];
            return entry
              ? {
                  slotId,
                  sessionPath: entry.sessionPath,
                  savedAt: entry.savedAt,
                  contents: entry.contents,
                  fromOlderCopy: false,
                }
              : null;
          }
          if (cmd === "discard_session_recovery") {
            const { slotId } = args as { slotId: string };
            const entry = fs.recoveries[slotId];
            if (entry) {
              writeFs({
                ...fs,
                recoveries: { ...fs.recoveries, [slotId]: { ...entry, discardedAt: Date.now() } },
              });
            }
            return null;
          }
          if (cmd === "delete_session_recovery") {
            const { slotId } = args as { slotId: string };
            const recoveries = { ...fs.recoveries };
            delete recoveries[slotId];
            writeFs({ ...fs, recoveries });
            return null;
          }
          if (cmd === "list_recent_sessions") {
            return fs.recent;
          }
          if (cmd === "record_recent_session") {
            const { path } = args as { path: string };
            const { savedAt, summary } = summarizeSession(path);
            writeFs({
              ...fs,
              recent: [
                {
                  path,
                  fileName: path.split(/[\\/]/).pop() ?? path,
                  savedAt,
                  summary: summary as never,
                },
                ...(fs.recent ?? []).filter((entry) => entry.path !== path),
              ],
            });
            return fs.recent;
          }
          if (cmd === "forget_recent_session") {
            const { path } = args as { path: string };
            writeFs({ ...fs, recent: (fs.recent ?? []).filter((entry) => entry.path !== path) });
            return fs.recent;
          }
          if (cmd === "plugin:event|listen" || cmd === "plugin:event|unlisten") {
            return 0;
          }
          if (cmd === "export_midi") {
            if (exportError) {
              throw exportError;
            }
            const project = (args as { project: { notes: unknown[]; voices: unknown[] } }).project;
            return {
              path: exportPath,
              trackCount: project.voices.length + 1,
              noteCount: project.notes.length,
              verification: exportVerification ?? {
                verifierVersion: 1,
                matcherVersion: 1,
                policy: "STRICT_ROUND_TRIP_V1",
                status: "VERIFIED",
                noteSummary: {
                  expectedNoteCount: project.notes.length,
                  reimportedNoteCount: project.notes.length,
                  exactMatchMultiplicity: project.notes.length,
                  contentPreserved: true,
                  ambiguousExactGroupCount: 0,
                  missingExpected: [],
                  unexpectedReimported: [],
                },
                voicePartition: {
                  unambiguousPairCount: project.notes.length,
                  ambiguousDuplicateGroupCount: 0,
                  comparable: true,
                  preserved: true,
                },
                metadata: {
                  ppqPreserved: true,
                  durationPreserved: true,
                  tempoMapPreserved: true,
                  timeSignaturesPreserved: true,
                },
                differences: [],
              },
            };
          }
          if (cmd === "read_harmony") {
            if (harmony && "code" in harmony) {
              throw harmony;
            }
            return harmony ?? { frameTicks: 120, spans: [], tonality: [] };
          }
          if (cmd === "cancel_music_analysis") {
            return false;
          }
          if (cmd === "reassign_voices") {
            if (reassignError) {
              throw reassignError;
            }
            return {
              project: await (
                window as unknown as { __fakeReassign: (a: unknown) => Promise<unknown> }
              ).__fakeReassign(args),
              provenance: {
                kind: "reassigned",
                strategy: (args as { strategy: string }).strategy,
                mode: (args as { mode: string }).mode,
                maxVoiceCount: (args as { maxVoiceCount: number | null }).maxVoiceCount,
                algorithmVersion: 1,
              },
            };
          }
          if (cmd === "evaluate_assignment") {
            return (
              window as unknown as {
                __fakeEvaluateAssignment: (request: unknown) => Promise<unknown>;
              }
            ).__fakeEvaluateAssignment((args as { request: unknown }).request);
          }
          if (cmd === "compare_external_midi") {
            if (compareExternalError) {
              throw compareExternalError;
            }
            return (
              window as unknown as {
                __fakeCompareExternal: (request: unknown) => Promise<unknown>;
              }
            ).__fakeCompareExternal((args as { request: unknown }).request);
          }
          throw new Error(`Unhandled fake invoke: ${cmd}`);
        },
      };
    },
    {
      importedProject: options.importedProject,
      importPath,
      exportPath,
      exportVerification: options.exportVerification,
      importError: options.importError,
      exportError: options.exportError,
      reassignError: options.reassignError,
      compareExternalError: options.compareExternalError,
      sessionSavePath,
      sessionOpenPath,
      sessionFiles: options.sessionFiles ?? {},
      recovery: options.recovery ?? null,
      recentSessions: options.recentSessions ?? [],
      sessionSaveError: options.sessionSaveError,
      confirmResponse: options.confirmResponse ?? true,
      harmony: options.harmony,
      audioFiles: options.audioFiles ?? {},
    },
  );
}

const COMPONENT_IDS: AssignmentMetricComponent["id"][] = [
  "VOICE_COMPLEXITY",
  "PITCH_MOTION",
  "REGISTER_EXPANSION",
  "SILENCE_GAP",
  "CHANNEL_SWITCH",
  "VOICE_CROSSING",
];

export function buildAssignmentMetricReport(
  request: AssignmentEvaluationRequest,
  overrides: Partial<AssignmentMetricReport> = {},
): AssignmentMetricReport {
  const melodicNotes = request.notes.filter((note) => note.channel !== 9);
  const melodicVoiceCount = new Set(
    melodicNotes.map((note) => note.voiceId).filter((voiceId) => voiceId.trim() !== ""),
  ).size;
  const totalCost = melodicVoiceCount * 12;
  return {
    metric: { id: "ASSIGNMENT_MODEL_COST", version: 1 },
    profile: request.profile,
    melodicNoteCount: melodicNotes.length,
    excludedPercussionNoteCount: request.notes.length - melodicNotes.length,
    melodicVoiceCount,
    components: COMPONENT_IDS.map((id) => ({
      id,
      rawValue: id === "VOICE_COMPLEXITY" ? melodicVoiceCount : 0,
      unit: id === "VOICE_COMPLEXITY" ? "VOICES" : "TRANSITIONS",
      weight: id === "VOICE_COMPLEXITY" ? 12 : 0,
      cost: id === "VOICE_COMPLEXITY" ? totalCost : 0,
    })),
    totalCost,
    hardViolations: [],
    ...overrides,
  };
}

export function note(
  id: string,
  voiceId: string,
  pitch: number,
  startTick: number,
  overrides: Partial<MidiNote> = {},
): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 100,
    startTick,
    endTick: startTick + 120,
    durationTicks: 120,
    assignmentConfidence: 0.9,
    assignmentReason: "CLOSEST_PITCH",
    ...overrides,
  };
}

export function voice(
  id: string,
  label: string,
  noteCount: number,
  lowestPitch: number,
  highestPitch: number,
): MidiVoice {
  return { id, label, noteCount, lowestPitch, highestPitch };
}

export function buildFixtureProject(
  notes: MidiNote[],
  voices: MidiVoice[],
  overrides: Partial<MidiProject> = {},
): MidiProject {
  return {
    fileName: "fixture.mid",
    format: "single",
    ppq: 480,
    durationTicks: Math.max(960, ...notes.map((n) => n.endTick)),
    trackCount: voices.length,
    voices,
    notes,
    tempoChanges: [],
    timeSignatures: [],
    warnings: [],
    separationSummary: {
      meanConfidence: 0.9,
      lowConfidenceNoteCount: 0,
      voiceCount: voices.length,
    },
    strategySuggestion: { strategy: "BALANCED", reason: "fixture" },
    ...overrides,
  };
}
