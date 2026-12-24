import { describe, expect, it } from "vitest";
import { FakeBuffer } from "../playback/fakeAudioContext";
import type { ReferenceLink } from "./referenceLink";
import { ReferenceLoader, type ReferenceBackend } from "./referenceLoader";

interface Pending<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason: unknown) => void;
}
function pending<T>(): Pending<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const settle = async () => {
  for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
};

/** Files are read when the test says so. Their name gives their length in seconds. */
class SlowBackend implements ReferenceBackend {
  readonly reads = new Map<string, Pending<ArrayBuffer>>();
  readonly decodes: { path: string; done: Pending<void> }[] = [];
  holdDecoding = false;
  located: string | null | Error = null;
  private lastPath = "";

  readonly read = (path: string) => {
    const read = pending<ArrayBuffer>();
    this.reads.set(path, read);
    return read.promise.then((bytes) => {
      this.lastPath = path;
      return bytes;
    });
  };
  readonly locate = async () => {
    if (this.located instanceof Error) throw this.located;
    return this.located === null ? null : { path: this.located, byteLength: 8 };
  };
  readonly digest = async (bytes: ArrayBuffer) => `sha-${new Uint8Array(bytes)[0]}`;
  readonly decode = async () => {
    const path = this.lastPath;
    if (path.includes("broken")) throw new Error("The file is damaged.");
    if (this.holdDecoding) {
      const done = pending<void>();
      this.decodes.push({ path, done });
      await done.promise;
    }
    const seconds = Number(/(\d+(?:\.\d+)?)s/.exec(path)?.[1] ?? 1);
    return new FakeBuffer(1, Math.round(1000 * seconds), 1000) as unknown as AudioBuffer;
  };
  async deliver(path: string, firstByte = 1) {
    this.reads.get(path)!.resolve(new Uint8Array([firstByte, 0, 0, 0]).buffer);
    await settle();
  }
}

function setUp() {
  const backend = new SlowBackend();
  const loader = new ReferenceLoader(backend);
  return { backend, loader, state: () => loader.getState() };
}
async function attached(path = "/music/song 10s.wav") {
  const all = setUp();
  void all.loader.attach(path);
  await all.backend.deliver(path);
  expect(all.state().phase.kind).toBe("ready");
  return all;
}
const ALIGNED = { offsetSeconds: 0.5, points: [] };
const link: ReferenceLink = {
  path: "/music/song 10s.wav",
  relativePath: null,
  fileName: "song 10s.wav",
  byteLength: 4,
  sha256: "sha-1",
  durationSeconds: 10,
  alignment: ALIGNED,
};

