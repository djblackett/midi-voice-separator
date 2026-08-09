import { expect, test, type Page } from "@playwright/test";
import {
  buildFixtureProject,
  installFakeTauri,
  note,
  voice,
  type ReassignArgs,
} from "./fixtures/tauriMock";

// The disagreement map (disagreementMap.ts) end to end: run the separator a
// second way, review only the notes the two runs place differently, and
// resolve each one either way.
//
// The mock's `reassign` returns a *deliberately renumbered* voice space, so
// these specs also prove the correspondence step is doing its job — a naive
// voice-id comparison would report all six notes as disagreeing.
const EIGHTH = 240;

const fixtureNotes = [
  note("n1", "voice-1", 60, 0, { endTick: EIGHTH, durationTicks: EIGHTH }),
  note("n2", "voice-1", 62, EIGHTH, { endTick: EIGHTH * 2, durationTicks: EIGHTH }),
  note("n3", "voice-1", 64, EIGHTH * 2, { endTick: EIGHTH * 3, durationTicks: EIGHTH }),
  note("n4", "voice-2", 40, 0, { endTick: EIGHTH, durationTicks: EIGHTH }),
  note("n5", "voice-2", 42, EIGHTH, { endTick: EIGHTH * 2, durationTicks: EIGHTH }),
  note("n6", "voice-2", 44, EIGHTH * 2, { endTick: EIGHTH * 3, durationTicks: EIGHTH }),
];

const fixtureProject = buildFixtureProject(fixtureNotes, [
  voice("voice-1", "Lead", 3, 60, 64),
  voice("voice-2", "Bass", 3, 40, 44),
]);

/**
 * The alternative run: same two lines, fresh voice ids (7 and 8), and one
 * genuine difference — n3 moves from the lead into the bass.
 */
function alternativeRun(args: ReassignArgs) {
  const moved: Record<string, string> = {
    n1: "voice-7",
    n2: "voice-7",
    n3: "voice-8",
    n4: "voice-8",
    n5: "voice-8",
    n6: "voice-8",
  };
  return {
    ...args.project,
    voices: [voice("voice-7", "Voice 7", 2, 60, 62), voice("voice-8", "Voice 8", 4, 40, 64)],
    notes: args.project.notes.map((source) => ({
      ...source,
      // Locked notes are honoured, exactly as the real backend would.
      voiceId: args.locked[source.id] ?? moved[source.id] ?? source.voiceId,
    })),
  };
}

/** An alternative that swaps one note each way, giving two disagreements. */
function twoDisagreementRun(args: ReassignArgs) {
  const swapped: Record<string, string> = {
    n1: "voice-7",
    n2: "voice-7",
    n3: "voice-8",
    n4: "voice-8",
    n5: "voice-8",
    n6: "voice-7",
  };
  return {
    ...args.project,
    voices: [voice("voice-7", "Voice 7", 3, 44, 62), voice("voice-8", "Voice 8", 3, 40, 64)],
    notes: args.project.notes.map((source) => ({
      ...source,
      voiceId: args.locked[source.id] ?? swapped[source.id] ?? source.voiceId,
    })),
  };
}

/** An alternative that agrees with the current split, only renumbered. */
function agreeingRun(args: ReassignArgs) {
  const same: Record<string, string> = {
    n1: "voice-7",
    n2: "voice-7",
    n3: "voice-7",
    n4: "voice-8",
    n5: "voice-8",
    n6: "voice-8",
  };
  return {
    ...args.project,
    voices: [voice("voice-7", "Voice 7", 3, 60, 64), voice("voice-8", "Voice 8", 3, 40, 44)],
    notes: args.project.notes.map((source) => ({
      ...source,
      voiceId: args.locked[source.id] ?? same[source.id] ?? source.voiceId,
    })),
  };
}

