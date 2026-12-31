import {
  noteFacts,
  auditionMaterial,
  transcriptionMaterial,
} from "../src/features/extraction/extractionTestMaterial";
import { audio, installAudioLog } from "./audioLog";
import { expect, test } from "./fixtures";
import {
  box,
  count,
  destination,
  exportParts,
  geometry,
  lane,
  moveMenu,
  newTrack,
  openMaterial,
  roll,
  selection,
  showing,
  status,
  undoButton,
} from "./reconstruction";

// W2.5: correcting ownership long after a mistake, and taking a region out of a
// selection in one gesture. Expected note sets are worked out here from the
// generated music, and results are read back from the exported MIDI.

test("keyboard transposition previews only the first selected chord", async ({ page }, info) => {
  await installAudioLog(page);
  await openMaterial(page, info, auditionMaterial());
  await box(page, [63, 54]);
  for (const [key, delta] of [
    ["ArrowUp", 1],
    ["ArrowUp", 2],
    ["Shift+ArrowDown", -10],
  ] as const) {
    const before = (await audio(page)).created;
    await page.keyboard.press(key);
    const log = await audio(page);
    expect(log.created - before).toBe(3);
    expect(
      log.sounded
        .slice(-3)
        .map(({ pitch }) => pitch)
        .sort((a, b) => a - b),
    ).toEqual([55, 59, 62].map((pitch) => pitch + delta));
  }
  await expect.poll(async () => (await audio(page)).live).toBe(0);
});

const material = transcriptionMaterial();
const total = material.notes.length;
const between = (low: number, high: number) =>
  material.notes.filter((note) => note.pitch >= low && note.pitch <= high);
const bass = between(0, 50);
const melody = between(79, 127);

test("Alt-drag subtracts a region, Shift-drag toggles a region, and the rest is extracted", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Low", 1);
  const low = between(0, 62);
  await page.keyboard.press("Space");
  await box(page, [50, 34]);
  await box(page, [55, 45], { key: "Control" });
  await box(page, [62, 52], { key: "Control" });
  await expect(selection(page)).toHaveText(`${count(low.length)} selected`);
  await page.keyboard.press("Space");
  await box(page, [50, 34]);
  await expect(selection(page)).toHaveText(`${count(bass.length)} selected`);
  await box(page, [62, 34]);
  await expect(selection(page)).toHaveText(`${count(low.length)} selected`);

  // The box covers selected notes (55 to 62) and unselected ones (63 to 70).
  const removed = between(55, 62);
  await box(page, [70, 55], { key: "Alt", release: false });
  // Nothing has changed yet, but the box says what releasing it will remove.
  await expect(page.getByTestId("marquee-count")).toHaveText(`−${removed.length}`);
  await expect(selection(page)).toHaveText(`${count(low.length)} selected`);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.keyboard.up("Alt");
  await expect(selection(page)).toHaveText(`${count(low.length)} selected`);

  await box(page, [70, 55], { key: "Alt" });
  const kept = low.length - removed.length;
  await expect(selection(page)).toHaveText(`${count(kept)} selected`);
  await expect(status(page)).toHaveText(
    `Removed ${count(removed.length)} from the selection; ${kept} still selected`,
  );

  // Overlapping and repeated boxes: subtracting again changes nothing, and
  // Shift toggles the overlap once despite multiple pointer moves.
  await box(page, [70, 55], { key: "Alt" });
  await expect(selection(page)).toHaveText(`${count(kept)} selected`);
  await box(page, [62, 45], { key: "Shift" });
  const toggled = kept - between(45, 54).length + removed.length;
  await expect(selection(page)).toHaveText(`${count(toggled)} selected`);
  await box(page, [62, 45], { key: "Shift" });
  await expect(selection(page)).toHaveText(`${count(kept)} selected`);
  await box(page, [62, 45], { key: "Control" });
  await expect(selection(page)).toHaveText(`${count(low.length)} selected`);
  // Alt keeps its older meaning, and an empty box removes nothing.
  await box(page, [70, 55], { key: "Alt" });
  await expect(selection(page)).toHaveText(`${count(kept)} selected`);
  const { highest } = await geometry(page);
  await box(page, [highest, highest], { key: "Alt" });
  await expect(selection(page)).toHaveText(`${count(kept)} selected`);

  // Selecting is never a musical change.
  await expect(undoButton(page)).toHaveAttribute("title", /Rename Track 1/);
  await page.keyboard.press("x");
  const written = await exportParts(page, testInfo.outputPath("subtracted.mid"));
  expect(noteFacts(written[0].notes)).toEqual(noteFacts(between(0, 54)));
});

