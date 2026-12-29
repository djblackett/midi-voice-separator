import type { Page } from "@playwright/test";
import {
  structureMaterial,
  type MaterialNote,
} from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import {
  box,
  count,
  geometry,
  lane,
  newTrack,
  openMaterial,
  roll,
  selection,
  status,
  undoButton,
} from "./reconstruction";

// Choosing notes by music in the reconstruction workspace, with real gestures.

const BAR = 1920;
const material = structureMaterial();
const inBar = (bar: number, part?: string) =>
  material.notes.filter(
    (note) =>
      Math.floor(note.startTick / BAR) === bar - 1 && (part === undefined || note.part === part),
  );
const selected = (page: Page, notes: number) =>
  expect(selection(page)).toHaveText(`${count(notes)} selected`);
const tool = (page: Page, name: string) =>
  page.getByRole("group", { name: "Selection tool", exact: true }).getByRole("button", { name });
const combine = (page: Page, name: string) =>
  page.getByRole("group", { name: "Combine selections" }).getByRole("button", { name });
const menu = (page: Page) => page.getByRole("menu", { name: "Select notes" });

async function at(page: Page, note: MaterialNote) {
  const view = await geometry(page);
  return {
    x: view.x(note.startTick + Math.min(30, (note.endTick - note.startTick) / 2)),
    y: view.y(note.pitch),
  };
}

async function clickNote(page: Page, note: MaterialNote, options = {}) {
  const { x, y } = await at(page, note);
  await page.mouse.click(x, y, options);
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1500, height: 950 });
  await openMaterial(page, testInfo, material);
});

test("the lasso takes what it encloses, and adds or removes with a modifier", async ({ page }) => {
  await tool(page, "Lasso").click();
  const view = await geometry(page);
  const loop = async (low: number, high: number, from: number, to: number) => {
    const corners = [
      [view.x(from), view.y(high)],
      [view.x(to), view.y(high)],
      [view.x(to), view.y(low)],
      [view.x(from), view.y(low)],
    ];
    await page.mouse.move(corners[0][0], corners[0][1]);
    await page.mouse.down();
    for (const [x, y] of corners.slice(1)) await page.mouse.move(x, y, { steps: 6 });
    await page.mouse.up();
  };
  await loop(71, 81, 3, BAR - 60);
  await selected(page, inBar(1, "Motif").length);
  await page.keyboard.down("Control");
  await loop(50, 60.4, 2.8 * 480, BAR - 5);
  await page.keyboard.up("Control");
  await selected(page, 9);
  await page.keyboard.down("Alt");
  await loop(71, 77, 3, 500);
  await page.keyboard.up("Alt");
  await selected(page, 6);
  await expect(undoButton(page)).toBeDisabled();
});

test("the brush sweeps over notes and grows with a key", async ({ page }) => {
  await tool(page, "Brush").click();
  const size = page.getByLabel("Brush size");
  const before = Number(await size.inputValue());
  await page.keyboard.press("}");
  expect(Number(await size.inputValue())).toBeGreaterThan(before);
  for (let i = 0; i < 12; i += 1) await page.keyboard.press("{");
  const [first] = inBar(1, "Motif");
  const start = await at(page, first);
  const view = await geometry(page);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(view.x(BAR), start.y, { steps: 8 });
  await expect(page.getByTestId("marquee-count")).toBeVisible();
  await page.mouse.up();
  // One thin horizontal sweep: only the motif's first pitch.
  await expect(selection(page)).not.toHaveText("0 notes selected");
  await expect(status(page)).not.toContainText("Moved");
});

test("the wand shows what it would take, and its settings change the result", async ({ page }) => {
  await tool(page, "Connected notes").click();
  const [first] = inBar(1, "Motif");
  const point = await at(page, first);
  await page.mouse.move(point.x, point.y);
  await expect(page.getByTestId("marquee-count")).toBeVisible();
  await selected(page, 0);
  await page.mouse.click(point.x, point.y);
  await selected(page, inBar(1, "Motif").length);
  await expect(page.getByTestId("live-object")).toHaveText("Connected notes: 6");
  // With steps of one semitone nothing is within reach; the first note always stays.
  await page.getByLabel("Largest pitch step").fill("1");
  await selected(page, 1);
  await page.getByLabel("Largest pitch step").fill("5");
  await selected(page, 6);
  await expect(undoButton(page)).toBeDisabled();
});

