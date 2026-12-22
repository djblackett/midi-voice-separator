import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "@playwright/test";
import {
  noteFacts,
  parseMidiFile,
  transcriptionMaterial,
} from "../src/features/extraction/extractionTestMaterial";
import { chooseFile, DATA_DIR, expect, fixturePath, importFixture, test } from "./fixtures";

// Crash recovery against the real browser server and its recovery folder. The
// first session runs in a browser of its own whose process is killed outright,
// so no unload handler, beforeunload prompt or last-moment save runs. Whatever is
// recovered was on disk before the kill. The restored session runs in the
// suite's ordinary page, with its offline and page-error checks.

const FILE = "extraction-transcription.mid";
const material = transcriptionMaterial();
const bass = material.notes.filter((note) => note.pitch <= 50);
const melody = material.notes.filter((note) => note.pitch >= 79);
const total = material.notes.length;
// scripts/browser-e2e-server.mjs serves this throwaway workspace.
const RECOVERY_DIR = join(DATA_DIR, "state", "recovery");

const roll = (page: Page) => page.getByRole("img", { name: "Extraction piano roll" });
const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });
const recoveryPanel = (page: Page) => page.getByRole("region", { name: "Recoverable work" });

async function rollGeometry(page: Page) {
  const box = (await roll(page).boundingBox())!;
  const data = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  const [lowest, highest, gutter] = [data.lowestPitch, data.highestPitch, data.gutter].map(Number);
  return {
    contentLeft: box.x + gutter,
    contentWidth: box.width - gutter,
    y: (pitch: number) => box.y + ((highest - pitch + 0.5) / (highest - lowest + 1)) * box.height,
  };
}

async function selectPitches(page: Page, fromPitch: number, toPitch: number) {
  const view = await rollGeometry(page);
  await page.mouse.move(view.contentLeft + 1, view.y(fromPitch));
  await page.mouse.down();
  await page.mouse.move(view.contentLeft + view.contentWidth / 2, view.y(toPitch));
  await page.mouse.move(view.contentLeft + view.contentWidth - 1, view.y(toPitch));
  await page.mouse.up();
}

async function newTrack(page: Page, name: string, index: number) {
  await page.keyboard.press("n");
  await page.getByRole("button", { name: `Rename Track ${index}` }).click();
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
}

async function openWorkspace(page: Page) {
  await page.goto("/");
  await importFixture(page, FILE);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await page.keyboard.press("0");
}

