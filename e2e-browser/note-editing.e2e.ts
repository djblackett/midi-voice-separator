import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { formatPitchName } from "../src/domain/midi/midiProject";
import {
  noteFacts,
  parseMidiFile,
  transcriptionMaterial,
} from "../src/features/extraction/extractionTestMaterial";
import { expect, importFixture, test } from "./fixtures";

// W2 note-content editing in the reconstruction roll, against the real browser
// server and engine. Every edit is checked through undo and through the
// exported MIDI, read back with the test material's independent parser.

const FILE = "extraction-transcription.mid";
const material = transcriptionMaterial();
const bass = material.notes.filter((note) => note.pitch <= 50);
const total = material.notes.length;
const highestMaterialPitch = Math.max(...material.notes.map((note) => note.pitch));

const roll = (page: Page) => page.getByRole("img", { name: "Extraction piano roll" });
const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });
const statusLine = (page: Page) => page.locator(".extraction-status [role='status']");
const selection = (page: Page) => page.getByTestId("selection");
const inspectorPitch = (page: Page) => page.getByTestId("inspector-pitch");
const undoButton = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });
const showing = (page: Page, label: string) =>
  page.getByRole("group", { name: "Visible notes" }).getByRole("button", { name: label });

async function rollGeometry(page: Page) {
  const box = (await roll(page).boundingBox())!;
  const data = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  const [lowest, highest, gutter, start, end] = [
    data.lowestPitch,
    data.highestPitch,
    data.gutter,
    data.startTick,
    data.endTick,
  ].map(Number);
  const contentLeft = box.x + gutter;
  const contentWidth = box.width - gutter;
  return {
    box,
    highest,
    contentLeft,
    contentWidth,
    x: (tick: number) => contentLeft + ((tick - start) / (end - start)) * contentWidth,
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

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
}

async function openWithBass(page: Page) {
  await page.goto("/");
  await importFixture(page, FILE);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await page.keyboard.press("0");
  await page.keyboard.press("n");
  await page.getByRole("button", { name: "Rename Track 1" }).click();
  await page.keyboard.type("Bass");
  await page.keyboard.press("Enter");
}

async function exportParts(page: Page, path: string) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  await (await download).saveAs(path);
  return parseMidiFile(await readFile(path)).tracks.filter((track) => track.notes.length > 0);
}

function pitchRange(pitches: readonly number[]) {
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  return low === high ? formatPitchName(low) : `${formatPitchName(low)}–${formatPitchName(high)}`;
}

test("keyboard edits transpose and delete through undo, and the export carries them", async ({
  page,
}, testInfo) => {
  await openWithBass(page);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await showing(page, "All tracks").click();
  await page.keyboard.press("Control+Shift+d");
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
  // The inspector shows while the edit tool is on; the keys work either way.
  await expect(inspectorPitch(page)).toHaveCount(0);
  await page.keyboard.press("e");
  const pitches = bass.map((note) => note.pitch);
  await expect(inspectorPitch(page)).toHaveText(pitchRange(pitches));

  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(statusLine(page)).toHaveText(`Transpose ${bass.length} notes up 1 octave`);
  await expect(inspectorPitch(page)).toHaveText(pitchRange(pitches.map((pitch) => pitch + 12)));
  await page.keyboard.press("Alt+ArrowDown");
  await expect(inspectorPitch(page)).toHaveText(pitchRange(pitches.map((pitch) => pitch + 11)));
  await page.keyboard.press("Control+z");
  await expect(inspectorPitch(page)).toHaveText(pitchRange(pitches.map((pitch) => pitch + 12)));
  // Ownership follows each note through the content edit.
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);

  const tracks = await exportParts(page, testInfo.outputPath("transposed.mid"));
  expect(tracks[0].name).toBe("Bass");
  expect(noteFacts(tracks[0].notes)).toEqual(
    noteFacts(bass.map((note) => ({ ...note, pitch: note.pitch + 12 }))),
  );

  await page.keyboard.press("Delete");
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 0 notes");
  await expect(selection(page)).toHaveText("0 notes selected");
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
});

