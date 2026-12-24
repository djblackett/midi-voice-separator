import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// The recording under the native shell's commands and dialogs. What it sounds like is
// measured against the real engine in e2e-browser/reference-audio.e2e.ts.

const project = buildFixtureProject(
  [note("a", "voice-1", 60, 0), note("b", "voice-1", 62, 480)],
  [voice("voice-1", "Voice 1", 2, 60, 62)],
  { fileName: "song.mid" },
);
const flac = readFileSync(
  fileURLToPath(new URL("../fixtures/audio/bursts.flac", import.meta.url)),
).toString("base64");
const PATH = "C:/fake/music/theme.flac";

const status = (page: Page) => page.locator(".extraction-status [role='status']");
const session = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(
        (
          JSON.parse(window.sessionStorage.getItem("__fakeSessionFs")!) as {
            files: Record<string, string>;
          }
        ).files["C:/fake/session.cvsproj"],
      ) as Record<string, unknown>,
  );

async function start(page: Page, audioFiles: Record<string, string>) {
  await installFakeTauri(page, { importedProject: project, audioFiles });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
  await page.getByRole("button", { name: "Part extraction" }).click();
}

test("a recording is linked by its path, and saved without any sound", async ({ page }) => {
  await start(page, { [PATH]: flac });
  await page.getByRole("button", { name: "Attach recording" }).click();
  await expect(status(page)).toContainText("theme.flac is ready");
  await expect(page.getByTestId("waveform-lane")).toBeVisible();
  // Not a change of the notes: there is nothing to undo.
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Save session" }).click();
  await expect.poll(async () => JSON.stringify(await session(page))).toContain("theme.flac");
  const saved = await session(page);
  expect(saved.formatVersion).toBe(5);
  expect(JSON.stringify(saved)).not.toContain(flac.slice(0, 200));

  // Reopened, it is found again; and removing it can be taken back.
  await page.getByRole("button", { name: "Open session" }).click();
  await expect(page.getByTestId("waveform-lane")).toBeVisible();
  const panel = page.getByRole("dialog", { name: "Reference recording" });
  await page.getByRole("button", { name: "Recording settings", exact: true }).click();
  await panel.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByTestId("waveform-lane")).toHaveCount(0);
  await page.getByRole("button", { name: "Attach recording" }).click();
  await panel.getByRole("button", { name: "Bring back theme.flac" }).click();
  await expect(page.getByTestId("waveform-lane")).toBeVisible();
});

test("a cancelled dialog and an unreadable file leave everything usable", async ({ page }) => {
  await start(page, {});
  const attach = page.getByRole("button", { name: "Attach recording" });
  await attach.click();
  await expect(attach).toBeVisible();
  await page.keyboard.press("a");
  await expect(status(page)).toContainText("No recording is attached");
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection")).toHaveText("2 notes selected");
});

test("a damaged file says why", async ({ page }) => {
  await start(page, { "C:/fake/broken.mp3": btoa("not a recording") });
  await page.getByRole("button", { name: "Attach recording" }).click();
  await expect(status(page)).toContainText("broken.mp3");
  await page.getByRole("button", { name: "Attach recording" }).click();
  await expect(page.getByRole("dialog", { name: "Reference recording" })).toContainText(
    "broken.mp3",
  );
});
