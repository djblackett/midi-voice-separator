import type { Page } from "@playwright/test";
import {
  noteFacts,
  transcriptionMaterial,
  type Material,
} from "../src/features/extraction/extractionTestMaterial";
import { chooseFile, expect, test } from "./fixtures";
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

// W2.5: one track, alone, in the large piano roll. The view may change what is
// shown and where edits land; it may never change notes, owners, history, mute
// or the reconstruction view it was opened from.

const material = transcriptionMaterial();
const total = material.notes.length;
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

test("focusing a track many times leaves the reconstruction view exactly as it was", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  for (let step = 0; step < 3; step += 1) await page.keyboard.press("=");
  await page.keyboard.press("PageDown");
  await page.getByRole("button", { name: "Zoom in on pitch" }).click();
  await page.keyboard.press("Control+a");
  const home = await viewport(page);
  const selected = (await selection(page).textContent())!;
  const undoTitle = (await undoButton(page).getAttribute("title"))!;
  const rollBox = (await roll(page).boundingBox())!;

  // Three ways in, three ways out.
  const ways: [() => Promise<void>, () => Promise<void>][] = [
    [
      () => page.getByRole("button", { name: "Focus Bass" }).click(),
      () => leaveButton(page).click(),
    ],
    [
      () => lane(page, "Bass").dblclick({ position: { x: 600, y: 20 } }),
      () => page.keyboard.press("f"),
    ],
    [
      async () => {
        await page.keyboard.press("f"); // the destination, Melody
        await page.keyboard.press("1"); // then switch
      },
      () => page.keyboard.press("Escape"),
    ],
  ];
  for (const [enter, leave] of [...ways, ...ways]) {
    await enter();
    await expect(focusedTrack(page)).toHaveValue("track-1");
    await expect(page.getByTestId("focused-count")).toHaveText(count(bass.length));
    // The lanes give their room to the roll, and nothing can be clicked in them.
    await expect(page.getByRole("button", { name: "Focus Bass" })).toBeHidden();
    expect((await roll(page).boundingBox())!.height).toBeGreaterThan(rollBox.height + 100);
    // Look around in focus; none of it may leak back.
    await page.keyboard.press("PageDown");
    await page.keyboard.press("-");
    await leave();
    await expect(destination(page)).toHaveValue("track-2");
    expect(await viewport(page)).toEqual(home);
    await expect(selection(page)).toHaveText(selected);
    expect((await roll(page).boundingBox())!).toEqual(rollBox);
  }
  await expect(undoButton(page)).toHaveAttribute("title", undoTitle);
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  await expect(lane(page, "Melody")).toHaveAccessibleName(`Melody, ${melody.length} notes`);
});

