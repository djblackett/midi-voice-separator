import { describe, expect, it } from "vitest";
import { emptyNoteEdits } from "../domain/midi/noteEdits";
import {
  createEditorHistory,
  MAX_HISTORY_DEPTH,
  pushHistory,
  redoHistory,
  undoHistory,
  type EditorSnapshot,
} from "./editorHistory";
import { EMPTY_EXTRACTION } from "../domain/midi/partExtraction";

function snapshot(label: string): EditorSnapshot {
  return {
    project: null,
    noteEdits: emptyNoteEdits(),
    voiceOverrides: { [label]: "voice-1" },
    voiceOrder: [label],
    voiceLabels: {},
    rangeAssignedNoteIds: new Set(),
    extraction: EMPTY_EXTRACTION,
    assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
  };
}

describe("pushHistory", () => {
  it("appends a snapshot and clears the redo stack", () => {
    const history = pushHistory(
      { past: [snapshot("a")], future: [snapshot("redo")] },
      snapshot("b"),
    );

    expect(history.past).toEqual([snapshot("a"), snapshot("b")]);
    expect(history.future).toEqual([]);
  });

  it("caps the undo stack, dropping the oldest entries", () => {
    let history = createEditorHistory();
    for (let index = 0; index < MAX_HISTORY_DEPTH + 5; index += 1) {
      history = pushHistory(history, snapshot(`s${index}`));
    }

    expect(history.past).toHaveLength(MAX_HISTORY_DEPTH);
    expect(history.past[0]).toEqual(snapshot("s5"));
    expect(history.past[MAX_HISTORY_DEPTH - 1]).toEqual(snapshot(`s${MAX_HISTORY_DEPTH + 4}`));
  });
});

describe("undoHistory", () => {
  it("returns null when there is nothing to undo", () => {
    expect(undoHistory(createEditorHistory(), snapshot("current"))).toBeNull();
  });

  it("moves the most recent past snapshot into the present and current into future", () => {
    const history = pushHistory(createEditorHistory(), snapshot("before"));

    const result = undoHistory(history, snapshot("current"));

    expect(result?.snapshot).toEqual(snapshot("before"));
    expect(result?.history.past).toEqual([]);
    expect(result?.history.future).toEqual([snapshot("current")]);
  });
});

describe("redoHistory", () => {
  it("returns null when there is nothing to redo", () => {
    expect(redoHistory(createEditorHistory(), snapshot("current"))).toBeNull();
  });

  it("moves the next future snapshot back into the present and current into past", () => {
    const afterUndo = undoHistory(
      pushHistory(createEditorHistory(), snapshot("before")),
      snapshot("current"),
    );
    const history = afterUndo!.history;

    const result = redoHistory(history, afterUndo!.snapshot);

    expect(result?.snapshot).toEqual(snapshot("current"));
    expect(result?.history.past).toEqual([snapshot("before")]);
    expect(result?.history.future).toEqual([]);
  });
});
