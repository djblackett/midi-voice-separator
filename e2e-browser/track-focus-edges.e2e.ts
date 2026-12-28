import type { Page } from "@playwright/test";
import {
  transcriptionMaterial,
  type Material,
  type MaterialNote,
} from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import {
  box,
  count,
  destination,
  exportParts,
  focusedTrack,
  geometry,
  ghostButton,
  lane,
  leaveButton,
  moveMenu,
  newTrack,
  openMaterial,
  roll,
  selection,
  showing,
  status,
  undoButton,
  viewport,
} from "./reconstruction";

// W2.5, the seams: what happens on the way into and out of a focused track, and
// between a gesture, the keyboard and the transport. Most of these were found
// by the independent review and failed before their fix.

const material = transcriptionMaterial();
const between = (low: number, high: number) =>
  material.notes.filter((note) => note.pitch >= low && note.pitch <= high);
const bass = between(0, 50);
const melody = between(79, 127);

/** Bass and Melody extracted; Melody is the destination. */
async function openWithParts(page: Page, testInfo: Parameters<typeof openMaterial>[1]) {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await box(page, [50, 34]);
  await page.keyboard.press("x");
  await newTrack(page, "Melody", 2);
  await box(page, [90, 79]);
  await page.keyboard.press("x");
  await expect(lane(page, "Melody")).toHaveAccessibleName(`Melody, ${melody.length} notes`);
}

const focusButton = (page: Page, name: string) =>
  page.getByRole("button", { name: `Focus ${name}`, exact: true });

test("leaving focus from the keyboard never arms another control", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  await focusButton(page, "Bass").click();
  await leaveButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(destination(page)).toHaveValue("track-2");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rapid extraction", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("the second click of a double-click on the way back presses nothing", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  const zoomOut = page.getByRole("button", { name: "Zoom out on time" });
  await page.keyboard.press("=");
  await page.keyboard.press("=");
  const under = (await zoomOut.boundingBox())!;
  await focusButton(page, "Bass").click();
  const leave = (await leaveButton(page).boundingBox())!;
  // Where the two overlap, so the second click really lands on the zoom button.
  const middle = (a: number, aSize: number, b: number, bSize: number) => {
    const [from, to] = [Math.max(a, b), Math.min(a + aSize, b + bSize)];
    expect(to - from).toBeGreaterThan(2);
    return (from + to) / 2;
  };
  const x = middle(under.x, under.width, leave.x, leave.width);
  const y = middle(under.y, under.height, leave.y, leave.height);
  const time = async () => {
    const { start, end } = await viewport(page);
    return [start, end];
  };
  const before = await time();
  await page.mouse.dblclick(x, y);
  await expect(destination(page)).toHaveValue("track-2");
  await expect(lane(page, "Unassigned")).toBeVisible();
  expect(await time()).toEqual(before);
  // A deliberate click a moment later works.
  await zoomOut.click();
  expect(await time()).not.toEqual(before);
});

test("the track list comes back scrolled as it was left", async ({ page }, testInfo) => {
  await openMaterial(page, testInfo, material);
  for (let index = 1; index <= 14; index += 1) await page.keyboard.press("n");
  await expect(lane(page, "Track 14")).toBeVisible();
  await page.keyboard.press("1");
  const lanes = page.getByRole("list", { name: "Tracks" });
  const scrollTop = () => lanes.evaluate((element) => Math.round(element.scrollTop));
  await lanes.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  const left = await scrollTop();
  expect(left).toBeGreaterThan(50);

  // Track 1, the destination, is far above; double-click a lane at the bottom.
  await lane(page, "Track 14").dblclick({ position: { x: 600, y: 20 } });
  await expect(focusedTrack(page)).toHaveValue("track-14");
  await page.keyboard.press("n");
  await expect(focusedTrack(page)).toHaveValue("track-15");
  await page.keyboard.press("f");
  await expect(destination(page)).toHaveValue("track-1");
  expect(await scrollTop()).toBe(left);

  // Choosing a destination still brings its lane into view.
  await page.keyboard.press("2");
  await expect.poll(scrollTop).toBeLessThan(left);
});

test("double-clicking a lane keeps the destination and the selection to come back to", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  await showing(page, "Active track").click();
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText(`${count(melody.length)} selected`);
  await lane(page, "Bass").dblclick({ position: { x: 600, y: 20 } });
  await expect(focusedTrack(page)).toHaveValue("track-1");
  await page.keyboard.press("f");
  await expect(destination(page)).toHaveValue("track-2");
  await expect(selection(page)).toHaveText(`${count(melody.length)} selected`);

  // A destination chosen on purpose stays chosen, however soon ⤢ follows.
  await lane(page, "Bass").click({ position: { x: 600, y: 20 } });
  await focusButton(page, "Bass").click();
  await page.keyboard.press("f");
  await expect(destination(page)).toHaveValue("track-1");
});

