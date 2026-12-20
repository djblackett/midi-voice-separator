import { describe, expect, it } from "vitest";
import { applyEditorCommand, type EditorCommand } from "../../app/editor/editorCommand";
import {
  commit,
  createEditorBranch,
  redo,
  undo,
  type EditorBranch,
} from "../../app/editor/editorBranch";
import { emptyEditorDocumentState } from "../../app/editor/editorDocument";
import {
  materialProject,
  noteFacts,
  seededRandom,
  stressMaterial,
  transcriptionMaterial,
} from "../../features/extraction/extractionTestMaterial";
import { materializeEditorProject } from "./editorMaterialization";
import type { MidiNote, MidiProject } from "./midiProject";
import { EMPTY_OWNERSHIP, noteIdsOwnedBy, ownerOf, withOwner } from "./noteOwnership";
import {
  applyExtractionCommand,
  buildPartsExport,
  EMPTY_EXTRACTION,
  notesOfTrack,
  partitionNotes,
  splitUnrepresentableOverlaps,
  type ExtractionCommand,
  type ExtractionState,
} from "./partExtraction";

const anyNote = () => true;

function note(id: string, startTick: number, endTick: number, pitch = 60, channel = 0): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel,
    pitch,
    velocity: 90,
    startTick,
    endTick,
    durationTicks: endTick - startTick,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

function run(commands: readonly ExtractionCommand[], from = EMPTY_EXTRACTION): ExtractionState {
  return commands.reduce((state, command) => applyExtractionCommand(state, command, anyNote), from);
}

function branchFor(project: MidiProject): EditorBranch {
  return createEditorBranch("A", {
    documentId: "A",
    revision: 0,
    ...emptyEditorDocumentState(),
    project,
  });
}

const extraction = (command: ExtractionCommand): EditorCommand => ({ kind: "extraction", command });

describe("noteOwnership", () => {
  it("gives a note one owner, moves it, and returns it to unassigned", () => {
    const first = withOwner(EMPTY_OWNERSHIP, ["a", "b"], "track-1");
    const moved = withOwner(first, ["a"], "track-2");

    expect(ownerOf(moved, "a")).toBe("track-2");
    expect(noteIdsOwnedBy(moved, "track-1")).toEqual(["b"]);
    expect(moved.size).toBe(2);
    expect(withOwner(moved, ["a", "b"], null).size).toBe(0);
    expect(ownerOf(first, "a")).toBe("track-1");
  });

  it("returns the same value for a no-op and copies only the touched buckets", () => {
    const ids = Array.from({ length: 5000 }, (_, index) => `note-${index}`);
    const full = withOwner(EMPTY_OWNERSHIP, ids, "track-1");

    expect(withOwner(full, ids, "track-1")).toBe(full);
    expect(withOwner(full, ["missing"], null)).toBe(full);
    const one = withOwner(full, ["note-42"], "track-2");
    expect(one.buckets.filter((bucket, index) => bucket !== full.buckets[index])).toHaveLength(1);
  });
});

describe("applyExtractionCommand", () => {
  it("creates named, coloured tracks and can fill one from a selection", () => {
    const state = run([
      { kind: "createTrack", name: "  Bass   line " },
      { kind: "createTrack", noteIds: ["a", "b"] },
    ]);

    expect(state.tracks.map((track) => track.name)).toEqual(["Bass line", "Track 2"]);
    expect(new Set(state.tracks.map((track) => track.color)).size).toBe(2);
    expect(noteIdsOwnedBy(state.ownership, "track-2").sort()).toEqual(["a", "b"]);
  });

  it("returns a deleted track's notes to unassigned and never reuses its id", () => {
    const state = run([
      { kind: "createTrack" },
      { kind: "assignNotes", noteIds: ["a", "b"], trackId: "track-1" },
      { kind: "deleteTrack", trackId: "track-1" },
      { kind: "createTrack" },
    ]);

    expect(state.ownership.size).toBe(0);
    expect(state.tracks.map((track) => track.id)).toEqual(["track-2"]);
  });

  it("treats unknown tracks, unknown notes and empty changes as no-ops", () => {
    const state = run([{ kind: "createTrack", name: "Bass" }]);
    const noops: ExtractionCommand[] = [
      { kind: "assignNotes", noteIds: ["a"], trackId: "track-9" },
      { kind: "assignNotes", noteIds: [], trackId: "track-1" },
      { kind: "assignNotes", noteIds: ["a"], trackId: null },
      { kind: "renameTrack", trackId: "track-1", name: "   " },
      { kind: "renameTrack", trackId: "track-1", name: "Bass" },
      { kind: "recolorTrack", trackId: "track-1", color: "red" },
      { kind: "moveTrack", trackId: "track-1", direction: 1 },
      { kind: "deleteTrack", trackId: "track-9" },
    ];
    for (const command of noops) {
      expect(applyExtractionCommand(state, command, anyNote)).toBe(state);
    }
    expect(
      applyExtractionCommand(
        state,
        { kind: "assignNotes", noteIds: ["ghost"], trackId: "track-1" },
        () => false,
      ),
    ).toBe(state);
  });
});

