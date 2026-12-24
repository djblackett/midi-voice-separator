import { describe, expect, it } from "vitest";
import { emptyNoteEdits } from "../domain/midi/noteEdits";
import {
  createEditorHistory,
  MAX_HISTORY_DEPTH,
  nextRedoMeta,
  nextUndoMeta,
  pushHistory,
  redoHistory,
  undoHistory,
  UNLABELLED_EDIT,
  type EditorSnapshot,
  type HistoryEntryMeta,
} from "./editorHistory";
import { EMPTY_EXTRACTION } from "../domain/midi/partExtraction";
import { EMPTY_HARMONY } from "../domain/midi/harmonyState";

function snapshot(label: string): EditorSnapshot {
  return {
    project: null,
    noteEdits: emptyNoteEdits(),
    voiceOverrides: { [label]: "voice-1" },
    voiceOrder: [label],
    voiceLabels: {},
    rangeAssignedNoteIds: new Set(),
    extraction: EMPTY_EXTRACTION,
    harmony: EMPTY_HARMONY,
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

describe("labelled history", () => {
  const extract: HistoryEntryMeta = {
    label: "Extract 2 notes to Bass",
    selectionBefore: { noteIds: ["n1", "n2"], anchorId: "n1" },
    selectionAfter: { noteIds: [], anchorId: null },
  };
  const rename: HistoryEntryMeta = { label: 'Rename Bass to "Low"' };

  it("undo returns the entry it reverted, redo the entry it reapplied", () => {
    let history = pushHistory(createEditorHistory<string>(), "s0", extract);
    history = pushHistory(history, "s1", rename);
    expect(nextUndoMeta(history)).toEqual(rename);
    expect(nextRedoMeta(history)).toBeNull();

    const first = undoHistory(history, "s2")!;
    expect(first.meta).toEqual(rename);
    const second = undoHistory(first.history, first.snapshot)!;
    expect(second.meta).toEqual(extract);
    expect(second.meta?.selectionBefore?.noteIds).toEqual(["n1", "n2"]);
    expect(nextUndoMeta(second.history)).toBeNull();
    expect(nextRedoMeta(second.history)).toEqual(extract);

    const again = redoHistory(second.history, second.snapshot)!;
    expect(again.meta).toEqual(extract);
    expect(again.snapshot).toBe("s1");
    expect(nextRedoMeta(again.history)).toEqual(rename);
  });

  it("a new entry clears the labels of undone entries", () => {
    const history = pushHistory(createEditorHistory<string>(), "s0", extract);
    const undone = undoHistory(history, "s1")!;
    const next = pushHistory(undone.history, undone.snapshot, rename);
    expect(next.futureMeta).toEqual([]);
    expect(nextRedoMeta(next)).toBeNull();
    expect(nextUndoMeta(next)).toEqual(rename);
  });

  it("reads entries without labels as unlabelled edits", () => {
    const legacy = { past: ["s0"], future: ["s2"] };
    expect(nextUndoMeta(legacy)).toEqual({ label: UNLABELLED_EDIT });
    expect(nextRedoMeta(legacy)).toEqual({ label: UNLABELLED_EDIT });
    const undone = undoHistory(legacy, "s1")!;
    expect(undone.meta).toBeUndefined();
    expect(undone.history.past).toHaveLength(undone.history.pastMeta!.length);
    expect(undone.history.future).toHaveLength(undone.history.futureMeta!.length);
  });

  it("keeps labels aligned with snapshots when the depth cap drops old entries", () => {
    let history = createEditorHistory<number>();
    for (let index = 0; index < MAX_HISTORY_DEPTH + 3; index += 1) {
      history = pushHistory(history, index, { label: `step ${index}` });
    }
    expect(history.pastMeta).toHaveLength(MAX_HISTORY_DEPTH);
    expect(history.pastMeta![0]?.label).toBe("step 3");
    expect(nextUndoMeta(history)?.label).toBe(`step ${MAX_HISTORY_DEPTH + 2}`);
  });
});