describe("ReferenceLoader", () => {
  it("attaches a file and says what it is doing meanwhile", async () => {
    const { loader, backend, state } = setUp();
    void loader.attach("/music/song 10s.wav");
    expect(state().phase).toEqual({ kind: "loading", step: "reading" });
    expect(state().fileName).toBe("song 10s.wav");
    backend.holdDecoding = true;
    await backend.deliver("/music/song 10s.wav");
    expect(state().phase).toEqual({ kind: "loading", step: "decoding" });
    backend.decodes[0].done.resolve();
    await settle();
    expect(state().phase.kind).toBe("ready");
    expect(state().link).toMatchObject({ durationSeconds: 10, sha256: "sha-1", byteLength: 4 });
  });

  it("keeps the recording in use until its replacement is ready", async () => {
    const { loader, backend, state } = await attached();
    const { audio } = state();
    void loader.attach("/music/other 4s.wav");
    expect(state().audio).toBe(audio);
    await backend.deliver("/music/other 4s.wav");
    expect(state().audio).not.toBe(audio);
    expect(state().link?.fileName).toBe("other 4s.wav");
  });

  it("keeps the recording in use when its replacement is unusable", async () => {
    const { loader, backend, state } = await attached();
    const before = state();
    void loader.attach("/music/broken.wav");
    await backend.deliver("/music/broken.wav");
    expect(state()).toMatchObject({
      phase: { kind: "ready" },
      link: before.link,
      fileName: "song 10s.wav",
      notice: "broken.wav was not attached. The file is damaged.",
    });
    expect(state().audio).toBe(before.audio);
  });

  it("keeps the alignment only for a replacement of the same length", async () => {
    const { loader, backend, state } = await attached();
    loader.align(ALIGNED);
    void loader.attach("/music/remaster 10.05s.wav");
    await backend.deliver("/music/remaster 10.05s.wav");
    expect(state().link?.alignment).toEqual(ALIGNED);
    expect(state().canStepBack).toBe(true);
    void loader.attach("/music/other 12s.wav");
    await backend.deliver("/music/other 12s.wav");
    expect(state().link?.alignment.offsetSeconds).toBe(0);
    expect(state().notice).toMatch(/another length/);
    expect(state().canStepBack).toBe(false);
  });

  it("drops a slow file when a newer one, a removal or another project came after it", async () => {
    for (const supersede of ["attach", "remove", "reset", "open"] as const) {
      for (const stage of ["reading", "decoding"] as const) {
        const { loader, backend, state } = setUp();
        backend.holdDecoding = stage === "decoding";
        void loader.attach("/slow 3s.wav");
        if (stage === "decoding") await backend.deliver("/slow 3s.wav");
        backend.holdDecoding = false;
        if (supersede === "attach") {
          void loader.attach("/new 5s.wav");
          await backend.deliver("/new 5s.wav");
        } else if (supersede === "open") void loader.open(null, null);
        else loader[supersede]();
        const before = state();
        if (stage === "reading") await backend.deliver("/slow 3s.wav");
        else backend.decodes[0].done.resolve();
        await settle();
        expect(state(), `${supersede} while ${stage}`).toBe(before);
        expect(state().link?.fileName ?? null).toBe(supersede === "attach" ? "new 5s.wav" : null);
      }
    }
  });

  it("opens a session's recording where it is found, without calling that a change", async () => {
    const { loader, backend, state } = setUp();
    backend.located = "/moved/song 10s.wav";
    void loader.open(link, "/moved/song.cvsproj");
    await settle();
    await backend.deliver("/moved/song 10s.wav");
    expect(state().phase.kind).toBe("ready");
    expect(state().link).toEqual({ ...link, foundAt: "/moved/song 10s.wav" });
    expect(state().notice).toBeNull();
  });

  it("keeps link and alignment while the file is missing, until it is pointed out", async () => {
    const { loader, backend, state } = setUp();
    await loader.open(link, null);
    expect(state()).toMatchObject({ phase: { kind: "missing" }, link, audio: null });
    void loader.locate("/elsewhere/song 10s.wav");
    await backend.deliver("/elsewhere/song 10s.wav");
    expect(state().phase.kind).toBe("ready");
    expect(state().link).toMatchObject({ path: "/elsewhere/song 10s.wav", alignment: ALIGNED });
  });

  it("says so when the file is no longer the one that was aligned", async () => {
    const { loader, backend, state } = setUp();
    backend.located = link.path;
    void loader.open(link, null);
    await settle();
    await backend.deliver(link.path, 2);
    expect(state().notice).toMatch(/has changed/);
    expect(state().link).toMatchObject({ sha256: "sha-2", alignment: ALIGNED });
    void loader.locate("/other 20s.wav");
    await backend.deliver("/other 20s.wav", 3);
    expect(state().notice).toMatch(/length differs/);
  });

  it("tells a missing file from an unusable one", async () => {
    const { loader, backend, state } = setUp();
    backend.located = link.path;
    void loader.open(link, null);
    await settle();
    backend.reads.get(link.path)!.reject({ code: "FILE_NOT_FOUND", message: "gone" });
    await settle();
    expect(state().phase.kind).toBe("missing");
    void loader.locate("/broken.wav");
    await backend.deliver("/broken.wav");
    expect(state().phase).toEqual({ kind: "failed", message: "The file is damaged." });
    expect(state().link).toEqual(link);
  });

  it("brings a removed recording back as it was, unless another project came", async () => {
    const { loader, state } = await attached();
    loader.align(ALIGNED);
    const before = state();
    loader.remove();
    expect(state()).toMatchObject({ phase: { kind: "none" }, link: null, audio: null });
    expect(state().canRestore).toBe(true);
    loader.restore();
    expect(state()).toMatchObject({ link: before.link, phase: { kind: "ready" } });
    expect(state().audio).toBe(before.audio);
    loader.remove();
    loader.reset();
    expect(state().canRestore).toBe(false);
  });

  it("cancelling the wait for a session's recording keeps the recording in the session", async () => {
    const { loader, state } = await attached();
    loader.align(ALIGNED);
    const link = state().link!;
    const backend = new SlowBackend();
    backend.located = "/found 1s.wav";
    const other = new ReferenceLoader(backend);
    void other.open(link, null);
    await settle();
    expect(other.getState().phase.kind).toBe("loading");
    other.remove();
    await backend.deliver("/found 1s.wav");
    expect(other.getState()).toMatchObject({ phase: { kind: "failed" }, link, audio: null });
  });

  it("keeps an alignment made while a replacement is loading", async () => {
    const { loader, state, backend } = await attached();
    const { durationSeconds } = state().link!;
    const other = `/other ${durationSeconds}s.flac`;
    void loader.attach(other);
    loader.align(ALIGNED);
    await backend.deliver(other, 2);
    expect(state().link).toMatchObject({ path: other, alignment: ALIGNED });
  });

  describe("files that take a while to arrive", () => {
    it("the one chosen last wins, whichever arrives last", async () => {
      const { loader, state, backend } = await attached();
      const [slow, quick] = [pending<string>(), pending<string>()];
      void loader.receive("slow 1s.wav", slow.promise);
      expect(state()).toMatchObject({
        phase: { kind: "loading", step: "receiving" },
        fileName: "slow 1s.wav",
      });
      void loader.receive("quick 1s.mp3", quick.promise);
      quick.resolve("/quick 1s.mp3");
      await settle();
      await backend.deliver("/quick 1s.mp3");
      slow.resolve("/slow 1s.wav");
      await settle();
      expect(backend.reads.has("/slow 1s.wav")).toBe(false);
      expect(state()).toMatchObject({ phase: { kind: "ready" }, fileName: "quick 1s.mp3" });
    });

    it("cancelling, or another project, ends the wait", async () => {
      for (const end of ["remove", "reset"] as const) {
        const { loader, state, backend } = await attached();
        const file = pending<string>();
        void loader.receive("late 1s.wav", file.promise);
        const before = state().audio;
        loader[end]();
        expect(state().phase.kind).toBe(end === "remove" ? "ready" : "none");
        expect(state().audio).toBe(end === "remove" ? before : null);
        file.resolve("/late 1s.wav");
        await settle();
        expect(backend.reads.has("/late 1s.wav")).toBe(false);
      }
    });

    it("one that is missing stays missing when the wait for another file ends", async () => {
      const { loader, state } = setUp();
      await loader.open(link, null);
      expect(state().phase).toEqual({ kind: "missing" });
      void loader.receive("late 1s.wav", pending<string>().promise);
      loader.remove();
      expect(state()).toMatchObject({ phase: { kind: "missing" }, link, fileName: link.fileName });
    });

    it("an earlier file that fails to arrive does not end the wait for a later one", async () => {
      const { loader, state } = await attached();
      const earlier = pending<string>();
      const received = loader.receive("earlier 1s.wav", earlier.promise);
      void loader.receive("later 1s.wav", pending<string>().promise);
      earlier.reject(new Error("The connection was lost."));
      await expect(received).resolves.toBeUndefined();
      expect(state()).toMatchObject({ phase: { kind: "loading" }, fileName: "later 1s.wav" });
    });

    it("a failed arrival leaves everything as it was and is reported", async () => {
      const { loader, state } = await attached();
      const before = state();
      const file = pending<string>();
      const received = loader.receive("late 1s.wav", file.promise);
      file.reject(new Error("The connection was lost."));
      await expect(received).rejects.toThrow("The connection was lost.");
      expect(state()).toMatchObject({ phase: { kind: "ready" }, link: before.link });
    });
  });

  it("steps back through alignments, one drag at a time", async () => {
    const { loader, state } = await attached();
    const offset = () => state().link!.alignment.offsetSeconds;
    loader.align({ offsetSeconds: 1, points: [] });
    for (const seconds of [1.1, 1.2, 1.3]) {
      loader.align({ offsetSeconds: seconds, points: [] }, "drag-1");
    }
    loader.align({ offsetSeconds: 2, points: [] }, "drag-2");
    const seen = [];
    while (state().canStepBack) {
      loader.stepBack();
      seen.push(offset());
    }
    expect(seen).toEqual([1.3, 1, 0]);
  });
});
