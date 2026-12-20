import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// How part extraction shares the app with the separation editor: one undo
// history and document, but separate meanings for notes and keys. The workflow
// itself runs against the real engine in e2e-browser/part-extraction.e2e.ts.

const project = buildFixtureProject(
  [
    note("a", "voice-1", 60, 0),
    note("b", "voice-1", 62, 480),
    note("c", "voice-2", 72, 0),
    note("d", "voice-2", 74, 480),
  ],
  [voice("voice-1", "Voice 1", 2, 60, 62), voice("voice-2", "Voice 2", 2, 72, 74)],
  { fileName: "song.mid" },
);

const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });

test.beforeEach(async ({ page }) => {
  await installFakeTauri(page, { importedProject: project });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
});

test("extraction leaves voices alone, and survives work in the separation editor", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Part extraction" }).click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Shift+N");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 4 notes");
  // Voice keys pick destinations here; they must not reassign voices.
  await page.keyboard.press("Control+a");
  await page.keyboard.press("2");
  await page.getByRole("button", { name: "Separation editor" }).click();
  await expect(page.locator(".voice-legend li")).toHaveCount(2);

  await page.getByLabel("Select notes in Voice 1", { exact: true }).click();
  await page.keyboard.press("2");
  await expect(page.locator(".voice-legend")).toContainText("4");
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 4 notes");

  // One shared history: first the voice edit, then the extraction.
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 4 notes");
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Track 1")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("typing a track name never triggers a shortcut", async ({ page }) => {
  await page.getByRole("button", { name: "Part extraction" }).click();
  await page.keyboard.press("n");
  await page.getByRole("button", { name: "Rename Track 1" }).click();
  await page.keyboard.type("run x v2 unison");
  await page.keyboard.press("Enter");
  await expect(lane(page, "run x v2 unison")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Rapid extraction", exact: true })).toBeVisible();
});

test("the shortcut sheet and palette describe the open workspace", async ({ page }) => {
  await page.getByRole("button", { name: "Part extraction" }).click();
  await page.keyboard.press("Control+k");
  await page.keyboard.type("new destination track");
  await page.keyboard.press("Enter");
  await expect(lane(page, "Track 1")).toBeVisible();
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toContainText(
    "Toggle rapid extraction",
  );
});
