import { describe, expect, it } from "vitest";
import { pruneLiveNoteIds, pruneLiveVoiceId } from "./liveReferences";

describe("live references", () => {
  it("preserves references when all targets are live and prunes dead note ids otherwise", () => {
    const live = new Set(["a", "b"]);
    const current = new Set(["a"]);

    expect(pruneLiveNoteIds(current, live)).toBe(current);
    expect(pruneLiveNoteIds(new Set(["a", "deleted"]), live)).toEqual(new Set(["a"]));
  });

  it("clears only voice references that no longer exist", () => {
    const live = new Set(["voice-1"]);

    expect(pruneLiveVoiceId("voice-1", live)).toBe("voice-1");
    expect(pruneLiveVoiceId("removed", live)).toBeNull();
    expect(pruneLiveVoiceId(null, live)).toBeNull();
  });
});
