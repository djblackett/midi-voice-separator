import { describe, expect, it } from "vitest";
import { createEditorBranch, type EditorBranch } from "../../app/editor/editorBranch";
import { commit } from "../../app/editor/editorBranch";
import type { EditorDocument, EditorDocumentState } from "../../app/editor/editorDocument";
import { createNamedSnapshot, type NamedSnapshot } from "../../app/editorSnapshots";
import type { MidiNote, MidiProject, MidiVoice } from "../../domain/midi/midiProject";
import { emptyNoteEdits } from "../../domain/midi/noteEdits";
import {
  decodeSessionFile,
  defaultSessionPreferences,
  encodeSessionFile,
  serializeSession,
  SESSION_FILE_KIND,
  SESSION_FORMAT_VERSION,
  type SessionPreferences,
  type SessionState,
} from "./sessionFile";
import { ownerOf } from "../../domain/midi/noteOwnership";
import { EMPTY_EXTRACTION } from "../../domain/midi/partExtraction";
import { relativePathFrom, type ReferenceLink } from "../reference-audio/referenceLink";
import { isSessionDirty, sessionMarker } from "./sessionDirty";
import { EMPTY_HARMONY, type HarmonyCommand } from "../../domain/midi/harmonyState";
import { customTonality, namedTonality } from "../../domain/midi/tonality";

function note(id: string, voiceId: string, overrides: Partial<MidiNote> = {}): MidiNote {
  return {
    id,
    voiceId,
    sourceTrackIndex: 0,
    channel: 0,
    pitch: 60,
    velocity: 100,
    startTick: 0,
    endTick: 120,
    durationTicks: 120,
    assignmentConfidence: 1,
    assignmentReason: "CLOSEST_PITCH",
    ...overrides,
  };
}

function voice(id: string, label: string): MidiVoice {
  return { id, label, noteCount: 1, lowestPitch: 60, highestPitch: 60 };
}

function project(
  notes: MidiNote[] = [note("a", "voice-1"), note("b", "voice-1", { startTick: 240 })],
  voices: MidiVoice[] = [voice("voice-1", "Voice 1")],
  fileName = "fixture.mid",
): MidiProject {
  return {
    fileName,
    format: "parallel",
    ppq: 480,
    durationTicks: 960,
    trackCount: 1,
    voices,
    notes,
    tempoChanges: [],
    timeSignatures: [],
    warnings: [],
    separationSummary: { meanConfidence: 1, lowConfidenceNoteCount: 0, voiceCount: voices.length },
    strategySuggestion: { strategy: "REGISTER_PRIORITY", reason: "fixture" },
  };
}

function documentState(overrides: Partial<EditorDocumentState> = {}): EditorDocumentState {
  return {
    project: project(),
    noteEdits: emptyNoteEdits(),
    voiceOverrides: {},
    voiceOrder: ["voice-1"],
    voiceLabels: {},
    rangeAssignedNoteIds: new Set(),
    extraction: EMPTY_EXTRACTION,
    harmony: EMPTY_HARMONY,
    assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
    ...overrides,
  };
}

function document(overrides: Partial<EditorDocument> = {}): EditorDocument {
  return { documentId: "A", revision: 0, ...documentState(), ...overrides };
}

function sessionState(overrides: Partial<SessionState> = {}): SessionState {
  return {
    branchA: createEditorBranch("A", document()),
    branchB: null,
    activeSide: "A",
    snapshots: [],
    preferences: defaultSessionPreferences(),
    ...overrides,
  };
}

function roundTrip(state: SessionState) {
  const result = decodeSessionFile(encodeSessionFile(state));
  if (!result.ok) {
    throw new Error(`expected a decodable session, got ${result.error.code}`);
  }
  return result.session;
}

describe("session file envelope", () => {
  it("stamps the kind and format version so a foreign file can be recognized", () => {
    const file = serializeSession(sessionState(), 1700);
    expect(file.kind).toBe(SESSION_FILE_KIND);
    // Without destination tracks the file stays readable by older builds.
    expect(file.formatVersion).toBe(2);
    expect(file.savedAt).toBe(1700);
  });

  it("summarizes the session for listings without needing a full decode", () => {
    const file = serializeSession(
      sessionState({ branchB: createEditorBranch("B", document({ documentId: "B" })) }),
    );
    expect(file.summary).toEqual({
      fileName: "fixture.mid",
      noteCount: 2,
      voiceCount: 1,
      snapshotCount: 0,
      hasComparison: true,
    });
  });
});

