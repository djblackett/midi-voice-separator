import { readFile, writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import {
  encodeMaterial,
  noteFacts,
  parseMidiFile,
  stressMaterial,
  transcriptionMaterial,
} from "../src/features/extraction/extractionTestMaterial";
import { chooseFile, expect, fixturePath, importFixture, test } from "./fixtures";

// The part-extraction workspace against the real engine, with no mocks. Exports
// are checked with an independent MIDI reader, not with the app's own importer.
//
// The scene is original generated music shaped like an audio transcription: six
// parts in one channel, with onset jitter, release bleed, a meter change and
// three tempos. Bass is every note up to pitch 50 and melody every note from 79.
const FILE = "extraction-transcription.mid";
const material = transcriptionMaterial();
const bass = material.notes.filter((note) => note.pitch <= 50);
const melody = material.notes.filter((note) => note.pitch >= 79);
const total = material.notes.length;
const roll = (page: Page) => page.getByRole("img", { name: "Extraction piano roll" });
const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });
const status = (page: Page) => page.locator(".extraction-status [role=status]");

async function openWorkspace(page: Page) {
  await page.goto("/");
  await importFixture(page, FILE);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
}

/** Screen positions from the viewport the roll itself reports. */
async function rollGeometry(page: Page) {
  const box = (await roll(page).boundingBox())!;
  const data = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  const [start, end, lowest, highest, gutter] = [
    data.startTick,
    data.endTick,
    data.lowestPitch,
    data.highestPitch,
    data.gutter,
  ].map(Number);
  return {
    start,
    end,
    highest,
    lowest,
    contentLeft: box.x + gutter,
    contentWidth: box.width - gutter,
    x: (tick: number) => box.x + gutter + ((tick - start) / (end - start)) * (box.width - gutter),
    y: (pitch: number) => box.y + ((highest - pitch + 0.5) / (highest - lowest + 1)) * box.height,
  };
}

/** Drags over whole pitch rows, between two fractions of the visible time. */
async function dragPitches(
  page: Page,
  fromPitch: number,
  toPitch: number,
  from = 0,
  to = 1,
  release = true,
) {
  const view = await rollGeometry(page);
  const at = (fraction: number) => view.contentLeft + 1 + fraction * (view.contentWidth - 2);
  await page.mouse.move(at(from), view.y(fromPitch));
  await page.mouse.down();
  await page.mouse.move(at((from + to) / 2), view.y(toPitch));
  await page.mouse.move(at(to), view.y(toPitch));
  if (release) {
    await page.mouse.up();
  }
}

