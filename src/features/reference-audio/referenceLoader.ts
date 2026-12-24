import {
  sameAlignment,
  UNALIGNED,
  type ReferenceAlignment,
} from "../../domain/audio/referenceAlignment";
import { AnalysisAbandoned, analyseRecording, type RecordingAnalysis } from "./recordingAnalysis";
import type { ReferenceLink } from "./referenceLink";

export interface LocatedFile {
  readonly path: string;
  readonly byteLength: number;
}

/** What the loader needs from the host and the webview. */
export interface ReferenceBackend {
  readonly read: (path: string) => Promise<ArrayBuffer>;
  readonly locate: (link: ReferenceLink, sessionPath: string | null) => Promise<LocatedFile | null>;
  /** Hex SHA-256, or `null` where that is unavailable. Must take its copy before returning. */
  readonly digest: (bytes: ArrayBuffer) => Promise<string | null>;
  /** May take the bytes over. Rejects with a message meant for the user. */
  readonly decode: (bytes: ArrayBuffer) => Promise<AudioBuffer>;
}

/** A recording ready to be drawn and played. */
export interface LoadedRecording {
  readonly buffer: AudioBuffer;
  readonly analysis: RecordingAnalysis;
}

export type ReferencePhase =
  | { readonly kind: "none" }
  | {
      readonly kind: "loading";
      readonly step: "finding" | "receiving" | "reading" | "decoding" | "drawing";
    }
  | { readonly kind: "ready" }
  /** The session has a recording whose file is not where it was. */
  | { readonly kind: "missing" }
  /** The file is there and cannot be used. */
  | { readonly kind: "failed"; readonly message: string };

export interface ReferenceState {
  readonly phase: ReferencePhase;
  /** What the session keeps; also present while the file is missing or loading. */
  readonly link: ReferenceLink | null;
  /** Name of the file the phase is about: while replacing, that is the new one. */
  readonly fileName: string | null;
  readonly audio: LoadedRecording | null;
  /** Something to know that needs no action: the file changed, a replacement failed. */
  readonly notice: string | null;
  /** The recording that was removed last can be brought back. */
  readonly canRestore: boolean;
  readonly removedName: string | null;
  readonly canStepBack: boolean;
}

const EMPTY: ReferenceState = {
  phase: { kind: "none" },
  link: null,
  fileName: null,
  audio: null,
  notice: null,
  canRestore: false,
  removedName: null,
  canStepBack: false,
};

/** Two versions of one recording are this close in length; the alignment then still holds. */
const SAME_LENGTH_SECONDS = 0.1;
const MAX_STEPS = 100;

const nameOf = (path: string) => path.split(/[\\/]/).pop() ?? path;

function messageOf(error: unknown): string {
  const message =
    typeof error === "object" && error !== null && "message" in error ? error.message : null;
  return typeof message === "string" && message !== "" ? message : "The recording cannot be used.";
}

const isNotFound = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "FILE_NOT_FOUND";

/** Thrown inside a load that something newer has replaced. */
class Superseded extends Error {}

/**
 * The state of the reference recording, outside React and independent of which part of
 * the application is on screen.
 *
 * Every load has a number. Whatever begins afterwards, a removal or another project
 * included, raises it, so a file that is still being read or decoded finds out that
 * nobody wants it and changes nothing.
 */
export class ReferenceLoader {
  private state = EMPTY;
  private readonly listeners = new Set<() => void>();
  private load = 0;
  /** The phase that the present or last load began from. */
  private resting: ReferencePhase = EMPTY.phase;
  private removed: Pick<ReferenceState, "link" | "audio" | "phase" | "fileName"> | null = null;
  private steps: ReferenceAlignment[] = [];
  private gesture: string | null = null;

  constructor(private readonly backend: ReferenceBackend) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getState = (): ReferenceState => this.state;

  private set(change: Partial<ReferenceState>): void {
    if (this.state.phase.kind !== "loading") this.resting = this.state.phase;
    this.state = {
      ...this.state,
      ...change,
      canRestore: this.removed !== null,
      removedName: this.removed?.link?.fileName ?? null,
      canStepBack: this.steps.length > 0,
    };
    for (const listener of this.listeners) listener();
  }