describe("serializeSession", () => {
  it("embeds a shared project once and references it from every consumer", () => {
    const shared = project();
    const branchA = createEditorBranch("A", document({ project: shared }));
    const snapshots: NamedSnapshot[] = [
      createNamedSnapshot(
        documentState({ project: shared }),
        { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
        "import",
      ),
      createNamedSnapshot(
        documentState({ project: shared }),
        { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
        "manual",
      ),
    ];

    const file = serializeSession(sessionState({ branchA, snapshots }));

    expect(Object.keys(file.projects)).toEqual(["project-0"]);
    expect(file.branchA.state.projectRef).toBe("project-0");
    expect(file.snapshots.map((snapshot) => snapshot.state.projectRef)).toEqual([
      "project-0",
      "project-0",
    ]);
  });

  it("stores a re-run's replacement project as a separate entry", () => {
    const imported = project();
    const reassigned = project([note("a", "voice-2")], [voice("voice-2", "Voice 2")]);
    const branchA = createEditorBranch("A", document({ project: reassigned }));
    const snapshots = [
      createNamedSnapshot(
        documentState({ project: imported }),
        { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
        "before-rerun",
      ),
    ];

    const file = serializeSession(sessionState({ branchA, snapshots }));

    expect(Object.keys(file.projects)).toHaveLength(2);
    expect(file.branchA.state.projectRef).not.toBe(file.snapshots[0].state.projectRef);
  });

  it("delta-encodes a re-run's project against the first one interned", () => {
    // Same notes, reassigned -- exactly what "Re-run separation" produces.
    const imported = project();
    const rerun: MidiProject = {
      ...imported,
      notes: imported.notes.map((entry) => ({ ...entry, voiceId: "voice-9" })),
      voices: [voice("voice-9", "Merged")],
    };
    const branchA = createEditorBranch("A", document({ project: imported }));
    const snapshots = [
      createNamedSnapshot(
        documentState({ project: rerun }),
        { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
        "after-rerun",
      ),
    ];

    const file = serializeSession(sessionState({ branchA, snapshots }));

    expect(file.projects["project-0"].kind).toBe("full");
    expect(file.projects["project-1"]).toMatchObject({ kind: "derived", from: "project-0" });
  });

  it("falls back to a full copy when a project cannot be expressed as a delta", () => {
    // A different note set is not a re-run of the same import.
    const branchA = createEditorBranch("A", document({ project: project() }));
    const unrelated = project([note("z", "voice-1")], [voice("voice-1", "Voice 1")], "other.mid");
    const snapshots = [
      createNamedSnapshot(
        documentState({ project: unrelated }),
        { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
        "manual",
      ),
    ];

    const file = serializeSession(sessionState({ branchA, snapshots }));

    expect(file.projects["project-1"].kind).toBe("full");
  });

  it("restores a delta-encoded re-run project identically to the original", () => {
    const imported = project();
    const rerun: MidiProject = {
      ...imported,
      notes: imported.notes.map((entry, index) => ({
        ...entry,
        voiceId: `voice-${index + 4}`,
        assignmentConfidence: 0.31 + index / 10,
        assignmentReason: "NEW_VOICE_NO_FIT",
      })),
      voices: [voice("voice-4", "A"), voice("voice-5", "B")],
      separationSummary: { meanConfidence: 0.36, lowConfidenceNoteCount: 2, voiceCount: 2 },
    };
    const snapshots = [
      createNamedSnapshot(
        documentState({ project: rerun }),
        { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
        "after-rerun",
      ),
    ];

    const restored = roundTrip(
      sessionState({
        branchA: createEditorBranch("A", document({ project: imported })),
        snapshots,
      }),
    );

    expect(restored.snapshots[0].state.project).toEqual(rerun);
    expect(restored.branchA.present.project).toEqual(imported);
  });

  it("writes sets as arrays so the payload is plain JSON", () => {
    const state = sessionState({
      branchA: createEditorBranch(
        "A",
        document({
          voiceOverrides: { a: "voice-9" },
          rangeAssignedNoteIds: new Set(["a"]),
        }),
      ),
    });

    const encoded = JSON.parse(encodeSessionFile(state));
    expect(encoded.branchA.state.rangeAssignedNoteIds).toEqual(["a"]);
    expect(encoded.branchA.state.noteEdits.deletedNoteIds).toEqual([]);
  });

  it("emits a compact payload, since indentation costs ~40% on a large project", () => {
    expect(encodeSessionFile(sessionState())).not.toContain("\n");
  });
});

describe("decodeSessionFile round trip", () => {
  it("restores the full correction layer for side A", () => {
    const state = sessionState({
      branchA: createEditorBranch(
        "A",
        document({
          revision: 7,
          voiceOverrides: { a: "voice-2", b: "voice-3" },
          voiceOrder: ["voice-1", "voice-2", "voice-3"],
          voiceLabels: { "voice-2": "Bass" },
          rangeAssignedNoteIds: new Set(["b"]),
        }),
      ),
    });

    const restored = roundTrip(state);

    expect(restored.branchA.present.revision).toBe(7);
    expect(restored.branchA.present.voiceOverrides).toEqual({ a: "voice-2", b: "voice-3" });
    expect(restored.branchA.present.voiceOrder).toEqual(["voice-1", "voice-2", "voice-3"]);
    expect(restored.branchA.present.voiceLabels).toEqual({ "voice-2": "Bass" });
    expect([...restored.branchA.present.rangeAssignedNoteIds]).toEqual(["b"]);
    expect(restored.branchA.present.project?.notes).toHaveLength(2);
  });

  it("restores note repair edits", () => {
    const state = sessionState({
      branchA: createEditorBranch(
        "A",
        document({
          voiceOverrides: { "created-1": "voice-1" },
          noteEdits: {
            updatedById: { a: { pitch: 64 } },
            deletedNoteIds: new Set(["b"]),
            createdById: {
              "created-1": {
                id: "created-1",
                voiceId: "voice-1",
                channel: 0,
                pitch: 72,
                velocity: 90,
                startTick: 480,
                endTick: 600,
              },
            },
          },
        }),
      ),
    });

    const edits = roundTrip(state).branchA.present.noteEdits;

    expect(edits.updatedById).toEqual({ a: { pitch: 64 } });
    expect([...edits.deletedNoteIds]).toEqual(["b"]);
    expect(edits.createdById["created-1"].pitch).toBe(72);
  });

  it("restores both comparison branches and the active side", () => {
    const state = sessionState({
      branchA: createEditorBranch("A", document()),
      branchB: createEditorBranch(
        "B",
        document({ documentId: "B", voiceOverrides: { a: "voice-5" } }),
        "snapshot-3",
      ),
      activeSide: "B",
    });

    const restored = roundTrip(state);

    expect(restored.activeSide).toBe("B");
    expect(restored.branchB?.present.voiceOverrides).toEqual({ a: "voice-5" });
    expect(restored.branchB?.forkedFrom).toBe("snapshot-3");
    expect(restored.branchA.present.voiceOverrides).toEqual({});
  });

  it("restores named snapshots with their rerun settings and provenance", () => {
    const snapshot = createNamedSnapshot(
      documentState({ voiceOverrides: { a: "voice-4" } }),
      { strategy: "REGISTER_PRIORITY", assignmentMode: "GLOBAL", maxVoiceCount: 4 },
      "after-rerun",
      "My checkpoint",
      1234,
      {
        kind: "reassigned",
        strategy: "REGISTER_PRIORITY",
        mode: "GLOBAL",
        maxVoiceCount: 4,
        algorithmVersion: 2,
      },
    );

    const restored = roundTrip(sessionState({ snapshots: [snapshot] }));

    expect(restored.snapshots).toHaveLength(1);
    expect(restored.snapshots[0]).toMatchObject({
      name: "My checkpoint",
      createdAt: 1234,
      source: "after-rerun",
      rerunSettings: { strategy: "REGISTER_PRIORITY", assignmentMode: "GLOBAL", maxVoiceCount: 4 },
      assignmentProvenance: { kind: "reassigned", mode: "GLOBAL", algorithmVersion: 2 },
    });
    expect(restored.snapshots[0].state.voiceOverrides).toEqual({ a: "voice-4" });
  });

  it("restores preferences that represent setup work", () => {
    const restored = roundTrip(
      sessionState({
        preferences: {
          separationStrategy: "STRICT_CHANNEL",
          assignmentMode: "CONTIG",
          maxVoiceCountInput: "6",
          instrument: "piano",
          pitchMarkers: [{ id: "marker-1", label: "Split", pitch: 60 }],
          assignmentRules: [
            {
              id: "rule-1",
              voiceId: "voice-2",
              enabled: true,
              channel: 1,
              minPitch: null,
              maxPitch: 48,
              startBar: null,
              endBar: null,
            },
          ],
          diffTargetId: "snapshot-2",
          mutedVoiceIds: ["voice-2"],
          voiceLevels: { "voice-3": 0.4 },
          loopRegion: { startTick: 480, endTick: 1920 },
          loopEnabled: true,
          extractionWorkspace: {
            isOpen: true,
            visibility: "all",
            activeTrackId: "track-2",
            mutedLaneIds: ["unassigned"],
            arrangementHeight: 300,
            exportUnassigned: false,
            guidance: { rows: false, tonic: true, outside: true },
            harmonyLane: true,
            recording: {
              monitor: "recording",
              volumes: { midi: 0.25, recording: 0.75 },
              waveform: false,
              waveformHeight: 90,
            },
          },
        },
      }),
    );

    expect(restored.preferences).toEqual({
      separationStrategy: "STRICT_CHANNEL",
      assignmentMode: "CONTIG",
      maxVoiceCountInput: "6",
      instrument: "piano",
      pitchMarkers: [{ id: "marker-1", label: "Split", pitch: 60 }],
      assignmentRules: [
        {
          id: "rule-1",
          voiceId: "voice-2",
          enabled: true,
          channel: 1,
          minPitch: null,
          maxPitch: 48,
          startBar: null,
          endBar: null,
        },
      ],
      diffTargetId: "snapshot-2",
      mutedVoiceIds: ["voice-2"],
      voiceLevels: { "voice-3": 0.4 },
      loopRegion: { startTick: 480, endTick: 1920 },
      loopEnabled: true,
      extractionWorkspace: {
        isOpen: true,
        visibility: "all",
        activeTrackId: "track-2",
        mutedLaneIds: ["unassigned"],
        arrangementHeight: 300,
        exportUnassigned: false,
        guidance: { rows: false, tonic: true, outside: true },
        harmonyLane: true,
        recording: {
          monitor: "recording",
          volumes: { midi: 0.25, recording: 0.75 },
          waveform: false,
          waveformHeight: 90,
        },
      },
    });
  });

  it("defaults the mix and loop when reading a file saved before they existed", () => {
    // Sessions written by an earlier build have no mix keys at all; they must
    // load as "nothing muted, everything at unity, no loop" rather than fail.
    const legacy = JSON.parse(encodeSessionFile(sessionState()));
    delete legacy.preferences.mutedVoiceIds;
    delete legacy.preferences.voiceLevels;
    delete legacy.preferences.loopRegion;
    delete legacy.preferences.loopEnabled;

    const result = decodeSessionFile(JSON.stringify(legacy));

    expect(result.ok).toBe(true);
    const preferences = (result as { session: { preferences: SessionPreferences } }).session
      .preferences;
    expect(preferences.mutedVoiceIds).toEqual([]);
    expect(preferences.voiceLevels).toEqual({});
    expect(preferences.loopRegion).toBeNull();
    expect(preferences.loopEnabled).toBe(false);
  });

  it("drops a corrupt level or loop rather than restoring a nonsense mix", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.preferences.voiceLevels = { good: 0.5, tooLoud: 4, notANumber: "x" };
    file.preferences.loopRegion = { startTick: 900, endTick: 400 };

    const result = decodeSessionFile(JSON.stringify(file));

    const preferences = (result as { session: { preferences: SessionPreferences } }).session
      .preferences;
    expect(preferences.voiceLevels).toEqual({ good: 0.5 });
    expect(preferences.loopRegion).toBeNull();
  });

  it("does not persist undo history, so a restored branch starts with a clean stack", () => {
    let branch: EditorBranch = createEditorBranch("A", document());
    branch = commit(branch, { kind: "assignNotes", noteIds: ["a"], voiceId: "voice-2" });
    branch = commit(branch, { kind: "assignNotes", noteIds: ["b"], voiceId: "voice-3" });
    expect(branch.history.past).toHaveLength(2);

    const restored = roundTrip(sessionState({ branchA: branch }));

    expect(restored.branchA.history.past).toEqual([]);
    expect(restored.branchA.history.future).toEqual([]);
    expect(restored.branchA.present.voiceOverrides).toEqual({ a: "voice-2", b: "voice-3" });
  });
});

describe("decodeSessionFile rejection", () => {
  it("rejects text that is not JSON", () => {
    const result = decodeSessionFile("not json");
    expect(result).toMatchObject({ ok: false, error: { code: "MALFORMED_SESSION" } });
  });

  it("rejects JSON that is not a session file", () => {
    const result = decodeSessionFile(JSON.stringify({ hello: "world" }));
    expect(result).toMatchObject({ ok: false, error: { code: "NOT_A_SESSION_FILE" } });
  });

  it("rejects a file written by a newer format version", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.formatVersion = SESSION_FORMAT_VERSION + 1;

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_FORMAT_VERSION" } });
    if (!result.ok) {
      expect(result.error.message).toContain("newer version");
    }
  });

  it("rejects a file with the right kind but no usable format version", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    delete file.formatVersion;

    expect(decodeSessionFile(JSON.stringify(file))).toMatchObject({
      ok: false,
      error: { code: "MALFORMED_SESSION" },
    });
  });

  it("rejects a session with no restorable project", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.projects = {};

    expect(decodeSessionFile(JSON.stringify(file))).toMatchObject({
      ok: false,
      error: { code: "EMPTY_SESSION" },
    });
  });
});

describe("format 1 compatibility", () => {
  /** Rewrites a current-format file the way format 1 wrote it. */
  function asFormatOne(state: SessionState): string {
    const file = JSON.parse(encodeSessionFile(state));
    file.formatVersion = 1;
    file.projects = Object.fromEntries(
      Object.entries(file.projects).map(([ref, entry]) => [
        ref,
        (entry as { kind: string; project: unknown }).project,
      ]),
    );
    return JSON.stringify(file);
  }

  it("reads a version 1 file whose projects are bare, untagged values", () => {
    const state = sessionState({
      branchA: createEditorBranch("A", document({ voiceOverrides: { a: "voice-2" } })),
    });

    const result = decodeSessionFile(asFormatOne(state));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.branchA.present.project?.notes).toHaveLength(2);
      expect(result.session.branchA.present.voiceOverrides).toEqual({ a: "voice-2" });
    }
  });
});