test("extracts parts from a dense import, saves, reopens, exports and reimports", async ({
  page,
}, testInfo) => {
  await openWorkspace(page);
  await page.keyboard.press("0");

  // Select, then extract explicitly.
  await page.keyboard.press("n");
  await page.getByRole("button", { name: "Rename Track 1" }).click();
  await page.keyboard.type("Bass");
  await page.keyboard.press("Enter");
  await dragPitches(page, 50, 34);
  await expect(page.getByTestId("selection")).toHaveText(`${bass.length} notes selected`);
  await expect(page.getByTestId("progress")).toContainText("0 of");
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(
    `Unassigned, ${total - bass.length} notes`,
  );

  // Rapid extraction: four gestures, four undo steps.
  await page.keyboard.press("n");
  await page.getByRole("button", { name: "Rename Track 2" }).click();
  await page.keyboard.type("Melody");
  await page.keyboard.press("Enter");
  await page.keyboard.press("r");
  await expect(page.getByRole("button", { name: "Rapid extraction on" })).toBeVisible();
  await expect(page.getByTestId("destination")).toContainText("Melody");
  for (let part = 0; part < 4; part += 1) {
    await dragPitches(page, 79, 90, part / 4, (part + 1) / 4);
  }
  const allMelody = `Melody, ${melody.length} notes`;
  await expect(lane(page, "Melody")).toHaveAccessibleName(allMelody);
  for (let part = 0; part < 4; part += 1) {
    await page.keyboard.press("Control+z");
  }
  await expect(lane(page, "Melody")).toHaveAccessibleName("Melody, 0 notes");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  for (let part = 0; part < 4; part += 1) {
    await page.keyboard.press("Control+Shift+Z");
  }
  await expect(lane(page, "Melody")).toHaveAccessibleName(allMelody);
  await page.keyboard.press("r");

  // Ghosts are context, not targets; the complete view selects and transfers.
  await page.keyboard.press("=");
  const before = await rollGeometry(page);
  await dragPitches(page, 50, 34);
  await expect(page.getByTestId("selection")).toHaveText("0 notes selected");
  await page.getByRole("button", { name: "All tracks" }).click();
  expect(await rollGeometry(page)).toMatchObject({
    start: before.start,
    end: before.end,
    lowest: before.lowest,
    highest: before.highest,
  });
  await dragPitches(page, 50, 34);
  await expect(page.getByTestId("selection")).not.toHaveText("0 notes selected");
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).not.toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);

  // Save, change something, and reopen the saved file.
  const savedDownload = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const saved = await (await savedDownload).path();
  await page.getByRole("button", { name: "Delete Bass" }).click();
  await expect(status(page)).toContainText(`${bass.length} notes returned to Unassigned`);
  page.on("dialog", (dialog) => void dialog.accept());
  await chooseFile(page, () => page.getByRole("button", { name: "Open session" }).click(), saved);
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(lane(page, "Melody")).toHaveAccessibleName(allMelody);
  await expect(page.getByRole("button", { name: "All tracks" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Export, and compare against the file that was imported.
  const exportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  const exported = await exportDownload;
  expect(exported.suggestedFilename()).toBe("extraction-transcription-parts.mid");
  // The importer requires the extension, which Playwright's own path lacks.
  const exportedPath = testInfo.outputPath(exported.suggestedFilename());
  await exported.saveAs(exportedPath);
  await expect(page.getByRole("status", { name: "Export result" })).toContainText(
    `Exported ${total.toLocaleString("en-US")} notes`,
  );
  const written = parseMidiFile(await readFile(exportedPath));
  const original = parseMidiFile(await readFile(fixturePath(FILE)));
  const noteTracks = written.tracks.filter((track) => track.notes.length > 0);
  expect(noteTracks.slice(0, 3).map((track) => track.name)).toEqual([
    "Bass",
    "Melody",
    "Unassigned",
  ]);
  expect(noteFacts(noteTracks[0].notes)).toEqual(noteFacts(bass));
  expect(noteFacts(noteTracks[1].notes)).toEqual(noteFacts(melody));
  expect(noteFacts(noteTracks.flatMap((track) => track.notes))).toEqual(
    noteFacts(original.tracks.flatMap((track) => track.notes)),
  );
  expect(written.ppq).toBe(original.ppq);
  expect(written.tempoChanges).toEqual(original.tempoChanges);
  expect(written.timeSignatures).toEqual(original.timeSignatures);

  // The exported file opens as the same parts.
  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Import MIDI" }).click(),
    exportedPath,
  );
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await page.getByRole("button", { name: "Separation editor" }).click();
  await expect(page.getByLabel("Select notes in Bass", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Select notes in Melody", { exact: true })).toBeVisible();
});

test("leaves unassigned notes out of an export only when told to, and says so", async ({
  page,
}) => {
  await openWorkspace(page);
  await page.keyboard.press("0");
  await dragPitches(page, 50, 34);
  await page.keyboard.press("Shift+N");
  await page.getByLabel("Include unassigned").uncheck();
  await expect(page.getByText(/Export will leave out/)).toContainText(
    (total - bass.length).toLocaleString("en-US"),
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  const written = parseMidiFile(await readFile(await (await download).path()));
  expect(noteFacts(written.tracks.flatMap((track) => track.notes))).toEqual(noteFacts(bass));
});

test("sustain and pitch bend survive a parts export untouched", async ({ page }, testInfo) => {
  const controls = [
    { tick: 0, bytes: [0xc0, 4] },
    { tick: 10, bytes: [0xb0, 64, 127] },
    { tick: 1000, bytes: [0xe0, 0x12, 0x43] },
    { tick: 1900, bytes: [0xb0, 64, 0] },
  ];
  const source = testInfo.outputPath("with-controls.mid");
  await writeFile(source, encodeMaterial(material, controls));
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), source);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(page.getByText(/4 controller events will be exported/)).toBeVisible();
  await page.keyboard.press("0");
  await dragPitches(page, 50, 34);
  await page.keyboard.press("Shift+N");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  const written = parseMidiFile(await readFile(await (await download).path()));
  const withControls = written.tracks.filter((track) => track.controllers.length > 0);
  expect(withControls).toHaveLength(1);
  expect(withControls[0].name).toBe("Controllers");
  expect(withControls[0].notes).toHaveLength(0);
  expect(withControls[0].controllers).toEqual(
    controls.map(({ tick, bytes }) => `${tick}:${bytes.join(",")}`),
  );
  expect(noteFacts(written.tracks.flatMap((track) => track.notes))).toEqual(
    noteFacts(material.notes),
  );
});

test("a cancelled gesture changes nothing, and selections can be refined", async ({ page }) => {
  await openWorkspace(page);
  await page.keyboard.press("0");
  await page.keyboard.press("n");
  const undo = page.getByRole("button", { name: "Undo" });
  await page.keyboard.press("Control+z");
  await expect(undo).toBeDisabled();
  await page.keyboard.press("Control+Shift+Z");

  // Escape during a rapid drag abandons it and keeps rapid extraction on.
  await page.keyboard.press("r");
  await dragPitches(page, 79, 90, 0, 1, false);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.getByTestId("progress")).toContainText("0 of");
  await expect(page.getByRole("button", { name: "Rapid extraction on" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Rapid extraction", exact: true })).toBeVisible();

  // Add a second region, then take part of the first away.
  await dragPitches(page, 79, 90);
  await page.keyboard.down("Control");
  await dragPitches(page, 50, 34);
  await page.keyboard.up("Control");
  await expect(page.getByTestId("selection")).toHaveText(
    `${(melody.length + bass.length).toLocaleString("en-US")} notes selected`,
  );
  await page.keyboard.down("Alt");
  await dragPitches(page, 79, 90);
  await page.keyboard.up("Alt");
  await expect(page.getByTestId("selection")).toHaveText(`${bass.length} notes selected`);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("selection")).toHaveText("0 notes selected");

  // The whole task without a pointer.
  await page.keyboard.press("Control+ArrowRight");
  await page.keyboard.press("Control+Shift+ArrowRight");
  await page.keyboard.press("Control+Shift+ArrowRight");
  await page.keyboard.press("x");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 3 notes");
});

test("ruler, tracks, roll and playhead share one time axis", async ({ page }) => {
  await openWorkspace(page);
  const ruler = page.getByRole("img", { name: /Bar ruler/ });

  const expectAligned = async () => {
    const view = await rollGeometry(page);
    const rulerBox = (await ruler.boundingBox())!;
    const laneBox = (await lane(page, "Unassigned").locator("canvas").boundingBox())!;
    for (const box of [rulerBox, laneBox]) {
      expect(box.x).toBeCloseTo(view.contentLeft, 0);
      expect(box.width).toBeCloseTo(view.contentWidth, 0);
    }
    return view;
  };

  await expectAligned();
  for (let index = 0; index < 12; index += 1) {
    await page.keyboard.press("n");
  }
  const first = await expectAligned();

  // Zooming over the tracks zooms the roll, about the pointer.
  const anchorX = first.contentLeft + first.contentWidth * 0.25;
  const tickAt = (view: typeof first) =>
    view.start + ((anchorX - view.contentLeft) / view.contentWidth) * (view.end - view.start);
  await page.mouse.move(anchorX, (await ruler.boundingBox())!.y + 5);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect.poll(async () => (await rollGeometry(page)).end).toBeLessThan(first.end);
  const zoomed = await expectAligned();
  // The anchor keeps its place to within half a pixel. Ticks per pixel depend on
  // the piece and the window, so the tolerance is stated on screen.
  const halfPixelTicks = (0.5 * (zoomed.end - zoomed.start)) / zoomed.contentWidth;
  expect(Math.abs(tickAt(zoomed) - tickAt(first))).toBeLessThan(halfPixelTicks);

  // Scrolling the roll moves the shared window; the playhead lands on its tick.
  // A horizontal wheel scrolls time; a vertical one scrolls pitch (wheelNavigation.ts).
  await page.mouse.move(anchorX, zoomed.y(60));
  await page.mouse.wheel(300, 0);
  await expect.poll(async () => (await rollGeometry(page)).start).toBeGreaterThan(zoomed.start);
  const scrolled = await expectAligned();
  const rulerBox = (await ruler.boundingBox())!;
  await ruler.click({ position: { x: rulerBox.width / 2, y: 20 } });
  const playhead = (await page.getByTestId("playhead").boundingBox())!;
  expect(playhead.x).toBeCloseTo(scrolled.contentLeft + scrolled.contentWidth / 2, 0);

  await page.setViewportSize({ width: 900, height: 600 });
  // The page lays out again a moment later; measured before that, the roll and
  // the ruler would be compared across the resize.
  await expect
    .poll(async () => (await rollGeometry(page)).contentWidth)
    .toBeLessThan(scrolled.contentWidth);
  await expectAligned();
});

test("extracting while listening neither doubles nor interrupts notes", async ({ page }) => {
  await page.addInitScript(() => {
    const started: { hz: number; when: number; stop: number }[] = [];
    let sounding = 0;
    let clock: BaseAudioContext | null = null;
    Object.assign(window, {
      audioLog: { started, sounding: () => sounding, now: () => clock?.currentTime ?? 0 },
    });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when = 0) {
      clock = this.context;
      const entry = { hz: this.frequency.value, when, stop: Infinity };
      started.push(entry);
      sounding += 1;
      this.addEventListener("ended", () => (sounding -= 1));
      start.call(this, when);
      this.stop = (time = 0) => {
        entry.stop = time;
        OscillatorNode.prototype.stop.call(this, time);
      };
    };
  });
  const log = () =>
    page.evaluate(() => {
      const { audioLog } = window as unknown as {
        audioLog: {
          started: { hz: number; when: number; stop: number }[];
          sounding: () => number;
          now: () => number;
        };
      };
      // A node cancelled before its start is never heard: upcoming notes that change
      // track are replaced that way, to take the new track's timbre.
      const heard = audioLog.started.filter((entry) => entry.stop > entry.when);
      const keys = heard.map((entry) => `${entry.hz}@${entry.when.toFixed(4)}`);
      return {
        now: audioLog.now(),
        started: heard.map((entry) => entry.when),
        keys,
        attackedTwice: keys.length - new Set(keys).size,
        sounding: audioLog.sounding(),
      };
    });
  // The engine keeps only a few seconds scheduled ahead (playbackEngine.ts), so
  // "nothing scheduled again" is checked over the notes it has certainly scheduled.
  const attacksBefore = (entry: { started: number[] }, bound: number) =>
    entry.started.filter((when) => when < bound).length;

  await openWorkspace(page);
  await page.keyboard.press("0");
  await page.keyboard.press("n");
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByTestId("position")).not.toContainText("0:00 /");
  const playing = await log();
  expect(playing.started.length).toBeGreaterThan(0);
  expect(playing.attackedTwice).toBe(0);
  const bound = playing.now + 2.5;
  const attacks = attacksBefore(playing, bound);

  // Moving notes between audible lanes schedules nothing again.
  await page.keyboard.press("r");
  await dragPitches(page, 50, 34);
  await expect(lane(page, "Track 1")).toHaveAccessibleName(`Track 1, ${bass.length} notes`);
  let after = await log();
  expect(after.attackedTwice).toBe(0);
  expect(attacksBefore(after, bound)).toBe(attacks);

  // Soloing it silences the other notes in place: nothing is struck again, and
  // only the track's own notes are left sounding.
  await page.getByRole("button", { name: "Solo Track 1" }).click();
  await expect.poll(async () => (await log()).sounding).toBeLessThanOrEqual(bass.length);
  const unsoloed = new Set(after.keys);
  after = await log();
  expect(after.attackedTwice).toBe(0);
  const added = after.keys.filter((key) => !unsoloed.has(key));
  // Only the top-up since then: soloing takes notes away and strikes none again.
  expect(added.filter((key) => Number(key.split("@")[1]) < bound)).toEqual([]);

  await page.getByRole("button", { name: "Stop" }).click();
  await expect.poll(async () => (await log()).sounding).toBe(0);
});

