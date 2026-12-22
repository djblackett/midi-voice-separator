import type { Page } from "@playwright/test";
import { transcriptionMaterial } from "../src/features/extraction/extractionTestMaterial";
import { expect, importFixture, test } from "./fixtures";

// Selection-preserving undo and labelled history in the reconstruction
// workspace, against the real browser server: correcting a wrong destination
// must not cost the musician their selection.

const FILE = "extraction-transcription.mid";
const material = transcriptionMaterial();
const bass = material.notes.filter((note) => note.pitch <= 50);
const total = material.notes.length;

const roll = (page: Page) => page.getByRole("img", { name: "Extraction piano roll" });
const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });
const statusLine = (page: Page) => page.locator(".extraction-status [role='status']");
const selection = (page: Page) => page.getByTestId("selection");
const undoButton = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });
const redoButton = (page: Page) => page.getByRole("button", { name: "Redo", exact: true });
const showing = (page: Page, label: string) =>
  page.getByRole("group", { name: "Visible notes" }).getByRole("button", { name: label });

async function selectPitches(page: Page, fromPitch: number, toPitch: number) {
  const box = (await roll(page).boundingBox())!;
  const data = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  const [lowest, highest, gutter] = [data.lowestPitch, data.highestPitch, data.gutter].map(Number);
  const y = (pitch: number) =>
    box.y + ((highest - pitch + 0.5) / (highest - lowest + 1)) * box.height;
  await page.mouse.move(box.x + gutter + 1, y(fromPitch));
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, y(toPitch));
  await page.mouse.move(box.x + box.width - 1, y(toPitch));
  await page.mouse.up();
}

async function newTrack(page: Page, name: string, index: number) {
  await page.keyboard.press("n");
  await page.getByRole("button", { name: `Rename Track ${index}` }).click();
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
}

async function openWithTwoTracks(page: Page) {
  await page.goto("/");
  await importFixture(page, FILE);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await page.keyboard.press("0");
  await newTrack(page, "Bass", 1);
  await newTrack(page, "Melody", 2);
  // Melody, the newest track, is now the destination.
}

test("undo after extracting to the wrong track brings the selection back", async ({ page }) => {
  await openWithTwoTracks(page);
  await selectPitches(page, 50, 34);
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
  await page.keyboard.press("x");
  await expect(lane(page, "Melody")).toHaveAccessibleName(`Melody, ${bass.length} notes`);
  await expect(selection(page)).toHaveText("0 notes selected");
  await expect(undoButton(page)).toHaveAttribute(
    "title",
    `Undo: Extract ${bass.length} notes to Melody (Ctrl+Z)`,
  );

  await page.keyboard.press("Control+z");
  await expect(lane(page, "Melody")).toHaveAccessibleName("Melody, 0 notes");
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
  await expect(statusLine(page)).toHaveText(`Undid: Extract ${bass.length} notes to Melody`);
  await expect(redoButton(page)).toHaveAttribute(
    "title",
    `Redo: Extract ${bass.length} notes to Melody (Ctrl+Shift+Z)`,
  );

  // The restored selection goes straight to the right track.
  await page.keyboard.press("1");
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(lane(page, "Melody")).toHaveAccessibleName("Melody, 0 notes");
  await expect(redoButton(page)).toBeDisabled();

  // Undo and redo again: redo restores the state after the change.
  await page.keyboard.press("Control+z");
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
  await page.keyboard.press("Control+Shift+z");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(selection(page)).toHaveText("0 notes selected");
  await expect(statusLine(page)).toHaveText(`Redid: Extract ${bass.length} notes to Bass`);
});

test("reselect previous moves wrongly extracted notes to another track", async ({ page }) => {
  await openWithTwoTracks(page);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await expect(lane(page, "Melody")).toHaveAccessibleName(`Melody, ${bass.length} notes`);

  // In the default view extracted notes cannot be selected, and it says so.
  await page.keyboard.press("Control+Shift+d");
  await expect(statusLine(page)).toContainText("not shown in this view");
  await expect(selection(page)).toHaveText("0 notes selected");

  await showing(page, "All tracks").click();
  await page.keyboard.press("Control+Shift+d");
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
  await page.keyboard.press("1");
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(lane(page, "Melody")).toHaveAccessibleName("Melody, 0 notes");
  await expect(undoButton(page)).toHaveAttribute(
    "title",
    `Undo: Move ${bass.length} notes from Melody to Bass (Ctrl+Z)`,
  );
});

test("notes that leave the view are deselected with a notice", async ({ page }) => {
  await openWithTwoTracks(page);
  await showing(page, "All tracks").click();
  await page.keyboard.press("1");
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await page.keyboard.press("Control+Shift+d");
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);

  await showing(page, "Unassigned").click();
  await expect(selection(page)).toHaveText("0 notes selected");
  await expect(statusLine(page)).toContainText(
    `${bass.length} selected notes left the view and were deselected`,
  );
  // Nothing invisible stays selected, so a command acts on what is shown.
  await page.keyboard.press("u");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
});

test("selecting notes never adds a history entry", async ({ page }) => {
  await openWithTwoTracks(page);
  await expect(undoButton(page)).toHaveAttribute(
    "title",
    'Undo: Rename Track 2 to "Melody" (Ctrl+Z)',
  );
  await selectPitches(page, 50, 34);
  await page.keyboard.press("Escape");
  await selectPitches(page, 90, 79);
  await page.keyboard.press("Control+ArrowRight");
  await page.keyboard.press("Control+Shift+ArrowRight");
  await expect(undoButton(page)).toHaveAttribute(
    "title",
    'Undo: Rename Track 2 to "Melody" (Ctrl+Z)',
  );
});