describe("decodeSessionFile tolerance", () => {
  it("yields no project for a delta whose base is missing", () => {
    const imported = project();
    const rerun: MidiProject = {
      ...imported,
      notes: imported.notes.map((entry) => ({ ...entry, voiceId: "voice-9" })),
    };
    const file = JSON.parse(
      encodeSessionFile(
        sessionState({
          branchA: createEditorBranch("A", document({ project: rerun })),
        }),
      ),
    );
    // Branch A's own project is the base here, so break its only reference.
    file.projects["project-0"] = { kind: "derived", from: "project-missing" };

    expect(decodeSessionFile(JSON.stringify(file))).toMatchObject({
      ok: false,
      error: { code: "EMPTY_SESSION" },
    });
  });

  it("does not recurse forever on a delta that references itself", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.projects["project-0"] = { kind: "derived", from: "project-0" };

    expect(decodeSessionFile(JSON.stringify(file))).toMatchObject({
      ok: false,
      error: { code: "EMPTY_SESSION" },
    });
  });

  it("keeps user-created voices that hold no notes", () => {
    const state = sessionState({
      branchA: createEditorBranch("A", document({ voiceOrder: ["voice-1", "voice-empty"] })),
    });

    // `voice-empty` exists only in voiceOrder, never in project.voices --
    // pruning it would silently delete a voice the user created.
    expect(roundTrip(state).branchA.present.voiceOrder).toEqual(["voice-1", "voice-empty"]);
  });

  it("appends a project voice that the saved order is missing", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.branchA.state.voiceOrder = [];

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.branchA.present.voiceOrder).toEqual(["voice-1"]);
    }
  });

  it("drops note edits that reference notes the project does not contain", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.branchA.state.noteEdits.updatedById = { ghost: { pitch: 70 }, a: { pitch: 70 } };
    file.branchA.state.noteEdits.deletedNoteIds = ["ghost"];

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      const edits = result.session.branchA.present.noteEdits;
      expect(Object.keys(edits.updatedById)).toEqual(["a"]);
      expect([...edits.deletedNoteIds]).toEqual([]);
    }
  });

  it("keeps rangeAssignedNoteIds a subset of the override keys", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.branchA.state.voiceOverrides = { a: "voice-2" };
    file.branchA.state.rangeAssignedNoteIds = ["a", "not-an-override"];

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect([...result.session.branchA.present.rangeAssignedNoteIds]).toEqual(["a"]);
    }
  });

  it("falls back to defaults for unknown enum values instead of failing the load", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.preferences.separationStrategy = "TIME_TRAVEL";
    file.preferences.instrument = "kazoo";

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.preferences.separationStrategy).toBe("BALANCED");
      expect(result.session.preferences.instrument).toBe("chiptune");
    }
  });

  it("drops only the malformed assignment rules, keeping the readable ones", () => {
    // A half-readable cascade is worth more than an unopenable session, so
    // a bad rule is skipped the same way a bad pitch marker is.
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.preferences.assignmentRules = [
      { id: "rule-1", voiceId: "voice-1", enabled: true, channel: 2 },
      { id: "rule-2" }, // no voice
      { voiceId: "voice-3" }, // no id
      "not a rule",
      { id: "rule-4", voiceId: "voice-4", enabled: false, minPitch: 30 },
    ];

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      const rules = result.session.preferences.assignmentRules;
      expect(rules.map((rule) => rule.id)).toEqual(["rule-1", "rule-4"]);
      expect(rules[0].channel).toBe(2);
      expect(rules[1].enabled).toBe(false);
    }
  });

  it("reads a rule with no bounds as unbounded rather than zero", () => {
    // `null` and "absent" must both mean "no limit"; coercing a missing
    // bound to 0 would silently turn an open rule into one matching almost
    // nothing.
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.preferences.assignmentRules = [{ id: "r", voiceId: "v", channel: 1 }];

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.preferences.assignmentRules[0]).toEqual({
        id: "r",
        voiceId: "v",
        enabled: true,
        channel: 1,
        minPitch: null,
        maxPitch: null,
        startBar: null,
        endBar: null,
      });
    }
  });

  it("reads a session saved before rules existed", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    delete file.preferences.assignmentRules;

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.preferences.assignmentRules).toEqual([]);
    }
  });

  it("drops a side B whose project could not be resolved rather than half-restoring it", () => {
    const file = JSON.parse(
      encodeSessionFile(
        sessionState({
          branchB: createEditorBranch("B", document({ documentId: "B" })),
          activeSide: "B",
        }),
      ),
    );
    file.branchB.state.projectRef = "project-missing";

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.branchB).toBeNull();
      expect(result.session.activeSide).toBe("A");
    }
  });

  it("loads a session missing the preferences block entirely", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    delete file.preferences;

    const result = decodeSessionFile(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.preferences).toEqual(defaultSessionPreferences());
    }
  });
});