test("Escape cancels a drag, then the selection, then the tool", async ({ page }) => {
  await tool(page, "Lasso").click();
  const view = await geometry(page);
  await page.mouse.move(view.x(0), view.y(81));
  await page.mouse.down();
  await page.mouse.move(view.x(1500), view.y(60), { steps: 5 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await selected(page, 0);
  await box(page, [80, 71], { key: "Control" });
  await expect(selection(page)).not.toHaveText("0 notes selected");
  await page.keyboard.press("Escape");
  await selected(page, 0);
  await page.keyboard.press("Escape");
  await expect(tool(page, "Box")).toHaveAttribute("aria-pressed", "true");
});

test("a right click offers what the note belongs to, and previews it", async ({ page }) => {
  const [rolled] = inBar(1, "Rolled");
  await clickNote(page, rolled, { button: "right" });
  await expect(menu(page)).toBeVisible();
  await selected(page, 0);
  const release = menu(page).getByRole("menuitem", { name: /^Ending together, 5 notes/ });
  // Bass and motif end there too: together is not the same as belonging together.
  await release.hover();
  await selected(page, 0);
  await release.click();
  await selected(page, 5);
  await expect(status(page)).toContainText("ending together");
  await expect(menu(page)).toBeHidden();
});

test("the Select menu works from the keyboard alone", async ({ page }) => {
  const [first] = inBar(5, "Ostinato");
  await page.keyboard.press("PageDown");
  await clickNote(page, first);
  await selected(page, 1);
  await page.keyboard.press("z");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("g");
  await selected(page, inBar(5).length);
  await page.keyboard.press("z");
  await page.keyboard.press("Escape");
  await selected(page, inBar(5).length);
  await page.keyboard.press("z");
  await page.keyboard.press("l");
  await expect(tool(page, "Lasso")).toHaveAttribute("aria-pressed", "true");
});

test("growing a selection never loses a note, and stepping back restores it", async ({ page }) => {
  const [first] = inBar(1, "Rolled");
  await clickNote(page, first);
  const sizes = [1];
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press("Shift+E");
    const text = await selection(page).innerText();
    const size = Number(text.replace(/\D/g, ""));
    if (size === sizes[sizes.length - 1]) break;
    expect(size).toBeGreaterThan(sizes[sizes.length - 1]);
    sizes.push(size);
  }
  expect(sizes[sizes.length - 1]).toBe(material.notes.length);
  await expect(status(page)).toHaveText("Everything shown is selected");
  for (const size of sizes.slice(0, -1).reverse()) {
    await page.keyboard.press("Shift+Z");
    await selected(page, size);
  }
  await expect(page.getByRole("button", { name: "Back to the smaller selection" })).toBeDisabled();
});

test("region, lowest line, no short notes, one more note, then extract", async ({ page }) => {
  await newTrack(page, "Bass", 1);
  await page.keyboard.press("Escape");
  await box(page, [90, 31]);
  await page.keyboard.press("z");
  await page.keyboard.press("d");
  const strip = page.getByRole("group", { name: "Keep the lowest sounding line" });
  await strip.getByLabel("Outermost for").selectOption("0.5");
  await strip.getByRole("button", { name: /^Keep/ }).click();
  const view = await geometry(page);
  const basses = material.notes.filter(
    ({ part, pitch, startTick }) => part === "Bass" && pitch < 45 && startTick < view.end,
  ).length;
  const stray = material.notes.filter(({ pitch, startTick }) => pitch === 31 && startTick < view.end).length; // prettier-ignore
  await selected(page, basses + stray);
  if (stray > 0) {
    await page.keyboard.press(".");
    await selected(page, basses);
  }
  const [missed] = inBar(1, "Rolled");
  await combine(page, "Add to selection").click();
  await clickNote(page, missed);
  await selected(page, basses + 1);
  await page.keyboard.press("x");
  await expect(lane(page, "Bass")).toHaveAccessibleName(`Bass, ${basses + 1} notes`);
  await undoButton(page).click();
  await expect(lane(page, "Bass")).toHaveAccessibleName("Bass, 0 notes");
  await selected(page, basses + 1);
});

test("keeping common notes intersects, and never empties a selection", async ({ page }) => {
  await box(page, [80, 71], { ticks: [0, BAR] });
  const both = inBar(1, "Motif").length;
  await selected(page, both);
  await combine(page, "Keep common notes").click();
  await box(page, [85, 71], { ticks: [2 * BAR, 3 * BAR], key: "Shift" });
  await selected(page, both + inBar(3, "Motif").length);
  await expect(combine(page, "Keep common notes")).toHaveAttribute("aria-pressed", "true");
  await box(page, [75, 71], { ticks: [0, BAR] });
  await selected(page, inBar(1, "Motif").filter(({ pitch }) => pitch < 76).length);
  await box(page, [62, 50], { ticks: [0, BAR] });
  await expect(status(page)).toContainText("the selection is unchanged");
});

test("the same notes in other bars, then notes by rule", async ({ page }) => {
  const [first] = inBar(5, "Ostinato");
  await page.keyboard.press("PageDown");
  const point = await at(page, first);
  await page.mouse.click(point.x, point.y);
  await page.keyboard.press("z");
  await page.keyboard.press("e");
  await expect(status(page)).toContainText("at the same place in other bars");
  // Eight bars of ostinato, and the doubled bass of bar 16, which has that very pitch.
  await selected(page, 9);
  await page.keyboard.press("Escape");

  await page.keyboard.press("z");
  await page.keyboard.press("q");
  const strip = page.getByRole("group", { name: "Find notes by rule" });
  await expect(strip.getByTestId("rule-count")).toHaveText("Set a condition");
  await strip.getByLabel("Longest length").fill("0.1");
  await expect(strip.getByTestId("rule-count")).toHaveText("4 found");
  await selected(page, 0);
  await strip.getByRole("button", { name: "New selection" }).click();
  await selected(page, 4);
  await strip.getByRole("button", { name: "Clear" }).click();
  await strip.getByLabel("In an arpeggio").check();
  await expect(strip.getByTestId("rule-count")).not.toHaveText("0 found");
});

test("rapid extraction takes a line in one undoable stroke", async ({ page }) => {
  await newTrack(page, "Lead", 1);
  await page.keyboard.press("r");
  await tool(page, "Follow line").click();
  await clickNote(page, inBar(1, "Motif")[0]);
  await expect(lane(page, "Lead")).toHaveAccessibleName("Lead, 6 notes");
  await selected(page, 0);
  await undoButton(page).click();
  await expect(lane(page, "Lead")).toHaveAccessibleName("Lead, 0 notes");
});

test("in a focused track the tools reach only its notes", async ({ page }) => {
  await newTrack(page, "Motif", 1);
  await page.keyboard.press("Escape");
  await box(page, [80, 71], { ticks: [0, BAR] });
  await page.keyboard.press("x");
  await expect(lane(page, "Motif")).toHaveAccessibleName("Motif, 6 notes");
  await page.keyboard.press("f");
  await expect(page.getByTestId("focused-count")).toHaveText("6 notes");
  await clickNote(page, inBar(1, "Motif")[0]);
  await page.keyboard.press("z");
  await page.keyboard.press("g");
  // The bar holds more, but the rest of it is context.
  await selected(page, 6);
});

test("tools and settings change neither the view nor playback", async ({ page }) => {
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const before = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  await tool(page, "Connected notes").click();
  await page.getByLabel("Longest gap").selectOption("0.5");
  await clickNote(page, inBar(1, "Motif")[0]);
  await page.keyboard.press("Shift+E");
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  const after = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  expect(after).toEqual(before);
});