test("a subtractive box works with the edit tool on, and never edits a note", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await page.keyboard.press("Control+a");
  await page.keyboard.press("e");
  await box(page, [50, 34], { key: "Alt" });
  await expect(selection(page)).toHaveText(`${count(total - bass.length)} selected`);
  await expect(undoButton(page)).toBeDisabled();
});

test("in rapid extraction a subtractive box moves nothing and says why", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await page.keyboard.press("r");
  await box(page, [50, 34], { key: "Alt" });
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 0 notes");
  await expect(status(page)).toHaveText(/no selection to remove notes from; nothing was moved/);
  await box(page, [50, 34]);
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
});

test("a subtractive box keeps its far end while the roll scrolls under it", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await page.keyboard.press("Control+a");
  for (let step = 0; step < 4; step += 1) await page.keyboard.press("=");
  const before = await geometry(page);
  await page.keyboard.down("Alt");
  await page.mouse.move(before.left + 200, before.y(50));
  await page.mouse.down();
  await page.mouse.move(before.right - 2, before.y(34), { steps: 4 });
  await expect.poll(async () => (await geometry(page)).start).toBeGreaterThan(before.start + 3000);
  await page.mouse.up();
  await page.keyboard.up("Alt");
  const after = await geometry(page);
  // Everything from the press to the right edge went, including what scrolled off.
  const pressed = before.start + (200 / (before.right - before.left)) * (before.end - before.start);
  const swept = (end: number) =>
    bass.filter((note) => note.endTick > pressed && note.startTick < end).length;
  const remaining = Number((await selection(page).textContent())!.replace(/\D/g, ""));
  // Notes touching the very edge of the box may fall on either side of it.
  expect(total - remaining).toBeGreaterThanOrEqual(swept(after.end) - 3);
  expect(total - remaining).toBeLessThanOrEqual(swept(after.end) + 3);
  expect(swept(after.end)).toBeGreaterThan(swept(before.end) + 5);
});

test("notes extracted to the wrong track move straight to the right one, much later", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await newTrack(page, "Melody", 2);
  // The mistake: bass notes on the Melody track.
  await box(page, [50, 34]);
  await page.keyboard.press("x");
  // Later work, which undo would throw away: the real melody, raised an octave.
  await box(page, [90, 79]);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();
  await page.keyboard.press("Control+Shift+d");
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await expect(status(page)).toHaveText(`Transpose ${count(melody.length)} up 1 octave`);

  await box(page, [50, 34]);
  await expect(selection(page)).toHaveText(`${count(bass.length)} selected`);
  // The commit button says it is a move, and the destination is still Melody.
  await expect(page.getByRole("button", { name: "Move to Melody" })).toBeEnabled();
  await page.keyboard.press("t");
  await expect(moveMenu(page)).toBeVisible();
  // They are all on Melody already, so that is not offered.
  await expect(page.getByRole("menuitem", { name: "Melody" })).toBeDisabled();
  await page.keyboard.press("1");
  await expect(moveMenu(page)).toBeHidden();
  await expect(status(page)).toHaveText(`Moved ${count(bass.length)} to Bass`);
  await expect(undoButton(page)).toHaveAttribute(
    "title",
    `Undo: Move ${count(bass.length)} from Melody to Bass (Ctrl+Z)`,
  );
  // The destination was not changed by moving notes somewhere else.
  await expect(destination(page)).toHaveValue("track-2");

  const written = await exportParts(page, testInfo.outputPath("corrected.mid"));
  expect(written.map((track) => track.name).slice(0, 2)).toEqual(["Bass", "Melody"]);
  expect(noteFacts(written[0].notes)).toEqual(noteFacts(bass));
  expect(noteFacts(written[1].notes)).toEqual(
    noteFacts(melody.map((note) => ({ ...note, pitch: note.pitch + 12 }))),
  );
  expect(written.flatMap((track) => track.notes)).toHaveLength(total);
});