test("the committed fixture is exactly what its generator writes", async () => {
  const committed = await readFile(fixturePath(FILE));
  expect(Buffer.compare(committed, Buffer.from(encodeMaterial(material)))).toBe(0);
});

test("reconstruction keeps the musical viewport across destinations, dock, resize and editor visits", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorkspace(page);
  await page.keyboard.press("n");
  await page.keyboard.press("n");
  await page.keyboard.press("PageDown");
  await page.getByRole("button", { name: "Zoom in on pitch" }).click();
  const before = await rollGeometry(page);
  const axes = async () => {
    const current = await rollGeometry(page);
    return [current.start, current.end, current.lowest, current.highest];
  };
  const expected = await axes();
  expect(before.start).toBeGreaterThan(0);
  const destination = page.getByLabel("Destination track");
  await destination.selectOption({ label: "Track 1" });
  await destination.selectOption({ label: "Track 2" });
  await page.getByRole("button", { name: "All tracks" }).click();
  expect(await axes()).toEqual(expected);
  await page.keyboard.press("Control+ArrowRight");
  await page.keyboard.press("Control+Shift+ArrowRight");
  await page.keyboard.press("Control+Shift+ArrowRight");
  await expect(page.getByTestId("selection")).toHaveText("3 notes selected");
  // Stepping may deliberately reveal a neighbouring note. Opening the dock must not pan.
  const beforeDock = await axes();
  await page.getByRole("button", { name: "Find similar" }).click();
  const panel = page.getByRole("region", { name: "Pattern search" });
  await expect(panel).toBeVisible();
  expect(await axes()).toEqual(beforeDock);
  const docked = (await roll(page).boundingBox())!;
  const dockBounds = (await panel.boundingBox())!;
  expect(docked.height).toBeGreaterThan(190);
  expect(docked.x + docked.width).toBeLessThanOrEqual(dockBounds.x);
  for (const button of await page
    .getByRole("group", { name: "Selection actions" })
    .getByRole("button")
    .all()) {
    const bounds = (await button.boundingBox())!;
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(dockBounds.x);
  }
  const dockSplitter = page.getByRole("separator", { name: "Resize pattern search" });
  const dockHandle = (await dockSplitter.boundingBox())!;
  await page.mouse.move(dockHandle.x + dockHandle.width / 2, dockHandle.y + 100);
  await page.mouse.down();
  await page.mouse.move(dockHandle.x - 20, dockHandle.y + 100, { steps: 4 });
  await page.mouse.up();
  const draggedWidth = (await panel.boundingBox())!.width;
  expect(draggedWidth).toBeGreaterThan(dockBounds.width);
  await dockSplitter.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await panel.boundingBox())!.width).toBeGreaterThan(draggedWidth);
  expect(await axes()).toEqual(beforeDock);
  const ruler = page.getByRole("img", { name: /Bar ruler/ });
  const assertAligned = async () => {
    const data = await rollGeometry(page);
    const bounds = (await ruler.boundingBox())!;
    expect(bounds.x).toBeCloseTo(data.contentLeft, 0);
    expect(bounds.width).toBeCloseTo(data.contentWidth, 0);
  };
  await assertAligned();
  await page.screenshot({ path: testInfo.outputPath("w1-pattern-dock-1280.png") });
  await panel.getByRole("button", { name: "Close search" }).click();
  expect(await axes()).toEqual(beforeDock);
  const splitter = page.getByRole("separator", { name: /Resize the arrangement/ });
  const beforeFit = (await roll(page).boundingBox())!.height;
  await page.getByRole("button", { name: "Fit tracks" }).click();
  await expect
    .poll(async () => (await roll(page).boundingBox())!.height)
    .toBeGreaterThan(beforeFit);
  expect(await axes()).toEqual(beforeDock);
  await splitter.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    expect(await axes()).toEqual(beforeDock);
    await assertAligned();
    const box = (await roll(page).boundingBox())!;
    expect(box.height).toBeGreaterThan(280);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    await page.screenshot({ path: testInfo.outputPath(`w1-workspace-${width}.png`) });
  }
  const rulerBounds = (await ruler.boundingBox())!;
  await ruler.click({ position: { x: rulerBounds.width / 2, y: 24 } });
  const playhead = await page.getByTestId("position").innerText();
  await page.getByRole("button", { name: "Separation editor" }).click();
  await page.getByRole("button", { name: "Part extraction" }).click();
  expect(await axes()).toEqual(beforeDock);
  await expect(page.getByTestId("position")).toHaveText(playhead);
  await expect(destination).toHaveValue("track-2");
});

