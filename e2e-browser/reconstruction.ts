import { readFile, writeFile } from "node:fs/promises";
import type { Locator, Page, TestInfo } from "@playwright/test";
import {
  encodeMaterial,
  parseMidiFile,
  type Material,
} from "../src/features/extraction/extractionTestMaterial";
import { chooseFile, expect } from "./fixtures";

// Driving the reconstruction workspace the way a musician does: real pointer
// gestures on the roll, positioned from the viewport the roll itself reports.

export const roll = (page: Page) => page.getByRole("img", { name: "Extraction piano roll" });
export const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });
export const status = (page: Page) => page.locator(".extraction-status [role='status']");
export const selection = (page: Page) => page.getByTestId("selection");
export const undoButton = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });
export const showing = (page: Page, label: string) =>
  page.getByRole("group", { name: "Visible notes" }).getByRole("button", { name: label });
export const ghostButton = (page: Page, label: string) =>
  page.getByRole("group", { name: "Ghost notes" }).getByRole("button", { name: label });
export const leaveButton = (page: Page) => page.getByRole("button", { name: "← Reconstruction" });
export const focusedTrack = (page: Page) => page.getByLabel("Focused track");
export const destination = (page: Page) => page.getByLabel("Destination track");
export const moveMenu = (page: Page) => page.getByRole("menu", { name: "Move the selected notes" });

export const count = (notes: number) =>
  `${notes.toLocaleString("en-US")} note${notes === 1 ? "" : "s"}`;

export async function openMaterial(
  page: Page,
  testInfo: TestInfo,
  material: Material,
  extraEvents: Parameters<typeof encodeMaterial>[1] = [],
) {
  const path = testInfo.outputPath(material.fileName);
  await writeFile(path, encodeMaterial(material, extraEvents));
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), path);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(
    `Unassigned, ${material.notes.length} notes`,
  );
  await page.keyboard.press("0");
}

export async function newTrack(page: Page, name: string, index: number) {
  await page.keyboard.press("n");
  await page.getByRole("button", { name: `Rename Track ${index}` }).click();
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
}

export async function viewport(page: Page) {
  const data = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  return {
    start: Number(data.startTick),
    end: Number(data.endTick),
    lowest: Number(data.lowestPitch),
    highest: Number(data.highestPitch),
  };
}

export async function geometry(page: Page) {
  const box = (await roll(page).boundingBox())!;
  const view = await viewport(page);
  const gutter = Number(await roll(page).getAttribute("data-gutter"));
  const left = box.x + gutter;
  const width = box.width - gutter;
  return {
    ...view,
    left,
    right: left + width,
    x: (tick: number) => left + ((tick - view.start) / (view.end - view.start)) * width,
    y: (pitch: number) =>
      box.y + ((view.highest - pitch + 0.5) / (view.highest - view.lowest + 1)) * box.height,
  };
}

/** Drags a box over whole pitch rows, between two ticks or across the whole view. */
export async function box(
  page: Page,
  pitches: readonly [number, number],
  options: {
    readonly ticks?: readonly [number, number];
    readonly key?: "Shift" | "Control" | "Alt";
    readonly release?: boolean;
  } = {},
) {
  const view = await geometry(page);
  const from = options.ticks ? view.x(options.ticks[0]) : view.left + 1;
  const to = options.ticks ? view.x(options.ticks[1]) : view.right - 1;
  if (options.key) await page.keyboard.down(options.key);
  await page.mouse.move(from, view.y(pitches[0]));
  await page.mouse.down();
  await page.mouse.move((from + to) / 2, view.y(pitches[1]), { steps: 2 });
  await page.mouse.move(to, view.y(pitches[1]), { steps: 2 });
  if (options.release === false) return;
  await page.mouse.up();
  if (options.key) await page.keyboard.up(options.key);
}

export async function exportParts(page: Page, path: string) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  await (await download).saveAs(path);
  return parseMidiFile(await readFile(path)).tracks.filter((track) => track.notes.length > 0);
}

/** Milliseconds from an input to the next painted frame after its result shows. */
export async function timeToPaint(
  page: Page,
  act: () => Promise<void>,
  ready: Locator,
  text: RegExp,
) {
  const started = performance.now();
  await act();
  await expect(ready).toHaveText(text);
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  return performance.now() - started;
}
