import type { Page, TestInfo } from "@playwright/test";
import { auditionMaterial } from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import {
  box,
  exportParts,
  geometry,
  lane,
  leaveButton,
  newTrack,
  openMaterial,
  roll,
  selection,
  showing,
  status,
  undoButton,
  viewport,
} from "./reconstruction";

// W3.1, editing: notes of one pitch, plain arrow keys, and the two rulers. The bass
// plays C2 (36) and G2 (43) once in each of ten bars; here its first six bars are in
// the track Bass and the other four still in Unassigned.

const BAR = 1920;
const material = auditionMaterial();
const position = (page: Page) => page.getByTestId("position").locator("strong");
const mainRuler = (page: Page) => page.getByRole("img", { name: /^Bar ruler/ });
const rollRuler = (page: Page) => page.getByRole("img", { name: /^Piano roll ruler/ });
const loopButton = (page: Page) => page.getByRole("button", { name: "Loop", exact: true });

async function region(page: Page, name: "loop-band" | "roll-loop-band" = "loop-band") {
  const band = page.getByTestId(name);
  return [
    Number(await band.getAttribute("data-start-tick")),
    Number(await band.getAttribute("data-end-tick")),
  ];
}

async function openWithBass(page: Page, testInfo: TestInfo) {
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await box(page, [50, 34], { ticks: [1, 6 * BAR - 100] });
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 12 notes");
  await showing(page, "All tracks").click();
}

async function clickNote(page: Page, tick: number, pitch: number, key?: "Shift") {
  const view = await geometry(page);
  if (key) await page.keyboard.down(key);
  await page.mouse.click(view.x(tick), view.y(pitch));
  if (key) await page.keyboard.up(key);
}

async function clickKey(page: Page, pitch: number, ...held: ("Control" | "Shift")[]) {
  const view = await geometry(page);
  for (const key of held) await page.keyboard.down(key);
  await page.mouse.click(view.left - 20, view.y(pitch));
  for (const key of held) await page.keyboard.up(key);
}

/** Pitches of a track in the exported file, sorted by time. */
async function exportedPitches(page: Page, testInfo: TestInfo, track: string) {
  const tracks = await exportParts(page, testInfo.outputPath("parts.mid"));
  return tracks
    .find((candidate) => candidate.name === track)!
    .notes.toSorted((a, b) => a.startTick - b.startTick)
    .map((note) => note.pitch);
}

test("every occurrence of a pitch in its part is selected and moved as one edit", async ({
  page,
}, testInfo) => {
  await openWithBass(page, testInfo);
  await clickNote(page, 200, 36);
  await expect(selection(page)).toHaveText("1 note selected");
  // Close up, most of them are off screen; they count, and the message says so.
  for (let step = 0; step < 4; step += 1) await page.keyboard.press("=");
  const history = await undoButton(page).getAttribute("title");
  await page.keyboard.press("Control+Shift+A");
  await expect(selection(page)).toHaveText("6 notes selected");
  await expect(status(page)).toHaveText(
    /^Selected every C2 in Bass: 6 notes \(5 more\); \d outside the view$/,
  );
  expect(await undoButton(page).getAttribute("title")).toBe(history);

  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowDown");
  const lowered = Array.from({ length: 12 }, (_, index) => (index % 2 === 0 ? 25 : 43));
  expect(await exportedPitches(page, testInfo, "Bass")).toEqual(lowered);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  expect(await undoButton(page).getAttribute("title")).toBe(history);
  await expect(selection(page)).toHaveText("6 notes selected");
});

test("same pitch keeps to each note's own part, Unassigned included", async ({
  page,
}, testInfo) => {
  await openWithBass(page, testInfo);
  await clickNote(page, 7 * BAR + 200, 36);
  await page.keyboard.press("Control+Shift+A");
  await expect(selection(page)).toHaveText("4 notes selected");
  await expect(status(page)).toHaveText(/C2 in Unassigned/);
  // C2 of Bass with G2 of Unassigned: six and four, not ten and ten.
  await page.keyboard.press("Escape");
  await clickNote(page, 200, 36);
  await clickNote(page, 7 * BAR + 1100, 43, "Shift");
  await expect(selection(page)).toHaveText("2 notes selected");
  await page.getByLabel("Refine selection").selectOption("same-pitch");
  await expect(selection(page)).toHaveText("10 notes selected");
  await expect(status(page)).toHaveText(
    /^Selected every note of 2 pitches in Unassigned and Bass: 10 notes/,
  );

  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Shift+A");
  await expect(status(page)).toHaveText(/^Select a note first/);
  await expect(selection(page)).toHaveText("0 notes selected");
});