test("edge scrolling extends one undoable extraction across timeline pages", async ({ page }) => {
  await openWorkspace(page);
  await page.keyboard.press("n");
  await page.keyboard.press("r");
  const before = await rollGeometry(page);
  const box = (await roll(page).boundingBox())!;
  await page.mouse.move(before.contentLeft + 1, box.y + 1);
  await page.mouse.down();
  await page.mouse.move(before.contentLeft + before.contentWidth - 1, box.y + box.height - 1, {
    steps: 8,
  });
  await expect.poll(async () => (await rollGeometry(page)).start).toBeGreaterThan(before.start);
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 0 notes");
  const scrolled = await rollGeometry(page);
  await page.mouse.up();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  const output = parseMidiFile(await readFile(await (await download).path()));
  const extracted = output.tracks.find((track) => track.name === "Track 1")!.notes;
  expect(extracted.some((note) => note.startTick < scrolled.start)).toBe(true);
  expect(extracted.some((note) => note.startTick >= before.end)).toBe(true);
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 0 notes");
});

test("navigates and extracts in a 20,000-note reconstruction", async ({ page }, testInfo) => {
  const path = testInfo.outputPath("dense-reconstruction.mid");
  await writeFile(path, encodeMaterial(stressMaterial(20_000)));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), path);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName("Unassigned, 20000 notes");
  const frame = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  const times: number[] = [];
  for (let i = 0; i < 8; i += 1) {
    const before = await rollGeometry(page);
    const started = performance.now();
    await page.keyboard.press("PageDown");
    await frame();
    times.push(performance.now() - started);
    expect((await rollGeometry(page)).start).toBeGreaterThan(before.start);
  }
  await page.keyboard.press("n");
  await page.keyboard.press("r");
  const started = performance.now();
  await dragPitches(page, 94, 37, 0.2, 0.8);
  await frame();
  const extractionMs = performance.now() - started;
  const trackName = await lane(page, "Track 1").getAttribute("aria-label");
  expect(trackName).not.toBe("Track 1, 0 notes");
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 0 notes");
  console.log(
    `20,000-note browser PageDown + two animation frames: ${times.map((ms) => ms.toFixed(0)).join(", ")} ms; rapid gesture + frames: ${extractionMs.toFixed(0)} ms`,
  );
});

