import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

/**
 * End-to-end coverage for `.cvsproj` session persistence. The Tauri mock keeps
 * a real in-memory session store, so a save followed by an open round-trips the
 * exact payload the app wrote rather than a canned fixture -- the property that
 * actually matters here is "the corrections come back", not "a command fired".
 */
const twoVoiceProject = buildFixtureProject(
  [
    note("a", "voice-1", 60, 0),
    note("b", "voice-1", 62, 120),
    note("c", "voice-2", 64, 240),
    note("d", "voice-2", 66, 360),
  ],
  [voice("voice-1", "Voice 1", 2, 60, 62), voice("voice-2", "Voice 2", 2, 64, 66)],
  { fileName: "song.mid" },
);

async function importFixture(page: Page) {
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend", { timeout: 5000 });
}

/** Renames voice 1, which is a durable correction visible in the Voices panel. */
async function renameFirstVoice(page: Page, label: string) {
  await page.locator(".voice-name-input").first().fill(label);
  await expect(page.locator(".voice-name-input").first()).toHaveValue(label);
}

const sessionName = ".session-name";

test.describe("session identity and dirty state", () => {
  test("an empty editor reports no session and no unsaved changes", async ({ page }) => {
    await installFakeTauri(page, { importedProject: twoVoiceProject });
    await page.goto("/");

    await expect(page.locator(sessionName)).toHaveText("Unsaved session");
    await expect(page.locator(sessionName)).not.toHaveClass(/unsaved/);
  });

  test("importing a MIDI file marks the session unsaved", async ({ page }) => {
    await installFakeTauri(page, { importedProject: twoVoiceProject });
    await page.goto("/");
    await importFixture(page);

    await expect(page.locator(sessionName)).toHaveText("Unsaved session •");
    await expect(page.locator(sessionName)).toHaveClass(/unsaved/);
  });

  test("saving names the session and clears the unsaved marker", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);

    await page.getByRole("button", { name: "Save session" }).click();

    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");
    await expect(page.locator(sessionName)).not.toHaveClass(/unsaved/);
    await expect(page.locator(".session-status")).toContainText("Saved boss.cvsproj");
  });

  test("editing after a save marks the session unsaved again", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);
    await page.getByRole("button", { name: "Save session" }).click();
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");

    await renameFirstVoice(page, "Lead");

    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj •");
  });

  test("undoing back to the saved state clears the unsaved marker", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);
    await page.getByRole("button", { name: "Save session" }).click();
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");

    await renameFirstVoice(page, "Lead");
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj •");

    await page.getByRole("button", { name: "Undo" }).click();

    await expect(page.locator(".voice-name-input").first()).toHaveValue("Voice 1");
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");
  });

  test("a failed save reports the error and leaves the session unsaved", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSaveError: { code: "WRITE_FAILED", message: "The session could not be written." },
    });
    await page.goto("/");
    await importFixture(page);

    await page.getByRole("button", { name: "Save session" }).click();

    const errorBanner = page.locator(".inline-error");
    await expect(errorBanner).toContainText("WRITE_FAILED");
    await expect(page.locator(sessionName)).toHaveText("Unsaved session •");
  });
});

