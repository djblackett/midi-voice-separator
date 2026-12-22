import type { Page } from "@playwright/test";
import { stressMaterial } from "../src/features/extraction/extractionTestMaterial";
import { attacksOf, audio, installAudioLog, secondsAt } from "./audioLog";
import { expect, test } from "./fixtures";
import {
  box,
  geometry,
  newTrack,
  openMaterial,
  selection,
  showing,
  status,
  timeToPaint,
} from "./reconstruction";

// Timings of listening while working on the 20,000-note benchmark. Run this file on
// its own when the numbers matter: other browsers on the machine slow it down.

const material = stressMaterial(20_000);
const BAR = 4 * material.ppq;

/** Records when the page got an input and when playback next touched an audio node. */
async function installLatencyProbe(page: Page) {
  await page.addInitScript(() => {
    const probe = { input: 0, response: 0 };
    const mark = () => {
      probe.input = performance.now();
      probe.response = 0;
    };
    for (const type of ["keydown", "pointerup", "change"]) {
      window.addEventListener(type, mark, true);
    }
    const touch = () => {
      if (probe.response === 0) probe.response = performance.now();
    };
    for (const method of ["start", "stop"] as const) {
      const original = OscillatorNode.prototype[method];
      OscillatorNode.prototype[method] = function (when = 0) {
        touch();
        return original.call(this, when);
      };
    }
    Object.assign(window, { probe });
  });
}

