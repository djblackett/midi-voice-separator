import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

const project = buildFixtureProject(
  [
    note("a", "voice-1", 60, 0, { assignmentConfidence: 0.9 }),
    note("b", "voice-1", 62, 200, { assignmentConfidence: 0.3 }),
    note("c", "voice-2", 72, 400, { assignmentConfidence: 0.9 }),
  ],
  [voice("voice-1", "Voice 1", 2, 60, 62), voice("voice-2", "Voice 2", 1, 72, 72)],
  { separationSummary: { meanConfidence: 0.7, lowConfidenceNoteCount: 1, voiceCount: 2 } },
);

function cheatsheet(page: Page) {
  return page.getByRole("dialog", { name: "Keyboard shortcuts" });
}

function palette(page: Page) {
  return page.getByRole("dialog", { name: "Command palette" });
}

async function importFixture(page: Page) {
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".separation-summary");
}

/**
 * `goto` resolves on load, which is before React has mounted and registered
 * the window keydown listener -- so a shortcut pressed straight afterwards is
 * dropped. Wait for a rendered control first.
 */
async function openApp(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Shortcuts" })).toBeVisible();
}

test.describe("shortcut discovery", () => {
  test("? opens the cheatsheet before any project is loaded", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);

    await page.keyboard.press("?");

    await expect(cheatsheet(page)).toBeVisible();
    // Generated from the registry, so a real binding proves the wiring.
    const save = cheatsheet(page).locator(".cheatsheet-row", { hasText: "Save session" });
    await expect(save).toBeVisible();
    await expect(save.locator("kbd")).toHaveText("Ctrl+S");
  });

  test("the cheatsheet collapses the nine voice keys into one row", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    await page.keyboard.press("?");

    await expect(cheatsheet(page).locator("kbd", { hasText: "1 ... 9" })).toBeVisible();
    await expect(cheatsheet(page).getByText("Assign selection to voice 4")).toHaveCount(0);
  });

  test("the cheatsheet dims what cannot run yet, without hiding it", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    await page.keyboard.press("?");

    const sideB = cheatsheet(page).locator(".cheatsheet-row", { hasText: "Edit side B" });
    await expect(sideB).toBeVisible();
    await expect(sideB).toHaveClass(/unavailable/);
  });

  test("Escape closes the cheatsheet, and the header button reopens it", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);

    await page.keyboard.press("?");
    await expect(cheatsheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cheatsheet(page)).toBeHidden();

    await page.getByRole("button", { name: "Shortcuts" }).click();
    await expect(cheatsheet(page)).toBeVisible();
  });

  test("shortcuts do not fire at the document while the cheatsheet is open", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    await importFixture(page);

    await page.keyboard.press("?");
    // `B` would normally switch to the brush and enter paint mode.
    await page.keyboard.press("b");

    await expect(page.getByRole("button", { name: "Paint mode: off" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

test.describe("command palette", () => {
  test("Ctrl+K opens the palette and filtering puts the runnable match first", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    await importFixture(page);

    await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible();

    await page.getByRole("combobox", { name: "Search commands" }).fill("lasso");
    // The reconstruction workspace has a lasso too, listed below as not available here.
    const options = palette(page).getByRole("option");
    await expect(options.first()).toContainText("Lasso tool");
    await expect(options.filter({ hasText: "Lasso" })).toHaveCount(2);
    await expect(options.nth(1)).toHaveAttribute("aria-disabled", "true");
  });

  test("Enter runs the highlighted command", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    await importFixture(page);

    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search commands" }).fill("heatmap");
    await page.keyboard.press("Enter");

    await expect(palette(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Confidence heat: on" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("clicking a command runs it", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    await importFixture(page);

    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search commands" }).fill("magic wand");
    await palette(page)
      .getByRole("option", { name: /Magic wand tool/ })
      .click();

    await expect(palette(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Paint mode: on" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByRole("button", { name: "Wand" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("blocked commands are listed last, with the reason, and are not runnable", async ({
    page,
  }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    // No project imported, so every project-dependent command is blocked.

    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search commands" }).fill("save session");

    const row = palette(page).getByRole("option", { name: /Save session/ });
    await expect(row).toContainText("Load a project first");
    await expect(row).toHaveAttribute("aria-disabled", "true");

    // `aria-disabled` keeps Playwright's actionability check from clicking it,
    // which is the point -- force the click through to prove nothing happens.
    await row.click({ force: true });
    await expect(palette(page)).toBeVisible();
  });

  test("Escape closes the palette without running anything", async ({ page }) => {
    await installFakeTauri(page, { importedProject: project });
    await openApp(page);
    await importFixture(page);

    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search commands" }).fill("heatmap");
    await page.keyboard.press("Escape");

    await expect(palette(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Confidence heat: off" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});
