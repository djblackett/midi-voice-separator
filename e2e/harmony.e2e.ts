import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";
import type { TauriMockOptions } from "./fixtures/tauriMock";

// The harmony lane over the desktop host's IPC: what a reading, and a failing one, look
// like. The real engine reads chords in e2e-browser/harmony.e2e.ts.

const project = buildFixtureProject(
  [
    note("a", "voice-1", 60, 0),
    note("b", "voice-1", 64, 0),
    note("c", "voice-1", 67, 0),
    note("d", "voice-1", 61, 480),
  ],
  [voice("voice-1", "Voice 1", 4, 60, 67)],
  { fileName: "song.mid" },
);

const chords = (page: Page) => page.getByRole("group", { name: "Chords" }).locator("button");

async function openLane(page: Page, harmony: TauriMockOptions["harmony"]) {
  await installFakeTauri(page, { importedProject: project, harmony });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
  await page.getByRole("button", { name: "Part extraction" }).click();
  await page.keyboard.press("h");
}

test("the desktop host's reading names the chords", async ({ page }) => {
  await openLane(page, {
    frameTicks: 120,
    spans: [
      {
        start: 0,
        end: 480,
        verdict: "chord",
        readings: [
          {
            chord: { root: 0, quality: "Major" },
            support: 90,
            sounding: 0b10010001,
            missing: 0,
            other: 0,
          },
        ],
        rootSupport: 90,
        bass: 60,
      },
    ],
    tonality: [{ start: 0, end: 480, tonic: 0, mode: "Major" }],
  });
  await expect(chords(page).first()).toHaveText("C");
});

test("a failing reading leaves declaring, selecting and editing alone", async ({ page }) => {
  await openLane(page, { code: "ANALYSIS_FAILED", message: "The engine gave up." });
  await expect(page.getByTitle("Chords could not be read: The engine gave up.")).toBeVisible();

  await page.keyboard.press("y");
  const panel = page.getByRole("dialog", { name: "Key and mode" });
  await panel.getByLabel("Scale or mode").selectOption({ label: "Major (Ionian)" });
  await panel.getByRole("button", { name: /^Declare C major/ }).click();
  await page.keyboard.press("q");
  await expect(page.locator(".reconstruction-selection-bar")).toContainText("1 note");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.keyboard.press("w");
  await expect(page.getByRole("region", { name: "Notes outside the scale" })).toContainText(
    "Nothing left to look at",
  );
});