test("a mixed selection moves as one step, and undo restores every owner", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await box(page, [50, 34]);
  await page.keyboard.press("x");
  await newTrack(page, "Melody", 2);
  await box(page, [90, 79]);
  await page.keyboard.press("x");
  await newTrack(page, "Harmony", 3);
  await showing(page, "All tracks").click();
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection-owners")).toContainText(`${bass.length} Bass`);

  const before = await exportParts(page, testInfo.outputPath("before.mid"));
  await page.getByRole("button", { name: "Move to…" }).click();
  await page.getByRole("menuitem", { name: "Bass" }).click();
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${total} notes`);
  await expect(lane(page, "Unassigned")).toHaveAccessibleName("Unassigned, 0 notes");
  // Notes already there are reported, not moved.
  await expect(status(page)).toHaveText(
    `Moved ${count(total - bass.length)} to Bass; ${bass.length} already there`,
  );

  await page.keyboard.press("Control+z");
  await expect(selection(page)).toHaveText(`${count(total)} selected`);
  const after = await exportParts(page, testInfo.outputPath("after.mid"));
  expect(after.map((track) => [track.name, noteFacts(track.notes)])).toEqual(
    before.map((track) => [track.name, noteFacts(track.notes)]),
  );
  await page.keyboard.press("Control+Shift+z");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${total} notes`);

  // Moving notes to where they already are leaves no undo step.
  await page.keyboard.press("Control+a");
  await page.getByRole("button", { name: "Move selection to Bass" }).click();
  await expect(status(page)).toHaveText("Already in Bass");
  await expect(undoButton(page)).toHaveAttribute("title", /Move .* to Bass/);
  // Back to Unassigned, all of them, in one step.
  await page.keyboard.press("u");
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${total} notes`);
});

test("the Move to menu works from the keyboard and gives Space back to the transport", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await page.keyboard.press("t");
  await expect(status(page)).toHaveText("Select some notes first");
  await box(page, [50, 34]);
  await page.keyboard.press("t");
  await expect(page.getByRole("menuitem", { name: "Bass" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  // Unassigned already holds them all, so it is skipped.
  await expect(page.getByRole("menuitem", { name: "New track" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(moveMenu(page)).toBeHidden();
  await expect(selection(page)).toHaveText(`${count(bass.length)} selected`);

  // Opened and dismissed with the mouse: Space plays, it does not reopen it.
  await page.getByRole("button", { name: "Move to…" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Space");
  await expect(moveMenu(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.keyboard.press("Space");

  await page.getByRole("button", { name: "Move to…" }).click();
  await page.getByRole("menuitem", { name: "New track" }).click();
  await expect(lane(page, "Track 2")).toHaveAccessibleName(`Track 2, ${bass.length} notes`);
  await page.keyboard.press("Control+z");
  await expect(page.getByRole("listitem", { name: /^Track 2/ })).toHaveCount(0);
  await expect(selection(page)).toHaveText(`${count(bass.length)} selected`);
});

test("clicking a faint note says which track it is in", async ({ page }, testInfo) => {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await box(page, [50, 34]);
  await page.keyboard.press("x");
  for (let step = 0; step < 4; step += 1) await page.keyboard.press("=");
  const view = await geometry(page);
  const note = bass.find((candidate) => candidate.startTick > view.start)!;
  await page.mouse.click(view.x((note.startTick + note.endTick) / 2), view.y(note.pitch));
  await expect(status(page)).toHaveText(/That note is in Bass\. Press V for All tracks/);
  await expect(selection(page)).toHaveText("0 notes selected");
  await expect(roll(page)).toHaveAttribute("data-ghost-count", String(bass.length));
});