test("starts and stops playback promptly in a 20,000-note reconstruction", async ({
  page,
}, testInfo) => {
  const path = testInfo.outputPath("dense-playback.mid");
  await writeFile(path, encodeMaterial(stressMaterial(20_000)));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), path);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName("Unassigned, 20000 notes");
  // Timed inside the page, from the click to the transport reporting the
  // new state, so Playwright's own round trips are not counted.
  const transportMs = (label: "Play" | "Pause", next: "Play" | "Pause") =>
    page.evaluate(
      ([from, to]) =>
        new Promise<number>((resolve, reject) => {
          const button = [...document.querySelectorAll("button")].find(
            (candidate) => candidate.textContent === from,
          );
          if (!button) return reject(new Error(`no ${from} button`));
          const started = performance.now();
          const done = () => {
            if (button.textContent === to) {
              observer.disconnect();
              requestAnimationFrame(() => resolve(performance.now() - started));
            }
          };
          const observer = new MutationObserver(done);
          observer.observe(button, { childList: true, characterData: true, subtree: true });
          button.click();
          done();
        }),
      [label, next] as const,
    );
  const starts: number[] = [];
  const stops: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    starts.push(await transportMs("Play", "Pause"));
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    stops.push(await transportMs("Pause", "Play"));
  }
  console.log(
    `20,000-note playback start: ${starts.map((ms) => ms.toFixed(0)).join(", ")} ms; pause: ${stops.map((ms) => ms.toFixed(0)).join(", ")} ms`,
  );
  // Scheduling the whole piece up front took 320-420 ms here; the lookahead
  // window keeps it near-constant. The bound is loose for slower machines.
  const median = (values: number[]) => [...values].sort((x, y) => x - y)[1];
  expect(median(starts)).toBeLessThan(200);
  expect(median(stops)).toBeLessThan(100);

  // Piano: the sample set preloads when the sound is chosen, so the first
  // start pays only whatever of the load is still outstanding.
  await page.getByLabel("Playback sound").selectOption("piano");
  const pianoStarts: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    pianoStarts.push(await transportMs("Play", "Pause"));
    await transportMs("Pause", "Play");
  }
  console.log(
    `20,000-note piano playback start: ${pianoStarts.map((ms) => ms.toFixed(0)).join(", ")} ms`,
  );
  expect(median(pianoStarts)).toBeLessThan(200);
});

test("hidden selections and deleted destinations cannot reactivate editing intent", async ({
  page,
}) => {
  await openWorkspace(page);
  await page.keyboard.press("n");
  await page.keyboard.press("Control+ArrowRight");
  await page.keyboard.press("x");
  await page.getByRole("button", { name: "Active track" }).click();
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection")).toHaveText("1 note selected");
  await page.getByRole("button", { name: "Unassigned", exact: true }).click();
  await expect(page.getByTestId("selection")).toHaveText("0 notes selected");
  await page.getByRole("button", { name: "All tracks" }).click();
  await expect(page.getByTestId("selection")).toHaveText("0 notes selected");
  await page.keyboard.press("r");
  await page.getByRole("button", { name: "Delete Track 1" }).click();
  await page.keyboard.press("n");
  await expect(page.getByRole("button", { name: "Rapid extraction", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