test("entering focus says what is really heard", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  await page.getByRole("button", { name: "Mute Bass" }).click();
  await focusButton(page, "Bass").click();
  await expect(status(page)).toHaveText("Editing Bass alone. Hearing: All notes; Bass is muted");
  await page.keyboard.press("f");
  await page.getByRole("button", { name: "Mute Bass" }).click();
  await page.getByRole("button", { name: "Solo Melody" }).click();
  await focusButton(page, "Bass").click();
  await expect(status(page)).toHaveText(
    "Editing Bass alone. Hearing: All notes; Bass is silent while another track is soloed",
  );
  await page.keyboard.press("f");
  await page.keyboard.press("i");
  await focusButton(page, "Bass").click();
  await expect(status(page)).toHaveText(
    "Editing Bass alone. Hearing: nothing (Selected only, none selected)",
  );
});

test("hearing one track survives a focus visit, and its way back too", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  const listen = page.getByLabel("Listen to");
  await listen.selectOption("assigned");
  await page.keyboard.press("l");
  await expect(listen).toHaveValue("active");
  await focusButton(page, "Bass").click();
  await expect(status(page)).toHaveText("Editing Bass alone. Hearing: only Bass");
  await page.keyboard.press("f");
  // It was chosen before focusing, so it stays, and now means Melody: said aloud.
  await expect(listen).toHaveValue("active");
  await expect(status(page)).toHaveText(
    "Back to reconstruction; destination: Melody. Hearing only Melody",
  );
  await page.keyboard.press("l");
  await expect(listen).toHaveValue("assigned");
});

test("moving notes to a new track leaves the destination alone", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  await showing(page, "All tracks").click();
  const high = melody.filter((note) => note.pitch >= 86);
  await box(page, [90, 86]);
  await page.keyboard.press("t");
  await page.keyboard.press("n");
  await expect(lane(page, "Track 3")).toHaveAccessibleName(`Track 3, ${high.length} notes`);
  await expect(status(page)).toHaveText(`Created Track 3 with ${count(high.length)}`);
  await expect(destination(page)).toHaveValue("track-2");
  await page.keyboard.press("Control+z");
  await expect(destination(page)).toHaveValue("track-2");
  await expect(selection(page)).toHaveText(`${count(high.length)} selected`);
  // New from selection starts a part, so there it is the destination, and says so.
  await page.keyboard.press("Shift+N");
  await expect(destination(page)).toHaveValue("track-3");
  await expect(status(page)).toHaveText(
    `Created Track 3 with ${count(high.length)}; it is now the destination`,
  );
});

test("the Move to menu keeps its keys after a click on nothing in it", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  await showing(page, "All tracks").click();
  await box(page, [50, 34]);
  await page.keyboard.press("t");
  // Bass already holds the whole selection: the item is there but does nothing.
  const inert = page.getByRole("menuitem", { name: "Bass" });
  await expect(inert).toBeDisabled();
  const at = (await inert.boundingBox())!;
  await page.mouse.click(at.x + 20, at.y + at.height / 2);
  await expect(moveMenu(page)).toBeVisible();
  await page.keyboard.press("2");
  await expect(status(page)).toHaveText(`Moved ${count(bass.length)} to Melody`);
  await expect(destination(page)).toHaveValue("track-2");
});

test("undo waits until a drag is finished", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  await focusButton(page, "Bass").click();
  await page.keyboard.press("n");
  await expect(focusedTrack(page)).toHaveValue("track-3");
  await page.keyboard.press("e");
  const view = await geometry(page);
  const pitch = view.highest - 3;
  await page.mouse.move(view.x(view.start + 480), view.y(pitch));
  await page.mouse.down();
  await page.mouse.move(view.x(view.start + 960), view.y(pitch), { steps: 4 });
  await page.keyboard.press("Control+z");
  await expect(focusedTrack(page)).toHaveValue("track-3");
  await page.mouse.up();
  await expect(status(page)).toHaveText(/^Draw .* in Track 3$/);
  await expect(page.getByTestId("focused-count")).toHaveText("1 note");
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("focused-count")).toHaveText("0 notes");
});