test.describe("save and reopen", () => {
  test("corrections, voice labels and snapshots survive a save/open round trip", async ({
    page,
  }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);

    await renameFirstVoice(page, "Lead melody");
    await page.locator(".editor-snapshots-save .snapshot-name-input").fill("My checkpoint");
    await page.getByRole("button", { name: "Save snapshot" }).click();
    await expect(page.locator(".snapshot-list li")).toHaveCount(2);

    await page.getByRole("button", { name: "Save session" }).click();
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");

    // Re-import to prove the reopen genuinely restores rather than the old
    // state merely never having been torn down.
    await page.getByRole("button", { name: "Import MIDI" }).click();
    await expect(page.locator(".voice-name-input").first()).toHaveValue("Voice 1");
    await expect(page.locator(".snapshot-list li")).toHaveCount(1);

    await page.getByRole("button", { name: "Open session" }).click();

    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");
    await expect(page.locator(".voice-name-input").first()).toHaveValue("Lead melody");
    await expect(page.locator(".snapshot-list li")).toHaveCount(2);
    await expect(page.locator(".session-status")).toContainText("Opened boss.cvsproj");
  });

  test("the assignment rule cascade survives a save/open round trip", async ({ page }) => {
    // Rules are a description of the separation, not a result of it, so
    // losing them on reload would throw away the most reusable work in the
    // session.
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);

    const rules = page.getByRole("region", { name: "Assignment rules" });
    await rules.getByRole("button", { name: "Add rule" }).click();
    await rules.getByLabel("Rule 1 channel").fill("1");
    await rules.getByLabel("Rule 1 highest pitch").fill("48");
    await expect(rules).toContainText("≤ C3");

    await page.getByRole("button", { name: "Save session" }).click();
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");

    // Re-import to tear the rule list down before reopening.
    await page.getByRole("button", { name: "Import MIDI" }).click();
    await expect(rules).toContainText("Rules describe a separation in a few lines");

    await page.getByRole("button", { name: "Open session" }).click();

    await expect(rules.getByLabel("Rule 1 channel")).toHaveValue("1");
    await expect(rules.getByLabel("Rule 1 highest pitch")).toHaveValue("48");
    await expect(rules).toContainText("≤ C3");

    // A rule added after reopening must not collide with the restored one.
    await rules.getByRole("button", { name: "Add rule" }).click();
    await expect(rules.locator(".assignment-rules-list li")).toHaveCount(2);
  });

  test("a reopened session starts with an empty undo stack", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);
    await renameFirstVoice(page, "Lead melody");
    await page.getByRole("button", { name: "Save session" }).click();

    await page.getByRole("button", { name: "Open session" }).click();
    await expect(page.locator(".voice-name-input").first()).toHaveValue("Lead melody");

    // Undo history is deliberately not persisted; snapshots are the durable
    // restore mechanism.
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  test("opening a file that is not a session reports why and keeps the current work", async ({
    page,
  }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionOpenPath: "C:/fake/not-a-session.cvsproj",
      sessionFiles: { "C:/fake/not-a-session.cvsproj": '{"hello":"world"}' },
    });
    await page.goto("/");
    await importFixture(page);
    await renameFirstVoice(page, "Lead melody");

    await page.getByRole("button", { name: "Open session" }).click();

    await expect(page.locator(".inline-error")).toContainText("NOT_A_SESSION_FILE");
    await expect(page.locator(".voice-name-input").first()).toHaveValue("Lead melody");
  });

  test("opening a session saved by a newer build is refused with a clear reason", async ({
    page,
  }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionOpenPath: "C:/fake/future.cvsproj",
      sessionFiles: {
        "C:/fake/future.cvsproj": JSON.stringify({
          kind: "chiptune-voice-separator/session",
          formatVersion: 99,
        }),
      },
    });
    await page.goto("/");
    await importFixture(page);

    await page.getByRole("button", { name: "Open session" }).click();

    const errorBanner = page.locator(".inline-error");
    await expect(errorBanner).toContainText("UNSUPPORTED_FORMAT_VERSION");
    await expect(errorBanner).toContainText("newer version");
  });
});

test.describe("unsaved-work guard", () => {
  const confirmPrompts = (page: Page) =>
    page.evaluate(() => (window as unknown as { __confirmPrompts: string[] }).__confirmPrompts);

  test("importing over unsaved work asks first", async ({ page }) => {
    await installFakeTauri(page, { importedProject: twoVoiceProject });
    await page.goto("/");
    await importFixture(page);
    await renameFirstVoice(page, "Lead melody");

    await page.getByRole("button", { name: "Import MIDI" }).click();
    await expect(page.locator(".voice-name-input").first()).toHaveValue("Voice 1");

    expect((await confirmPrompts(page)).join(" ")).toContain("unsaved changes");
  });

  test("declining the prompt keeps the work and does not import", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      confirmResponse: false,
    });
    await page.goto("/");
    await importFixture(page);
    await renameFirstVoice(page, "Lead melody");

    await page.getByRole("button", { name: "Import MIDI" }).click();

    // The correction survives; nothing was torn down.
    await expect(page.locator(".voice-name-input").first()).toHaveValue("Lead melody");
    await expect(page.locator(sessionName)).toHaveText("Unsaved session •");
  });

  test("declining the prompt keeps the work and does not open another session", async ({
    page,
  }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      confirmResponse: false,
      sessionOpenPath: "C:/fake/other.cvsproj",
      sessionFiles: { "C:/fake/other.cvsproj": "{}" },
    });
    await page.goto("/");
    await importFixture(page);
    await renameFirstVoice(page, "Lead melody");

    await page.getByRole("button", { name: "Open session" }).click();

    await expect(page.locator(".voice-name-input").first()).toHaveValue("Lead melody");
    await expect(page.locator(".inline-error")).toHaveCount(0);
  });

  test("a saved session imports with no prompt", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);
    await page.getByRole("button", { name: "Save session" }).click();
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");

    await page.getByRole("button", { name: "Import MIDI" }).click();
    await expect(page.locator(sessionName)).toHaveText("Unsaved session •");

    expect(await confirmPrompts(page)).toEqual([]);
  });
});

