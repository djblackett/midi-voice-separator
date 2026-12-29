import type { Page } from "@playwright/test";
import { stressMaterial } from "../src/features/extraction/extractionTestMaterial";
import { chooseFile, expect, test } from "./fixtures";
import {
  box,
  geometry,
  newTrack,
  openMaterial,
  showing,
  status,
  timeToPaint,
} from "./reconstruction";
import { attachRecording, encodeWav, RATE, waveform } from "./referenceTools";

// Timings with a four-minute stereo recording beside the 20,000-note benchmark. Run this
// file on its own when the numbers matter: other browsers on the machine slow it down.

const MINUTES = 4;
const material = stressMaterial(20_000);

function longRecording(seed: number): Buffer {
  const frames = MINUTES * 60 * RATE;
  const channels = [new Float32Array(frames), new Float32Array(frames)];
  let noise = seed;
  for (let frame = 0; frame < frames; frame += 1) {
    noise = (Math.imul(noise, 1_103_515_245) + 12_345) & 0x7fffffff;
    const beat = (frame % (RATE / 2)) / (RATE / 2);
    const level = 0.5 * (1 - beat);
    channels[0][frame] = level * Math.sin((2 * Math.PI * 220 * frame) / RATE);
    channels[1][frame] = level * 0.4 * (noise / 0x3fffffff - 1);
  }
  return encodeWav(channels);
}

/** When the page got an input, and when it next told a sound to start, stop or change level. */
async function installProbe(page: Page) {
  await page.addInitScript(() => {
    const probe = { input: 0, response: 0, live: 0, buffers: 0, duplicateEnds: 0 };
    for (const type of ["keydown", "pointerup", "change"]) {
      window.addEventListener(
        type,
        () => {
          probe.input = performance.now();
          probe.response = 0;
        },
        true,
      );
    }
    const touch = () => {
      if (probe.response === 0) probe.response = performance.now();
    };
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) {
      touch();
      probe.live += 1;
      probe.buffers += 1;
      // A source can finish only once. Keep the raw duplicate count too so
      // a repeated ended notification cannot cancel a genuinely live node.
      let ended = false;
      this.addEventListener("ended", () => {
        if (ended) probe.duplicateEnds += 1;
        else probe.live -= 1;
        ended = true;
      });
      return start.apply(this, args);
    };
    const { stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.stop = function (...args) {
      touch();
      return stop.apply(this, args);
    };
    for (const method of ["linearRampToValueAtTime", "setValueAtTime"] as const) {
      const original = AudioParam.prototype[method];
      AudioParam.prototype[method] = function (value, time) {
        touch();
        return original.call(this, value, time);
      };
    }
    Object.assign(window, { probe });
  });
}

