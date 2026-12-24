import { describe, expect, it } from "vitest";
import { commit, createEditorBranch, undo, type EditorBranch } from "../../app/editor/editorBranch";
import type { EditorDocument } from "../../app/editor/editorDocument";
import { createNamedSnapshot } from "../../app/editorSnapshots";
import { emptyNoteEdits } from "../../domain/midi/noteEdits";
import type { MidiProject } from "../../domain/midi/midiProject";
import { formatSessionLabel, isSessionDirty, sessionMarker } from "./sessionDirty";
import {
  defaultSessionPreferences,
  type SessionPreferences,
  type SessionState,
} from "./sessionFile";
import { EMPTY_EXTRACTION } from "../../domain/midi/partExtraction";
import { EMPTY_HARMONY } from "../../domain/midi/harmonyState";

function project(): MidiProject {
  return {
    fileName: "fixture.mid",
    format: "parallel",
    ppq: 480,
    durationTicks: 960,
    trackCount: 1,
    voices: [{ id: "voice-1", label: "Voice 1", noteCount: 1, lowestPitch: 60, highestPitch: 60 }],
    notes: [
      {
        id: "a",
        voiceId: "voice-1",
        sourceTrackIndex: 0,
        channel: 0,
        pitch: 60,
        velocity: 100,
        startTick: 0,
        endTick: 120,
        durationTicks: 120,
        assignmentConfidence: 1,
        assignmentReason: "CLOSEST_PITCH",
      },
    ],
    tempoChanges: [],
    timeSignatures: [],
    warnings: [],
    separationSummary: { meanConfidence: 1, lowConfidenceNoteCount: 0, voiceCount: 1 },
    strategySuggestion: { strategy: "BALANCED", reason: "fixture" },
  };
}

function document(loaded = true): EditorDocument {
  return {
    documentId: "A",
    revision: 0,
    project: loaded ? project() : null,
    noteEdits: emptyNoteEdits(),
    voiceOverrides: {},
    voiceOrder: loaded ? ["voice-1"] : [],
    voiceLabels: {},
    rangeAssignedNoteIds: new Set(),
    extraction: EMPTY_EXTRACTION,
    harmony: EMPTY_HARMONY,
    assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
  };
}

function state(branchA: EditorBranch, overrides: Partial<SessionState> = {}): SessionState {
  return {
    branchA,
    branchB: null,
    activeSide: "A",
    snapshots: [],
    preferences: defaultSessionPreferences(),
    ...overrides,
  };
}

