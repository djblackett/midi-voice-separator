import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

const project = buildFixtureProject(
  [
    note("a", "voice-1", 60, 0),
    note("b", "voice-1", 62, 480),
    note("c", "voice-2", 72, 0),
    note("d", "voice-2", 74, 480),
  ],
  [voice("voice-1", "Voice 1", 2, 60, 62), voice("voice-2", "Voice 2", 2, 72, 74)],
);

async function importFixture(page: Page) {
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".separation-summary");
}

async function openApp(page: Page) {
  await installFakeTauri(page, { importedProject: project });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Shortcuts" })).toBeVisible();
  await importFixture(page);
}

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li, .voices li")
    .filter({ has: page.getByLabel(`Mute ${label}`, { exact: true }) });
}

test.describe("per-voice mute and level", () => {
  test("mute toggles per voice and leaves the others alone", async ({ page }) => {
    await openApp(page);

    const muteOne = page.getByLabel("Mute Voice 1", { exact: true });
    const muteTwo = page.getByLabel("Mute Voice 2", { exact: true });
    await expect(muteOne).toHaveAttribute("aria-pressed", "false");

    await muteOne.click();

    await expect(muteOne).toHaveAttribute("aria-pressed", "true");
    await expect(muteTwo).toHaveAttribute("aria-pressed", "false");

    await muteOne.click();
    await expect(muteOne).toHaveAttribute("aria-pressed", "false");
  });

  test("each voice has its own level, defaulting to full", async ({ page }) => {
    await openApp(page);

    const levelOne = page.getByLabel("Level for Voice 1", { exact: true });
    await expect(levelOne).toHaveValue("100");

    await levelOne.fill("40");

    await expect(voiceRow(page, "Voice 1").locator(".voice-level-value")).toHaveText("40%");
    await expect(voiceRow(page, "Voice 2").locator(".voice-level-value")).toHaveText("100%");
  });

  test("Reset mix clears solo, mute, and levels together", async ({ page }) => {
    await openApp(page);
    const reset = page.getByRole("button", { name: "Reset mix" });
    await expect(reset).toBeDisabled();

    await page.getByLabel("Mute Voice 1", { exact: true }).click();
    await page.getByLabel("Level for Voice 2", { exact: true }).fill("25");
    await expect(reset).toBeEnabled();

    await reset.click();

    await expect(page.getByLabel("Mute Voice 1", { exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByLabel("Level for Voice 2", { exact: true })).toHaveValue("100");
    await expect(reset).toBeDisabled();
  });
});

test.describe("loop region", () => {
  test("Loop is unavailable until a region exists", async ({ page }) => {
    await openApp(page);

    await expect(page.getByRole("button", { name: /^Loop: o/ })).toBeDisabled();
    await expect(page.locator(".playback-loop")).toHaveCount(0);
  });

  test("Loop selection builds a region from the selected notes and engages it", async ({
    page,
  }) => {
    await openApp(page);
    await expect(page.getByRole("button", { name: "Loop selection" })).toBeDisabled();

    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Loop selection" }).click();

    // Voice 1 spans ticks 0-960 at 480 ppq / 120bpm, i.e. 0:00 to 0:01.
    await expect(page.locator(".playback-loop")).toContainText("0:00");
    await expect(page.getByRole("button", { name: "Loop: on" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("the loop can be disengaged without losing the region, then cleared", async ({ page }) => {
    await openApp(page);
    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Loop selection" }).click();

    await page.getByRole("button", { name: "Loop: on" }).click();
    await expect(page.getByRole("button", { name: "Loop: off" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // Disengaging keeps the region, so it can be re-armed without redefining it.
    await expect(page.locator(".playback-loop")).toBeVisible();

    await page.getByRole("button", { name: "Clear loop region" }).click();
    await expect(page.locator(".playback-loop")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Loop: o/ })).toBeDisabled();
  });

  test("shift-dragging the time ruler sets the loop without changing the selection", async ({
    page,
  }) => {
    await openApp(page);
    const ruler = page.getByLabel("Time ruler range selection");
    // The roll sits far down the page; mouse coordinates are viewport-relative,
    // so the ruler has to be on screen before its box means anything.
    await ruler.scrollIntoViewIfNeeded();
    const box = await ruler.boundingBox();
    if (!box) {
      throw new Error("time ruler is not visible");
    }

    await page.keyboard.down("Shift");
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Shift");

    await expect(page.locator(".playback-loop")).toBeVisible();
    await expect(page.getByRole("button", { name: "Loop: on" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // A plain ruler drag selects notes; a shift-drag must not.
    await expect(page.locator(".selection-details")).toContainText("Select");
  });
});

test.describe("the mix survives a session round trip", () => {
  test("saving and reopening restores mutes, levels, and the loop", async ({ page }) => {
    await openApp(page);

    await page.getByLabel("Mute Voice 2", { exact: true }).click();
    await page.getByLabel("Level for Voice 1", { exact: true }).fill("35");
    await page.getByLabel("Select notes in Voice 1").click();
    await page.getByRole("button", { name: "Loop selection" }).click();

    await page.getByRole("button", { name: "Save session", exact: true }).click();
    await expect(page.locator(".session-name")).not.toHaveClass(/unsaved/);

    await page.reload();
    await expect(page.getByRole("button", { name: "Shortcuts" })).toBeVisible();
    await page.getByRole("button", { name: "Open session" }).click();
    await page.waitForSelector(".separation-summary");

    await expect(page.getByLabel("Mute Voice 2", { exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByLabel("Level for Voice 1", { exact: true })).toHaveValue("35");
    await expect(page.locator(".playback-loop")).toBeVisible();
  });
});