async function importFixture(page: Page, reassign: (args: ReassignArgs) => unknown) {
  await installFakeTauri(page, {
    importedProject: fixtureProject,
    reassign: reassign as (args: ReassignArgs) => never,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

const panel = (page: Page) => page.getByRole("region", { name: "Second opinion" });
const compareButton = (page: Page) => panel(page).getByRole("button", { name: "Compare" });

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li")
    .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
}

test.describe("second opinion", () => {
  test("explains itself before a comparison has been run", async ({ page }) => {
    await importFixture(page, alternativeRun);

    await expect(panel(page)).toContainText(
      "Run the separator a second way and review only where the two disagree",
    );
    await expect(panel(page).getByRole("button", { name: /^Next disagreement/ })).toHaveCount(0);
  });

  test("a renumbered but equivalent run reports no disagreement", async ({ page }) => {
    // The correspondence test: every voice id differs, yet nothing changed.
    await importFixture(page, agreeingRun);
    await compareButton(page).click();

    await expect(panel(page)).toContainText("Both runs agree on all 6 unlocked notes.");
  });

  test("reports only the genuinely differing note", async ({ page }) => {
    await importFixture(page, alternativeRun);
    await compareButton(page).click();

    await expect(panel(page)).toContainText("1 of 6 unlocked notes disagree (17%).");
    await expect(panel(page).getByRole("button", { name: "Next disagreement (1)" })).toBeVisible();
  });

  test("stepping names both verdicts in the current voice's own terms", async ({ page }) => {
    await importFixture(page, alternativeRun);
    await compareButton(page).click();
    await panel(page)
      .getByRole("button", { name: /^Next disagreement/ })
      .click();

    await expect(panel(page)).toContainText("now in Lead");
    await expect(panel(page)).toContainText("the alternative puts it in Bass");
    // Stepping also selects the note, so the roll reveals it.
    await expect(page.getByLabel("Selected note details")).toContainText("Pitch64");
  });

  test("using the alternative reassigns the note and empties the queue", async ({ page }) => {
    await importFixture(page, alternativeRun);
    await compareButton(page).click();
    await panel(page)
      .getByRole("button", { name: /^Next disagreement/ })
      .click();
    await panel(page).getByRole("button", { name: "Use alternative" }).click();

    await expect(voiceRow(page, "Lead")).toContainText("2 notes");
    await expect(voiceRow(page, "Bass")).toContainText("4 notes");
    // The map is derived, so resolving the note drops it from the queue
    // without re-running anything. The denominator falls from 6 to 5
    // because resolving records a manual override, which locks the note —
    // a decision, once made, stops being the algorithm's to make.
    await expect(panel(page)).toContainText("Both runs agree on all 5 unlocked notes.");
  });

  test("keeping the current voice locks the note out of the queue", async ({ page }) => {
    await importFixture(page, alternativeRun);
    await compareButton(page).click();
    await panel(page)
      .getByRole("button", { name: /^Next disagreement/ })
      .click();
    await panel(page).getByRole("button", { name: "Keep current (lock)" }).click();

    // Nothing moved, but the note is now locked, so it leaves the queue and
    // the denominator drops from 6 to 5.
    await expect(voiceRow(page, "Lead")).toContainText("3 notes");
    await expect(panel(page)).toContainText("Both runs agree on all 5 unlocked notes.");
  });

  test("a resolution is undoable like any other correction", async ({ page }) => {
    await importFixture(page, alternativeRun);
    await compareButton(page).click();
    await panel(page)
      .getByRole("button", { name: /^Next disagreement/ })
      .click();
    await panel(page).getByRole("button", { name: "Use alternative" }).click();
    await expect(voiceRow(page, "Lead")).toContainText("2 notes");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(voiceRow(page, "Lead")).toContainText("3 notes");
    await expect(panel(page)).toContainText("1 of 6 unlocked notes disagree");
  });

  test("select all puts every disagreement in the selection", async ({ page }) => {
    await importFixture(page, twoDisagreementRun);
    await compareButton(page).click();
    await expect(panel(page)).toContainText("2 of 6 unlocked notes disagree");

    await panel(page).getByRole("button", { name: "Select all" }).click();
    await expect(page.getByText(/2 notes selected/)).toBeVisible();
  });

  test("steps through several disagreements and wraps around", async ({ page }) => {
    await importFixture(page, twoDisagreementRun);
    await compareButton(page).click();

    // Both disagreements sit at tick 480, so the tie breaks by pitch
    // ascending: the bass note first, then the lead note.
    const next = panel(page).getByRole("button", { name: /^Next disagreement/ });
    await next.click();
    await expect(page.getByLabel("Selected note details")).toContainText("Pitch44");
    await next.click();
    await expect(page.getByLabel("Selected note details")).toContainText("Pitch64");
    await next.click();
    await expect(page.getByLabel("Selected note details")).toContainText("Pitch44");
  });
});