describe("part extraction", () => {
  function extractedState(): SessionState {
    let branch = commit(sessionState().branchA, {
      kind: "extraction",
      command: { kind: "createTrack", name: "Bass", noteIds: ["a"] },
    });
    branch = commit(branch, {
      kind: "extraction",
      command: { kind: "createTrack", name: "Empty" },
    });
    return { ...sessionState(), branchA: branch };
  }

  function extractionFile() {
    return JSON.parse(encodeSessionFile(extractedState()));
  }

  it("round-trips tracks and ownership, and marks the file for newer builds only", () => {
    const state = extractedState();
    const file = extractionFile();
    const result = decodeSessionFile(JSON.stringify(file));

    expect(file.formatVersion).toBe(3);
    if (!result.ok) throw new Error(result.error.message);
    const restored = result.session.branchA.present;
    expect(restored.extraction).toEqual(state.branchA.present.extraction);
    expect(restored.project?.notes).toEqual(state.branchA.present.project?.notes);
  });

  it("opens an older session with every note unassigned and the workspace closed", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    delete file.preferences.extractionWorkspace;
    const result = decodeSessionFile(JSON.stringify(file));

    if (!result.ok) throw new Error(result.error.message);
    expect(result.session.branchA.present.extraction).toEqual(EMPTY_EXTRACTION);
    expect(result.session.preferences.extractionWorkspace.isOpen).toBe(false);
  });

  it("never loses or shares a note when the track list is damaged", () => {
    const file = extractionFile();
    const tracks = file.branchA.state.extraction.tracks;
    tracks[1].noteIds = ["a", "b", "not-a-note", 7];
    tracks[1].color = "javascript:alert(1)";
    tracks.push({ id: "track-1", name: "Duplicate id", noteIds: ["b"] }, "junk");
    const result = decodeSessionFile(JSON.stringify(file));

    if (!result.ok) throw new Error(result.error.message);
    const { extraction, project: restored } = result.session.branchA.present;
    expect(extraction.tracks.map((track) => track.id)).toEqual(["track-1", "track-2"]);
    expect(extraction.tracks[1].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(ownerOf(extraction.ownership, "a")).toBe("track-1");
    expect(ownerOf(extraction.ownership, "b")).toBe("track-2");
    expect(extraction.ownership.size).toBe(2);
    expect(extraction.nextTrackNumber).toBe(3);
    expect(restored?.notes).toHaveLength(2);
  });
});

