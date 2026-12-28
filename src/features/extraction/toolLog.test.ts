import { describe, expect, it } from "vitest";
import {
  dismissRun,
  EMPTY_LOG,
  loadExperiments,
  loadToolLog,
  MAX_IDS,
  MAX_OBSERVATIONS,
  rateRun,
  recordRun,
  saveToolLog,
  settleRun,
  toolReport,
  type ToolLog,
  type ToolRun,
} from "./toolLog";

const on: ToolLog = { ...EMPTY_LOG, recording: true };
const context = { focused: false, playing: false, looping: false, selectedBefore: 0, tracks: 1, unassigned: 9 }; // prettier-ignore
const about = { at: "2026-01-01T00:00:00.000Z", document: "n3-abc", context };
const run = (changes: Partial<ToolRun> = {}): ToolRun => ({
  tool: "select:connected",
  version: "selection-1",
  scope: "all",
  parameters: { maxPitchJump: 7 },
  seedIds: ["a"],
  noteIds: ["a", "b", "c"],
  milliseconds: 2,
  subject: "a",
  ...changes,
});
const last = (log: ToolLog) => log.observations[log.observations.length - 1];

function memory(initial: string | null = null) {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  };
}

describe("recording", () => {
  it("does nothing until switched on", () => {
    expect(recordRun(EMPTY_LOG, run(), about)).toBe(EMPTY_LOG);
    expect(loadToolLog(memory())).toEqual(EMPTY_LOG);
    expect(loadExperiments(memory())).toBe(false);
  });

  it("replaces an unrated run about the same thing, and keeps a rated one", () => {
    const adjusted = run({ parameters: { maxPitchJump: 12 } });
    const once = recordRun(recordRun(on, run(), about), adjusted, about);
    expect(once.observations).toHaveLength(1);
    expect(last(once).parameters).toEqual({ maxPitchJump: 12 });
    const rated = rateRun(once, last(once).id, { verdict: "excess" });
    expect(recordRun(rated, run(), about).observations).toHaveLength(2);
    expect(recordRun(once, run({ subject: "z" }), about).observations).toHaveLength(2);
  });

  it("stays within its limits, dropping unrated runs first", () => {
    let log = recordRun(on, run({ noteIds: Array.from({ length: 900 }, (_, i) => `${i}`) }), about);
    expect([last(log).noteCount, last(log).noteIds.length]).toEqual([900, MAX_IDS]);
    log = rateRun(log, last(log).id, { usefulness: "saved" });
    for (let i = 0; i < MAX_OBSERVATIONS + 20; i += 1) {
      log = recordRun(log, run({ subject: `${i}` }), about);
    }
    expect(log.observations).toHaveLength(MAX_OBSERVATIONS);
    expect(log.observations[0].usefulness).toBe("saved");
  });
});

describe("what became of a run", () => {
  it("notes which notes were taken, added and left out", () => {
    const log = settleRun(recordRun(on, run(), about), ["b", "c", "d"], "n3-abc");
    expect(last(log).outcome).toEqual({
      kind: "assigned",
      accepted: 2,
      addedIds: ["d"],
      leftOutIds: ["a"],
    });
  });

  it("claims nothing about unrelated notes, other content or a list cut short", () => {
    const log = recordRun(on, run(), about);
    expect(settleRun(log, ["x"], "n3-abc")).toBe(log);
    expect(settleRun(log, ["a"], "other")).toBe(log);
    const cut = recordRun(on, run({ noteIds: Array.from({ length: 900 }, (_, i) => `${i}`) }), about); // prettier-ignore
    expect(settleRun(cut, ["1"], "n3-abc")).toBe(cut);
  });

  it("records a dismissal of the suggestion looked at", () => {
    const log = recordRun(on, run({ subject: "s" }), about);
    expect(dismissRun(log, "other")).toBe(log);
    expect(last(dismissRun(log, "s")).outcome?.kind).toBe("dismissed");
  });
});

describe("keeping and saving", () => {
  it("survives being stored, and anything else found there", () => {
    const store = memory();
    const log = rateRun(recordRun(on, run(), about), 1, { comment: "Half of the bass came along" });
    expect(saveToolLog(log, store)).toBe(true);
    expect(loadToolLog(store)).toEqual(log);
    expect(loadToolLog(memory("{"))).toEqual(EMPTY_LOG);
    expect(loadToolLog(memory('{"observations":[{"id":1},null]}'))).toEqual(EMPTY_LOG);
    const full = { setItem: () => { throw new Error("full"); } }; // prettier-ignore
    expect(saveToolLog(log, full)).toBe(false);
  });

  it("writes a report the engine accepts, with counts per tool", () => {
    let log = recordRun(on, run(), about);
    log = rateRun(log, 1, { verdict: "partial", usefulness: "saved" });
    log = recordRun(log, run({ subject: "b" }), about);
    const report = JSON.parse(toolReport(log, about.at));
    expect(report.kind).toBe("chiptune-voice-separator.analysis-report");
    expect(report.summary).toEqual({
      "select:connected": { runs: 2, rated: 1, verdicts: { partial: 1 }, saved: 1 },
    });
    expect(report.observations[0]).toMatchObject({ document: "n3-abc", noteIds: ["a", "b", "c"] });
  });
});