/** Waits for an autosave that started after `since`, so it holds every earlier edit. */
async function autosavedAfter(page: Page, since: number) {
  await expect
    .poll(
      async () =>
        Number((await page.getByTestId("autosave-status").getAttribute("data-saved-at")) ?? "0"),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(since);
}

/** A page in a browser that can be killed like a crashed app. */
async function killableSession(baseURL: string | undefined) {
  const server = await chromium.launchServer({
    args: ["--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  });
  const browser = await chromium.connect(server.wsEndpoint());
  const context = await browser.newContext({ baseURL, acceptDownloads: true });
  const page = await context.newPage();
  page.on("dialog", (dialog) => void dialog.accept());
  return {
    page,
    crash: async () => {
      const gone = new Promise((resolve) => server.process().once("exit", resolve));
      server.process().kill("SIGKILL");
      // Killing ends its code at once. Windows may take minutes more to clear the process away.
      await Promise.race([gone, new Promise((resolve) => setTimeout(resolve, 3_000))]);
      // Only Playwright's own bookkeeping is left. Waiting for a polite close of the
      // dead process sometimes took over 30 s on a busy machine.
      void browser.close().catch(() => {});
      void server.close().catch(() => {});
    },
  };
}

async function reopen(page: Page) {
  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto("/");
}

async function extractBassAndMelody(page: Page) {
  await newTrack(page, "Bass", 1);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await newTrack(page, "Melody", 2);
  await selectPitches(page, 90, 79);
  await page.keyboard.press("x");
  await expect(lane(page, "Melody")).toHaveAccessibleName(`Melody, ${melody.length} notes`);
}

test("extracted parts survive a crash before any save, and export from the restored session", async ({
  page: restored,
  baseURL,
}, testInfo) => {
  const { page, crash } = await killableSession(baseURL);
  await openWorkspace(page);
  await extractBassAndMelody(page);
  const lastEdit = Date.now();
  await expect(page.getByText("Unsaved session •")).toBeVisible();
  await autosavedAfter(page, lastEdit);
  await crash();

  await reopen(restored);
  const panel = recoveryPanel(restored);
  await expect(panel).toContainText("Unsaved work was found (1)");
  await expect(panel).toContainText(FILE);
  await expect(panel).toContainText("never saved to a file");
  await panel.getByRole("button", { name: "Restore" }).click();
  await expect(panel).toHaveCount(0);
  // The session remembers that it was in the reconstruction workspace.
  await expect(restored.getByRole("region", { name: "Part extraction workspace" })).toBeVisible();
  await expect(lane(restored, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(lane(restored, "Melody")).toHaveAccessibleName(`Melody, ${melody.length} notes`);
  // Restored work is unsaved work: it must not pretend to be in a file.
  await expect(restored.getByText("Unsaved session •")).toBeVisible();

  const download = restored.waitForEvent("download");
  await restored.getByRole("button", { name: "Export parts" }).click();
  const exportedPath = testInfo.outputPath("restored-parts.mid");
  await (await download).saveAs(exportedPath);
  const written = parseMidiFile(await readFile(exportedPath));
  const noteTracks = written.tracks.filter((track) => track.notes.length > 0);
  expect(noteTracks.slice(0, 2).map((track) => track.name)).toEqual(["Bass", "Melody"]);
  expect(noteFacts(noteTracks[0].notes)).toEqual(noteFacts(bass));
  expect(noteFacts(noteTracks[1].notes)).toEqual(noteFacts(melody));
});

test("a damaged newest autosave falls back to the copy before it", async ({
  page: restored,
  baseURL,
}) => {
  const { page, crash } = await killableSession(baseURL);
  await openWorkspace(page);
  await newTrack(page, "Bass", 1);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await autosavedAfter(page, Date.now());
  await newTrack(page, "Melody", 2);
  await selectPitches(page, 90, 79);
  await page.keyboard.press("x");
  await expect(lane(page, "Melody")).toHaveAccessibleName(`Melody, ${melody.length} notes`);
  await autosavedAfter(page, Date.now());
  await crash();

  // Truncate the newest copy, as a failing disk or an interrupted copy would.
  const current = (await readdir(RECOVERY_DIR)).filter(
    (name) => name.endsWith(".json") && !name.endsWith(".prev.json"),
  );
  expect(current).toHaveLength(1);
  const path = join(RECOVERY_DIR, current[0]);
  const bytes = await readFile(path);
  await writeFile(path, bytes.subarray(0, Math.floor(bytes.length / 2)));

  await reopen(restored);
  const panel = recoveryPanel(restored);
  await expect(panel).toContainText("the newest autosave was damaged");
  await panel.getByRole("button", { name: "Restore" }).click();
  await expect(restored.getByText(/Restored the previous autosave/)).toBeVisible();
  // The session remembers that it was in the reconstruction workspace.
  await expect(restored.getByRole("region", { name: "Part extraction workspace" })).toBeVisible();
  await expect(lane(restored, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  // The older copy predates the melody extraction. Whether it already had the
  // empty Melody track depends on autosave timing, so only the notes are checked.
  await expect(lane(restored, "Unassigned")).toHaveAccessibleName(
    `Unassigned, ${total - bass.length} notes`,
  );
});

test("importing another file keeps the earlier work restorable", async ({
  page: restored,
  baseURL,
}) => {
  const { page, crash } = await killableSession(baseURL);
  await openWorkspace(page);
  await newTrack(page, "Bass", 1);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await autosavedAfter(page, Date.now());

  // A second import replaces the editor after the unsaved-work prompt.
  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Import MIDI" }).click(),
    fixturePath("two-note-smoke.mid"),
  );
  await expect(page.locator("h1")).toContainText("two-note-smoke.mid");
  await autosavedAfter(page, Date.now());
  await crash();

  await reopen(restored);
  const panel = recoveryPanel(restored);
  // The newer session is waiting; the replaced one was discarded but kept.
  await expect(panel).toContainText("Unsaved work was found (1)");
  await expect(panel).toContainText("two-note-smoke.mid");
  await panel.getByRole("button", { name: /Show discarded work/ }).click();
  const earlier = panel.getByRole("listitem", { name: `Recoverable session ${FILE}` });
  await expect(earlier).toContainText("(discarded)");
  await earlier.getByRole("button", { name: "Restore" }).click();
  // The session remembers that it was in the reconstruction workspace.
  await expect(restored.getByRole("region", { name: "Part extraction workspace" })).toBeVisible();
  await expect(lane(restored, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
});

test("edits made just before an import are kept with the replaced session", async ({
  page: restored,
  baseURL,
}) => {
  const { page, crash } = await killableSession(baseURL);
  await openWorkspace(page);
  await newTrack(page, "Bass", 1);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await autosavedAfter(page, Date.now());

  // Edited, then replaced inside the autosave's quiet period: no timed write
  // has carried this edit yet.
  await newTrack(page, "Lead", 2);
  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Import MIDI" }).click(),
    fixturePath("two-note-smoke.mid"),
  );
  await expect(page.locator("h1")).toContainText("two-note-smoke.mid");
  await autosavedAfter(page, Date.now());
  await crash();

  await reopen(restored);
  const panel = recoveryPanel(restored);
  await panel.getByRole("button", { name: /Show discarded work/ }).click();
  await panel
    .getByRole("listitem", { name: `Recoverable session ${FILE}` })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(lane(restored, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(lane(restored, "Lead")).toHaveAccessibleName("Lead, 0 notes");
});

test("an explicit save retires the autosave; later edits are autosaved again", async ({
  page: restored,
  baseURL,
}) => {
  const { page, crash } = await killableSession(baseURL);
  await openWorkspace(page);
  await newTrack(page, "Bass", 1);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await autosavedAfter(page, Date.now());

  const saved = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  await saved;
  await expect(page.getByTestId("autosave-status")).toHaveCount(0);
  await expect.poll(async () => (await readdir(RECOVERY_DIR)).length).toBe(0);

  // Work after the save is at risk again, and is autosaved for its .cvsproj.
  await newTrack(page, "Melody", 2);
  await selectPitches(page, 90, 79);
  await page.keyboard.press("x");
  await autosavedAfter(page, Date.now());
  await crash();

  await reopen(restored);
  const panel = recoveryPanel(restored);
  await expect(panel).toContainText("newer than extraction-transcription.cvsproj");
  await panel.getByRole("button", { name: "Restore" }).click();
  // The restored work keeps its session file as the save target, and stays unsaved.
  await expect(restored.getByText("extraction-transcription.cvsproj •")).toBeVisible();
  // The session remembers that it was in the reconstruction workspace.
  await expect(restored.getByRole("region", { name: "Part extraction workspace" })).toBeVisible();
  await expect(lane(restored, "Melody")).toHaveAccessibleName(`Melody, ${melody.length} notes`);
});

test("edits made while an autosave is being written are not lost", async ({
  page: restored,
  baseURL,
}) => {
  const { page, crash } = await killableSession(baseURL);
  await openWorkspace(page);
  await newTrack(page, "Bass", 1);
  // Rapid extraction: one undoable change per gesture, made back to back so
  // some land while earlier ones are being written.
  await page.keyboard.press("r");
  const view = await rollGeometry(page);
  for (let part = 0; part < 8; part += 1) {
    const from = view.contentLeft + 1 + (part / 8) * (view.contentWidth - 2);
    const to = view.contentLeft + 1 + ((part + 1) / 8) * (view.contentWidth - 2);
    await page.mouse.move(from, view.y(50));
    await page.mouse.down();
    await page.mouse.move(to, view.y(34));
    await page.mouse.up();
    await page.waitForTimeout(150);
  }
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await autosavedAfter(page, Date.now());
  await crash();

  await reopen(restored);
  await recoveryPanel(restored).getByRole("button", { name: "Restore" }).click();
  // The session remembers that it was in the reconstruction workspace.
  await expect(restored.getByRole("region", { name: "Part extraction workspace" })).toBeVisible();
  await expect(lane(restored, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
});

test("note edits survive a crash and reach the exported parts", async ({
  page: restored,
  baseURL,
}, testInfo) => {
  const { page, crash } = await killableSession(baseURL);
  await openWorkspace(page);
  await newTrack(page, "Bass", 1);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await page
    .getByRole("group", { name: "Visible notes" })
    .getByRole("button", { name: "All tracks" })
    .click();
  await page.keyboard.press("Control+Shift+d");
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(page.locator(".extraction-status [role='status']")).toHaveText(
    `Transpose ${bass.length} notes up 1 octave`,
  );
  await autosavedAfter(page, Date.now());
  await crash();

  await reopen(restored);
  await recoveryPanel(restored).getByRole("button", { name: "Restore" }).click();
  await expect(lane(restored, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  const download = restored.waitForEvent("download");
  await restored.getByRole("button", { name: "Export parts" }).click();
  const exportedPath = testInfo.outputPath("restored-edits.mid");
  await (await download).saveAs(exportedPath);
  const written = parseMidiFile(await readFile(exportedPath)).tracks.filter(
    (track) => track.notes.length > 0,
  );
  expect(written[0].name).toBe("Bass");
  expect(noteFacts(written[0].notes)).toEqual(
    noteFacts(bass.map((note) => ({ ...note, pitch: note.pitch + 12 }))),
  );
});