  /**
   * Waits for a file that is on its way to the host (an upload) and then takes it up. The
   * file chosen last is the one that counts, whichever arrives last. Rejects if it does
   * not arrive although it is still wanted.
   */
  readonly receive = async (
    fileName: string,
    arrival: Promise<string>,
    takeUp: (path: string) => Promise<void> = this.attach,
  ): Promise<void> => {
    const load = ++this.load;
    this.set({ phase: { kind: "loading", step: "receiving" }, fileName });
    let path: string;
    try {
      path = await arrival;
    } catch (error) {
      if (load !== this.load) return;
      this.stopWaiting();
      throw error;
    }
    if (load === this.load) await takeUp(path);
  };

  /** Another project, or none: nothing of the last one may remain or still arrive. */
  readonly reset = (): void => {
    this.load += 1;
    this.removed = null;
    this.forgetSteps();
    this.set(EMPTY);
  };

  private forgetSteps(): void {
    this.steps = [];
    this.gesture = null;
  }

  /** Reads, decodes and measures one file. The recording in use stays until that is done. */
  private async fetch(path: string, load: number) {
    const check = () => {
      if (load !== this.load) throw new Superseded();
    };
    const step = (name: "reading" | "decoding" | "drawing") =>
      this.set({ phase: { kind: "loading", step: name }, fileName: nameOf(path) });
    step("reading");
    const bytes = await this.backend.read(path);
    check();
    const { byteLength } = bytes;
    step("decoding");
    // Decoding takes the bytes over, so the digest has to begin first.
    const digest = this.backend.digest(bytes).catch(() => null);
    const buffer = await this.backend.decode(bytes);
    check();
    step("drawing");
    const analysis = await analyseRecording(buffer, () => load === this.load);
    const sha256 = await digest;
    check();
    return { byteLength, sha256, audio: { buffer, analysis } };
  }

  /**
   * Attaches a file or, if there is a recording, replaces it. An alignment is kept when
   * the new file is as long as the old one: another encoding or a better transfer.
   */
  readonly attach = async (path: string): Promise<void> => {
    const load = ++this.load;
    const { link: before, fileName } = this.state;
    try {
      const { byteLength, sha256, audio } = await this.fetch(path, load);
      const { duration } = audio.buffer;
      // Read again: the recording in use could be aligned further in the meantime.
      const { link } = this.state;
      const isSameLength =
        link !== null && Math.abs(link.durationSeconds - duration) <= SAME_LENGTH_SECONDS;
      const hadAlignment = link !== null && !sameAlignment(link.alignment, UNALIGNED);
      this.removed = null;
      if (!isSameLength) this.forgetSteps();
      this.set({
        phase: { kind: "ready" },
        link: {
          path,
          relativePath: null,
          fileName: nameOf(path),
          byteLength,
          sha256,
          durationSeconds: duration,
          alignment: isSameLength ? link.alignment : UNALIGNED,
        },
        fileName: nameOf(path),
        audio,
        notice:
          hadAlignment && !isSameLength
            ? "The new recording has another length, so it has to be aligned again."
            : null,
      });
    } catch (error) {
      if (load !== this.load || error instanceof AnalysisAbandoned) return;
      if (before === null) {
        this.set({ phase: { kind: "failed", message: messageOf(error) } });
        return;
      }
      this.set({
        phase: this.phaseWithout(),
        fileName: before.fileName ?? fileName,
        notice: `${nameOf(path)} was not attached. ${messageOf(error)}`,
      });
    }
  };

  /** Takes up the recording of an opened session, if it can be found. */
  readonly open = async (link: ReferenceLink | null, sessionPath: string | null): Promise<void> => {
    this.reset();
    if (link === null) return;
    const { load } = this;
    this.set({ phase: { kind: "loading", step: "finding" }, link, fileName: link.fileName });
    try {
      const found = await this.backend.locate(link, sessionPath);
      if (load !== this.load) return;
      if (found === null) {
        this.set({ phase: { kind: "missing" } });
        return;
      }
      await this.takeUp(found.path, load, false);
    } catch (error) {
      if (load === this.load) this.set({ phase: { kind: "failed", message: messageOf(error) } });
    }
  };

