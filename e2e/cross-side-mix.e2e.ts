import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// Import: two voices. The re-run keeps voice-1 but splits voice-2's notes into
// a third voice, so A (the re-run) and B (the import snapshot) have a
// correspondence with real structure rather than a clean 1:1 mapping. That is
// the shape that made a mute silently fail to carry across the monitor switch.
const imported = buildFixtureProject(
  [
    note("a", "voice-1", 60, 0, { endTick: 480 }),
    note("b", "voice-1", 62, 960, { endTick: 1440 }),
    note("c", "voice-2", 72, 0, { endTick: 480 }),
    note("d", "voice-2", 74, 960, { endTick: 1440 }),
  ],
  [voice("voice-1", "Lead", 2, 60, 62), voice("voice-2", "Bass", 2, 72, 74)],
  { durationTicks: 1920 },
);

const rerun = buildFixtureProject(
  [
    note("a", "voice-1", 60, 0, { endTick: 480 }),
    note("b", "voice-1", 62, 960, { endTick: 1440 }),
    note("c", "voice-2", 72, 0, { endTick: 480 }),
    note("d", "voice-3", 74, 960, { endTick: 1440 }),
  ],
  [
    voice("voice-1", "Lead", 2, 60, 62),
    voice("voice-2", "Bass", 1, 72, 72),
    voice("voice-3", "Voice 3", 1, 74, 74),
  ],
  { durationTicks: 1920 },
);

async function startSplitCompare(page: Page) {
  await installFakeTauri(page, { importedProject: imported, reassign: () => rerun });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Shortcuts" })).toBeVisible();
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".diff-summary");
  await page.getByRole("button", { name: "Re-run separation" }).click();
  const importValue = await page
    .locator(".diff-target-select option", { hasText: "Import" })
    .getAttribute("value");
  await page.locator(".diff-target-select").selectOption(importValue ?? "");
  await page.getByRole("button", { name: "Start A/B compare" }).click();
  await page.getByRole("button", { name: "Split view" }).click();
}

test.describe("the mix across a monitor switch", () => {
  test("a mute that carries cleanly says nothing", async ({ page }) => {
    await startSplitCompare(page);

    await page.getByLabel("Mute Lead", { exact: true }).click();
    await page.getByRole("button", { name: "Monitor B" }).click();

    // Lead is untouched by the re-run, so it maps 1:1 and applies silently.
    await expect(page.locator(".playback-scope-message")).toHaveCount(0);
  });

  test("a mute that cannot carry says so, naming the voice", async ({ page }) => {
    await startSplitCompare(page);

    // The re-run's third voice (the app labels it "Voice 3") exists only on A,
    // so muting it cannot apply to B. Before this was reported, the mute
    // silently did nothing there and the two sides just sounded different.
    await page.getByLabel("Mute Voice 3", { exact: true }).click();
    await expect(page.locator(".playback-scope-message")).toHaveCount(0);

    await page.getByRole("button", { name: "Monitor B" }).click();

    const message = page.locator(".playback-scope-message");
    await expect(message).toContainText("Voice 3");
    await expect(message).toContainText("does not carry to B");
  });

  test("the warning clears when monitoring follows the edited side again", async ({ page }) => {
    await startSplitCompare(page);
    await page.getByLabel("Mute Voice 3", { exact: true }).click();
    await page.getByRole("button", { name: "Monitor B" }).click();
    await expect(page.locator(".playback-scope-message")).toBeVisible();

    await page.getByRole("button", { name: "Monitor A" }).click();
    await expect(page.locator(".playback-scope-message")).toHaveCount(0);

    await page.getByRole("button", { name: "Follow editing" }).click();
    await expect(page.locator(".playback-scope-message")).toHaveCount(0);
  });

  test("unmuting clears the warning without switching monitors", async ({ page }) => {
    await startSplitCompare(page);
    await page.getByLabel("Mute Voice 3", { exact: true }).click();
    await page.getByRole("button", { name: "Monitor B" }).click();
    await expect(page.locator(".playback-scope-message")).toBeVisible();

    await page.getByLabel("Mute Voice 3", { exact: true }).click();
    await expect(page.locator(".playback-scope-message")).toHaveCount(0);
  });

  test("a level that cannot carry is reported too", async ({ page }) => {
    await startSplitCompare(page);

    await page.getByLabel("Level for Voice 3", { exact: true }).fill("20");
    await page.getByRole("button", { name: "Monitor B" }).click();

    await expect(page.locator(".playback-scope-message")).toContainText("Voice 3");
  });
});