describe("isSessionDirty", () => {
  it("treats an empty editor with nothing saved as clean", () => {
    const current = sessionMarker(state(createEditorBranch("A", document(false))));
    expect(isSessionDirty(null, current)).toBe(false);
  });

  it("treats a freshly imported, never-saved project as dirty", () => {
    const current = sessionMarker(state(createEditorBranch("A", document())));
    expect(isSessionDirty(null, current)).toBe(true);
  });

  it("is clean immediately after a save", () => {
    const marker = sessionMarker(state(createEditorBranch("A", document())));
    expect(isSessionDirty(marker, marker)).toBe(false);
  });

  it("becomes dirty after an editor command", () => {
    const branch = createEditorBranch("A", document());
    const saved = sessionMarker(state(branch));

    const edited = commit(branch, { kind: "assignNotes", noteIds: ["a"], voiceId: "voice-2" });

    expect(isSessionDirty(saved, sessionMarker(state(edited)))).toBe(true);
  });

  it("returns to clean when an edit is undone back to the saved document", () => {
    const branch = createEditorBranch("A", document());
    const saved = sessionMarker(state(branch));

    const edited = commit(branch, { kind: "assignNotes", noteIds: ["a"], voiceId: "voice-2" });
    const undone = undo(edited);

    expect(isSessionDirty(saved, sessionMarker(state(undone)))).toBe(false);
  });

  it("stays dirty when a different edit reuses the saved revision number", () => {
    // Revision is not monotonic across undo: undoing to revision 0 and issuing
    // a new command returns to revision 1 with different content. Comparing by
    // document identity catches what a revision comparison would miss.
    const branch = createEditorBranch("A", document());
    const first = commit(branch, { kind: "assignNotes", noteIds: ["a"], voiceId: "voice-2" });
    const saved = sessionMarker(state(first));

    const diverged = commit(undo(first), {
      kind: "assignNotes",
      noteIds: ["a"],
      voiceId: "voice-3",
    });

    expect(diverged.present.revision).toBe(first.present.revision);
    expect(isSessionDirty(saved, sessionMarker(state(diverged)))).toBe(true);
  });

  it("becomes dirty when a snapshot is taken", () => {
    const branch = createEditorBranch("A", document());
    const saved = sessionMarker(state(branch));

    const snapshots = [
      createNamedSnapshot(
        branch.present,
        { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
        "manual",
      ),
    ];

    expect(isSessionDirty(saved, sessionMarker(state(branch, { snapshots })))).toBe(true);
  });

  it("becomes dirty when a comparison branch is opened or the active side changes", () => {
    const branch = createEditorBranch("A", document());
    const saved = sessionMarker(state(branch));
    const branchB = createEditorBranch("B", { ...document(), documentId: "B" });

    expect(isSessionDirty(saved, sessionMarker(state(branch, { branchB })))).toBe(true);
    expect(
      isSessionDirty(
        sessionMarker(state(branch, { branchB })),
        sessionMarker(state(branch, { branchB, activeSide: "B" })),
      ),
    ).toBe(true);
  });

  it("becomes dirty when a persisted preference changes", () => {
    const branch = createEditorBranch("A", document());
    const saved = sessionMarker(state(branch));

    const changed = sessionMarker(
      state(branch, {
        preferences: { ...defaultSessionPreferences(), assignmentMode: "GLOBAL" },
      }),
    );

    expect(isSessionDirty(saved, changed)).toBe(true);
  });

  it("becomes dirty when a pitch marker is nudged", () => {
    const branch = createEditorBranch("A", document());
    const withMarker = (pitch: number) =>
      sessionMarker(
        state(branch, {
          preferences: {
            ...defaultSessionPreferences(),
            pitchMarkers: [{ id: "m1", label: "Split", pitch }],
          },
        }),
      );

    expect(isSessionDirty(withMarker(60), withMarker(61))).toBe(true);
    expect(isSessionDirty(withMarker(60), withMarker(60))).toBe(false);
  });

  it("becomes dirty when an assignment rule is edited or toggled", () => {
    // Otherwise a cascade built and then closed is lost without the
    // unsaved-work guard ever asking.
    const branch = createEditorBranch("A", document());
    const withRule = (maxPitch: number | null, enabled = true) =>
      sessionMarker(
        state(branch, {
          preferences: {
            ...defaultSessionPreferences(),
            assignmentRules: [
              {
                id: "rule-1",
                voiceId: "voice-1",
                enabled,
                channel: 1,
                minPitch: null,
                maxPitch,
                startBar: null,
                endBar: null,
              },
            ],
          },
        }),
      );

    expect(isSessionDirty(withRule(48), withRule(50))).toBe(true);
    expect(isSessionDirty(withRule(48), withRule(48, false))).toBe(true);
    expect(isSessionDirty(withRule(48), withRule(48))).toBe(false);
  });

  it("becomes dirty when a rule is added", () => {
    const branch = createEditorBranch("A", document());
    const withRules = (rules: SessionPreferences["assignmentRules"]) =>
      sessionMarker(
        state(branch, {
          preferences: { ...defaultSessionPreferences(), assignmentRules: rules },
        }),
      );

    expect(
      isSessionDirty(
        withRules([]),
        withRules([
          {
            id: "rule-1",
            voiceId: "voice-1",
            enabled: true,
            channel: 1,
            minPitch: null,
            maxPitch: null,
            startBar: null,
            endBar: null,
          },
        ]),
      ),
    ).toBe(true);
  });
});

describe("formatSessionLabel", () => {
  it("names an unsaved session and marks unsaved changes", () => {
    expect(formatSessionLabel(null, false)).toBe("Unsaved session");
    expect(formatSessionLabel(null, true)).toBe("Unsaved session •");
  });

  it("uses the file name from a full path", () => {
    expect(formatSessionLabel("C:\\work\\boss battle.cvsproj", false)).toBe("boss battle.cvsproj");
    expect(formatSessionLabel("/home/dev/boss.cvsproj", true)).toBe("boss.cvsproj •");
  });
});
