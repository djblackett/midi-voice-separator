import { describe, expect, it } from "vitest";
import { auditionMaterial, materialProject } from "../extraction/extractionTestMaterial";
import { beginSession, isCurrent, proposalOf, settle, stepSession } from "./sculptSession";

const { notes } = materialProject(auditionMaterial(2));
const ids = notes.slice(0, 3).map(({ id }) => id);
const begin = () => beginSession(notes, ids, "written");

describe("a sculpting session", () => {
  it("steps back to what was written, and forward again", () => {
    const session = settle(settle(begin(), "one"), "two");
    const back = stepSession(stepSession(session, -1), -1);
    expect(proposalOf(back)).toBe("written");
    expect(stepSession(back, -1)).toBe(back);
    expect(proposalOf(stepSession(back, 1))).toBe("one");
    expect(stepSession(session, 1)).toBe(session);
  });

  it("drops what was stepped back from once something else is done", () => {
    const session = settle(stepSession(settle(begin(), "one"), -1), "other");
    expect(session.steps).toEqual(["written", "other"]);
  });

  it("counts repeats of one nudge as one step, but never the first state", () => {
    let session = settle(begin(), "a", "nudge 480");
    session = settle(session, "b", "nudge 480");
    expect(session.steps).toEqual(["written", "b"]);
    session = settle(session, "c", "nudge 960");
    expect(session.steps).toEqual(["written", "b", "c"]);
    // After stepping back, the next nudge is a new step.
    session = settle(stepSession(session, -1), "d", "nudge 480");
    expect(session.steps).toEqual(["written", "b", "d"]);
  });

  it("ends when the notes changed or some can no longer be edited", () => {
    const session = begin();
    expect(isCurrent(session, notes, notes)).toBe(true);
    expect(isCurrent(session, [...notes], notes)).toBe(false);
    expect(isCurrent(session, notes, notes.slice(1))).toBe(false);
  });
});
