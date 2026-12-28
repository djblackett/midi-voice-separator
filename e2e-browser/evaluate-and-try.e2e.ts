import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import {
  structureMaterial,
  type Material,
} from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import {
  box,
  geometry,
  lane,
  newTrack,
  openMaterial,
  selection,
  status,
  undoButton,
} from "./reconstruction";

// Rating the tools, and the experimental ones, against the real engine.

const BAR = 1920;
const panel = (page: Page) => page.getByRole("region", { name: "Evaluate and try" });
const rating = (page: Page) => page.getByRole("group", { name: "Rate the last tool" });
const openPanel = (page: Page) =>
  page.getByRole("group", { name: "Panels" }).getByRole("button", { name: /^Evaluate/ }).click(); // prettier-ignore

/** The structure material with one ostinato note of bar 8 a semitone too high. */
function withWrongNote(): Material {
  const material = structureMaterial();
  return {
    ...material,
    notes: material.notes.map((note) =>
      note.part === "Ostinato" && note.startTick === 7 * BAR + 3 * 240
        ? { ...note, pitch: note.pitch + 1 }
        : note,
    ),
  };
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openMaterial(page, testInfo, withWrongNote());
});

test("tool runs are recorded once asked for, rated, kept and saved as a file", async ({ page }) => {
  await box(page, [80, 71], { ticks: [0, BAR] });
  await expect(rating(page)).toBeHidden();
  await openPanel(page);
  await panel(page)
    .getByLabel(/^Record tool runs/)
    .check();
  await page.keyboard.press("Escape");

  await box(page, [73, 71], { ticks: [0, 200] });
  await page.keyboard.press("z");
  await page.keyboard.press("n");
  const run = rating(page).getByTestId("rated-run");
  await expect(run).toContainText("select: line");
  await rating(page).getByLabel("How correct was it?").selectOption("Partly correct");
  await rating(page).getByLabel("Did it help?").selectOption("Saved me work");
  await rating(page).getByLabel("Comment").fill("stops at the bar line");
  // Typing in the comment is not a shortcut.
  await expect(selection(page)).not.toHaveText("0 notes selected");
  await page.getByRole("button", { name: "New track from selection" }).click();
  await expect(run).toContainText("taken");
  await expect(panel(page).getByTestId("run-count")).toHaveText("1 run, 1 rated");

  const download = page.waitForEvent("download");
  await panel(page).getByRole("button", { name: "Save as file…" }).click();
  const report = JSON.parse(await readFile(await (await download).path(), "utf8"));
  expect(report.section).toBe("tool-observations");
  expect(report.observations[0]).toMatchObject({
    tool: "select:line",
    verdict: "partial",
    usefulness: "saved",
    comment: "stops at the bar line",
    outcome: { kind: "assigned" },
  });
  expect(JSON.stringify(report)).not.toContain("Track 1");

  await page.waitForTimeout(400);
  const stored = await page.evaluate(() =>
    localStorage.getItem("chiptune-voice-separator.tool-log"),
  );
  expect(JSON.parse(stored!).observations).toHaveLength(1);
});

test("a stroke in rapid extraction is recorded with what it moved", async ({ page }) => {
  await openPanel(page);
  await panel(page)
    .getByLabel(/^Record tool runs/)
    .check();
  await newTrack(page, "Lead", 1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("r");
  await page.getByRole("group", { name: "Selection tool", exact: true }).getByRole("button", { name: "Follow line" }).click(); // prettier-ignore
  const at = await geometry(page);
  await page.mouse.click(at.x(60), at.y(72));
  await expect(status(page)).toContainText("to Lead");
  await expect(rating(page).getByTestId("rated-run")).toContainText(
    /select: line \d+ notes, \d+ taken/,
  );
});

test("a note that differs from its repeats is found, heard, corrected and brought back", async ({
  page,
}) => {
  await openPanel(page);
  await expect(panel(page).getByRole("button", { name: "Compare", exact: true })).toBeHidden();
  await panel(page)
    .getByLabel(/^Offer tools/)
    .check();
  await panel(page).getByRole("button", { name: "Compare", exact: true }).click();
  const found = panel(page).getByRole("list", { name: "Repeats that differ" });
  const wrong = found.getByRole("button", { name: /^D#4 at 8\./ });
  await wrong.click();
  await expect(wrong).toContainText("D4 in");
  await expect(undoButton(page)).toBeDisabled();
  await found.getByRole("button", { name: "Hear here" }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await found.getByRole("button", { name: "Change to D4" }).click();
  await expect(status(page)).toContainText("Change D#4 to D4");
  // Compared again by itself: the note agrees now.
  await expect(wrong).toBeHidden();
  await expect(panel(page).getByRole("status").first()).toContainText("the whole piece");
  await undoButton(page).click();
  await expect(panel(page)).toContainText("The notes changed. Compare again");
  await panel(page).getByRole("button", { name: "Compare", exact: true }).click();
  // The entry is still opened.
  await found.getByRole("button", { name: "Keep", exact: true }).click();
  await expect(wrong).toBeHidden();
});

test("scale steps need a key, move together and are one undo step", async ({ page }) => {
  await box(page, [80, 71], { ticks: [0, BAR] });
  await openPanel(page);
  await panel(page)
    .getByLabel(/^Offer tools/)
    .check();
  const steps = panel(page).getByRole("group", { name: "Move by scale steps" });
  await steps.getByRole("button", { name: "+ step" }).click();
  await expect(status(page)).toContainText("Declare a key first");
  await expect(undoButton(page)).toBeDisabled();
  await page.keyboard.press("y");
  const key = page.getByRole("dialog", { name: "Key and mode" });
  await key.getByLabel("Scale or mode").selectOption("major");
  await key.getByRole("combobox", { name: "Tonic" }).selectOption("0");
  await key.getByRole("button", { name: /^Declare C major/ }).click();
  await page.keyboard.press("Escape");
  await box(page, [80, 71], { ticks: [0, BAR] });
  await steps.getByRole("button", { name: "+ step" }).click();
  await expect(status(page)).toContainText("up 1 scale step");
  await undoButton(page).click();
  await expect(status(page)).toContainText("Undid: Move 6 notes up 1 scale step");
  await expect(lane(page, "Unassigned")).toBeVisible();
});
