import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { MidiNote, MidiProject } from "../../domain/midi/midiProject";
import { analyzeMusic, cancelMusicAnalysis, inspectMusicStructure } from "../../lib/tauri/commands";
import { AnalysisController } from "../analysis-lab/analysisController";
import { buildAnalysisInput } from "../analysis-lab/analysisSnapshot";
import {
  collectStructures,
  layersFor,
  STRUCTURE_KINDS,
  type Structure,
  type StructureFilter,
  type StructureKindId,
} from "./musicalStructures";

/** Which notes the engine is given. The answer can differ from filtering a larger one. */
export type StructureScopeId = "all" | "loop" | "selection" | "track" | "unassigned";

export interface StructureScope {
  readonly id: StructureScopeId;
  /** "Bass", "bars 5–8": what it was when the analysis ran. */
  readonly name: string;
  readonly notes: readonly MidiNote[];
}

/** The notes an analysis ran on, kept by id: a scope is decided once, when it runs. */
interface RunScope {
  readonly id: StructureScopeId;
  readonly name: string;
  /** `null` for every note, also ones drawn later. */
  readonly noteIds: ReadonlySet<string> | null;
}

const ALL_KINDS: ReadonlySet<StructureKindId> = new Set(STRUCTURE_KINDS.map(({ id }) => id));
const NO_KINDS: ReadonlySet<StructureKindId> = new Set();
const NO_STRUCTURES: readonly Structure[] = [];

function toggled<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}

/**
 * The Analysis Laboratory's engine and safeguards, used from the reconstruction
 * workspace: one run at a time, every answer checked against the notes as they are now,
 * and nothing shown once those notes have changed.
 */
export function useStructures(project: MidiProject, open: boolean) {
  const [controller] = useState(
    () =>
      new AnalysisController({
        analyze: analyzeMusic,
        inspect: inspectMusicStructure,
        cancel: cancelMusicAnalysis,
      }),
  );
  const [run, setRun] = useState<RunScope | null>(null);
  const [kinds, setKinds] = useState(ALL_KINDS);
  const [overlays, setOverlays] = useState(NO_KINDS);
  const [filter, setFilter] = useState<StructureFilter>("all");
  const [active, setActive] = useState<{ readonly id: string; readonly place: number } | null>(
    null,
  );
  /** What was asked for; a kind added later needs another run. */
  const [computed, setComputed] = useState(NO_KINDS);

  // The notes of the scope as they are now. Changing one of them makes the result stale;
  // giving it to a track does not, because an analysis knows nothing about tracks.
  const input = useMemo(() => {
    if (!open || run === null) return null;
    const { noteIds } = run;
    return buildAnalysisInput(
      noteIds === null
        ? project
        : { ...project, notes: project.notes.filter(({ id }) => noteIds.has(id)) },
    );
  }, [open, run, project]);
  useLayoutEffect(() => controller.setLiveInput(input), [controller, input]);
  useEffect(() => () => controller.clear(), [controller]);

  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  const model =
    open && input !== null && state.model?.input.key === input.key && !state.stale
      ? state.model
      : null;
  const structures = useMemo(() => (model ? collectStructures(model) : NO_STRUCTURES), [model]);
  const view = useMemo(
    () => (model && active ? controller.inspectorView() : null),
    // `state` carries the selection and its witnesses.
    [model, active, controller, state],
  );
  const activeStructure = active ? (structures.find(({ id }) => id === active.id) ?? null) : null;

  // The run starts once the new scope has become the controller's live input.
  const pending = useRef<ReadonlySet<StructureKindId> | null>(null);
  useEffect(() => {
    if (pending.current === null || input === null) return;
    const wanted = pending.current;
    pending.current = null;
    void controller.run(layersFor(wanted));
  }, [controller, input]);

  return {
    state,
    model,
    /** The scope of the result on show, or of the run under way. */
    scope: run,
    structures,
    kinds,
    toggleKind: (kind: StructureKindId) => setKinds((current) => toggled(current, kind)),
    overlays,
    toggleOverlay: (kind: StructureKindId) => setOverlays((current) => toggled(current, kind)),
    clearOverlays: () => setOverlays(NO_KINDS),
    filter,
    setFilter,
    computed,
    active: activeStructure && active ? { structure: activeStructure, place: active.place } : null,
    evidence: view,
    show(structure: Structure, place: number) {
      setActive({ id: structure.id, place });
      controller.select(structure.places[place].ref);
    },
    hide() {
      setActive(null);
      controller.select(null);
    },
    analyse(scope: StructureScope) {
      setActive(null);
      setComputed(kinds);
      pending.current = kinds;
      setRun({
        id: scope.id,
        name: scope.name,
        noteIds: scope.id === "all" ? null : new Set(scope.notes.map(({ id }) => id)),
      });
    },
    cancel: () => controller.cancel(),
    close() {
      controller.cancel();
      setActive(null);
    },
  };
}

export type Structures = ReturnType<typeof useStructures>;
