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

test.describe("keyboard note repair", () => {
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

  test("Repair mode is unavailable from Voice lanes", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await page.goto("/");
    await importFixture(page);

    await page.getByRole("button", { name: "Voice lanes" }).click();
    await expect(page.getByRole("button", { name: "Repair mode: off" })).toBeDisabled();
  });
});