describe("harmonic guidance", () => {
  const phrygian = namedTonality(4, "phrygian");

  function declaredState(): SessionState {
    const commands: HarmonyCommand[] = [
      { kind: "declareGlobal", tonality: phrygian },
      { kind: "addRegion", startTick: 480, endTick: 960, tonality: customTonality(0b1011, null) },
      { kind: "addRegion", startTick: 960, endTick: 1440, tonality: null },
      { kind: "markIntentional", notes: [{ id: "a", pitch: 61 }] },
      { kind: "addChord", startTick: 0, endTick: 480, label: "Fmaj7/A" },
    ];
    const branchA = commands.reduce(
      (branch, command) => commit(branch, { kind: "harmony", command }),
      sessionState().branchA,
    );
    return { ...sessionState(), branchA };
  }

  function declaredFile() {
    return JSON.parse(encodeSessionFile(declaredState()));
  }

  function reopen(file: unknown) {
    const result = decodeSessionFile(JSON.stringify(file));
    if (!result.ok) throw new Error(result.error.message);
    return result.session;
  }

  it("round-trips declarations, intentional notes and chord names", () => {
    const file = declaredFile();
    expect(file.formatVersion).toBe(4);
    expect(reopen(file).branchA.present.harmony).toEqual(declaredState().branchA.present.harmony);
  });

  it("writes an older version, and no harmony, while nothing is declared", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    expect(file.formatVersion).toBe(2);
    expect(JSON.stringify(file.branchA)).not.toContain("harmony");
  });

  it("opens an older session with nothing declared, key signature or not", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    file.projects["project-0"].project.keySignatures = [{ tick: 0, sharps: 1, minor: true }];
    delete file.preferences.extractionWorkspace.guidance;
    delete file.preferences.extractionWorkspace.harmonyLane;
    const session = reopen(file);
    expect(session.branchA.present.harmony).toBe(EMPTY_HARMONY);
    expect(session.branchA.present.project?.keySignatures).toEqual([
      { tick: 0, sharps: 1, minor: true },
    ]);
    expect(session.preferences.extractionWorkspace.guidance).toEqual({
      rows: true,
      tonic: true,
      outside: true,
    });
    expect(session.preferences.extractionWorkspace.harmonyLane).toBe(false);
  });

  it("drops damaged entries only, and never turns one into a declaration", () => {
    const file = declaredFile();
    const harmony = file.branchA.state.harmony;
    harmony.global = { scale: "phrygian", tonic: 99, mask: 5 };
    harmony.regions.push(
      { id: "region-1", startTick: 5000, endTick: 6000, tonality: null },
      { id: "region-9", startTick: 500, endTick: 700, tonality: null },
      { id: "region-10", startTick: 7000, endTick: 8000, tonality: { scale: "nonsense" } },
      { id: `region-${"9".repeat(21)}`, startTick: 8000, endTick: 9000, tonality: null },
      "junk",
    );
    harmony.intentional.push(["not-a-note", 1], ["b", 12], 7);
    harmony.chords.push({ id: "chord-20", startTick: 960, endTick: 900, label: "C" });
    harmony.nextNumber = 1;
    const restored = reopen(file).branchA.present.harmony;
    expect(restored.global).toBeNull();
    expect(restored.regions.map(({ startTick }) => startTick)).toEqual([480, 960]);
    expect([...restored.intentional]).toEqual([["a", 1]]);
    expect(restored.chords).toHaveLength(1);
    // A new id must not repeat one in use.
    expect(restored.nextNumber).toBe(4);
  });
});

