import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// Paint masks (paintMask.ts). The point of the feature is that a wide,
// fast stroke becomes safe, so the fixture is a tight cluster of notes that
// one brush sweep covers entirely — including one the user has corrected by
// hand and one the separator was confident about.
const PPQ = 480;
const PIANO_ROLL_LABEL_WIDTH = 56;

// All on one pitch, so a single horizontal brush sweep genuinely covers
// every note — a spread-out fixture would only prove the brush missed the
// outer rows rather than that the mask protected them.
const fixtureNotes = [
  note("n1", "voice-1", 60, 0, { endTick: PPQ, durationTicks: PPQ, assignmentConfidence: 0.2 }),
  note("n2", "voice-1", 60, PPQ, {
    endTick: PPQ * 2,
    durationTicks: PPQ,
    assignmentConfidence: 0.2,
  }),
  note("n3", "voice-1", 60, PPQ * 2, {
    endTick: PPQ * 3,
    durationTicks: PPQ,
    assignmentConfidence: 0.95,
  }),
  note("n4", "voice-1", 60, PPQ * 3, {
    endTick: PPQ * 4,
    durationTicks: PPQ,
    assignmentConfidence: 0.95,
  }),
];
const fixtureProject = buildFixtureProject(fixtureNotes, [
  voice("voice-1", "Lead", 4, 60, 60),
  voice("voice-2", "Bass", 0, 60, 60),
]);

const DURATION_TICKS = PPQ * 4;
const LOWEST_PITCH = 58;
const HIGHEST_PITCH = 62;

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li")
    .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
}

const protectCorrected = (page: Page) => page.getByRole("checkbox", { name: "Protect corrected" });
const flaggedOnly = (page: Page) => page.getByRole("checkbox", { name: "Flagged only" });

async function clickNote(page: Page, pitch: number, startTick: number) {
  const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Piano roll canvas has no bounding box");
  }
  const pitchCount = HIGHEST_PITCH - LOWEST_PITCH + 1;
  const rollWidth = box.width - PIANO_ROLL_LABEL_WIDTH;
  await canvas.click({
    position: {
      x: PIANO_ROLL_LABEL_WIDTH + ((startTick + PPQ / 2) / DURATION_TICKS) * rollWidth,
      y: ((HIGHEST_PITCH - pitch) / pitchCount) * box.height + box.height / pitchCount / 2,
    },
  });
}

/** One wide brush sweep straight across every note in the fixture. */
async function sweepAll(page: Page) {
  const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Piano roll canvas has no bounding box");
  }
  const pitchCount = HIGHEST_PITCH - LOWEST_PITCH + 1;
  const rowHeight = box.height / pitchCount;
  const y = box.y + ((HIGHEST_PITCH - 60) / pitchCount) * box.height + rowHeight / 2;
  await page.mouse.move(box.x + PIANO_ROLL_LABEL_WIDTH + 4, y);
  await page.mouse.down();
  for (let step = 1; step <= 12; step += 1) {
    await page.mouse.move(
      box.x + PIANO_ROLL_LABEL_WIDTH + ((box.width - PIANO_ROLL_LABEL_WIDTH - 8) * step) / 12,
      y,
    );
  }
  await page.mouse.up();
}

async function enterBrushPaint(page: Page) {
  await page.getByLabel("Select notes in Bass", { exact: true }).click();
  await page.getByRole("button", { name: "Paint mode: off" }).click();
  await page.getByRole("button", { name: "Brush", exact: true }).click();
}

test.describe("paint masks", () => {
  test("protect-corrected is on by default and flagged-only is not", async ({ page }) => {
    await importFixture(page);
    await page.getByRole("button", { name: "Paint mode: off" }).click();

    await expect(protectCorrected(page)).toBeChecked();
    await expect(flaggedOnly(page)).not.toBeChecked();
  });

  test("a wide sweep leaves hand-corrected notes alone", async ({ page }) => {
    await importFixture(page);

    // Correct one note by hand, which locks it.
    await clickNote(page, 60, PPQ * 2);
    await page.keyboard.press("1");

    await enterBrushPaint(page);
    await sweepAll(page);

    // Three of four move; the corrected one is protected.
    await expect(voiceRow(page, "Bass")).toContainText("3 notes");
    await expect(voiceRow(page, "Lead")).toContainText("1 notes");
  });

  test("turning the rail off lets the same sweep take everything", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, PPQ * 2);
    await page.keyboard.press("1");

    await page.getByRole("button", { name: "Paint mode: off" }).click();
    await protectCorrected(page).uncheck();
    await page.getByLabel("Select notes in Bass", { exact: true }).click();
    await page.getByRole("button", { name: "Brush", exact: true }).click();
    await sweepAll(page);

    await expect(voiceRow(page, "Bass")).toContainText("4 notes");
    await expect(voiceRow(page, "Lead")).toContainText("0 notes");
  });

  test("flagged-only restricts the sweep to uncertain notes", async ({ page }) => {
    await importFixture(page);
    await enterBrushPaint(page);
    await flaggedOnly(page).check();
    await sweepAll(page);

    // n1 and n2 are low confidence; n3 and n4 are not.
    await expect(voiceRow(page, "Bass")).toContainText("2 notes");
    await expect(voiceRow(page, "Lead")).toContainText("2 notes");
  });

  test("the mask applies to the wand as well as the brush", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, PPQ * 2);
    await page.keyboard.press("1");

    await page.getByLabel("Select notes in Bass", { exact: true }).click();
    await page.getByRole("button", { name: "Paint mode: off" }).click();
    await page.getByRole("button", { name: "Wand", exact: true }).click();

    // The flood still crosses the protected note to reach n4 — it is left
    // as it was rather than cutting the fill short.
    await clickNote(page, 60, 0);

    await expect(voiceRow(page, "Bass")).toContainText("3 notes");
    await expect(voiceRow(page, "Lead")).toContainText("1 notes");
  });
});
