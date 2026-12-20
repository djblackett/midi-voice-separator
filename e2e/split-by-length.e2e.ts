import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// Sustained chord tones and short fills on one voice: the musician selects the
// passage and narrows the selection by note length before extracting.
const project = buildFixtureProject(
  [
    note("chord-a", "voice-1", 60, 0, { durationTicks: 960, endTick: 960 }),
    note("chord-b", "voice-1", 64, 0, { durationTicks: 960, endTick: 960 }),
    note("chord-c", "voice-1", 67, 0, { durationTicks: 960, endTick: 960 }),
    note("fill-a", "voice-1", 72, 0, { durationTicks: 120, endTick: 120 }),
    note("fill-b", "voice-1", 73, 240, { durationTicks: 120, endTick: 360 }),
    note("fill-c", "voice-1", 74, 480, { durationTicks: 120, endTick: 600 }),
    note("fill-d", "voice-1", 75, 720, { durationTicks: 120, endTick: 840 }),
  ],
  [voice("voice-1", "Voice 1", 7, 60, 75)],
  { fileName: "song.mid" },
);

const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });

async function openExtraction(page: Page, imported = project) {
  await installFakeTauri(page, { importedProject: imported });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
  await page.getByRole("button", { name: "Part extraction" }).click();
}

test("keep long narrows the selection to the chord tones before extracting", async ({ page }) => {
  await openExtraction(page);
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection")).toContainText("7 notes");

  await page.getByRole("button", { name: "Split by length" }).click();
  const strip = page.getByRole("group", { name: "Split selection by length" });
  await expect(strip.getByRole("button", { name: "Keep long (3)" })).toBeVisible();
  await expect(strip.getByRole("button", { name: "Keep short (4)" })).toBeVisible();

  await strip.getByRole("button", { name: "Keep long (3)" }).click();
  await expect(page.getByTestId("selection")).toContainText("3 notes");
  await expect(strip).toHaveCount(0);

  await page.keyboard.press("Shift+N");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 3 notes");

  // The four fills left over all share one length: nothing to split.
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection")).toContainText("4 notes");
  await expect(page.getByRole("button", { name: "Split by length" })).toBeDisabled();
  await page.keyboard.press(".");
  await expect(page.getByRole("status").filter({ hasText: "same length" })).toBeVisible();
});

test("the comma shortcut keeps the short notes without opening the strip", async ({ page }) => {
  await openExtraction(page);
  await page.keyboard.press("Control+a");
  await page.keyboard.press(",");
  await expect(page.getByTestId("selection")).toContainText("4 notes");
});

test("the strip shows the length boundary between the two sides", async ({ page }) => {
  await openExtraction(page);
  await page.keyboard.press("Control+a");
  await page.getByRole("button", { name: "Split by length" }).click();
  const strip = page.getByRole("group", { name: "Split selection by length" });
  const slider = strip.getByRole("slider", { name: "Length threshold" });
  await expect(slider).toBeVisible();
  // Only two distinct lengths exist, so the divider sits between them.
  await expect(strip).toContainText("2.00 beats");
});

test("the shortcuts follow a moved divider, not the automatic suggestion", async ({ page }) => {
  // Three lengths: 120 and 240 are close, 960 is far, so the suggestion is 960.
  const threeLengths = buildFixtureProject(
    [
      note("long", "voice-1", 60, 0, { durationTicks: 960, endTick: 960 }),
      note("mid", "voice-1", 64, 0, { durationTicks: 240, endTick: 240 }),
      note("short", "voice-1", 72, 0, { durationTicks: 120, endTick: 120 }),
    ],
    [voice("voice-1", "Voice 1", 3, 60, 72)],
    { fileName: "song.mid" },
  );
  await openExtraction(page, threeLengths);
  await page.keyboard.press("Control+a");
  await page.getByRole("button", { name: "Split by length" }).click();
  const strip = page.getByRole("group", { name: "Split selection by length" });
  await expect(strip.getByRole("button", { name: "Keep long (1)" })).toBeVisible();

  // Move the divider down so 240 counts as long.
  await strip.getByRole("slider", { name: "Length threshold" }).fill("1");
  await expect(strip.getByRole("button", { name: "Keep long (2)" })).toBeVisible();

  // With focus off the slider the app-level shortcut must use the same divider.
  await strip.getByRole("slider", { name: "Length threshold" }).blur();
  await page.keyboard.press(".");
  await expect(page.getByTestId("selection")).toContainText("2 notes");
});