test("a focused bass is narrowed, corrected and drawn into, and the edits stay", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  await page.getByRole("button", { name: "Focus Bass" }).click();
  await expect(status(page)).toHaveText("Editing Bass alone. Hearing: All notes");
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText(`${count(bass.length)} selected`);
  const dropped = bass.filter((note) => note.pitch <= 42);
  await box(page, [42, 34], { key: "Alt" });
  const corrected = bass.length - dropped.length;
  await expect(selection(page)).toHaveText(`${count(corrected)} selected`);
  await page.keyboard.press("Alt+ArrowDown");
  await expect(status(page)).toHaveText(`Transpose ${count(corrected)} down 1 semitone`);

  // Draw above the line. It joins the focused track, not the Melody destination.
  await page.keyboard.press("e");
  const view = await geometry(page);
  const pitch = view.highest - 1;
  await page.mouse.move(view.x(960), view.y(pitch));
  await page.mouse.down();
  await page.mouse.move(view.x(1920), view.y(pitch), { steps: 5 });
  await page.mouse.up();
  await expect(status(page)).toHaveText(/^Draw .* in Bass$/);
  await expect(page.getByTestId("focused-count")).toHaveText(count(bass.length + 1));

  await page.keyboard.press("f");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length + 1} notes`);
  await expect(lane(page, "Melody")).toHaveAccessibleName(`Melody, ${melody.length} notes`);
  // The edit tool stayed behind: a plain drag here selects, it does not draw.
  await expect(page.getByRole("button", { name: "Edit notes", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const written = await exportParts(page, testInfo.outputPath("refined.mid"));
  const expected = noteFacts(
    bass.map((note) => (note.pitch > 42 ? { ...note, pitch: note.pitch - 1 } : note)),
  );
  const actual = noteFacts(written[0].notes);
  expect(actual).toHaveLength(expected.length + 1);
  expect(expected.filter((fact) => !actual.includes(fact))).toEqual([]);
  expect(noteFacts(written[1].notes)).toEqual(noteFacts(melody));

  // Undo works across the change of view, one gesture at a time.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  const restored = await exportParts(page, testInfo.outputPath("restored.mid"));
  expect(noteFacts(restored[0].notes)).toEqual(noteFacts(bass));
});

test("a wrongly assigned run leaves the focused track for another track or Unassigned", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  await page.keyboard.press("f");
  await expect(focusedTrack(page)).toHaveValue("track-2");
  const run = melody.filter((note) => note.pitch >= 86);
  await box(page, [90, 86]);
  await expect(selection(page)).toHaveText(`${count(run.length)} selected`);
  // The extract key has no separate destination here, so it asks.
  await page.keyboard.press("x");
  await expect(moveMenu(page)).toBeVisible();
  await page.keyboard.press("1");
  await expect(status(page)).toHaveText(`Moved ${count(run.length)} to Bass`);
  await expect(focusedTrack(page)).toHaveValue("track-2");
  await expect(page.getByTestId("focused-count")).toHaveText(count(melody.length - run.length));
  await page.keyboard.press("Control+z");
  await expect(selection(page)).toHaveText(`${count(run.length)} selected`);
  await page.keyboard.press("u");
  await page.keyboard.press("f");
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(
    `Unassigned, ${total - bass.length - melody.length + run.length} notes`,
  );
  // Reconstruction simply continues with them.
  await showing(page, "With context").click();
  await box(page, [90, 86]);
  await expect(selection(page)).toHaveText(`${count(run.length)} selected`);
});

test("notes moved away in focus do not come back selected", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  await showing(page, "All tracks").click();
  await box(page, [50, 34]);
  await page.getByRole("button", { name: "Focus Bass" }).click();
  await expect(selection(page)).toHaveText(`${count(bass.length)} selected`);
  const upper = bass.filter((note) => note.pitch >= 45);
  await box(page, [50, 45]);
  await page.keyboard.press("t");
  await page.keyboard.press("2");
  await page.keyboard.press("f");
  await expect(selection(page)).toHaveText(`${count(bass.length - upper.length)} selected`);
});

/** Records the pitch of every oscillator the engine starts. */
async function recordPitches(page: Page) {
  await page.addInitScript(() => {
    const pitches: number[] = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when = 0) {
      pitches.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440)));
      return start.call(this, when);
    };
    Object.assign(window, { startedPitches: pitches });
  });
  return async () => {
    const pitches = await page.evaluate(() =>
      (window as unknown as { startedPitches: number[] }).startedPitches.splice(0),
    );
    return [...new Set(pitches)].sort((a, b) => a - b);
  };
}

test("what is heard follows one control, and a muted track can still be auditioned", async ({
  page,
}, testInfo) => {
  const started = await recordPitches(page);
  await openWithParts(page, testInfo);
  const listen = page.getByLabel("Listen to");
  await page.getByRole("button", { name: "Mute Bass" }).click();
  await page.getByRole("button", { name: "Focus Bass" }).click();
  // Entering changed neither the mute nor the source.
  await expect(listen).toHaveValue("all");
  const mute = page.getByRole("button", { name: "Mute Bass" });
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  const play = async () => {
    await page.getByRole("button", { name: "Stop" }).click();
    await started();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(page.getByTestId("position")).toHaveText(/^(?!1\.1\.)/);
    await page.keyboard.press("Space");
    return started();
  };
  // The full mix without the muted bass, although the bass is on screen.
  const mix = await play();
  expect(Math.min(...mix)).toBeGreaterThan(50);
  expect(Math.max(...mix)).toBeGreaterThanOrEqual(79);

  // Selected notes play in spite of the mute, and stay editable.
  await page.keyboard.press("Control+a");
  await page.keyboard.press("i");
  expect(Math.max(...(await play()))).toBeLessThanOrEqual(50);
  await page.keyboard.press("Alt+ArrowUp");
  await expect(status(page)).toHaveText(/^Transpose/);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("i");

  // Alone, on one control the transport also shows; then with other tracks.
  await page.keyboard.press("l");
  await expect(listen).toHaveValue("active");
  await expect(listen.locator("option:checked")).toHaveText("Focused track: Bass");
  expect(Math.max(...(await play()))).toBeLessThanOrEqual(50);
  await listen.selectOption("assigned");
  await expect(page.getByRole("button", { name: "Hear only this" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const tracks = await play();
  expect(Math.min(...tracks)).toBeGreaterThanOrEqual(79);

  // Ghost notes are a picture: showing every other note changes no sound.
  await ghostButton(page, "Both").click();
  await expect(listen).toHaveValue("assigned");
  expect(Math.min(...(await play()))).toBeGreaterThanOrEqual(79);

  // A choice made for the focused track does not turn into "only Melody".
  await page.keyboard.press("l");
  await page.keyboard.press("f");
  await expect(listen).toHaveValue("assigned");
  await expect(status(page)).toHaveText(
    "Back to reconstruction; destination: Melody. Hearing: Assigned tracks only",
  );
  await expect(mute).toHaveAttribute("aria-pressed", "true");
});

/** Two parts in exact unison, note for note, plus a line twenty semitones below. */
function unisonMaterial(): Material {
  const notes = Array.from({ length: 64 }, (_, index) => index).flatMap((index) => {
    const at = { startTick: index * 240, endTick: index * 240 + 200 };
    const pitch = 60 + (index % 12);
    return [
      { part: "A", sourceTrack: 1, channel: 0, pitch, velocity: 100, ...at },
      { part: "B", sourceTrack: 2, channel: 1, pitch, velocity: 40, ...at },
      { part: "C", sourceTrack: 3, channel: 2, pitch: pitch - 20, velocity: 70, ...at },
    ];
  });
  return {
    fileName: "unison.mid",
    ppq: 480,
    notes,
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
  };
}

test("ghost notes in exact unison are seen but never touched", async ({ page }, testInfo) => {
  const unison = unisonMaterial();
  await openMaterial(page, testInfo, unison);
  // A click takes one note of each unison pair.
  await newTrack(page, "Upper", 1);
  await page.keyboard.press("r");
  const wide = await geometry(page);
  for (let index = 0; index < 64; index += 1) {
    await page.mouse.click(wide.x(index * 240 + 100), wide.y(60 + (index % 12)));
  }
  await page.keyboard.press("r");
  await expect(lane(page, "Upper")).toHaveAccessibleName("Upper, 64 notes");
  await page.getByRole("button", { name: "Focus Upper" }).click();
  await ghostButton(page, "Both").click();
  await expect(roll(page)).toHaveAttribute("data-ghost-count", "128");

  // Clicks, boxes and Select all reach the editable note of each pair only.
  const view = await geometry(page);
  await page.mouse.click(view.x(5 * 240 + 100), view.y(65));
  await expect(selection(page)).toHaveText("1 note selected");
  await box(page, [72, 58], { key: "Control" });
  await expect(selection(page)).toHaveText("64 notes selected");
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText("64 notes selected");
  await box(page, [72, 58]);
  await expect(selection(page)).toHaveText("64 notes selected");
  await page.keyboard.press("Control+i");
  await expect(status(page)).toHaveText(/No note matches/);

  // A press on a ghost is a press on empty space: it clears, or it draws.
  await page.getByRole("button", { name: "Zoom out on pitch" }).click();
  await page.getByRole("button", { name: "Zoom out on pitch" }).click();
  const tall = await geometry(page);
  expect(tall.lowest).toBeLessThanOrEqual(45);
  await page.mouse.click(tall.x(5 * 240 + 100), tall.y(45));
  await expect(selection(page)).toHaveText("0 notes selected");
  await expect(status(page)).toHaveText("That note is in Unassigned: context only");
  await page.keyboard.press("e");
  await page.mouse.move(tall.x(5 * 240 + 20), tall.y(45));
  await page.mouse.down();
  await page.mouse.move(tall.x(5 * 240 + 180), tall.y(45), { steps: 4 });
  await page.mouse.up();
  await expect(status(page)).toHaveText(/^Draw A2 in Upper$/);
  await page.keyboard.press("Control+z");

  // Editing one of a pair leaves its twin alone.
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("g");
  await expect(roll(page)).toHaveAttribute("data-ghost-count", "0");
  await page.keyboard.press("g");
  await expect(roll(page)).toHaveAttribute("data-ghost-count", "128");
  await page.keyboard.press("f");
  const written = await exportParts(page, testInfo.outputPath("unison.mid"));
  const pitches = (notes: readonly { pitch: number }[]) =>
    notes.map((note) => note.pitch).sort((a, b) => a - b);
  const upper = unison.notes.filter((note) => note.part === "A");
  expect(written.flatMap((track) => track.notes)).toHaveLength(192);
  expect(pitches(written[0].notes)).toEqual(pitches(upper).map((pitch) => pitch + 1));
  expect(pitches(written[1].notes.filter((note) => note.pitch >= 60))).toEqual(pitches(upper));
});

test("edits made in focus survive saving, reopening and lost work", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  await page.getByRole("button", { name: "Focus Bass" }).click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Alt+Shift+ArrowUp");
  const raised = noteFacts(bass.map((note) => ({ ...note, pitch: note.pitch + 12 })));

  const download = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const saved = testInfo.outputPath("focused.cvsproj");
  await (await download).saveAs(saved);
  // More work in focus after the save, held only by the autosave.
  const before = Date.now();
  await page.keyboard.press("Delete");
  await expect(page.getByTestId("focused-count")).toHaveText("0 notes");
  await expect
    .poll(
      async () =>
        Number((await page.getByTestId("autosave-status").getAttribute("data-saved-at")) ?? "0"),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(before);

  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto("/");
  await page
    .getByRole("region", { name: "Recoverable work" })
    .getByRole("button", { name: "Restore" })
    .click();
  // A reopened session starts in the ordinary reconstruction view.
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 0 notes");
  await expect(destination(page)).toHaveValue("track-2");

  await chooseFile(page, () => page.getByRole("button", { name: "Open session" }).click(), saved);
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${bass.length} notes`);
  const written = await exportParts(page, testInfo.outputPath("reopened.mid"));
  expect(noteFacts(written[0].notes)).toEqual(raised);
  expect(noteFacts(written[1].notes)).toEqual(noteFacts(melody));
});

