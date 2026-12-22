import type { Page } from "@playwright/test";
import { auditionMaterial } from "../src/features/extraction/extractionTestMaterial";
import { audio, installAudioLog } from "./audioLog";
import { expect, test } from "./fixtures";
import { box, geometry, newTrack, openMaterial, showing, status } from "./reconstruction";

// W3.1, listening: what Pause, Stop and Space do, and that nothing sounds after them.
// The first four tests failed before W3.1; each is one way music went on after "pause".

const BAR = 1920;
const material = auditionMaterial();
const position = (page: Page) => page.getByTestId("position").locator("strong");
const playButton = (page: Page) => page.getByRole("button", { name: "Play", exact: true });
const pauseButton = (page: Page) => page.getByRole("button", { name: "Pause", exact: true });
const stopButton = (page: Page) => page.getByRole("button", { name: "Stop", exact: true });
const returns = (page: Page) => page.getByRole("button", { name: /^Return to start/ });
const loopButton = (page: Page) => page.getByRole("button", { name: "Loop", exact: true });

async function seek(page: Page, tick: number) {
  const ruler = (await page.getByRole("img", { name: /Bar ruler/ }).boundingBox())!;
  await page.mouse.click((await geometry(page)).x(tick) + 0.5, ruler.y + 24);
}

async function drawLoop(page: Page, from: number, to: number) {
  const ruler = (await page.getByRole("img", { name: /Bar ruler/ }).boundingBox())!;
  const view = await geometry(page);
  await page.mouse.move(view.x(from), ruler.y + 6);
  await page.mouse.down();
  await page.mouse.move(view.x(to), ruler.y + 6, { steps: 4 });
  await page.mouse.up();
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
}

/** Stopped means: nothing sounding, nothing scheduled, and nothing begun a moment later. */
async function expectSilence(page: Page) {
  await expect(playButton(page)).toBeVisible();
  await expect.poll(async () => (await audio(page)).live).toBe(0);
  const { created } = await audio(page);
  await page.waitForTimeout(700); // longer than two scheduler top-ups
  expect(await audio(page)).toMatchObject({ created, live: 0 });
}

/** Two presses in one task, before the interface can have shown the first. */
const pressTwiceAtOnce = (page: Page) =>
  page.evaluate(() => {
    for (let press = 0; press < 2; press += 1) {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true }),
      );
    }
  });

/** Counts piano sounds, whose samples arrive only when `release` is called. */
async function slowPiano(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let asked = false;
  await page.addInitScript(() => {
    const sounds = { begun: 0 };
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...when) {
      sounds.begun += 1;
      return start.apply(this, when);
    };
    Object.assign(window, { sounds });
  });
  await page.route("**/samples/salamander/*", async (route) => {
    asked = true;
    await held;
    await route.continue();
  });
  return {
    release,
    asked: () => asked,
    begun: () =>
      page.evaluate(() => (window as unknown as { sounds: { begun: number } }).sounds.begun),
  };
}

test("Space while the piano is still loading takes the start back", async ({ page }, testInfo) => {
  const piano = await slowPiano(page);
  await openMaterial(page, testInfo, material);
  await page.getByLabel("Playback sound").selectOption("piano");
  await page.keyboard.press("Space");
  await expect(pauseButton(page)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(playButton(page)).toBeVisible();
  await expect.poll(piano.asked).toBe(true);
  piano.release();
  await page.waitForTimeout(1500);
  expect(await piano.begun()).toBe(0);
  // Loaded now, it plays at the first request.
  await page.keyboard.press("Space");
  await expect.poll(piano.begun).toBeGreaterThan(0);
});

test("leaving the workspace while the piano loads starts nothing behind its back", async ({
  page,
}, testInfo) => {
  const piano = await slowPiano(page);
  await openMaterial(page, testInfo, material);
  await page.getByLabel("Playback sound").selectOption("piano");
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "← Separation editor" }).click();
  await expect(page.getByRole("button", { name: "Part extraction" })).toBeVisible();
  piano.release();
  await page.waitForTimeout(1500);
  expect(await piano.begun()).toBe(0);
});

test("two presses faster than the screen are a start and an end", async ({ page }, testInfo) => {
  await installAudioLog(page);
  await openMaterial(page, testInfo, material);
  await pressTwiceAtOnce(page);
  await expectSilence(page);
  await expect(position(page)).toHaveText("1.1");
});