describe("partitionNotes", () => {
  it("keeps identical unisons distinct and reuses unchanged groups", () => {
    const notes = [note("x", 0, 480), note("y", 0, 480), note("z", 0, 480)];
    const before = run([{ kind: "createTrack" }, { kind: "createTrack" }]);
    const first = partitionNotes(notes, before);
    const after = run([{ kind: "assignNotes", noteIds: ["y"], trackId: "track-1" }], before);
    const second = partitionNotes(notes, after, first);

    expect(second.unassigned.map(({ id }) => id)).toEqual(["x", "z"]);
    expect(notesOfTrack(second, "track-1")[0]).toBe(notes[1]);
    expect(second.byTrackId.get("track-2")).toBe(first.byTrackId.get("track-2"));
  });
});

describe("document integration", () => {
  it("shares note content and voice state with the previous document", () => {
    const branch = branchFor(materialProject(transcriptionMaterial(4)));
    const noteId = branch.present.project!.notes[0].id;
    const next = commit(branch, extraction({ kind: "createTrack", noteIds: [noteId] }));

    expect(next.present.project).toBe(branch.present.project);
    expect(next.present.noteEdits).toBe(branch.present.noteEdits);
    expect(next.present.voiceOverrides).toBe(branch.present.voiceOverrides);
    expect(next.history.past).toHaveLength(1);
  });

  it("keeps ownership through a voice edit and a re-run, and ignores deleted notes", () => {
    const project = materialProject(transcriptionMaterial(4));
    const [first, second] = project.notes;
    let document = applyEditorCommand(
      branchFor(project).present,
      extraction({ kind: "createTrack", noteIds: [first.id] }),
    );
    document = applyEditorCommand(document, {
      kind: "assignNotes",
      noteIds: [first.id],
      voiceId: "voice-2",
    });
    document = applyEditorCommand(document, { kind: "deleteNotes", noteIds: [second.id] });
    document = applyEditorCommand(
      document,
      extraction({ kind: "assignNotes", noteIds: [second.id], trackId: "track-1" }),
    );
    expect(noteIdsOwnedBy(document.extraction.ownership, "track-1")).toEqual([first.id]);

    document = applyEditorCommand(document, {
      kind: "replaceProject",
      project: { ...project },
      provenance: { kind: "imported", algorithmVersion: 1 },
      voiceOrder: ["voice-1"],
      voiceLabels: {},
    });
    expect(ownerOf(document.extraction.ownership, first.id)).toBe("track-1");
  });

  it("starts a newly drawn note unassigned even when its id was used before", () => {
    const created = {
      id: "created-1",
      voiceId: "voice-1",
      channel: 0,
      pitch: 60,
      velocity: 90,
      startTick: 0,
      endTick: 240,
    };
    let document = branchFor(materialProject(transcriptionMaterial(2))).present;
    document = applyEditorCommand(document, { kind: "createNote", note: created });
    document = applyEditorCommand(
      document,
      extraction({ kind: "createTrack", noteIds: [created.id] }),
    );
    expect(ownerOf(document.extraction.ownership, created.id)).toBe("track-1");
    document = applyEditorCommand(document, { kind: "deleteNotes", noteIds: [created.id] });
    document = applyEditorCommand(document, { kind: "createNote", note: created });
    expect(ownerOf(document.extraction.ownership, created.id)).toBeNull();
  });
});

