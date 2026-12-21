import type { RecoveryWriteResult } from "../../lib/tauri/commands";

/** The recovery commands the writer needs; injected so tests can fake them. */
export interface RecoveryBackend {
  write(slotId: string, sessionPath: string | null, contents: string): Promise<RecoveryWriteResult>;
  remove(slotId: string): Promise<void>;
  discard(slotId: string): Promise<void>;
}

/**
 * Runs every recovery operation in the order it was requested, one at a time.
 *
 * Without this, an autosave still in flight when the musician saves could land
 * *after* the save's "this work is safe, remove the recovery copy", leaving a
 * stale copy that the next start would offer as newer work. The browser server
 * handles each request on its own thread, so ordering has to be decided here.
 *
 * The payload is produced by `encode` only when the write reaches the front of
 * the queue, so a write never carries a session older than the moment it runs.
 */
export class RecoveryWriter {
  private tail: Promise<unknown> = Promise.resolve();
  private pendingWrites = 0;

  constructor(private readonly backend: RecoveryBackend) {}

  /** Whether a write is queued or running. */
  get isWriting(): boolean {
    return this.pendingWrites > 0;
  }

  write(
    slotId: string,
    sessionPath: string | null,
    encode: () => string,
  ): Promise<RecoveryWriteResult> {
    this.pendingWrites += 1;
    return this.enqueue(async () => {
      try {
        return await this.backend.write(slotId, sessionPath, encode());
      } finally {
        this.pendingWrites -= 1;
      }
    });
  }

  remove(slotId: string): Promise<void> {
    return this.enqueue(() => this.backend.remove(slotId));
  }

  discard(slotId: string): Promise<void> {
    return this.enqueue(() => this.backend.discard(slotId));
  }

  /** Resolves once everything requested so far has finished, failed or not. */
  idle(): Promise<void> {
    return this.tail.then(
      () => undefined,
      () => undefined,
    );
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const run = this.tail.then(operation, operation);
    // A failure must not poison every later operation.
    this.tail = run.catch(() => undefined);
    return run;
  }
}