test("two fast presses also end Selected only, which first goes to the selection", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  await openMaterial(page, testInfo, material);
  await box(page, [62, 60]); // includes the one note at bar 3
  await page.keyboard.press("i");
  await pressTwiceAtOnce(page);
  await expectSilence(page);
});

test("Space goes back to where playback began, and a click moves that place", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  await openMaterial(page, testInfo, material);
  await expect(returns(page)).toHaveAttribute("aria-pressed", "true");
  await seek(page, 4 * BAR);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText(/^5\.[34]/);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText("5.1");
  await expectSilence(page);

  // Sent elsewhere while playing, it goes back there instead.
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText(/^5\.2/);
  await seek(page, 7 * BAR);
  await expect(position(page)).toHaveText(/^8\.2/);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText("8.1");

  // Pause holds even now; going on from it keeps the starting place for later.
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText(/^8\.3/);
  await pauseButton(page).click();
  await expect(position(page)).toHaveText(/^8\.[34]/);
  await expectSilence(page);
  await playButton(page).click();
  await expect(position(page)).toHaveText(/^9\.1/);
  await stopButton(page).click();
  await expect(position(page)).toHaveText("8.1");
  // Stop again, already there: the beginning.
  await stopButton(page).click();
  await expect(position(page)).toHaveText("1.1");
});

test("with Return off Space pauses and resumes, Shift+Space restarts, and the choice is kept", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  await openMaterial(page, testInfo, material);
  await returns(page).click();
  await expect(returns(page)).toHaveAttribute("aria-pressed", "false");
  await expect(status(page)).toHaveText(/^Remain at playhead/);
  await seek(page, 4 * BAR);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText(/^5\.3/);
  await page.keyboard.press("Space");
  await expectSilence(page);
  await expect(position(page)).toHaveText(/^5\.[34]/);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText(/^6\.1/);
  await page.keyboard.press("Shift+Space");
  await expect(position(page)).toHaveText(/^5\.[12]/);
  await stopButton(page).click();
  await expect(position(page)).toHaveText("5.1");

  // It is a preference, not an edit, and outlives the page.
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await openMaterial(page, testInfo, material);
  await expect(returns(page)).toHaveAttribute("aria-pressed", "false");
});

test("a loop ends at its start, even right at the turn, whatever is being heard", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Bass", 1);
  await box(page, [50, 34]);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();
  await box(page, [63, 54]);
  await drawLoop(page, 2 * BAR, 2 * BAR + 960); // one second a pass
  for (const wait of [930, 990, 1050]) {
    const before = (await audio(page)).sounded.length;
    await page.keyboard.press("Space");
    await expect.poll(async () => (await audio(page)).sounded.length).toBeGreaterThan(before);
    const started = (await audio(page)).now;
    await page.keyboard.press("o"); // scope changes while it runs
    await page.keyboard.press("o");
    await page.waitForFunction(
      (until) => (window as unknown as { audioLog: { now: () => number } }).audioLog.now() >= until,
      started + wait / 1000,
    );
    await page.keyboard.press("Space");
    await expect(position(page)).toHaveText("3.1");
    await expectSilence(page);
  }
});

test("pointing outside the loop leaves it, says so and keeps the region", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  await openMaterial(page, testInfo, material);
  await drawLoop(page, 2 * BAR, 4 * BAR);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText(/^3\./);
  await seek(page, 3 * BAR);
  await expect(position(page)).toHaveText(/^4\./);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");

  await seek(page, 6 * BAR);
  await expect(position(page)).toHaveText(/^7\./);
  await expect(status(page)).toHaveText(/^Loop off: 7\.1 is outside 3\.1 – 5\.1/);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("loop-band")).toHaveAttribute("data-end-tick", String(4 * BAR));
  await expect(pauseButton(page)).toBeVisible();
  await page.keyboard.press("c");
  await expect(position(page)).toHaveText(/^3\./);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText("3.1");
  await expectSilence(page);
});

test("a pattern preview gives the playhead and the starting place back", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  await openMaterial(page, testInfo, material);
  await seek(page, 5 * BAR);
  await box(page, [63, 34], { ticks: [0, BAR - 400] });
  await page.getByRole("button", { name: "Find similar" }).click();
  await page.getByRole("button", { name: "Audition seed" }).click();
  await expect(position(page)).toHaveText(/^1\./);
  await stopButton(page).click();
  await expect(position(page)).toHaveText("6.1");
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText(/^6\.3/);
  await page.keyboard.press("Space");
  await expect(position(page)).toHaveText("6.1");
  await expectSilence(page);
});
