import { describe, expect, it } from "vitest";
import {
  applyExtractionCommand,
  EMPTY_EXTRACTION,
  partitionNotes,
  type ExtractionCommand,
} from "../../domain/midi/partExtraction";
import type { VISIBILITY_MODES } from "./extractionSettings";
import { UNASSIGNED_LANE_ID } from "./extractionSettings";
import { materialProject, transcriptionMaterial } from "./extractionTestMaterial";
import type { LISTENING_MODES } from "./extractionView";
import {
  applySelectionGesture,
  audibleNoteGroups,
  resolvePlaybackNotes,
  resolveRollContents,
  silencedLanes,
  stepNote,
} from "./extractionView";

const project = materialProject(transcriptionMaterial(4));
const bassIds = project.notes.filter((note) => note.pitch < 50).map((note) => note.id);
const highIds = project.notes.filter((note) => note.pitch >= 79).map((note) => note.id);
const state = (
  [
    { kind: "createTrack", name: "Bass", noteIds: bassIds },
    { kind: "createTrack", name: "Melody", noteIds: highIds },
  ] as ExtractionCommand[]
).reduce(
  (current, command) => applyExtractionCommand(current, command, () => true),
  EMPTY_EXTRACTION,
);
const partition = partitionNotes(project.notes, state);

describe("resolveRollContents", () => {
  const contents = (mode: (typeof VISIBILITY_MODES)[number]["id"], active: string | null = null) =>
    resolveRollContents(mode, partition, state.tracks, active);

  it("offers only unassigned notes for selection in both unassigned views", () => {
    expect(contents("unassigned").selectable).toBe(partition.unassigned);
    expect(contents("unassigned").ghosts).toEqual([]);
    expect(contents("context").selectable).toBe(partition.unassigned);
    expect(contents("context").ghosts.flatMap((layer) => layer.notes)).toHaveLength(
      bassIds.length + highIds.length,
    );
  });

  it("offers every note, or just the active track's, for correction", () => {
    expect(contents("all").selectable).toHaveLength(project.notes.length);
    expect(contents("active", "track-1").selectable.map((note) => note.id)).toEqual(bassIds);
    expect(contents("active").selectable).toEqual([]);
  });
});

describe("resolvePlaybackNotes", () => {
  const play = (
    mode: (typeof LISTENING_MODES)[number]["id"],
    silenced: ReadonlySet<string> = new Set(),
    selected: ReadonlySet<string> = new Set(),
  ) =>
    resolvePlaybackNotes(
      mode,
      project.notes,
      partition,
      state.tracks,
      "track-1",
      selected,
      silenced,
    );

  it("sounds every original note exactly once in the mix", () => {
    const ids = play("mix").map((note) => note.id);
    expect(ids).toHaveLength(project.notes.length);
    expect(new Set(ids).size).toBe(project.notes.length);
  });

  it("applies mute and solo to the mix only", () => {
    const lanes = [UNASSIGNED_LANE_ID, "track-1", "track-2"];
    const muted = silencedLanes(lanes, new Set(["track-1"]), new Set());
    expect(play("mix", muted)).toHaveLength(project.notes.length - bassIds.length);
    expect(play("original", muted)).toHaveLength(project.notes.length);
    // Solo wins over mute on the same lane.
    const soloed = silencedLanes(lanes, new Set(["track-1"]), new Set(["track-1"]));
    expect(play("mix", soloed).map((note) => note.id)).toEqual(bassIds);
  });

  it("plays the remainder, the active track or the selection alone", () => {
    expect(play("unassigned")).toHaveLength(partition.unassigned.length);
    expect(play("active").map((note) => note.id)).toEqual(bassIds);
    expect(play("selection", new Set(), new Set([highIds[0]])).map((note) => note.id)).toEqual([
      highIds[0],
    ]);
  });
});

describe("audibleNoteGroups", () => {
  const groupsAfterExtracting = (silenced: ReadonlySet<string>) => {
    const moved = partition.unassigned[0].id;
    const nextState = applyExtractionCommand(
      state,
      { kind: "assignNotes", noteIds: [moved], trackId: "track-1" },
      () => true,
    );
    const next = partitionNotes(project.notes, nextState, partition);
    return [partition, next].map((current) =>
      audibleNoteGroups("mix", project.notes, current, state.tracks, null, silenced),
    );
  };

  it("does not change when a note moves between audible lanes", () => {
    const [before, after] = groupsAfterExtracting(new Set());
    expect(after).toHaveLength(1);
    expect(after[0]).toBe(before[0]);
  });

  it("changes when a note moves into or out of a silenced lane", () => {
    const [before, after] = groupsAfterExtracting(new Set(["track-1"]));
    expect(after[0]).not.toBe(before[0]);
    expect(after[1]).toBe(before[1]);
  });
});

describe("stepNote", () => {
  it("walks every note once in onset order and back", () => {
    let current: string | null = null;
    const visited: string[] = [];
    for (;;) {
      const next = stepNote(project.notes, current, "later", 0);
      if (!next) break;
      visited.push(next.id);
      current = next.id;
    }
    expect(new Set(visited).size).toBe(project.notes.length);
    expect(stepNote(project.notes, visited[5], "earlier", 0)?.id).toBe(visited[4]);
  });

  it("moves between simultaneously sounding pitches", () => {
    const anchor = project.notes.find((note) => bassIds.includes(note.id))!;
    const higher = stepNote(project.notes, anchor.id, "higher", 0)!;
    expect(higher.pitch).toBeGreaterThan(anchor.pitch);
    expect(stepNote(project.notes, higher.id, "lower", 0)!.pitch).toBeLessThan(higher.pitch);
  });
});

describe("applySelectionGesture", () => {
  it("replaces, adds, toggles and removes", () => {
    const current = new Set(["a", "b"]);
    const result = (mode: "replace" | "add" | "toggle" | "remove") => [
      ...applySelectionGesture(current, { noteIds: ["b", "c"], mode }),
    ];
    expect(result("replace")).toEqual(["b", "c"]);
    expect(result("add")).toEqual(["a", "b", "c"]);
    expect(result("toggle")).toEqual(["a", "c"]);
    expect(result("remove")).toEqual(["a"]);
  });
});