  /** The user points out where the missing recording is. The alignment is kept. */
  readonly locate = async (path: string): Promise<void> => {
    if (this.state.link === null) return this.attach(path);
    await this.takeUp(path, ++this.load, true);
  };

  /** Tries the same file again. */
  readonly retry = async (sessionPath: string | null): Promise<void> => {
    const { link } = this.state;
    if (link) await this.open(link, sessionPath);
  };

  private async takeUp(path: string, load: number, isChosen: boolean): Promise<void> {
    try {
      const { byteLength, sha256, audio } = await this.fetch(path, load);
      const { link } = this.state;
      if (!link) return;
      const { duration } = audio.buffer;
      const isSame =
        link.sha256 !== null && sha256 !== null
          ? link.sha256 === sha256
          : link.byteLength === byteLength;
      const lengthDiffers = Math.abs(link.durationSeconds - duration) > SAME_LENGTH_SECONDS;
      this.set({
        phase: { kind: "ready" },
        link: {
          ...link,
          ...(isSame ? {} : { byteLength, sha256, durationSeconds: duration }),
          ...(isChosen
            ? { path, relativePath: null, fileName: nameOf(path), foundAt: undefined }
            : { foundAt: path }),
        },
        fileName: isChosen ? nameOf(path) : link.fileName,
        audio,
        notice: isSame
          ? null
          : lengthDiffers
            ? "This is not the file that was aligned: its length differs. Check the alignment."
            : "The file has changed since it was attached. The alignment was kept.",
      });
    } catch (error) {
      if (load !== this.load || error instanceof AnalysisAbandoned) return;
      if (isNotFound(error)) this.set({ phase: { kind: "missing" } });
      else this.set({ phase: { kind: "failed", message: messageOf(error) } });
    }
  }

  /** Where a load of another file leaves a session's recording when nothing comes of it. */
  private phaseWithout(): ReferencePhase {
    if (this.state.audio) return { kind: "ready" };
    const { resting } = this;
    return resting.kind === "missing" || resting.kind === "failed"
      ? resting
      : { kind: "failed", message: "Loading was cancelled." };
  }

  /** Ends a load. The session keeps its recording, and what was loaded before stays. */
  private stopWaiting(): void {
    const { link, fileName } = this.state;
    this.load += 1;
    if (link === null) this.set(EMPTY);
    else this.set({ phase: this.phaseWithout(), fileName: link.fileName ?? fileName });
  }

  /** Stops waiting for a file, or takes the recording away. The file is not touched. */
  readonly remove = (): void => {
    const { phase, link, audio, fileName } = this.state;
    if (phase.kind === "loading") return this.stopWaiting();
    this.load += 1;
    if (link) this.removed = { link, audio, phase, fileName };
    this.set(EMPTY);
  };

  readonly restore = (): void => {
    const { removed } = this;
    if (!removed) return;
    this.load += 1;
    this.removed = null;
    this.set({ ...EMPTY, ...removed });
  };

  /**
   * Changes the alignment. Changes with the same `gesture` (one drag, a held key) are one
   * step for `stepBack`.
   */
  readonly align = (alignment: ReferenceAlignment, gesture: string | null = null): void => {
    const { link } = this.state;
    if (!link || sameAlignment(link.alignment, alignment)) return;
    if (gesture === null || gesture !== this.gesture) {
      this.steps = [...this.steps, link.alignment].slice(-MAX_STEPS);
    }
    this.gesture = gesture;
    this.set({ link: { ...link, alignment }, notice: null });
  };

  readonly stepBack = (): void => {
    const { link } = this.state;
    const alignment = this.steps.pop();
    this.gesture = null;
    if (link && alignment) this.set({ link: { ...link, alignment } });
  };

  readonly dismissNotice = (): void => {
    if (this.state.phase.kind === "failed" && this.state.link === null) this.set(EMPTY);
    else this.set({ notice: null });
  };
}