test("undoing the focused track's creation leaves focus; an editor visit keeps it", async ({
  page,
}, testInfo) => {
  await openWithParts(page, testInfo);
  const home = await viewport(page);
  await page.getByRole("button", { name: "Focus Bass" }).click();
  // A new empty track made in focus is focused, ready to draw into.
  await page.keyboard.press("n");
  await expect(focusedTrack(page)).toHaveValue("track-3");
  await expect(page.getByText("Track 3 has no notes.")).toBeVisible();
  await page.keyboard.press("f");
  await page.keyboard.press("3");
  await page.keyboard.press("f");
  await expect(focusedTrack(page)).toHaveValue("track-3");
  // Entered from the reconstruction view, so that is where its loss leads.
  await page.keyboard.press("Control+z");
  await expect(destination(page)).toHaveValue("");
  await expect(status(page)).toContainText("The focused track no longer exists");
  expect(await viewport(page)).toEqual(home);

  await page.keyboard.press("2");
  await page.getByRole("button", { name: "Focus Bass" }).click();
  await page.keyboard.press("=");
  await page.keyboard.press("PageDown");
  const inFocus = await viewport(page);
  await page.getByRole("button", { name: "Separation editor" }).click();
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(focusedTrack(page)).toHaveValue("track-1");
  expect(await viewport(page)).toEqual(inFocus);
  await leaveButton(page).click();
  expect(await viewport(page)).toEqual(home);
});