test("Ctrl+click on a piano key selects the pitch where the work is", async ({
  page,
}, testInfo) => {
  await openWithBass(page, testInfo);
  // With several parts on show and nothing selected: the destination only.
  await clickKey(page, 36, "Control");
  await expect(selection(page)).toHaveText("6 notes selected");
  await clickKey(page, 43, "Control", "Shift");
  await expect(selection(page)).toHaveText("12 notes selected");
  await clickKey(page, 40, "Control");
  await expect(status(page)).toHaveText("No E2 in Bass; the selection is unchanged");
  await expect(selection(page)).toHaveText("12 notes selected");

  // A focused track never lets its ghosts in.
  await page.getByRole("button", { name: "Focus Bass" }).click();
  await clickKey(page, 43, "Control");
  await expect(selection(page)).toHaveText("6 notes selected");
  await clickKey(page, 55, "Control");
  await expect(status(page)).toHaveText(/^No G3 in Bass/);
  await page.keyboard.press("ArrowUp");
  await expect(undoButton(page)).toHaveAttribute("title", /ranspose/);
  await page.keyboard.press("Control+z");

  await leaveButton(page).click();
  await showing(page, "Unassigned").click();
  await clickKey(page, 36, "Control");
  await expect(selection(page)).toHaveText("4 notes selected");
});

test("arrows edit notes only when the notes have the keyboard", async ({ page }, testInfo) => {
  await openWithBass(page, testInfo);
  const history = (await undoButton(page).getAttribute("title"))!;
  const untouched = () => expect(undoButton(page)).toHaveAttribute("title", history);
  // Nothing selected: nothing is picked, and so nothing can be edited by holding on.
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(selection(page)).toHaveText("0 notes selected");
  await untouched();

  await clickNote(page, 200, 36);
  await page.keyboard.press("Shift+c"); // a loop around it
  const handles = page.getByRole("slider", { name: /^Loop end/ });
  await expect(handles).toHaveCount(2);
  const arrows = ["ArrowUp", "ArrowDown", "Shift+ArrowUp", "ArrowLeft", "Shift+ArrowRight"];
  const press = async () => {
    for (const key of arrows) await page.keyboard.press(key);
  };
  for (const handle of await handles.all()) {
    await handle.focus();
    await press();
    await untouched();
  }
  await page.getByRole("separator").first().focus();
  await press();
  await untouched();
  await page.getByLabel("Playback speed").focus();
  await press();
  await untouched();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.getByRole("button", { name: "Loop menu" }).click();
  await press();
  await untouched();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Rename Bass" }).click();
  await press();
  await untouched();
  await page.keyboard.press("Escape");
  await expect(selection(page)).toHaveText("1 note selected");

  // With the notes in charge they edit, Alt or not, and Ctrl steps instead.
  await page.keyboard.press("Control+ArrowRight");
  await untouched();
  await page.keyboard.press("ArrowUp");
  await expect(undoButton(page)).not.toHaveAttribute("title", history);
  await page.keyboard.press("Alt+ArrowDown");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await untouched();
});