test("loop, scope, speed and track changes stay prompt with 20,000 notes, and passes keep time", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await installAudioLog(page);
  await installLatencyProbe(page);
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Low", 1);
  await box(page, [63, 20]);
  await page.keyboard.press("x");
  await newTrack(page, "High", 2);
  await box(page, [110, 64]);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();
  await box(page, [70, 50]);
  await expect(selection(page)).not.toHaveText("0 notes selected");

  // One bar in the middle of the piece, seen closely enough to work on.
  const overview = await geometry(page);
  const y = (await page.getByRole("img", { name: /Bar ruler/ }).boundingBox())!.y + 25;
  const laneY = y - 18; // the loop's strip along the top of the ruler
  await page.mouse.click(overview.x(40 * BAR), y);
  for (let step = 0; step < 7; step += 1) await page.keyboard.press("=");
  await page.getByRole("button", { name: "Go to playhead" }).click();
  const view = await geometry(page);
  const first = (Math.ceil(view.start / BAR) + 1) * BAR;
  expect(first + 3 * BAR).toBeLessThan(view.end);
  await page.mouse.move(view.x(first), laneY);
  await page.mouse.down();
  await page.mouse.move(view.x(first + BAR), laneY, { steps: 4 });
  await page.mouse.up();
  const band = page.getByTestId("loop-band");
  const edge = async (name: string) => Number(await band.getAttribute(name));
  expect([await edge("data-start-tick"), await edge("data-end-tick")]).toEqual([
    first,
    first + BAR,
  ]);
  const dragEnd = async (ticks: number) => {
    const handle = (await page
      .getByRole("slider", { name: "Loop end", exact: true })
      .boundingBox())!;
    const dx = view.x(ticks) - view.x(0);
    await page.mouse.move(handle.x + 5, handle.y + 5);
    await page.mouse.down();
    await page.mouse.move(handle.x + 5 + dx, handle.y + 5, { steps: 4 });
    await page.mouse.up();
  };

  const results: string[] = [];
  const measure = async (name: string, act: () => Promise<void>, repeats = 5) => {
    const times: number[] = [];
    for (let index = 0; index < repeats; index += 1) {
      await act();
      const latency = await page.waitForFunction(() => {
        const { probe } = window as unknown as { probe: { input: number; response: number } };
        return probe.response > 0 ? probe.response - probe.input : 0;
      });
      times.push(Number(await latency.jsonValue()));
      await page.waitForTimeout(120);
    }
    times.sort((a, b) => a - b);
    const [median, worst] = [times[Math.floor(repeats / 2)], times[repeats - 1]];
    results.push(`${name} ${median.toFixed(0)} (worst ${worst.toFixed(0)})`);
    // Loose bounds for slower machines; measured values are in the workspace guide.
    expect(median, name).toBeLessThan(500);
  };
  const press = (key: string) => () => page.keyboard.press(key);
  const pressing = (...keys: string[]) => {
    let index = 0;
    return () => page.keyboard.press(keys[index++ % keys.length]);
  };
  await measure("start", async () => {
    await page.getByRole("button", { name: "Stop" }).click();
    await page.waitForTimeout(150);
    await page.keyboard.press("Space");
  });
  await measure("loop off or on", press("c"), 6);
  await measure("listening mode", pressing("i", "o", "o", "i", "i"), 5);
  await measure("clear or restore selection", pressing("Escape", "Control+a"), 6);
  await measure("speed", pressing("<", ">"), 6);
  let step = -480;
  await measure(
    "move a boundary",
    () => {
      step = -step;
      return dragEnd(step);
    },
    6,
  );
  // Focus changes no sound, so these are timed to the painted view, while looping.
  const painted: string[] = [];
  for (const [name, key, text] of [
    ["focus", "f", /^Editing High/],
    ["switch track", "1", /^Editing Low/],
    ["return", "f", /^Back to reconstruction/],
  ] as const) {
    const ms = await timeToPaint(page, () => page.keyboard.press(key), status(page), text);
    painted.push(`${name} ${ms.toFixed(0)}`);
    expect(ms, name).toBeLessThan(1500);
  }
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  console.log(`20,000-note W3 input to first audio change: ${results.join(", ")} ms`);
  console.log(`While looping, input to painted frame: ${painted.join(", ")} ms`);

  // Timing and resources over many passes of one beat.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Stop" }).click();
  await dragEnd((await edge("data-start-tick")) + 480 - (await edge("data-end-tick")));
  await expect(page.getByRole("button", { name: "Loop", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const period = secondsAt(material, await edge("data-end-tick")) - secondsAt(material, first);
  expect(period).toBe(0.5);
  const before = (await audio(page)).sounded.length;
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    return (await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6;
  };
  await page.waitForTimeout(4_000);
  const heapBefore = await heap();
  const live: number[] = [];
  for (let second = 0; second < 25; second += 1) {
    await page.waitForTimeout(1_000);
    live.push((await audio(page)).live);
  }
  const heapAfter = await heap();
  const { sounded, now: time } = await audio(page);
  const run = sounded.slice(before);
  const origin = Math.min(...run.map((entry) => entry.start));
  const passes = Math.floor((time - origin) / period);
  const pass = (index: number) =>
    run.filter(
      ({ start: at }) =>
        at >= origin + index * period - 1e-4 && at < origin + (index + 1) * period - 1e-4,
    );
  const expected = attacksOf(pass(0), origin);
  let worstError = 0;
  for (let index = 1; index < passes; index += 1) {
    const from = origin + index * period;
    expect(attacksOf(pass(index), from)).toHaveLength(expected.length);
    const [a, b] = [pass(0), pass(index)].map((list) =>
      list.map((entry) => entry.start).sort((x, y) => x - y),
    );
    a.forEach((at, i) => (worstError = Math.max(worstError, Math.abs(b[i] - at - index * period))));
  }
  console.log(
    `${passes} passes of ${period.toFixed(3)} s, ${expected.length} notes each: worst onset error ` +
      `${(worstError * 1e6).toFixed(3)} µs; live nodes ${Math.min(...live)}-${Math.max(...live)}; ` +
      `heap ${heapBefore.toFixed(1)} -> ${heapAfter.toFixed(1)} MB`,
  );
  expect(passes).toBeGreaterThan(40);
  expect(worstError).toBeLessThan(1e-6);
  // Live nodes follow the lookahead window, not the number of passes.
  expect(Math.max(...live.slice(-8))).toBeLessThanOrEqual(Math.max(...live.slice(0, 8)) * 1.3 + 5);
});
