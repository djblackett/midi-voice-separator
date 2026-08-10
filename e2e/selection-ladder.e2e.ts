import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// The semantic expand/contract ladder (selectionLadder.ts): E grows the
// selection to the next larger musical object, Shift+E steps back down.
const PPQ = 480;
const BAR = PPQ * 4;

// Bar 1: a three-note chord, then a stepwise phrase.
// Bar 2: a second voice, so "whole voice" is a smaller rung than "all".
const fixtureNotes = [
  note("c", "voice-1", 60, 0, { endTick: PPQ, durationTicks: PPQ }),
  note("e", "voice-1", 64, 0, { endTick: PPQ, durationTicks: PPQ }),
  note("g", "voice-1", 67, 0, { endTick: PPQ, durationTicks: PPQ }),
  note("p1", "voice-1", 69, PPQ, { endTick: PPQ * 2, durationTicks: PPQ }),
  note("p2", "voice-1", 71, PPQ * 2, { endTick: PPQ * 3, durationTicks: PPQ }),
  note("bass", "voice-2", 40, BAR, { endTick: BAR + PPQ, durationTicks: PPQ }),
];

const fixtureProject = buildFixtureProject(fixtureNotes, [
  voice("voice-1", "Lead", 5, 60, 71),
  voice("voice-2", "Bass", 1, 40, 40),
]);

const DURATION_TICKS = BAR * 2;
const PIANO_ROLL_LABEL_WIDTH = 56;
const LOWEST_PITCH = 38;
const HIGHEST_PITCH = 73;

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

const inspector = (page: Page) => page.getByLabel("Selected note details");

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

test.describe("selection ladder", () => {
  test("E grows a note to its chord, naming the level", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, 0);
    await expect(inspector(page)).toContainText("Pitch60");

    await page.keyboard.press("e");
    await expect(page.getByText(/3 notes selected/)).toBeVisible();
    await expect(inspector(page)).toContainText("chord");
  });

  test("repeated presses climb without ever shrinking", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, 0);

    await page.keyboard.press("e");
    await expect(page.getByText(/3 notes selected/)).toBeVisible();
    await page.keyboard.press("e");
    await expect(page.getByText(/5 notes selected/)).toBeVisible();
    // Phrase, bar and whole-voice all hold the same five notes in this
    // fixture; the earliest-declared rung wins the tie, so the caption is
    // deterministic rather than arbitrary.
    await expect(inspector(page)).toContainText("phrase");
    await page.keyboard.press("e");
    await expect(page.getByText(/6 notes selected/)).toBeVisible();
  });

  test("the ladder stops once everything is selected", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, 0);
    for (let press = 0; press < 6; press += 1) {
      await page.keyboard.press("e");
    }
    await expect(page.getByText(/6 notes selected/)).toBeVisible();
  });

  test("Shift+E steps back down the same path", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, 0);
    await page.keyboard.press("e");
    await page.keyboard.press("e");
    await expect(page.getByText(/5 notes selected/)).toBeVisible();

    await page.keyboard.press("Shift+E");
    await expect(page.getByText(/3 notes selected/)).toBeVisible();
    await page.keyboard.press("Shift+E");
    await expect(inspector(page)).toContainText("Pitch60");
  });

  test("Shift+E does nothing without a ladder to step back down", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, 0);

    await page.keyboard.press("Shift+E");
    await expect(inspector(page)).toContainText("Pitch60");
  });

  test("a selection made by other means starts a fresh ladder", async ({ page }) => {
    await importFixture(page);
    await clickNote(page, 60, 0);
    await page.keyboard.press("e");
    await expect(inspector(page)).toContainText("chord");

    // Selecting a whole voice by hand must drop the level caption and the
    // history, so Shift+E cannot step back into a stale path.
    await page.getByLabel("Select notes in Bass", { exact: true }).click();
    await expect(inspector(page)).not.toContainText("chord");

    await page.keyboard.press("Shift+E");
    await expect(page.getByText(/1 note selected|Pitch40/)).toBeVisible();
  });

  test("both commands appear in the cheatsheet", async ({ page }) => {
    await importFixture(page);
    await page.keyboard.press("?");

    const cheatsheet = page.getByRole("dialog");
    await expect(cheatsheet).toContainText("Expand selection to the next musical object");
    await expect(cheatsheet).toContainText("Contract selection back down");
  });
});
