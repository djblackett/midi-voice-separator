import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// Voice threads (voiceThreads.ts). The segment logic is covered by unit
// tests; what only an end-to-end run can prove is that the toggles reach
// the canvas at all — the redraw effect's dependency list is manual, and
// omitting an entry there ships an overlay that silently never repaints.
// No assertion here can see canvas pixels, so the rendering itself is
// verified by screenshot during development, not in CI.
const EIGHTH = 240;

const fixtureProject = buildFixtureProject(
  [
    ...[72, 74, 76, 74].map((pitch, index) =>
      note(`lead-${index}`, "voice-1", pitch, index * EIGHTH * 2, {
        endTick: index * EIGHTH * 2 + EIGHTH,
        durationTicks: EIGHTH,
        channel: 0,
      }),
    ),
    ...[36, 43].map((pitch, index) =>
      note(`bass-${index}`, "voice-2", pitch, index * EIGHTH * 4, {
        endTick: index * EIGHTH * 4 + EIGHTH * 2,
        durationTicks: EIGHTH * 2,
        channel: 1,
      }),
    ),
  ],
  [voice("voice-1", "Lead", 4, 72, 76), voice("voice-2", "Bass", 2, 36, 43)],
);

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

const threadToggle = (page: Page) => page.getByRole("button", { name: /^Voice threads: / });
const arpToggle = (page: Page) => page.getByRole("button", { name: /^Arpeggios: / });

test.describe("voice threads", () => {
  test("the toggle starts off and flips from the toolbar", async ({ page }) => {
    await importFixture(page);

    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "false");
    await threadToggle(page).click();
    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(threadToggle(page)).toHaveText("Voice threads: on");
  });

  test("T toggles the threads", async ({ page }) => {
    await importFixture(page);

    await page.keyboard.press("t");
    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("t");
    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("threads and arpeggio slabs are independent overlays", async ({ page }) => {
    await importFixture(page);

    await page.keyboard.press("t");
    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(arpToggle(page)).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("a");
    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(arpToggle(page)).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("t");
    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "false");
    await expect(arpToggle(page)).toHaveAttribute("aria-pressed", "true");
  });

  test("threads survive an assignment without breaking the editor", async ({ page }) => {
    await importFixture(page);
    await page.keyboard.press("t");

    await page.getByLabel("Select notes in Lead", { exact: true }).click();
    await expect(page.getByText(/4 notes selected/)).toBeVisible();
    await page.keyboard.press("2");

    await expect(
      page
        .locator(".voice-legend li")
        .filter({ has: page.getByLabel("Select notes in Bass", { exact: true }) }),
    ).toContainText("6 notes");
    await expect(threadToggle(page)).toHaveAttribute("aria-pressed", "true");
  });

  test("the shortcut cheatsheet lists both new view toggles", async ({ page }) => {
    await importFixture(page);
    await page.keyboard.press("?");

    const cheatsheet = page.getByRole("dialog");
    await expect(cheatsheet.getByText("Toggle voice threads")).toBeVisible();
    await expect(cheatsheet.getByText("Toggle arpeggio figures")).toBeVisible();
  });
});