test("undoing a track made in focus goes back to the track before it, selection and all", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  await focusButton(page, "Bass").click();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Control+a");
  const before = await viewport(page);
  await page.keyboard.press("n");
  await expect(focusedTrack(page)).toHaveValue("track-3");
  await page.keyboard.press("Control+z");
  await expect(focusedTrack(page)).toHaveValue("track-1");
  await expect(status(page)).toContainText("The focused track no longer exists. Editing Bass");
  await expect(status(page)).not.toContainText("deselected");
  await expect(selection(page)).toHaveText(`${count(bass.length)} selected`);
  expect(await viewport(page)).toEqual(before);
});

test("the rapid extraction box counts only the notes it will take", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  await showing(page, "All tracks").click();
  await page.keyboard.press("r");
  const free = between(77, 78).length;
  await box(page, [90, 77], { release: false });
  // Every melody note is under the box too, but already has an owner.
  await expect(page.getByTestId("marquee-count")).toHaveText(String(free));
  await page.keyboard.press("Escape");
  await page.mouse.up();
});

test("taking notes out of a selection leaves the arrow keys where they were", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  await showing(page, "Active track").click();
  await page.keyboard.press("e"); // shows the inspector, which names the note
  const facts = page.getByRole("group", { name: "Selected note properties" });
  for (let step = 0; step < 4; step += 1) await page.keyboard.press("=");
  // Measured with notes selected: the inspector takes room above the roll.
  await page.keyboard.press("Control+a");
  await expect(facts).toBeVisible();
  const view = await geometry(page);
  const visible = melody.filter(
    (note) => note.startTick > view.start && note.endTick < view.end - 480,
  );
  const later = visible[visible.length - 2];
  const at = [view.x((later.startTick + later.endTick) / 2), view.y(later.pitch)] as const;
  const selectAllThenAnchorLate = async () => {
    await page.keyboard.press("Control+a");
    await expect(facts).toBeVisible(); // the roll has moved down to where it was measured
    await page.keyboard.down("Control");
    await page.mouse.click(...at);
    await expect(selection(page)).toHaveText(`${count(melody.length - 1)} selected`);
    await page.waitForTimeout(600); // two clicks, not a double-click
    await page.mouse.click(...at);
    await page.keyboard.up("Control");
    await expect(selection(page)).toHaveText(`${count(melody.length)} selected`);
  };
  await selectAllThenAnchorLate();
  await page.keyboard.press("Control+ArrowRight");
  await expect(selection(page)).toHaveText("1 note selected");
  const next = await facts.textContent();
  await page.keyboard.press("Escape");
  await selectAllThenAnchorLate();
  // Below the melody, where this view shows nothing to remove.
  await box(page, [60, 55], { key: "Shift" });
  await page.keyboard.press("Control+ArrowRight");
  await expect(selection(page)).toHaveText("1 note selected");
  expect(await facts.textContent()).toBe(next);
});

/** A steady three-part piece: one note of each part every quarter second. */
function steadyMaterial(): Material {
  const notes = Array.from({ length: 160 }, (_, index) => index).flatMap((index) => {
    const at = { startTick: index * 240, endTick: index * 240 + 200 };
    const step = index % 7;
    return [
      { part: "Low", sourceTrack: 1, channel: 0, pitch: 40 + step, velocity: 90, ...at },
      { part: "Mid", sourceTrack: 2, channel: 1, pitch: 60 + step, velocity: 90, ...at },
      { part: "High", sourceTrack: 3, channel: 2, pitch: 80 + step, velocity: 90, ...at },
    ];
  });
  return {
    fileName: "steady.mid",
    ppq: 480,
    notes,
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
  };
}

