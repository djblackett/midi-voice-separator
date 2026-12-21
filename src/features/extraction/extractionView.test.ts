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
  marqueeEffect,
  resolveFocusContents,
  selectionModes,
  scheduleNotes,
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
    referenceNotes?: typeof project.notes,
  ) =>
    resolvePlaybackNotes(
      mode,
      project.notes,
      partition,
      state.tracks,
      "track-1",
      silenced,
      referenceNotes,
    );
  const lanes = [UNASSIGNED_LANE_ID, "track-1", "track-2"];
  const trackIds = [...bassIds, ...highIds];

  it("sounds every original note exactly once in All notes", () => {
    const ids = play("all").map((note) => note.id);
    expect(ids).toHaveLength(project.notes.length);
    expect(new Set(ids).size).toBe(project.notes.length);
  });

  it("applies mute and solo to the two mixes only", () => {
    const muted = silencedLanes(lanes, new Set(["track-1"]), new Set());
    expect(play("all", muted)).toHaveLength(project.notes.length - bassIds.length);
    expect(play("assigned", muted).map((note) => note.id)).toEqual(highIds);
    expect(play("reference", muted)).toHaveLength(project.notes.length);
    expect(play("unassigned", muted)).toHaveLength(partition.unassigned.length);
    // Solo wins over mute on the same lane.
    const soloed = silencedLanes(lanes, new Set(["track-1"]), new Set(["track-1"]));
    expect(play("all", soloed).map((note) => note.id)).toEqual(bassIds);
    expect(play("assigned", soloed).map((note) => note.id)).toEqual(bassIds);
  });

  it("plays exactly the assigned notes, none of the remainder", () => {
    const ids = play("assigned").map((note) => note.id);
    expect(ids).toEqual(trackIds);
    expect(ids.some((id) => partition.unassigned.some((note) => note.id === id))).toBe(false);
  });

  it("plays each assigned note in its own track's timbre", () => {
    const voices = new Map(play("assigned").map((note) => [note.id, note.voiceId]));
    expect(voices.get(bassIds[0])).toBe("voice-1");
    expect(voices.get(highIds[0])).toBe("voice-2");
  });

  it("is silent, never everything, when no track has notes", () => {
    const empty = partitionNotes(project.notes, EMPTY_EXTRACTION);
    expect(resolvePlaybackNotes("assigned", project.notes, empty, [], null, new Set())).toEqual([]);
    // Tracks that exist but are empty are silent as well.
    const emptyTrack = applyExtractionCommand(
      EMPTY_EXTRACTION,
      { kind: "createTrack", name: "Empty", noteIds: [] },
      () => true,
    );
    expect(
      resolvePlaybackNotes(
        "assigned",
        project.notes,
        partitionNotes(project.notes, emptyTrack),
        emptyTrack.tracks,
        null,
        new Set(),
      ),
    ).toEqual([]);
  });

  it("is silent when mute or solo silences every track with notes", () => {
    const silenced = silencedLanes(lanes, new Set(["track-1", "track-2"]), new Set());
    expect(play("assigned", silenced)).toEqual([]);
    const unassignedSoloed = silencedLanes(lanes, new Set(), new Set([UNASSIGNED_LANE_ID]));
    expect(play("assigned", unassignedSoloed)).toEqual([]);
  });

  it("plays the remainder or the active track alone", () => {
    expect(play("unassigned")).toHaveLength(partition.unassigned.length);
    expect(play("active").map((note) => note.id)).toEqual(bassIds);
  });

  it("plays the imported reference as given, in one timbre, whatever the tracks", () => {
    const imported = project.notes.slice(0, 5);
    expect(play("reference", new Set(), imported).map((note) => note.id)).toEqual(
      imported.map((note) => note.id),
    );
    expect(new Set(play("reference").map((note) => note.voiceId)).size).toBe(1);
  });
});

