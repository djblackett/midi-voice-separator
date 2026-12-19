import {
  AnalysisMismatchError,
  buildAnalysisModel,
  type AnalysisModel,
  type LabLayerId,
  LAB_LAYERS,
  type StructureRef,
  structureId,
} from "./analysisModel";
import type { AnalysisInput } from "./analysisSnapshot";
import type {
  AnalysisLayers,
  AnalyzeMusicRequest,
  InspectMusicRequest,
  MusicInspection,
  MusicReport,
} from "./analysisTypes";
import { buildInspectorView, type InspectorView, type WitnessResult } from "./inspectorView";

/** The backend surface the controller needs. Injected so races are testable. */
export interface AnalysisBackend {
  analyze(request: AnalyzeMusicRequest): Promise<MusicReport>;
  inspect(request: InspectMusicRequest): Promise<MusicInspection>;
  cancel(requestId: string): Promise<boolean>;
}

export interface AnalysisFailure {
  readonly code: string;
  readonly message: string;
}

export type WitnessState =
  | { readonly phase: "idle" }
  | { readonly phase: "loading" }
  | { readonly phase: "ready"; readonly witnesses: WitnessResult }
  | { readonly phase: "failed"; readonly failure: AnalysisFailure };

export interface AnalysisState {
  readonly phase: "idle" | "running" | "ready" | "failed";
  /** Present whenever a result exists, even if the notes have since changed. */
  readonly model: AnalysisModel | null;
  /** True when the notes no longer match the snapshot `model` was computed from. */
  readonly stale: boolean;
  readonly failure: AnalysisFailure | null;
  /** A plain-language reason a result was discarded or a run ended without one. */
  readonly notice: string | null;
  readonly runningRequestId: string | null;
  readonly selected: StructureRef | null;
  readonly witnesses: WitnessState;
  /** How many results have been rejected since the controller was created. */
  readonly rejectedResults: number;
}

const INITIAL: AnalysisState = {
  phase: "idle",
  model: null,
  stale: false,
  failure: null,
  notice: null,
  runningRequestId: null,
  selected: null,
  witnesses: { phase: "idle" },
  rejectedResults: 0,
};

export function layersForRun(enabled: ReadonlySet<LabLayerId>): AnalysisLayers {
  const needs = (engine: "harmony" | "figures") =>
    LAB_LAYERS.some((layer) => layer.engine === engine && enabled.has(layer.id));
  const harmony = needs("harmony");
  const figures = needs("figures") || enabled.has("uncertain");
  // Always compute something: an empty selection means "everything".
  return harmony || figures ? { harmony, figures } : { harmony: true, figures: true };
}

function toFailure(error: unknown): AnalysisFailure {
  if (typeof error === "object" && error !== null) {
    const candidate = error as { code?: unknown; message?: unknown };
    if (typeof candidate.code === "string" && typeof candidate.message === "string") {
      return { code: candidate.code, message: candidate.message };
    }
  }
  return { code: "ANALYSIS_FAILED", message: "The musical analysis could not be completed." };
}

/**
 * Owns one analysis session for one editor: one run in flight at a time, every
 * response checked against the request that issued it and against the notes as
 * they are *now*, and no effect on the document, its undo history or its
 * session. It holds no reference to editor state beyond the immutable inputs
 * it is handed.
 */
export class AnalysisController {
  private state: AnalysisState = INITIAL;
  private readonly listeners = new Set<() => void>();
  private live: AnalysisInput | null = null;
  private counter = 0;
  private generation = 0;
  private readonly requestPrefix = globalThis.crypto.randomUUID();
  private detailRequest: string | null = null;
  private issued: string | null = null;
  private detailToken = 0;

