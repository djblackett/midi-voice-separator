import { describe, expect, it } from "vitest";
import { loadStopBehaviour, otherStopBehaviour, saveStopBehaviour } from "./transportPreference";

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (name: string) => entries.get(name) ?? null,
    setItem: (name: string, value: string) => void entries.set(name, value),
    entries,
  };
}

describe("what ending playback does with the playhead", () => {
  it("returns to the start until the musician chooses otherwise", () => {
    expect(loadStopBehaviour(memoryStorage())).toBe("return");
    expect(loadStopBehaviour(null)).toBe("return");
  });

  it("is remembered both ways", () => {
    const storage = memoryStorage();
    saveStopBehaviour("stay", storage);
    expect(loadStopBehaviour(storage)).toBe("stay");
    saveStopBehaviour(otherStopBehaviour("stay"), storage);
    expect(loadStopBehaviour(storage)).toBe("return");
  });

  it("ignores a value it does not know", () => {
    const storage = memoryStorage();
    saveStopBehaviour("stay", storage);
    for (const name of storage.entries.keys()) storage.entries.set(name, "sideways");
    expect(loadStopBehaviour(storage)).toBe("return");
  });

  it("works where storage refuses", () => {
    const refuse = () => {
      throw new Error("denied");
    };
    expect(loadStopBehaviour({ getItem: refuse })).toBe("return");
    expect(() => saveStopBehaviour("stay", { setItem: refuse })).not.toThrow();
  });
});