test("both rulers show one time axis, playhead and loop, through zoom and scroll", async ({
  page,
}, testInfo) => {
  await openWithBass(page, testInfo);
  const small = (await rollRuler(page).boundingBox())!;
  const notes = (await roll(page).boundingBox())!;
  expect(small.height).toBeLessThanOrEqual(24);
  expect(Math.abs(small.y + small.height - notes.y)).toBeLessThanOrEqual(1.5);

  // A click below the strip moves the playhead; a drag on the strip makes a loop.
  let view = await geometry(page);
  await page.mouse.click(view.x(3 * BAR + 480) + 0.5, small.y + 18);
  await expect(position(page)).toHaveText("4.2");
  await page.mouse.move(view.x(2 * BAR), small.y + 4);
  await page.mouse.down();
  await page.mouse.move(view.x(4 * BAR), small.y + 4, { steps: 5 });
  await page.mouse.up();
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");

  const aligned = async () => {
    view = await geometry(page);
    const main = (await mainRuler(page).boundingBox())!;
    const compact = (await rollRuler(page).boundingBox())!;
    expect(Math.abs(main.x - compact.x)).toBeLessThan(0.5);
    expect(Math.abs(main.width - compact.width)).toBeLessThan(0.5);
    expect(Math.abs(compact.x - view.left)).toBeLessThan(0.5);
    expect(await region(page, "roll-loop-band")).toEqual(await region(page));
    for (const name of ["loop-band", "roll-loop-band"]) {
      const band = (await page.getByTestId(name).boundingBox())!;
      expect(Math.abs(band.x - view.x(2 * BAR))).toBeLessThan(1.5);
      expect(Math.abs(band.x + band.width - view.x(4 * BAR))).toBeLessThan(1.5);
    }
  };
  await aligned();
  await page.keyboard.press("=");
  await aligned();
  // Over the small ruler the wheel pans and zooms time as over the notes.
  const before = await viewport(page);
  await page.mouse.move(view.x(3 * BAR), small.y + 18);
  await page.keyboard.down("Shift");
  await page.mouse.wheel(0, 120);
  await page.keyboard.up("Shift");
  await expect.poll(async () => (await viewport(page)).start).not.toBe(before.start);
  await aligned();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await aligned();

  // With a track focused there is one ruler, right above its notes.
  await page.getByRole("button", { name: "Focus Bass" }).click();
  await expect(page.getByRole("img", { name: /Bar ruler|Piano roll ruler/ })).toHaveCount(1);
  await expect(page.getByTestId("loop-band").or(page.getByTestId("roll-loop-band"))).toHaveCount(1);
});

for (const zoom of [0, 3, 7]) {
  test(`clicks on and beside both loop boundaries always seek (zoom ${zoom})`, async ({
    page,
  }, testInfo) => {
    await openMaterial(page, testInfo, material);
    const loop = [2 * BAR, 2 * BAR + 960] as const;
    let view = await geometry(page);
    const top = (await mainRuler(page).boundingBox())!.y;
    await page.mouse.move(view.x(loop[0]), top + 6);
    await page.mouse.down();
    await page.mouse.move(view.x(loop[1]), top + 6, { steps: 4 });
    await page.mouse.up();
    expect(await region(page)).toEqual(loop);
    for (let step = 0; step < zoom; step += 1) await page.keyboard.press("=");
    await page.getByRole("button", { name: "Loop menu" }).click();
    await page.getByRole("menuitem", { name: "Show the loop" }).click();
    await expect(page.getByRole("menu")).toHaveCount(0); // so the view has settled too
    view = await geometry(page);
    const playhead = async () => (await page.locator(".extraction-playhead").boundingBox())!.x;
    const rulers = [
      { y: top + 6, name: "loop strip" },
      { y: top + 25, name: "bar numbers" },
      { y: (await rollRuler(page).boundingBox())!.y + 17, name: "roll ruler" },
    ];
    for (const { y, name } of rulers) {
      for (const boundary of loop) {
        for (const offset of [-14, -6, -3, 0, 3, 6, 14]) {
          const x = view.x(boundary) + offset;
          if (x < view.left || x > view.right) continue;
          if ((await loopButton(page).getAttribute("aria-pressed")) === "false") {
            await page.keyboard.press("c");
          }
          // Elsewhere first, inside the loop, so that doing nothing would show.
          const elsewhere = view.x((loop[0] + loop[1]) / 2);
          await page.mouse.click(elsewhere, top + 25);
          await expect.poll(async () => Math.abs((await playhead()) - elsewhere)).toBeLessThan(2);
          // With the slip of a real hand between press and release.
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + 3, y + 1);
          await page.mouse.up();
          const what = `${name}, ${offset} px from ${boundary}`;
          expect(await region(page), what).toEqual(loop);
          // Within the slip, or on the boundary when that is within its 4 px.
          expect(Math.abs((await playhead()) - x), what).toBeLessThanOrEqual(8);
          const isInside = boundary === loop[0] ? offset >= 0 : offset <= -14;
          const isOutside = boundary === loop[0] ? offset <= -14 : offset >= 0;
          if (isInside || isOutside) {
            await expect(loopButton(page), what).toHaveAttribute(
              "aria-pressed",
              isInside ? "true" : "false",
            );
          }
        }
      }
    }
    await expect(undoButton(page)).toBeDisabled();
  });
}
