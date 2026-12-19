import { useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { MidiProject } from "../../domain/midi/midiProject";
import { analyzeMusic, cancelMusicAnalysis, inspectMusicStructure } from "../../lib/tauri/commands";
import { AnalysisController } from "./analysisController";
import { buildAnalysisInput } from "./analysisSnapshot";
import type { LabLayerId, AnalysisModel, StructureRef } from "./analysisModel";

export interface LabOverlay {
  readonly model: AnalysisModel;
  readonly layers: ReadonlySet<LabLayerId>;
  readonly selected: StructureRef | null;
  readonly select: (ref: StructureRef) => void;
  readonly supporting: ReadonlySet<string>;
  readonly contrary: ReadonlySet<string>;
}

export function useAnalysisLab(project: MidiProject | null, documentId: string, open: boolean) {
  const [controller] = useState(
    () =>
      new AnalysisController({
        analyze: analyzeMusic,
        inspect: inspectMusicStructure,
        cancel: cancelMusicAnalysis,
      }),
  );
  const [layers, setLayers] = useState<ReadonlySet<LabLayerId>>(
    () => new Set(["harmony", "keys", "motifs", "ostinatos", "resolutions", "uncertain"]),
  );
  const input = useMemo(
    () => (open && project ? buildAnalysisInput(project) : null),
    [open, project],
  );
  useLayoutEffect(() => {
    controller.clear();
    return () => controller.clear();
  }, [controller, documentId, open]);
  useLayoutEffect(() => controller.setLiveInput(input), [controller, input]);
  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  const model = open && state.model?.input.key === input?.key && !state.stale ? state.model : null;
  const witnesses = useMemo(() => {
    const view = model ? controller.inspectorView() : null;
    return {
      supporting: new Set(view?.supporting[0]?.noteIds ?? []),
      contrary: new Set(view?.contrary[0]?.noteIds ?? []),
    };
  }, [model, controller, state]);
  const overlay = useMemo<LabOverlay | null>(
    () =>
      model
        ? {
            model,
            layers,
            ...witnesses,
            selected: state.selected,
            select: (ref) => controller.select(ref),
          }
        : null,
    [model, layers, state.selected, controller, witnesses],
  );
  const toggleLayer = (id: LabLayerId) =>
    setLayers((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return { controller, state, model, layers, toggleLayer, overlay };
}