describe("assignment invariants under generated editing sessions", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    it(`never loses, duplicates or retimes a note (seed ${seed})`, () => {
      const random = seededRandom(seed);
      const project = materialProject(
        seed % 2 === 0 ? transcriptionMaterial(12, seed) : stressMaterial(600, seed),
      );
      const original = noteFacts(project.notes);
      const pick = <T>(values: readonly T[]): T => values[Math.floor(random() * values.length)];
      let branch = branchFor(project);
      // What undo must bring back, kept outside the history being tested.
      const timeline = [branch.present.extraction];
      let position = 0;

      for (let step = 0; step < 400; step += 1) {
        const trackIds = branch.present.extraction.tracks.map((track) => track.id);
        const roll = random();
        if (roll < 0.15) {
          const next = undo(branch);
          expect(next === branch).toBe(position === 0);
          position = Math.max(0, position - 1);
          branch = next;
        } else if (roll < 0.25) {
          const next = redo(branch);
          expect(next === branch).toBe(position === timeline.length - 1);
          position = Math.min(timeline.length - 1, position + 1);
          branch = next;
        } else {
          const start = Math.floor(random() * project.notes.length);
          const noteIds = project.notes
            .slice(start, start + 1 + Math.floor(random() * 40))
            .map(({ id }) => id);
          const command: ExtractionCommand =
            trackIds.length === 0 || roll < 0.32
              ? { kind: "createTrack", noteIds: random() < 0.5 ? noteIds : undefined }
              : roll < 0.38
                ? { kind: "deleteTrack", trackId: pick(trackIds) }
                : roll < 0.43
                  ? { kind: "moveTrack", trackId: pick(trackIds), direction: 1 }
                  : roll < 0.47
                    ? { kind: "renameTrack", trackId: pick(trackIds), name: `Part ${step}` }
                    : {
                        kind: "assignNotes",
                        noteIds,
                        trackId: roll < 0.6 ? null : pick(trackIds),
                      };
          const next = commit(branch, extraction(command));
          if (next !== branch) {
            timeline.splice(position + 1);
            timeline.push(next.present.extraction);
            position += 1;
          }
          branch = next;
        }

        const state = branch.present.extraction;
        expect(state).toBe(timeline[position]);
        const live = materializeEditorProject(branch.present)!.notes;
        const partition = partitionNotes(live, state);
        const everywhere = [partition.unassigned, ...partition.byTrackId.values()].flat();
        expect(everywhere).toHaveLength(project.notes.length);
        expect(new Set(everywhere.map(({ id }) => id)).size).toBe(project.notes.length);
        expect(state.ownership.size).toBe(project.notes.length - partition.unassigned.length);
        if (step % 20 === 0) {
          expect(noteFacts(everywhere)).toEqual(original);
        }
      }

      const exported = buildPartsExport(
        materializeEditorProject(branch.present)!,
        branch.present.extraction,
        true,
      );
      expect(noteFacts(exported.project.notes)).toEqual(original);
      expect(exported.omittedNoteCount).toBe(0);
    });
  }
});

describe("buildPartsExport", () => {
  const notes = [note("a", 0, 480, 40), note("b", 0, 480, 64), note("c", 480, 960, 64)];
  const project: MidiProject = { ...materialProject(transcriptionMaterial(1)), notes };

  it("writes one voice per track in order, then the unassigned remainder", () => {
    const state = run([
      { kind: "createTrack", name: "Melody", noteIds: ["b"] },
      { kind: "createTrack", name: "Bass", noteIds: ["a"] },
      { kind: "createTrack", name: "Empty" },
      { kind: "moveTrack", trackId: "track-2", direction: -1 },
    ]);
    const { project: exported } = buildPartsExport(project, state, true);

    expect(exported.voices.map((voice) => [voice.label, voice.noteCount])).toEqual([
      ["Bass", 1],
      ["Melody", 1],
      ["Empty", 0],
      ["Unassigned", 1],
    ]);
    expect(exported.tempoChanges).toBe(project.tempoChanges);
    expect(exported.timeSignatures).toBe(project.timeSignatures);
    expect(exported.durationTicks).toBe(project.durationTicks);
  });

  it("reports unassigned notes it was told to leave out", () => {
    const state = run([{ kind: "createTrack", noteIds: ["a"] }]);
    const result = buildPartsExport(project, state, false);

    expect(result.omittedNoteCount).toBe(2);
    expect(result.project.notes.map(({ id }) => id)).toEqual(["a"]);
  });

  it("supports more tracks than MIDI has channels and leaves channels alone", () => {
    const state = run(Array.from({ length: 24 }, () => ({ kind: "createTrack" as const })));
    const { project: exported } = buildPartsExport(project, state, true);

    expect(exported.voices).toHaveLength(25);
    expect(exported.notes.map(({ channel }) => channel)).toEqual([0, 0, 0]);
  });
});

describe("splitUnrepresentableOverlaps", () => {
  const ids = (lanes: readonly (readonly MidiNote[])[]) =>
    lanes.map((lane) => lane.map(({ id }) => id));

  it("moves only a note enclosed by the same channel and pitch", () => {
    expect(ids(splitUnrepresentableOverlaps([note("a", 0, 900), note("b", 100, 300)]))).toEqual([
      ["a"],
      ["b"],
    ]);
  });

  it("keeps staggered overlaps, exact unisons, repeats and other channels together", () => {
    const together = [
      note("a", 0, 400),
      note("b", 100, 500),
      note("c", 500, 900),
      note("d", 500, 900),
      note("e", 100, 200, 61),
      note("f", 100, 200, 60, 1),
    ];
    expect(splitUnrepresentableOverlaps(together)).toHaveLength(1);
  });

  it("separates equal onsets whose exporter order would swap their lengths", () => {
    expect(ids(splitUnrepresentableOverlaps([note("a", 0, 900), note("b", 0, 300)]))).toEqual([
      ["a"],
      ["b"],
    ]);
    expect(splitUnrepresentableOverlaps([note("b", 0, 900), note("a", 0, 300)])).toHaveLength(1);
  });
});