test.describe("snapshot identity across a reopen", () => {
  /**
   * Ids are minted from a module counter that resets with the process, so a
   * saved session always brings back ids the fresh counter is about to re-issue.
   * The fixture deliberately occupies `snapshot-1` and `snapshot-2` — the only
   * ids a newly launched app can produce first — so the collision is
   * deterministic rather than depending on how many snapshots the previous run
   * happened to create.
   *
   * Written in the format 1 shape (`projects` entries are bare, untagged
   * projects), which doubles as end-to-end coverage that a session saved by the
   * pre-delta build still opens.
   */
  const sessionWithLowIds = JSON.stringify({
    kind: "chiptune-voice-separator/session",
    formatVersion: 1,
    savedAt: Date.UTC(2026, 6, 26, 12, 0),
    summary: {
      fileName: "song.mid",
      noteCount: 4,
      voiceCount: 2,
      snapshotCount: 2,
      hasComparison: false,
    },
    projects: { "project-0": twoVoiceProject },
    branchA: {
      branchId: "A",
      documentId: "A",
      revision: 2,
      forkedFrom: null,
      state: {
        projectRef: "project-0",
        noteEdits: { updatedById: {}, deletedNoteIds: [], createdById: {} },
        voiceOverrides: {},
        voiceOrder: ["voice-1", "voice-2"],
        voiceLabels: {},
        rangeAssignedNoteIds: [],
        assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
      },
    },
    branchB: null,
    activeSide: "A",
    snapshots: ["snapshot-1", "snapshot-2"].map((id, index) => ({
      id,
      name: `Restored ${index + 1}`,
      createdAt: Date.UTC(2026, 6, 26, 11, index),
      source: "manual",
      assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
      rerunSettings: { strategy: "BALANCED", assignmentMode: "GREEDY", maxVoiceCount: null },
      state: {
        projectRef: "project-0",
        noteEdits: { updatedById: {}, deletedNoteIds: [], createdById: {} },
        voiceOverrides: {},
        voiceOrder: ["voice-1", "voice-2"],
        voiceLabels: {},
        rangeAssignedNoteIds: [],
        assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
      },
    })),
    preferences: {
      separationStrategy: "BALANCED",
      assignmentMode: "GREEDY",
      maxVoiceCountInput: "",
      instrument: "chiptune",
      pitchMarkers: [],
      diffTargetId: "",
    },
  });

  test("a snapshot saved after reopening does not collide with a restored id", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionOpenPath: "C:/fake/low-ids.cvsproj",
      sessionFiles: { "C:/fake/low-ids.cvsproj": sessionWithLowIds },
    });
    await page.goto("/");

    await page.getByRole("button", { name: "Open session" }).click();
    await expect(page.locator(".snapshot-list li")).toHaveCount(2);

    await page.locator(".editor-snapshots-save .snapshot-name-input").fill("After reopen");
    await page.getByRole("button", { name: "Save snapshot" }).click();
    await expect(page.locator(".snapshot-list li")).toHaveCount(3);

    // The regression is invisible in the list itself — it only shows up in an
    // id-keyed lookup. Deleting is the sharpest: `handleDeleteSnapshot` filters
    // by id, so a re-issued id takes a restored snapshot down with the new one.
    const newRow = page.locator(".snapshot-list li").filter({
      has: page.locator('input.snapshot-name-input[value="After reopen"]'),
    });
    await expect(newRow).toHaveCount(1);
    await newRow.getByRole("button", { name: "Delete" }).click();

    await expect(page.locator(".snapshot-list li")).toHaveCount(2);
    for (const name of ["Restored 1", "Restored 2"]) {
      await expect(
        page.locator(".snapshot-list li").filter({
          has: page.locator(`input.snapshot-name-input[value="${name}"]`),
        }),
      ).toHaveCount(1);
    }
  });
});

