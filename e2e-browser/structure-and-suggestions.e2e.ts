import type { Page } from "@playwright/test";
import { structureMaterial } from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import {
  box,
  count,
  lane,
  newTrack,
  openMaterial,
  roll,
  selection,
  status,
  undoButton,
} from "./reconstruction";

// Analysis results and suggestions in the reconstruction workspace, from the real engine.

const BAR = 1920;
const material = structureMaterial();
const partIn = (part: string, bars: readonly number[]) =>
  material.notes.filter(
    (note) => note.part === part && bars.includes(Math.floor(note.startTick / BAR) + 1),
  ).length;
const structure = (page: Page) => page.getByRole("region", { name: "Musical structure" });
const suggestions = (page: Page) => page.getByRole("region", { name: "Suggestions" });
const selected = (page: Page, notes: number) =>
  expect(selection(page)).toHaveText(`${count(notes)} selected`);

async function analyse(page: Page) {
  await structure(page).getByRole("button", { name: "Analyse", exact: true }).click();
  await expect(structure(page).getByRole("status").first()).toContainText(/Analysed .* notes in/);
}

async function onlyKinds(page: Page, ...labels: string[]) {
  const kinds = structure(page).getByRole("list", { name: "Kinds of structure" });
  for (const checkbox of await kinds.getByRole("checkbox").all()) {
    const label = await checkbox.evaluate((input) => input.closest("label")!.textContent ?? "");
    await checkbox.setChecked(labels.some((wanted) => label.startsWith(wanted)));
  }
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openMaterial(page, testInfo, material);
});

test("a motif found in a selection is stepped through, heard, selected and extracted", async ({
  page,
}) => {
  // In the mixture the engine misses the motif; among its own notes it finds every place.
  await box(page, [86, 71]);
  await page.keyboard.press("Shift+K");
  await structure(page).getByLabel("Notes to analyse").selectOption("selection");
  await analyse(page);
  await page.keyboard.press("Escape");
  await selected(page, 0);
  await onlyKinds(page, "Melodic");
  const entries = structure(page)
    .getByRole("list", { name: "Structures found" })
    .getByRole("listitem");
  const motif = entries.getByRole("button", { name: /^Melodic motif of 6 notes/ }).first();
  await motif.click();
  const place = structure(page).getByTestId("structure-place");
  await expect(place).toContainText(/^1 of \d+/);
  await structure(page).getByRole("button", { name: "Next place" }).click();
  await expect(place).toContainText(/^2 of \d+/);
  await expect(structure(page)).toContainText("+5 st");
  await selected(page, 0);

  await structure(page).getByRole("button", { name: "Hear", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await structure(page).getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  await structure(page).getByRole("button", { name: "Select 6", exact: true }).click();
  await selected(page, 6);
  // Looking and selecting are not edits.
  await expect(undoButton(page)).toBeDisabled();
  await page.keyboard.press("Shift+N");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 6 notes");
  // Ownership is no part of the analysis, so its result stands.
  await expect(motif).toBeVisible();
});

test("changing a note withdraws the result; an analysis can be limited to a track", async ({
  page,
}) => {
  await newTrack(page, "Low", 1);
  await page.keyboard.press("Escape");
  await box(page, [48, 33]);
  await page.keyboard.press("x");
  await page.keyboard.press("Shift+K");
  await structure(page).getByLabel("Notes to analyse").selectOption("track");
  await analyse(page);
  await expect(structure(page).getByRole("status").first()).toContainText("Analysed only Low: 18");
  await page.getByRole("button", { name: "All tracks", exact: true }).click();
  await box(page, [44, 40], { ticks: [0, BAR * 4] });
  await page.keyboard.press("Shift+ArrowUp");
  await expect(structure(page).getByRole("status").first()).toContainText("The notes changed");
  await expect(structure(page).getByRole("list", { name: "Structures found" })).toBeHidden();
  await undoButton(page).click();
  await expect(structure(page).getByRole("status").first()).toContainText("Analysed only Low");
});

test("marks appear per kind and go with the panel", async ({ page }) => {
  await page.keyboard.press("Shift+K");
  await analyse(page);
  const pixels = () =>
    roll(page).evaluate((element) => {
      const canvas = element as HTMLCanvasElement;
      return canvas.toDataURL().length;
    });
  const plain = await pixels();
  const mark = structure(page).getByRole("button", { name: "Mark arpeggios on the roll" });
  await mark.click();
  await expect(mark).toHaveAttribute("aria-pressed", "true");
  await expect.poll(pixels).not.toBe(plain);
  await mark.click();
  await expect.poll(pixels).toBe(plain);
  await structure(page).getByRole("button", { name: "Automatic" }).click();
  await expect.poll(pixels).not.toBe(plain);
  await page.keyboard.press("Shift+K");
  await expect(structure(page)).toBeHidden();
});

test("what a track plays is suggested for the bars that repeat it", async ({ page }) => {
  await newTrack(page, "Pulse", 1);
  await page.keyboard.press("Escape");
  await box(page, [63, 54], { ticks: [BAR * 4 + 2, BAR * 5 - 30] });
  await selected(page, 8);
  await page.keyboard.press("x");
  await page.keyboard.press("Shift+J");
  const entry = suggestions(page).getByRole("button", { name: /^Pulse again in bars 6–12/ });
  await entry.click();
  await expect(roll(page)).toHaveAttribute("data-preview-count", "56");
  await expect(lane(page, "Pulse")).toHaveAccessibleName("Pulse, 8 notes");
  await suggestions(page).getByRole("button", { name: "Move to Pulse" }).click();
  await expect(lane(page, "Pulse")).toHaveAccessibleName("Pulse, 64 notes");
  await expect(suggestions(page)).toContainText("No suggestion of this kind");
  await undoButton(page).click();
  await expect(lane(page, "Pulse")).toHaveAccessibleName("Pulse, 8 notes");
  // Undo brings the suggestion back, still opened.
  await suggestions(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(suggestions(page)).toContainText("Show 1 dismissed");
});

test("the separator suggests more of a track without touching what is confirmed", async ({
  page,
}) => {
  await newTrack(page, "Bass", 1);
  await page.keyboard.press("Escape");
  await box(page, [44, 33], { ticks: [0, BAR * 4 - 30] });
  await selected(page, partIn("Bass", [1, 2, 3, 4]));
  await page.keyboard.press("x");
  await page.keyboard.press("Shift+J");
  await suggestions(page).getByLabel("Kind of suggestion").selectOption("continue");
  await suggestions(page).getByRole("button", { name: "Run the separator" }).click();
  const entry = suggestions(page).getByRole("button", { name: /^More of Bass/ });
  await entry.click();
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 4 notes");
  await suggestions(page).getByRole("button", { name: "Select", exact: true }).click();
  await expect(selection(page)).not.toHaveText("0 notes selected");
  await suggestions(page).getByRole("button", { name: "Move to Bass" }).click();
  await expect(status(page)).toContainText("Moved");
  await undoButton(page).click();
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 4 notes");
});

test("one panel at a time, and pattern search still works", async ({ page }) => {
  await page.keyboard.press("Shift+K");
  await expect(structure(page)).toBeVisible();
  await page.keyboard.press("Shift+J");
  await expect(structure(page)).toBeHidden();
  await expect(suggestions(page)).toBeVisible();
  await box(page, [80, 71], { ticks: [0, BAR] });
  await page.getByRole("button", { name: "Find similar" }).click();
  await expect(suggestions(page)).toBeHidden();
  await expect(page.getByRole("region", { name: "Pattern search" })).toContainText("ranked match");
});