test("changing what is shown or selected while playing restarts no note", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    const starts: { pitch: number; when: number; stop: number }[] = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when = 0) {
      const pitch = Math.round(69 + 12 * Math.log2(this.frequency.value / 440));
      const entry = { pitch, when, stop: Infinity };
      starts.push(entry);
      this.stop = (time = 0) => {
        entry.stop = time;
        OscillatorNode.prototype.stop.call(this, time);
      };
      return start.call(this, when);
    };
    Object.assign(window, { noteStarts: starts });
  });
  await openMaterial(page, testInfo, steadyMaterial());
  await newTrack(page, "Low", 1);
  await box(page, [50, 36]);
  await page.keyboard.press("x");
  await newTrack(page, "High", 2);
  await box(page, [88, 75]);
  await page.keyboard.press("x");

  const pause = page.getByRole("button", { name: "Pause" });
  // Selecting a single note sounds it, so this test only drags boxes.
  await page.keyboard.press("Space");
  await expect(pause).toBeVisible();
  await focusButton(page, "Low").click();
  await page.keyboard.press("2");
  await ghostButton(page, "Both").click();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("PageUp");
  await box(page, [88, 79]);
  await expect(selection(page)).not.toHaveText("0 notes selected");
  await box(page, [88, 84], { key: "Shift" });
  await page.keyboard.press("t");
  await page.keyboard.press("1");
  await expect(status(page)).toHaveText(/^Moved .* to Low$/);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("f");
  await expect(status(page)).toHaveText(/^Back to reconstruction/);
  await expect(page.getByTestId("position")).toHaveText(/^2\./, { timeout: 10_000 });
  await expect(pause).toBeVisible();

  // Upcoming notes that change track are replaced before they sound, for the new timbre.
  const starts = await page.evaluate(() =>
    (
      window as unknown as { noteStarts: { pitch: number; when: number; stop: number }[] }
    ).noteStarts.filter(({ when, stop }) => stop > when),
  );
  const origin = Math.min(...starts.map(({ when }) => when));
  // Each note was started once, on the beat the first start implies. A restart,
  // or a cut and re-entry, would add a second start or one between beats.
  const slots = starts.map(({ pitch, when }) => `${pitch}@${((when - origin) / 0.25).toFixed(2)}`);
  expect(slots.length).toBeGreaterThan(30);
  expect(new Set(slots).size).toBe(slots.length);
  expect(slots.filter((slot) => !slot.endsWith(".00"))).toEqual([]);
});

const motif = [60, 67, 64, 62, 69, 65];
const onsets = [0, 120, 300, 480, 600, 840];
function phrase(part: string, start: number, shift: number): MaterialNote[] {
  return motif.map((pitch, index) => ({
    part,
    sourceTrack: 1,
    channel: 0,
    pitch: pitch + shift,
    velocity: 90,
    startTick: start + onsets[index],
    endTick: start + onsets[index] + 90,
  }));
}

test("a pattern found in focus is searched without the ghosts and joins the focused track", async ({
  page,
}, testInfo) => {
  const accompaniment: MaterialNote[] = Array.from({ length: 32 }, (_, index) => ({
    part: "accompaniment",
    sourceTrack: 1,
    channel: 0,
    pitch: 72 + (index % 3),
    velocity: 80,
    startTick: index * 60,
    endTick: index * 60 + 50,
  }));
  await openMaterial(page, testInfo, {
    fileName: "motif.mid",
    ppq: 480,
    notes: [...phrase("seed", 0, 0), ...phrase("match", 18_000, 5), ...accompaniment],
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
  });
  await newTrack(page, "Lead", 1);
  await box(page, [71, 58], { ticks: [0, 1000] });
  await expect(selection(page)).toHaveText("6 notes selected");
  await page.keyboard.press("x");
  await newTrack(page, "Other", 2);
  await focusButton(page, "Lead").click();
  await ghostButton(page, "Both").click();
  await expect(roll(page)).toHaveAttribute("data-ghost-count", "38");
  // The box covers the accompaniment ghosts as well as the phrase.
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText("6 notes selected");
  const undoTitle = await undoButton(page).getAttribute("title");
  await page.getByRole("button", { name: "Find similar" }).click();
  const panel = page.getByRole("region", { name: "Pattern search" });
  await expect(panel.getByRole("status")).toContainText("1 ranked match");
  await panel
    .getByRole("list", { name: "Ranked pattern matches" })
    .getByRole("button")
    .first()
    .click();
  await expect(roll(page)).toHaveAttribute("data-preview-count", "6");
  await expect(undoButton(page)).toHaveAttribute("title", undoTitle!);

  // The preview follows its own notes across a change of track, and where a
  // match would go is always the track on screen.
  await page.keyboard.press("2");
  await expect(panel.getByRole("button", { name: "Extract match to Other" })).toBeEnabled();
  await page.keyboard.press("1");
  await panel.getByRole("button", { name: "Extract match to Lead" }).click();
  await expect(page.getByTestId("focused-count")).toHaveText("12 notes");
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("focused-count")).toHaveText("6 notes");
  await page.keyboard.press("Control+Shift+z");
  await page.keyboard.press("f");
  await expect(destination(page)).toHaveValue("track-2");
  const written = await exportParts(page, testInfo.outputPath("motif.mid"));
  expect(written[0].notes.map((note) => note.pitch)).toEqual([
    ...motif,
    ...motif.map((pitch) => pitch + 5),
  ]);
});