describe("scheduleNotes", () => {
  it("schedules every note once, whatever the source, mute or solo", () => {
    for (const mode of ["all", "assigned", "unassigned", "active"] as const) {
      const ids = scheduleNotes(mode, project.notes, partition, state.tracks).map((n) => n.id);
      expect(ids).toHaveLength(project.notes.length);
      expect(new Set(ids).size).toBe(project.notes.length);
    }
  });

  it("keeps each note in its own track's timbre", () => {
    const voices = new Map(
      scheduleNotes("unassigned", project.notes, partition, state.tracks).map((n) => [
        n.id,
        n.voiceId,
      ]),
    );
    expect(voices.get(bassIds[0])).toBe("voice-1");
    expect(voices.get(highIds[0])).toBe("voice-2");
  });

  it("schedules the imported reference for the reference source", () => {
    const imported = project.notes.slice(0, 3);
    expect(
      scheduleNotes("reference", project.notes, partition, state.tracks, imported),
    ).toHaveLength(3);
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

describe("resolveFocusContents", () => {
  const focus = (ghosts: Parameters<typeof resolveFocusContents>[3], trackId = "track-1") =>
    resolveFocusContents(partition, state.tracks, trackId, ghosts);

  it("offers only the focused track, whatever context is shown behind it", () => {
    for (const ghosts of ["off", "tracks", "unassigned", "both"] as const) {
      expect(focus(ghosts).selectable).toBe(partition.byTrackId.get("track-1"));
    }
  });

  it("shows other tracks, the remainder, both or neither, and never the track itself", () => {
    const lanes = (ghosts: Parameters<typeof resolveFocusContents>[3]) =>
      focus(ghosts).ghosts.map((layer) => layer.laneId);
    expect(lanes("off")).toEqual([]);
    expect(lanes("tracks")).toEqual(["track-2"]);
    expect(lanes("unassigned")).toEqual([UNASSIGNED_LANE_ID]);
    expect(lanes("both")).toEqual([UNASSIGNED_LANE_ID, "track-2"]);
  });

  it("reuses the canonical note arrays instead of copying them", () => {
    const [remainder, melody] = focus("both").ghosts;
    expect(remainder.notes).toBe(partition.unassigned);
    expect(melody.notes).toBe(partition.byTrackId.get("track-2"));
  });

  it("has nothing to select in a track that does not exist", () => {
    expect(focus("off", "track-9").selectable).toEqual([]);
  });
});

describe("selection modifiers", () => {
  const keys = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };

  it("subtracts with Shift-drag, adds with Ctrl- or Cmd-drag, and toggles on a click", () => {
    expect(selectionModes(keys)).toEqual({ click: "replace", marquee: "replace" });
    expect(selectionModes({ ...keys, shiftKey: true })).toEqual({
      click: "toggle",
      marquee: "remove",
    });
    expect(selectionModes({ ...keys, ctrlKey: true })).toEqual({ click: "toggle", marquee: "add" });
    expect(selectionModes({ ...keys, metaKey: true })).toEqual({ click: "toggle", marquee: "add" });
    expect(selectionModes({ ...keys, ctrlKey: true, shiftKey: true }).marquee).toBe("add");
    expect(selectionModes({ ...keys, altKey: true })).toEqual({
      click: "remove",
      marquee: "remove",
    });
  });

  it("gives S minus M, never picking up an unselected note", () => {
    const start = new Set(["a", "b", "c"]);
    const box = ["b", "x", "c", "y"];
    expect([...applySelectionGesture(start, { noteIds: box, mode: "remove" })]).toEqual(["a"]);
    expect([...start]).toEqual(["a", "b", "c"]);
    const empty = applySelectionGesture(start, { noteIds: [], mode: "remove" });
    expect([...empty]).toEqual(["a", "b", "c"]);
  });

  it("matches a plain set model over random additive and subtractive boxes", () => {
    let seed = 7;
    const random = (limit: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % limit;
    };
    let selection: ReadonlySet<string> = new Set();
    let model: string[] = [];
    for (let step = 0; step < 300; step += 1) {
      const from = random(80);
      const box = Array.from({ length: random(40) }, (_, index) => `n${from + index}`);
      const mode = random(2) === 0 ? "add" : "remove";
      const effect = marqueeEffect(selection, box, mode);
      const next = applySelectionGesture(selection, { noteIds: box, mode });
      model =
        mode === "add"
          ? [...model, ...box.filter((id) => !model.includes(id))]
          : model.filter((id) => !box.includes(id));
      expect([...next].sort()).toEqual([...model].sort());
      // The preview names exactly the notes whose state changes on release.
      const changed = [...new Set([...selection, ...next])].filter(
        (id) => selection.has(id) !== next.has(id),
      );
      expect([...effect.noteIds].sort()).toEqual(changed.sort());
      selection = next;
    }
  });
});