  constructor(private readonly backend: AnalysisBackend) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): AnalysisState => this.state;

  private set(patch: Partial<AnalysisState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  /** Tell the controller what the notes are right now. Cheap; call on every change. */
  setLiveInput(input: AnalysisInput | null): void {
    const previous = this.live;
    this.live = input;
    if (previous?.key === input?.key) {
      return;
    }
    this.generation += 1;
    this.cancelDetail();
    const model = this.state.model;
    const stale = model !== null && model.input.key !== input?.key;
    if (stale !== this.state.stale) {
      this.set({
        stale,
        selected: stale ? null : this.state.selected,
        witnesses: { phase: "idle" },
      });
    }
  }

  /** Starts a run. Ignored while one is already in flight for this editor. */
  async run(layers: AnalysisLayers, deadlineMs?: number): Promise<void> {
    const input = this.live;
    if (!input || this.state.phase === "running") {
      return;
    }
    const generation = this.generation;
    this.counter += 1;
    const requestId = `lab-${this.requestPrefix}-${this.counter}`;
    this.cancelDetail();
    this.issued = requestId;
    this.set({
      phase: "running",
      runningRequestId: requestId,
      failure: null,
      notice: null,
      witnesses: { phase: "idle" },
    });
    let report: MusicReport;
    try {
      report = await this.backend.analyze({
        requestId,
        snapshotKey: input.key,
        snapshot: input.snapshot,
        layers,
        ...(deadlineMs ? { deadlineMs } : {}),
      });
    } catch (error) {
      if (this.issued !== requestId) {
        return; // cancelled or superseded: its failure is not news
      }
      this.issued = null;
      const failure = toFailure(error);
      this.set({
        phase: "failed",
        runningRequestId: null,
        failure,
        notice: null,
      });
      return;
    }
    if (this.issued !== requestId) {
      this.set({ rejectedResults: this.state.rejectedResults + 1 });
      return;
    }
    this.issued = null;
    if (report.requestId !== requestId || report.snapshotKey !== input.key) {
      this.reject("The engine answered a different request, so its result was discarded.");
      return;
    }
    if (this.generation !== generation || this.live?.key !== input.key) {
      this.reject("The notes changed while the analysis ran, so its result was discarded.");
      return;
    }
    let model: AnalysisModel;
    try {
      model = buildAnalysisModel(input, report);
    } catch (error) {
      this.reject(
        error instanceof AnalysisMismatchError
          ? error.message
          : "The analysis result could not be read.",
      );
      return;
    }
    this.set({
      phase: "ready",
      model,
      stale: false,
      failure: null,
      notice: null,
      runningRequestId: null,
      selected: null,
      witnesses: { phase: "idle" },
    });
  }

  private reject(notice: string): void {
    this.set({
      phase: this.state.model ? "ready" : "idle",
      runningRequestId: null,
      notice,
      rejectedResults: this.state.rejectedResults + 1,
    });
  }

  /** Abandons the run in flight. Its eventual result is rejected. */
  cancel(): void {
    const requestId = this.issued;
    if (!requestId) {
      return;
    }
    this.issued = null;
    void this.backend.cancel(requestId);
    this.set({
      phase: this.state.model ? "ready" : "idle",
      runningRequestId: null,
      notice: "Analysis cancelled. No result was kept.",
    });
  }

  /** Forget the result entirely (for example when a different file is opened). */
  clear(): void {
    this.cancel();
    this.cancelDetail();
    this.set({ ...INITIAL, rejectedResults: this.state.rejectedResults });
  }

  dismissNotice(): void {
    this.set({ notice: null });
  }

  select(ref: StructureRef | null): void {
    const model = this.state.model;
    if (!model || this.state.stale || this.state.phase === "running") {
      return;
    }
    this.cancelDetail();
    const token = this.detailToken;
    this.set({ selected: ref, witnesses: { phase: "idle" } });
    if (!ref) {
      return;
    }
    const view = buildInspectorView(model, ref);
    if (!view?.witnessRequest) {
      return;
    }
    this.set({ witnesses: { phase: "loading" } });
    const requestId = `lab-detail-${this.requestPrefix}-${++this.counter}`;
    this.detailRequest = requestId;
    const input = model.input;
    void this.backend
      .inspect({
        requestId,
        snapshotKey: input.key,
        snapshot: input.snapshot,
        queries: [view.witnessRequest],
      })
      .then(
        (inspection) => {
          if (token !== this.detailToken || this.live?.key !== input.key) {
            this.set({ rejectedResults: this.state.rejectedResults + 1 });
            return;
          }
          if (
            inspection.snapshotKey !== input.key ||
            inspection.requestId !== requestId ||
            inspection.noteCount !== input.notes.length
          ) {
            this.detailRequest = null;
            this.set({
              witnesses: {
                phase: "failed",
                failure: {
                  code: "ANALYSIS_MISMATCH",
                  message: "Witnesses did not match the selected snapshot.",
                },
              },
              rejectedResults: this.state.rejectedResults + 1,
            });
            return;
          }
          this.detailRequest = null;
          const lists = inspection.results[0] ?? [];
          this.set({
            witnesses: {
              phase: "ready",
              witnesses: { support: lists[0] ?? null, contrary: lists[1] ?? null },
            },
          });
        },
        (error) => {
          if (token !== this.detailToken) {
            return;
          }
          this.detailRequest = null;
          this.set({ witnesses: { phase: "failed", failure: toFailure(error) } });
        },
      );
  }

  private cancelDetail(): void {
    this.detailToken += 1;
    if (this.detailRequest) {
      void this.backend.cancel(this.detailRequest);
      this.detailRequest = null;
    }
  }

  /** The inspector content for the current selection, with witnesses if loaded. */
  inspectorView(): InspectorView | null {
    const { model, selected, witnesses, stale } = this.state;
    if (!model || !selected || stale) {
      return null;
    }
    return buildInspectorView(
      model,
      selected,
      witnesses.phase === "ready" ? witnesses.witnesses : null,
    );
  }

  selectedId(): string | null {
    return this.state.selected ? structureId(this.state.selected) : null;
  }
}
