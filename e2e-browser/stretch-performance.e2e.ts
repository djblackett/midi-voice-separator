import type { Page } from "@playwright/test";
import { stressMaterial, type Material } from "../src/features/extraction/extractionTestMaterial";
import { installAudioLog } from "./audioLog";
import { expect, test } from "./fixtures";
import { box, geometry, openMaterial, selection } from "./reconstruction";
import { grip, layer, offerExperiments, strip } from "./stretch";

// Responsiveness of a continuous drag in the pinned stretch. Run this file on its own
// when the numbers matter: other browsers on the machine slow it down.

interface Sample {
  /** Pointer event to the next frame that shows its result. */
  readonly latencies: number[];
  /** Gaps between animation frames during the drag. */
  readonly frames: number[];
}

/** Times every pointer event until the animation frame after the one that drew it. */
async function installDragProbe(page: Page) {
  await page.addInitScript(() => {
    const probe = { latencies: [] as number[], frames: [] as number[], on: false };
    let last = 0;
    const tick = (now: number) => {
      if (probe.on && last > 0) probe.frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    window.addEventListener(
      "pointermove",
      (event) => {
        if (!probe.on) return;
        // Drawn in the coming frame; the one after starts once that has been painted.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => probe.latencies.push(performance.now() - event.timeStamp)),
        );
      },
      true,
    );
    Object.assign(window, { dragProbe: probe });
  });
}

const probing = (page: Page, on: boolean) =>
  page.evaluate((next) => {
    const { dragProbe } = window as unknown as { dragProbe: Sample & { on: boolean } };
    dragProbe.on = next;
    const taken = { latencies: [...dragProbe.latencies], frames: [...dragProbe.frames] };
    dragProbe.latencies.length = 0;
    dragProbe.frames.length = 0;
    return taken;
  }, on);

const at = (values: readonly number[], share: number) =>
  [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * share))];

/** Moves the middle of the passage back and forth for some 120 pointer events. */
async function measureDrag(page: Page, name: string) {
  const view = await geometry(page);
  const edges = await page
    .locator(".stretch-grip.edge")
    .evaluateAll((all) => all.map((element) => Number((element as HTMLElement).dataset.target)));
  const middle = (Math.max(edges[0], view.start) + Math.min(edges[1], view.end)) / 2;
  const note = await findNote(page, middle);
  await page.mouse.move(note.x, note.y);
  await page.mouse.down();
  await page.mouse.move(note.x + 8, note.y);
  await probing(page, true);
  for (let step = 0; step < 120; step += 1) {
    await page.mouse.move(note.x + 60 * Math.sin(step / 10), note.y);
    await page.waitForTimeout(8);
  }
  const { latencies, frames } = await probing(page, false);
  const released = performance.now();
  await page.mouse.up();
  await expect(strip(page).getByRole("button", { name: /^Apply/ })).toBeEnabled();
  const settle = performance.now() - released;
  const result =
    `${name}: pointer to painted frame ${at(latencies, 0.5).toFixed(0)} ms ` +
    `(95% ${at(latencies, 0.95).toFixed(0)}), frames ${at(frames, 0.5).toFixed(1)} ms ` +
    `(95% ${at(frames, 0.95).toFixed(1)}, worst ${Math.max(...frames).toFixed(0)}), ` +
    `release settled ${settle.toFixed(0)}`;
  console.log(`      ${result}`);
  test.info().annotations.push({ type: "measured", description: result });
  // Loose bounds for slower machines; measured values are in docs/musical-sculpting.md.
  expect(at(latencies, 0.5), name).toBeLessThan(150);
}

/** A point on a passage note near a tick, found from the pointer's own feedback. */
async function findNote(page: Page, tick: number) {
  const view = await geometry(page);
  const x = view.x(tick);
  for (let offset = 0; offset < 200; offset += 4) {
    for (let pitch = view.highest - 2; pitch > view.lowest + 2; pitch -= 1) {
      const point = { x: x + offset, y: view.y(pitch) };
      await page.mouse.move(point.x, point.y);
      if ((await layer(page).evaluate((element) => element.style.cursor)) === "grab") return point;
    }
  }
  throw new Error("no note near the middle of the passage");
}

async function open(page: Page, testInfo: Parameters<typeof openMaterial>[1], material: Material) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await installAudioLog(page);
  await installDragProbe(page);
  await offerExperiments(page);
  await openMaterial(page, testInfo, material);
}

const large = stressMaterial(20_000);
const BAR = 4 * large.ppq;

test("dragging stays smooth in a 20,000-note piece, stopped and playing", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await open(page, testInfo, large);
  for (let step = 0; step < 7; step += 1) await page.keyboard.press("=");
  const view = await geometry(page);
  const first = Math.ceil(view.start / BAR) * BAR;
  await box(page, [view.highest - 1, view.lowest + 1], { ticks: [first, first + 2 * BAR] });
  await expect(selection(page)).not.toHaveText("0 notes selected");
  const started = performance.now();
  await page.keyboard.press("Shift+T");
  await expect(strip(page)).toBeVisible();
  console.log(
    `      ${await selection(page).textContent()}, opened in ${(performance.now() - started).toFixed(0)} ms`,
  );
  await measureDrag(page, "two bars, stopped");
  await page.keyboard.press("c");
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await measureDrag(page, "two bars, looping");
});

test("dragging all 20,000 notes at once still follows the pointer", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await open(page, testInfo, large);
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText("20,000 notes selected");
  await page.keyboard.press("Shift+T");
  await expect(strip(page)).toBeVisible();
  await measureDrag(page, "the whole piece");
  const applied = performance.now();
  await page.keyboard.press("Enter");
  await expect(strip(page)).toHaveCount(0);
  console.log(`      applied in ${(performance.now() - applied).toFixed(0)} ms`);
  await expect(grip(page, 0)).toHaveCount(0);
});
