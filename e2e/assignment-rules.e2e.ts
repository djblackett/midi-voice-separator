import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// The assignment rule cascade (assignmentRules.ts): an ordered list of
// predicate → voice rules, first match wins, hand corrections above both.
const PPQ = 480;
const BAR = PPQ * 4;

const fixtureNotes = [
  // Bar 1: a low pair on channel 2 and a high pair on channel 1.
  note("low-a", "voice-1", 40, 0, { endTick: PPQ, durationTicks: PPQ, channel: 1 }),
  note("low-b", "voice-1", 42, PPQ, { endTick: PPQ * 2, durationTicks: PPQ, channel: 1 }),
  note("high-a", "voice-1", 80, PPQ * 2, { endTick: PPQ * 3, durationTicks: PPQ, channel: 0 }),
  note("high-b", "voice-1", 82, PPQ * 3, { endTick: BAR, durationTicks: PPQ, channel: 0 }),
  // Bar 2: one more low note, same channel as the first pair.
  note("low-c", "voice-1", 41, BAR, { endTick: BAR + PPQ, durationTicks: PPQ, channel: 1 }),
];

const fixtureProject = buildFixtureProject(fixtureNotes, [
  voice("voice-1", "Lead", 5, 40, 82),
  voice("voice-2", "Bass", 0, 40, 40),
]);

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

const panel = (page: Page) => page.getByRole("region", { name: "Assignment rules" });
const addRule = (page: Page) => panel(page).getByRole("button", { name: "Add rule" });
const applyRules = (page: Page) => panel(page).getByRole("button", { name: "Apply rules" });

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li")
    .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
}

/** Fills rule `n` (1-based) with a channel and/or pitch ceiling. */
async function configureRule(
  page: Page,
  index: number,
  options: { voice?: string; channel?: number; maxPitch?: number; startBar?: number },
) {
  if (options.voice) {
    await panel(page).getByLabel(`Rule ${index} voice`).selectOption({ label: options.voice });
  }
  if (options.channel !== undefined) {
    await panel(page).getByLabel(`Rule ${index} channel`).fill(String(options.channel));
  }
  if (options.maxPitch !== undefined) {
    await panel(page).getByLabel(`Rule ${index} highest pitch`).fill(String(options.maxPitch));
  }
  if (options.startBar !== undefined) {
    await panel(page).getByLabel(`Rule ${index} first bar`).fill(String(options.startBar));
  }
}

test.describe("assignment rules", () => {
  test("explains itself before any rule exists", async ({ page }) => {
    await importFixture(page);
    await expect(panel(page)).toContainText("Rules describe a separation in a few lines");
    await expect(applyRules(page)).toBeDisabled();
  });

  test("a rule counts its matches live, before being applied", async ({ page }) => {
    await importFixture(page);
    await addRule(page).click();
    await configureRule(page, 1, { voice: "Bass", channel: 2 });

    // Three channel-2 notes; nothing has moved yet.
    await expect(panel(page)).toContainText("3 notes");
    await expect(panel(page)).toContainText("3 of 5 notes claimed by rules");
    await expect(voiceRow(page, "Lead")).toContainText("5 notes");
  });

  test("applying the cascade assigns exactly the matched notes", async ({ page }) => {
    await importFixture(page);
    await addRule(page).click();
    await configureRule(page, 1, { voice: "Bass", channel: 2 });
    await applyRules(page).click();

    await expect(voiceRow(page, "Bass")).toContainText("3 notes");
    await expect(voiceRow(page, "Lead")).toContainText("2 notes");
  });

  test("earlier rules win, and reordering changes the outcome", async ({ page }) => {
    await importFixture(page);

    // Rule 1: everything at or below pitch 50 → Bass.
    await addRule(page).click();
    await configureRule(page, 1, { voice: "Bass", maxPitch: 50 });
    // Rule 2: channel 2 → Lead. Every channel-2 note is also under 50, so
    // rule 2 wins nothing and is reported as shadowed.
    await addRule(page).click();
    await configureRule(page, 2, { voice: "Lead", channel: 2 });

    const rows = panel(page).locator(".assignment-rules-list li");
    await expect(rows.nth(0)).toContainText("3 notes");
    await expect(rows.nth(1)).toContainText("shadowed");
    await expect(panel(page)).toContainText("1 rule is shadowed");

    // Promote rule 2. The two rules match the same three notes, so the
    // shadowing does not disappear — it follows the order, which is the
    // point: whichever rule is second describes nothing new.
    await panel(page).getByLabel("Move rule 2 up").click();
    await expect(rows.nth(0)).toContainText("3 notes");
    await expect(rows.nth(1)).toContainText("shadowed");

    // The outcome has changed, though: the notes now go to Lead, not Bass.
    await applyRules(page).click();
    await expect(voiceRow(page, "Lead")).toContainText("5 notes");
    await expect(voiceRow(page, "Bass")).toContainText("0 notes");
  });

  test("a disabled rule claims nothing", async ({ page }) => {
    await importFixture(page);
    await addRule(page).click();
    await configureRule(page, 1, { voice: "Bass", channel: 2 });
    await expect(panel(page)).toContainText("3 of 5 notes claimed");

    await panel(page).getByLabel("Rule 1 enabled").uncheck();
    await expect(panel(page)).toContainText("No notes match these rules.");
    await expect(applyRules(page)).toBeDisabled();
  });

  test("bar bounds narrow a rule to part of the piece", async ({ page }) => {
    await importFixture(page);
    await addRule(page).click();
    await configureRule(page, 1, { voice: "Bass", channel: 2, startBar: 2 });

    // Only low-c is in bar 2.
    await expect(panel(page)).toContainText("1 of 5 notes claimed by rules");
  });

  test("hand corrections survive a rule that would overwrite them", async ({ page }) => {
    await importFixture(page);

    // Correct one channel-2 note by hand into Lead... it is already Lead,
    // so move it to Bass by hand first, then have a rule claim channel 2
    // for Lead. The hand correction must win.
    await page.getByLabel("Select notes in Lead", { exact: true }).click();
    await expect(page.getByText(/5 notes selected/)).toBeVisible();

    await addRule(page).click();
    await configureRule(page, 1, { voice: "Bass", channel: 2 });
    await applyRules(page).click();
    await expect(voiceRow(page, "Bass")).toContainText("3 notes");

    // Now hand-correct one of those back to Lead, then re-apply the rule.
    await page.getByLabel("Select notes in Bass", { exact: true }).click();
    await page.keyboard.press("1");
    await expect(voiceRow(page, "Lead")).toContainText("5 notes");

    await applyRules(page).click();
    // The rule does not reclaim notes the user has since corrected.
    await expect(voiceRow(page, "Lead")).toContainText("5 notes");
  });

  test("removing a rule takes its claim with it", async ({ page }) => {
    await importFixture(page);
    await addRule(page).click();
    await configureRule(page, 1, { voice: "Bass", channel: 2 });
    await expect(panel(page)).toContainText("3 of 5 notes claimed");

    await panel(page).getByLabel("Delete rule 1").click();
    await expect(panel(page)).toContainText("Rules describe a separation in a few lines");
  });
});