test("the edit tool draws into the destination, then moves and resizes the note", async ({
  page,
}, testInfo) => {
  await openWithBass(page);
  await showing(page, "All tracks").click();
  const view = await rollGeometry(page);
  // The top rows of the roll are above every note of the material.
  expect(view.highest).toBeGreaterThan(highestMaterialPitch);
  const pitch = view.highest;
  const quarter = (view.contentWidth * 0.1) / 4;

  // Without the edit tool, dragging over empty space only selects.
  await drag(
    page,
    { x: view.contentLeft + view.contentWidth * 0.3, y: view.y(pitch) },
    { x: view.contentLeft + view.contentWidth * 0.4, y: view.y(pitch) },
  );
  await expect(undoButton(page)).toHaveAttribute(
    "title",
    'Undo: Rename Track 1 to "Bass" (Ctrl+Z)',
  );

  await page.keyboard.press("e");
  await expect(page.getByRole("button", { name: "Edit notes on" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const startX = view.contentLeft + view.contentWidth * 0.3;
  await drag(page, { x: startX, y: view.y(pitch) }, { x: startX + quarter * 4, y: view.y(pitch) });
  await expect(statusLine(page)).toHaveText(`Draw ${formatPitchName(pitch)} in Bass`);
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 1 note");
  await expect(selection(page)).toHaveText("1 note selected");
  await expect(inspectorPitch(page)).toHaveText(formatPitchName(pitch));

  // Drag the body down a semitone; the note keeps its id and its track. The
  // pitch axis spans every note, so a note drawn above the others widened it.
  const drawnView = await rollGeometry(page);
  await drag(
    page,
    { x: startX + quarter, y: drawnView.y(pitch) },
    { x: startX + quarter * 2, y: drawnView.y(pitch - 1) },
  );
  await expect(statusLine(page)).toHaveText("Move 1 note");
  await expect(inspectorPitch(page)).toHaveText(formatPitchName(pitch - 1));
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 1 note");

  const before = await exportParts(page, testInfo.outputPath("drawn.mid"));
  const drawn = before[0].notes[0];
  expect(before[0].name).toBe("Bass");
  expect(drawn.pitch).toBe(pitch - 1);

  // Drag the right edge to lengthen it.
  const moved = await rollGeometry(page);
  const right = moved.x(drawn.endTick) - 2;
  await drag(
    page,
    { x: right, y: moved.y(pitch - 1) },
    { x: right + quarter * 2, y: moved.y(pitch - 1) },
  );
  await expect(statusLine(page)).toHaveText("Lengthen 1 note");
  const after = await exportParts(page, testInfo.outputPath("lengthened.mid"));
  expect(after[0].notes[0].startTick).toBe(drawn.startTick);
  expect(after[0].notes[0].endTick).toBeGreaterThan(drawn.endTick);

  // Three undos remove the resize, the move and the note.
  for (let step = 0; step < 3; step += 1) await page.keyboard.press("Control+z");
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 0 notes");
  await page.keyboard.press("Control+Shift+z");
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 1 note");
});

test("split at the playhead and join restore one note", async ({ page }) => {
  await openWithBass(page);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();
  const longest = [...bass].sort((a, b) => b.endTick - b.startTick - (a.endTick - a.startTick))[0];
  const view = await rollGeometry(page);
  const middle = (longest.startTick + longest.endTick) / 2;
  await page.mouse.click(view.x(middle), view.y(longest.pitch));
  await expect(selection(page)).toHaveText("1 note selected");
  const ruler = page.getByRole("img", { name: /Bar ruler/ });
  const rulerBox = (await ruler.boundingBox())!;
  await ruler.click({ position: { x: view.x(middle) - rulerBox.x, y: 20 } });

  await page.keyboard.press("k");
  await expect(statusLine(page)).toContainText("Split 1 note at");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length + 1} notes`);
  await expect(selection(page)).toHaveText("2 notes selected");
  await page.keyboard.press("j");
  await expect(statusLine(page)).toHaveText("Join 2 fragments into 1 note");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(selection(page)).toHaveText("1 note selected");
});

test("velocity: Escape cancels the typed value, Enter sets it as one undo step", async ({
  page,
}) => {
  await openWithBass(page);
  await selectPitches(page, 50, 34);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();
  await page.keyboard.press("Control+Shift+d");
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
  const extractTitle = await undoButton(page).getAttribute("title");
  const velocities = [...new Set(bass.map((note) => note.velocity))];
  const original = velocities.length === 1 ? String(velocities[0]) : "";

  const velocity = page.getByLabel("Velocity of the selected notes");
  await page.keyboard.press("Alt+Enter");
  await expect(velocity).toBeFocused();
  await velocity.fill("20");
  await page.keyboard.press("Escape");
  await expect(velocity).not.toBeFocused();
  await expect(velocity).toHaveValue(original);
  await expect(undoButton(page)).toHaveAttribute("title", extractTitle!);

  await page.keyboard.press("Alt+Enter");
  await velocity.fill("20");
  await page.keyboard.press("Enter");
  await expect(velocity).toHaveValue("20");
  await expect(undoButton(page)).toHaveAttribute("title", /^Undo: .*velocity/i);
  await page.keyboard.press("Control+z");
  await expect(velocity).toHaveValue(original);
  // One step back is the extraction again: Enter did not record the edit twice.
  await expect(undoButton(page)).toHaveAttribute("title", extractTitle!);
});

test("the edit tool turned on from the palette stays on while typing an e elsewhere", async ({
  page,
}) => {
  await openWithBass(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("Edit notes");
  await page.keyboard.press("Enter");
  const editButton = page.getByRole("button", { name: /^Edit notes/ });
  await expect(editButton).toHaveAttribute("aria-pressed", "true");
  // Well past the hold threshold, an unrelated e typed in a rename field.
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Rename Bass" }).click();
  await page.keyboard.type("Lead line");
  await page.keyboard.press("Enter");
  await expect(lane(page, "Lead line")).toBeVisible();
  await expect(editButton).toHaveAttribute("aria-pressed", "true");
});
