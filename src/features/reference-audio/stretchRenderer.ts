import type { StretchReply, StretchRequest } from "./stretchWorker";
import type { SampleSlice } from "./timeStretch";

/** One uninterrupted stretch of output, rendered piece by piece. */
export interface StretchStream {
  /** Only one piece is asked for at a time. Never settles once the stream is closed. */
  render(positions: Float64Array, slice: SampleSlice): Promise<readonly Float32Array[]>;
  close(): void;
}

export interface StretchRenderer {
  /** Gets ready ahead of the first stream. */
  warm(): void;
  open(sampleRate: number): StretchStream;
  /** Set once rendering turned out to be impossible; the recording then stays silent. */
  readonly failed: boolean;
  onFailure: (() => void) | null;
  dispose(): void;
}

/** The stretcher in a worker, started when it is first needed. */
export class WorkerStretchRenderer implements StretchRenderer {
  failed = false;
  onFailure: (() => void) | null = null;
  private worker: Worker | null = null;
  private nextId = 1;
  private readonly waiting = new Map<number, (channels: readonly Float32Array[]) => void>();

  private fail(): void {
    if (this.failed) return;
    this.failed = true;
    this.dispose();
    this.onFailure?.();
  }

  warm(): void {
    if (this.failed || this.worker) return;
    try {
      this.worker = new Worker(new URL("./stretchWorker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      this.fail();
      return;
    }
    this.worker.onerror = () => this.fail();
    this.worker.onmessageerror = () => this.fail();
    this.worker.onmessage = ({ data }: MessageEvent<StretchReply>) => {
      const deliver = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      deliver?.(data.channels);
    };
  }

  private send(request: StretchRequest, transfer: Transferable[] = []): void {
    this.warm();
    try {
      this.worker?.postMessage(request, transfer);
    } catch {
      this.fail();
    }
  }

  open(sampleRate: number): StretchStream {
    const id = this.nextId++;
    this.send({ kind: "open", id, sampleRate });
    return {
      render: (positions, slice) =>
        new Promise((resolve) => {
          this.waiting.set(id, resolve);
          this.send({ kind: "render", id, positions, slice }, [
            positions.buffer as ArrayBuffer,
            ...slice.channels.map(({ buffer }) => buffer as ArrayBuffer),
          ]);
        }),
      close: () => {
        this.waiting.delete(id);
        if (this.worker) this.send({ kind: "close", id });
      },
    };
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }
}