test("a long recording keeps everything prompt with 20,000 notes", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await installProbe(page);
  await openMaterial(page, testInfo, material);
  await newTrack(page, "Low", 1);
  await box(page, [63, 20]);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize, backingStorageSize } = (await cdp.send("Runtime.getHeapUsage")) as {
      usedSize: number;
      backingStorageSize?: number;
    };
    return (usedSize + (backingStorageSize ?? 0)) / 1e6;
  };
  const empty = await heap();

  // The offline check copies every request through the test, which takes longer than the
  // upload of a recording that is being timed. The other tests keep it.
  await page.context().unrouteAll();
  const started = performance.now();
  await attachRecording(page, testInfo, longRecording(1), "long.wav");
  await expect(waveform(page)).toBeVisible();
  const attached = performance.now() - started;
  const loaded = await heap();

  const results: string[] = [];
  const measure = async (name: string, act: () => Promise<void>, repeats = 6) => {
    const times: number[] = [];
    for (let index = 0; index < repeats; index += 1) {
      await act();
      const latency = await page.waitForFunction(() => {
        const { probe } = window as unknown as { probe: { input: number; response: number } };
        return probe.response > 0 ? probe.response - probe.input + 1e-6 : 0;
      });
      times.push(Number(await latency.jsonValue()));
      await page.waitForTimeout(150);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(repeats / 2)];
    results.push(`${name} ${median.toFixed(0)} (worst ${times[repeats - 1].toFixed(0)})`);
    // Loose bounds for slower machines; measured values are in docs/reference-audio.md.
    expect(median, name).toBeLessThan(500);
  };
  const press = (key: string) => () => page.keyboard.press(key);
  await measure("start", async () => {
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await page.waitForTimeout(150);
    await page.keyboard.press("Space");
  });
  await measure("switch A/B", press("a"));
  await page.keyboard.press("a");
  let turn = 0;
  await measure("speed", () => page.keyboard.press(turn++ % 2 === 0 ? "<" : ">"));

  // Editing with both sounding.
  const painted: string[] = [];
  const paint = async (name: string, act: () => Promise<void>, text: RegExp) => {
    const ms = await timeToPaint(page, act, status(page), text);
    painted.push(`${name} ${ms.toFixed(0)}`);
    expect(ms, name).toBeLessThan(1500);
  };
  await page.keyboard.press("Control+a");
  await paint("move all", () => page.keyboard.press("x"), /to Low/);
  await paint("undo", () => page.keyboard.press("Control+z"), /^Undid/);
  await paint("focus", () => page.keyboard.press("f"), /^Editing Low/);
  await paint("return", () => page.keyboard.press("f"), /^Back to reconstruction/);

  // Zooming and scrolling with the waveform and without it.
  const frames = async () => {
    const view = await geometry(page);
    await page.mouse.move((view.left + view.right) / 2, view.y(view.lowest + 2));
    const before = (await cdp.send("Performance.getMetrics")).metrics;
    for (let turn = 0; turn < 24; turn += 1) {
      await page.keyboard.press(turn % 8 < 4 ? "=" : "-");
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    }
    const after = (await cdp.send("Performance.getMetrics")).metrics;
    const of = (list: typeof before) => list.find(({ name }) => name === "TaskDuration")!.value;
    return ((of(after) - of(before)) * 1000) / 24;
  };
  await cdp.send("Performance.enable");
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  const withWave = await frames();
  await page.keyboard.press("b");
  const without = await frames();
  await page.keyboard.press("b");

  // The load of ten seconds of playing: MIDI alone, both, and both at 75%.
  const load = async () => {
    const of = async () =>
      (await cdp.send("Performance.getMetrics")).metrics.find(
        ({ name }) => name === "TaskDuration",
      )!.value;
    const before = await of();
    await page.waitForTimeout(6_000);
    return (((await of()) - before) / 6) * 100;
  };
  const choose = (name: string) =>
    page.getByRole("group", { name: "Hear" }).getByRole("button", { name, exact: true }).click();
  await page.keyboard.press("Space");
  await choose("MIDI");
  const midiLoad = await load();
  await choose("Both");
  const bothLoad = await load();
  await page.getByLabel("Playback speed").selectOption({ label: "75%" });
  const slowLoad = await load();

  // Replacing the file over and over gives the old one back.
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  const paths = [testInfo.outputPath("long.wav")];
  const after: number[] = [];
  for (let round = 0; round < 5; round += 1) {
    await page.getByRole("button", { name: "Recording settings", exact: true }).click();
    await chooseFile(page, () => page.getByRole("button", { name: "Replace…" }).click(), paths[0]);
    await expect(page.getByText("Loading recording…")).toHaveCount(0);
    await page.waitForTimeout(800);
    after.push(await heap());
  }
  const { live, buffers, duplicateEnds } = await page.evaluate(
    () =>
      (window as unknown as { probe: { live: number; buffers: number; duplicateEnds: number } })
        .probe,
  );
  console.log(
    [
      `attach ${MINUTES} min stereo: ${attached.toFixed(0)} ms`,
      `input to first audio change: ${results.join(", ")} ms`,
      `editing while both play, to painted frame: ${painted.join(", ")} ms`,
      `main thread per zoom step: ${withWave.toFixed(1)} ms with the waveform, ${without.toFixed(1)} without`,
      `main thread while playing: MIDI ${midiLoad.toFixed(1)}%, both ${bothLoad.toFixed(1)}%, both at 75% ${slowLoad.toFixed(1)}%`,
      `JS heap and buffers: ${empty.toFixed(0)} MB before, ${loaded.toFixed(0)} with the recording, after replacements ${after.map((mb) => mb.toFixed(0)).join(", ")}`,
      `recording nodes: ${buffers} made, ${live} left, ${duplicateEnds} duplicate ended events`,
    ].join("\n"),
  );
  expect(live).toBe(0);
  expect(after[4]).toBeLessThan(after[0] + 25);
});
