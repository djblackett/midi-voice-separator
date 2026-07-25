import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

const project = buildFixtureProject(
  [note("a", "voice-1", 60, 0, { endTick: 240 })],
  [voice("voice-1", "Voice 1", 1, 60, 60)],
);

async function importFixture(page: Page) {
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

async function pianoRollBox(page: Page) {
  const canvas = page.getByLabel("Piano roll note visualization");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Piano roll canvas has no box");
  return box;
}

/**
 * Sweeps well right of the fixture's only note and above its pitch row, so the
 * gesture is unambiguously over empty space.
 */
async function dragOnEmptySpace(page: Page) {
  const box = await pianoRollBox(page);
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.25);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.25);
  await page.mouse.up();
}

async function dragSelectedNoteRight(page: Page) {
  const canvas = page.getByLabel("Piano roll note visualization");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Piano roll canvas has no box");
  // The fixture's only note spans its source duration. Starting at one quarter
  // width guarantees a body hit; the drag is intentionally large enough to cross
  // the active snap threshold without depending on fixture timing defaults.
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5);
  await page.mouse.up();
}

test.describe("keyboard and drag note repair", () => {
  test("transpose materializes in the inspector and is undoable and redoable", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await page.keyboard.press("ArrowUp");

    await expect(page.getByRole("button", { name: "Repair mode: on" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator(".selection-details dl")).toContainText("61");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".selection-details dl")).toContainText("60");

    await page.getByRole("button", { name: "Redo" }).click();
    await expect(page.locator(".selection-details dl")).toContainText("61");
  });

  test("a selected-note body drag commits one snapped move and undo restores it", async ({
    page,
  }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await dragSelectedNoteRight(page);

    await expect(page.locator(".selection-details dl")).not.toContainText("0-240");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".selection-details dl")).toContainText("0-240");
  });

  test("a right-edge drag resizes the selected note and undo restores its end", async ({
    page,
  }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    const canvas = page.getByLabel("Piano roll note visualization");
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Piano roll canvas has no box");
    const gutter = 56;
    const noteEndX = gutter + (240 / 960) * (box.width - gutter);
    await page.mouse.move(box.x + noteEndX - 2, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + noteEndX - 90, box.y + box.height * 0.5);
    await page.mouse.up();

    await expect(page.locator(".selection-details dl")).not.toContainText("0-240");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".selection-details dl")).toContainText("0-240");
  });
  test("drawing on empty space creates one note and undo removes it", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await page.getByRole("button", { name: "Draw", exact: true }).click();
    await dragOnEmptySpace(page);

    // The drawn note joins the active voice and becomes the selection.
    await expect(page.locator(".voice-legend")).toContainText("2 notes");
    await expect(page.locator(".selection-details dl")).not.toContainText("0-240");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".voice-legend")).toContainText("1 notes");
  });

  test("a click with the Draw tool creates exactly one grid unit", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await page.getByRole("button", { name: "Draw", exact: true }).click();
    const box = await pianoRollBox(page);
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.25);

    await expect(page.locator(".voice-legend")).toContainText("2 notes");
    // ppq 480 with the default sixteenth grid: one grid unit is 120 ticks.
    const details = await page.locator(".selection-details dl").innerText();
    const span = /Ticks\s*(\d+)-(\d+)/.exec(details);
    expect(span).not.toBeNull();
    expect(Number(span![2]) - Number(span![1])).toBe(120);
  });

  test("the Edit tool still marquee-selects on empty space instead of drawing", async ({
    page,
  }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await dragOnEmptySpace(page);

    await expect(page.locator(".voice-legend")).toContainText("1 notes");
  });

  test("Draw is unavailable until a voice is active", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await expect(page.getByRole("button", { name: "Draw", exact: true })).toBeDisabled();
  });

  test("the velocity inspector commits an exact value that undo restores", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await expect(page.locator(".selection-details dl")).toContainText("100");

    const velocity = page.getByLabel("Velocity of the selected notes");
    await velocity.fill("42");
    await velocity.press("Enter");

    await expect(page.locator(".selection-details dl")).toContainText("42");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".selection-details dl")).toContainText("100");
  });

  test("the velocity inspector clamps out-of-range input instead of deleting the note", async ({
    page,
  }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    const velocity = page.getByLabel("Velocity of the selected notes");
    await velocity.fill("0");
    await velocity.press("Enter");

    await expect(page.locator(".selection-details dl")).toContainText("Velocity");
    await expect(page.locator(".voice-legend")).toContainText("1 notes");
    await expect(velocity).toHaveValue("1");
  });

  test("Repair mode is unavailable from Voice lanes", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByRole("button", { name: "Voice lanes" }).click();
    await expect(page.getByRole("button", { name: "Repair mode: off" })).toBeDisabled();
  });
});