describe("the reference recording in a session", () => {
  const link: ReferenceLink = {
    path: "C:\\music\\audio\\song.wav",
    relativePath: null,
    fileName: "song.wav",
    byteLength: 1234,
    sha256: "ab12",
    durationSeconds: 61.5,
    alignment: { offsetSeconds: -0.25, points: [{ tick: 480, audioSeconds: 1.125 }] },
  };
  const attached = () => sessionState({ referenceAudio: link });

  it("round-trips the link and its alignment, also as seen from the session", () => {
    const text = encodeSessionFile(attached(), 0, "C:\\music\\work\\song.cvsproj");
    expect(JSON.parse(text).formatVersion).toBe(SESSION_FORMAT_VERSION);
    const result = decodeSessionFile(text);
    expect(result.ok && result.session.referenceAudio).toEqual({
      ...link,
      relativePath: "../audio/song.wav",
    });
  });

  it("is absent, and the format older, without a recording", () => {
    const file = JSON.parse(encodeSessionFile(sessionState({ referenceAudio: null })));
    expect(file.formatVersion).toBe(2);
    expect("referenceAudio" in file).toBe(false);
    expect(roundTrip(sessionState()).referenceAudio).toBeNull();
  });

  it("opens sessions from before recordings with the default listening setup", () => {
    const file = JSON.parse(encodeSessionFile(sessionState()));
    delete file.preferences.extractionWorkspace.recording;
    const result = decodeSessionFile(JSON.stringify(file));
    expect(result.ok && result.session.preferences.extractionWorkspace.recording).toEqual(
      defaultSessionPreferences().extractionWorkspace.recording,
    );
  });

  it("drops what is damaged and keeps the rest", () => {
    const file = JSON.parse(encodeSessionFile(attached()));
    file.referenceAudio.alignment.points = [
      { tick: 960, audioSeconds: 2 },
      { tick: 480, audioSeconds: 1 },
      { tick: 1440, audioSeconds: 1.5 },
      { tick: "x", audioSeconds: 3 },
      null,
    ];
    file.referenceAudio.sha256 = 7;
    file.preferences.extractionWorkspace.recording = { monitor: "loud", volumes: { midi: 9 } };
    const result = decodeSessionFile(JSON.stringify(file));
    if (!result.ok) throw new Error();
    expect(result.session.referenceAudio?.alignment.points).toEqual([
      { tick: 480, audioSeconds: 1 },
      { tick: 960, audioSeconds: 2 },
    ]);
    expect(result.session.referenceAudio?.sha256).toBeNull();
    expect(result.session.preferences.extractionWorkspace.recording.volumes.midi).toBe(1);
    for (const broken of [5, {}, { path: "" }, []]) {
      file.referenceAudio = broken;
      const again = decodeSessionFile(JSON.stringify(file));
      expect(again.ok && again.session.referenceAudio).toBeNull();
    }
  });

  it("counts attaching and aligning as unsaved work, finding the file elsewhere not", () => {
    const saved = sessionMarker(attached());
    const branchA = attached().branchA;
    const dirty = (referenceAudio: ReferenceLink | null) =>
      isSessionDirty(
        { ...saved, documentA: branchA.present },
        sessionMarker(sessionState({ branchA, referenceAudio })),
      );
    expect(dirty(link)).toBe(false);
    expect(dirty({ ...link, foundAt: "D:\\song.wav" })).toBe(false);
    expect(dirty(null)).toBe(true);
    expect(dirty({ ...link, alignment: { offsetSeconds: 0, points: [] } })).toBe(true);
    // The next save then records where it was found.
    const text = encodeSessionFile(
      sessionState({ referenceAudio: { ...link, foundAt: "D:\\song.wav" } }),
      0,
      "C:\\work\\song.cvsproj",
    );
    const { referenceAudio } = JSON.parse(text);
    expect(referenceAudio.path).toBe("D:\\song.wav");
    expect(referenceAudio.relativePath).toBeNull();
    expect("foundAt" in referenceAudio).toBe(false);
  });
});

describe("relativePathFrom", () => {
  it.each([
    ["/home/a/work/s.cvsproj", "/home/a/audio/x.wav", "../audio/x.wav"],
    ["/home/a/s.cvsproj", "/home/a/x.wav", "x.wav"],
    ["/home/a/s.cvsproj", "/home/A/x.wav", "../A/x.wav"],
    ["C:\\Work\\s.cvsproj", "c:\\work\\Audio\\x.wav", "Audio/x.wav"],
    ["C:\\s.cvsproj", "D:\\x.wav", null],
    ["\\\\nas\\music\\a\\s.cvsproj", "\\\\NAS\\music\\x.wav", "../x.wav"],
    ["\\\\nas\\music\\s.cvsproj", "\\\\nas\\other\\x.wav", null],
    ["/a/s.cvsproj", "C:\\x.wav", null],
  ])("%s to %s", (session, file, expected) => {
    expect(relativePathFrom(session, file)).toBe(expected);
  });
});