test("clicking the focus controls leaves Space to the transport", async ({ page }, testInfo) => {
  await openWithParts(page, testInfo);
  const pause = page.getByRole("button", { name: "Pause" });
  await page.getByRole("button", { name: "Focus Bass" }).click();
  for (const control of [
    ghostButton(page, "Both"),
    page.getByRole("button", { name: "Hear only this" }),
    page.getByRole("button", { name: "Solo Bass" }),
  ]) {
    await control.click();
    const pressed = (await control.getAttribute("aria-pressed"))!;
    await page.keyboard.press("Space");
    await expect(pause).toBeVisible();
    await expect(control).toHaveAttribute("aria-pressed", pressed);
    await page.keyboard.press("Space");
    await expect(pause).toBeHidden();
  }
  await leaveButton(page).click();
  await page.keyboard.press("Space");
  await expect(pause).toBeVisible();
  await expect(focusedTrack(page)).toHaveCount(0);
});

for (const size of [
  { width: 1280, height: 720, scale: 1 },
  { width: 1440, height: 900, scale: 1 },
  { width: 1920, height: 1080, scale: 2 },
]) {
  test(`the focused editor fits ${size.width}x${size.height} at scale ${size.scale}`, async ({
    browser,
    baseURL,
  }, testInfo) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: size.scale,
    });
    const page = await context.newPage();
    await openWithParts(page, testInfo);
    for (let step = 0; step < 3; step += 1) await page.keyboard.press("=");
    const shot = (name: string) =>
      page.screenshot({ path: `target/w2-5-${name}-${size.width}.png` });
    await box(page, [78, 55]);
    await box(page, [66, 60], { key: "Alt", release: false });
    await expect(page.getByTestId("marquee-count")).toBeVisible();
    await shot("subtract");
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await page.keyboard.press("t");
    await shot("move-menu");
    await page.keyboard.press("Escape");
    const before = (await roll(page).boundingBox())!;
    await page.getByRole("button", { name: "Focus Melody" }).click();
    await ghostButton(page, "Both").click();
    await page.keyboard.press("e");
    await box(page, [84, 79], { key: "Control" });
    await shot("focus");
    const after = (await roll(page).boundingBox())!;
    expect(after.height).toBeGreaterThan(before.height);
    // Every control of the two strips is inside the window and above the roll.
    for (const control of await page
      .locator(".reconstruction-controls :is(button, select)")
      .all()) {
      const bounds = (await control.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(size.width);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(after.y + 1);
    }
    await context.close();
  });
}
