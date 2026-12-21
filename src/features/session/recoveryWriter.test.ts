import { describe, expect, it } from "vitest";
import { RecoveryWriter, type RecoveryBackend } from "./recoveryWriter";
import {
  beginAutosaveWrite,
  describeAutosaveStatus,
  EMPTY_AUTOSAVE_WINDOW,
  failAutosaveWrite,
  newRecoverySlotId,
  recordAutosaveChange,
} from "./sessionAutosave";

interface Call {
  readonly op: "write" | "remove" | "discard";
  readonly slotId: string;
  readonly contents?: string;
}

/** A backend whose operations finish only when the test says so. */
function controlledBackend() {
  const calls: Call[] = [];
  const settle: Array<(error?: Error) => void> = [];
  const disk = new Map<string, string>();
  const pending = (call: Call, apply: () => void) =>
    new Promise<void>((resolve, reject) => {
      calls.push(call);
      settle.push((error) => {
        if (error) {
          reject(error);
        } else {
          apply();
          resolve();
        }
      });
    });
  const backend: RecoveryBackend = {
    write: async (slotId, _path, contents) => {
      await pending({ op: "write", slotId, contents }, () => disk.set(slotId, contents));
      return { savedAt: 1, byteLength: contents.length };
    },
    remove: (slotId) => pending({ op: "remove", slotId }, () => disk.delete(slotId)),
    discard: (slotId) => pending({ op: "discard", slotId }, () => undefined),
  };
  const finishNext = async (error?: Error) => {
    // Let the queue hand the next operation to the backend first.
    for (let attempt = 0; attempt < 20 && settle.length === 0; attempt += 1) {
      await Promise.resolve();
    }
    const next = settle.shift();
    if (!next) throw new Error("nothing pending");
    next(error);
    await Promise.resolve();
  };
  return { backend, calls, disk, finishNext };
}

describe("RecoveryWriter", () => {
  it("runs operations one at a time, in the order requested", async () => {
    const { backend, calls, finishNext } = controlledBackend();
    const writer = new RecoveryWriter(backend);
    void writer.write("a", null, () => "one");
    void writer.remove("a");
    await Promise.resolve();
    expect(calls.map((call) => call.op)).toEqual(["write"]);
    await finishNext();
    await finishNext();
    expect(calls.map((call) => call.op)).toEqual(["write", "remove"]);
  });

  it("never lets an earlier autosave land after the save that removed its copy", async () => {
    const { backend, disk, finishNext } = controlledBackend();
    const writer = new RecoveryWriter(backend);
    const writing = writer.write("a", null, () => "autosave");
    const removing = writer.remove("a"); // the explicit save completed meanwhile
    await finishNext();
    await finishNext();
    await Promise.all([writing, removing]);
    expect(disk.has("a")).toBe(false);
  });

  it("encodes the session when the write runs, not when it was requested", async () => {
    const { backend, calls, finishNext } = controlledBackend();
    const writer = new RecoveryWriter(backend);
    let version = "v1";
    void writer.write("a", null, () => version);
    void writer.write("a", null, () => version);
    version = "v2";
    await finishNext();
    await finishNext();
    // Neither had started when the session changed, so both carry the newer state.
    expect(calls.map((call) => call.contents)).toEqual(["v2", "v2"]);
  });

  it("keeps going after a failed operation", async () => {
    const { backend, disk, finishNext } = controlledBackend();
    const writer = new RecoveryWriter(backend);
    const failing = writer.write("a", null, () => "lost");
    const next = writer.write("a", null, () => "kept");
    await finishNext(new Error("disk full"));
    await expect(failing).rejects.toThrow("disk full");
    await finishNext();
    await next;
    expect(disk.get("a")).toBe("kept");
  });

  it("reports whether a write is queued or running", async () => {
    const { backend, finishNext } = controlledBackend();
    const writer = new RecoveryWriter(backend);
    expect(writer.isWriting).toBe(false);
    const writing = writer.write("a", null, () => "x");
    expect(writer.isWriting).toBe(true);
    await finishNext();
    await writing;
    expect(writer.isWriting).toBe(false);
  });
});

describe("autosave window", () => {
  it("starts a new window for changes made while a write is in flight", () => {
    let window = recordAutosaveChange(EMPTY_AUTOSAVE_WINDOW, 100);
    window = recordAutosaveChange(window, 200);
    const { captured, remaining } = beginAutosaveWrite(window);
    expect(captured).toEqual({ firstChangeAt: 100, lastChangeAt: 200 });
    // An edit lands while the write runs; it must not be forgotten when it completes.
    const during = recordAutosaveChange(remaining, 250);
    expect(during).toEqual({ firstChangeAt: 250, lastChangeAt: 250 });
  });

  it("returns a failed write's changes to the window, keeping the earliest start", () => {
    const captured = { firstChangeAt: 100, lastChangeAt: 200 };
    const meanwhile = { firstChangeAt: 250, lastChangeAt: 300 };
    expect(failAutosaveWrite(meanwhile, captured)).toEqual({
      firstChangeAt: 100,
      lastChangeAt: 300,
    });
    expect(failAutosaveWrite(EMPTY_AUTOSAVE_WINDOW, captured)).toEqual(captured);
  });
});

describe("autosave indicator", () => {
  it("says nothing for a clean session that never needed a write", () => {
    expect(describeAutosaveStatus({ kind: "idle" }, false)).toBeNull();
    expect(describeAutosaveStatus({ kind: "idle" }, true)).toBe("Not yet autosaved");
  });

  it("names a failure, with the last good autosave when there is one", () => {
    expect(
      describeAutosaveStatus(
        { kind: "failed", message: "disk full", lastSavedAt: null, failures: 1 },
        true,
      ),
    ).toBe("Autosave failed");
    expect(
      describeAutosaveStatus(
        { kind: "failed", message: "disk full", lastSavedAt: Date.now(), failures: 2 },
        true,
      ),
    ).toMatch(/^Autosave failed · last /);
  });

  it("mints slot ids the recovery store accepts", () => {
    const id = newRecoverySlotId(1_700_000_000_000);
    expect(id).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(newRecoverySlotId()).not.toBe(newRecoverySlotId());
  });
});
