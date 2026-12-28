import { useEffect, useRef, useState } from "react";
import type { MidiProject } from "../../domain/midi/midiProject";
import { saveAnalysisReport } from "../../lib/tauri/commands";
import { chooseSaveTarget, deliverSavedFile } from "../../platform/files";
import { contentKey } from "../analysis-lab/analysisSnapshot";
import {
  dismissRun,
  EMPTY_LOG,
  loadToolLog,
  rateRun,
  recordRun,
  saveToolLog,
  settleRun,
  toolReport,
  type Observation,
  type RunContext,
  type ToolLog,
  type ToolRun,
} from "./toolLog";

/** Fingerprints are only worked out while recording, and once per set of notes. */
const keys = new WeakMap<object, string>();
function keyOf(project: MidiProject): string {
  const known = keys.get(project.notes);
  if (known) return known;
  const key = contentKey(project);
  keys.set(project.notes, key);
  return key;
}

export function useToolLog(project: MidiProject, context: () => RunContext) {
  const [log, setLog] = useState<ToolLog>(loadToolLog);
  const [kept, setKept] = useState(true);
  const [exportStatus, setExportStatus] = useState("");
  const { recording } = log;
  const loaded = useRef(log);
  useEffect(() => {
    if (loaded.current === log) return;
    // Typing a comment changes the log with every key.
    const timer = setTimeout(() => setKept(saveToolLog(log)), 300);
    return () => clearTimeout(timer);
  }, [log]);
  const latest = useRef(log);
  latest.current = log;
  useEffect(
    () => () => {
      if (latest.current !== loaded.current) saveToolLog(latest.current);
    },
    [],
  );

  return {
    log,
    recording,
    kept,
    exportStatus,
    setRecording: (on: boolean) => setLog((current) => ({ ...current, recording: on })),
    record(run: ToolRun) {
      if (!recording) return;
      const about = {
        at: new Date().toISOString(),
        document: keyOf(project),
        context: context(),
      };
      setLog((current) => recordRun(current, run, about));
    },
    settle(noteIds: readonly string[]) {
      if (!recording) return;
      const document = keyOf(project);
      setLog((current) => settleRun(current, noteIds, document));
    },
    dismiss: (subject: string) => setLog((current) => dismissRun(current, subject)),
    rate(id: number, rating: Partial<Pick<Observation, "verdict" | "usefulness" | "comment">>) {
      setLog((current) => rateRun(current, id, rating));
    },
    clear: () =>
      setLog((current) => ({ ...EMPTY_LOG, recording: current.recording, nextId: current.nextId })),
    async exportLog() {
      setExportStatus("");
      try {
        const path = await chooseSaveTarget(
          "tool-observations.json",
          [{ name: "Analysis report", extensions: ["json"] }],
          "exports",
        );
        if (!path) return;
        await saveAnalysisReport(path, toolReport(log, new Date().toISOString()));
        deliverSavedFile(path);
        setExportStatus("Saved");
      } catch (error) {
        setExportStatus((error as { message?: string })?.message ?? "Could not be saved");
      }
    },
  };
}

export type ToolLogState = ReturnType<typeof useToolLog>;