test.describe("recent sessions", () => {
  test("the empty state offers recent sessions and opens one", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      sessionSavePath: "C:/fake/boss.cvsproj",
    });
    await page.goto("/");
    await importFixture(page);
    await renameFirstVoice(page, "Lead melody");
    await page.getByRole("button", { name: "Save session" }).click();
    await expect(page.locator(sessionName)).toHaveText("boss.cvsproj");

    await page.reload();

    const recent = page.locator(".recent-sessions li");
    await expect(recent).toHaveCount(1);
    await expect(recent.first()).toContainText("boss.cvsproj");
    await expect(recent.first()).toContainText("song.mid");
    await expect(recent.first()).toContainText("4 notes");

    await recent.first().locator("button").click();

    await expect(page.locator(".voice-name-input").first()).toHaveValue("Lead melody");
    await expect(page.locator(".recent-sessions")).toHaveCount(0);
  });

  test("no recent list is shown before anything has been saved", async ({ page }) => {
    await installFakeTauri(page, { importedProject: twoVoiceProject });
    await page.goto("/");

    await expect(page.locator(".recent-sessions")).toHaveCount(0);
  });
});

test.describe("crash recovery", () => {
  // Also in the format 1 shape, so the recovery path is covered against a file
  // written by the pre-delta build too.
  const recoveredSession = (voiceLabel: string) =>
    JSON.stringify({
      kind: "chiptune-voice-separator/session",
      formatVersion: 1,
      savedAt: Date.UTC(2026, 6, 26, 12, 0),
      summary: {
        fileName: "song.mid",
        noteCount: 4,
        voiceCount: 2,
        snapshotCount: 0,
        hasComparison: false,
      },
      projects: { "project-0": twoVoiceProject },
      branchA: {
        branchId: "A",
        documentId: "A",
        revision: 3,
        forkedFrom: null,
        state: {
          projectRef: "project-0",
          noteEdits: { updatedById: {}, deletedNoteIds: [], createdById: {} },
          voiceOverrides: {},
          voiceOrder: ["voice-1", "voice-2"],
          voiceLabels: { "voice-1": voiceLabel },
          rangeAssignedNoteIds: [],
          assignmentProvenance: { kind: "imported", algorithmVersion: 1 },
        },
      },
      branchB: null,
      activeSide: "A",
      snapshots: [],
      preferences: {
        separationStrategy: "BALANCED",
        assignmentMode: "GREEDY",
        maxVoiceCountInput: "",
        instrument: "chiptune",
        pitchMarkers: [],
        diffTargetId: "",
      },
    });

  test("autosaved work is offered on startup and restores as unsaved", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      recovery: {
        sessionPath: "C:/fake/boss.cvsproj",
        savedAt: Date.UTC(2026, 6, 26, 12, 0),
        contents: recoveredSession("Recovered lead"),
      },
    });
    await page.goto("/");

    const banner = page.locator(".session-recovery");
    await expect(banner).toContainText("Unsaved work was found (1)");
    await expect(banner).toContainText("song.mid");
    // The session file the work came from is not on this fake disk.
    await expect(banner).toContainText("boss.cvsproj was moved or deleted");

    await banner.getByRole("button", { name: "Restore" }).click();

    await expect(page.locator(".voice-name-input").first()).toHaveValue("Recovered lead");
    // Recovered work was never written to a .cvsproj, so it must stay dirty, and
    // a missing session file is not silently reused as the save target.
    await expect(page.locator(sessionName)).toHaveText("Unsaved session •");
    await expect(page.locator(".session-recovery")).toHaveCount(0);
  });

  test("discarding recovery leaves the editor empty", async ({ page }) => {
    await installFakeTauri(page, {
      importedProject: twoVoiceProject,
      recovery: {
        sessionPath: null,
        savedAt: Date.UTC(2026, 6, 26, 12, 0),
        contents: recoveredSession("Recovered lead"),
      },
    });
    await page.goto("/");

    const banner = page.locator(".session-recovery");
    await expect(banner).toContainText("never saved");

    await banner.getByRole("button", { name: "Discard" }).click();

    // Discarding hides the work from the list but keeps it restorable for a week.
    await expect(banner).toContainText("No unsaved work is waiting");
    await banner.getByRole("button", { name: "Not now" }).click();
    await expect(page.locator(".session-recovery")).toHaveCount(0);
    await expect(page.locator(".voice-legend")).toHaveCount(0);
    await page.getByRole("button", { name: "Recover…" }).click();
    await page.getByRole("button", { name: /Show discarded work/ }).click();
    await page.locator(".session-recovery").getByRole("button", { name: "Restore" }).click();
    await expect(page.locator(".voice-name-input").first()).toHaveValue("Recovered lead");
  });

  test("no banner appears when there is nothing to recover", async ({ page }) => {
    await installFakeTauri(page, { importedProject: twoVoiceProject });
    await page.goto("/");
    await importFixture(page);

    await expect(page.locator(".session-recovery")).toHaveCount(0);
  });
});
