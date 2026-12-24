import { stressMaterial } from "../src/features/extraction/extractionTestMaterial";
import { audio, installAudioLog } from "./audioLog";
import { expect, test } from "./fixtures";
import { box, newTrack, openMaterial, showing, status, timeToPaint } from "./reconstruction";

// Timings of harmonic guidance on the 20,000-note benchmark, while it plays. Run this
// file on its own when the numbers matter: other browsers on the machine slow it down.

test("harmonic guidance stays responsive and playback runs on with 20,000 notes", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await installAudioLog(page);
  await openMaterial(page, testInfo, stressMaterial(20_000));
  await newTrack(page, "Low", 1);
  await box(page, [63, 20]);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();

  const laneRow = page.locator(".harmony-lane");
  const fresh = page.locator(".harmony-lane:not(.stale) [aria-label='Chords'] button");
  const frames = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  const scroll = async () => {
    const times: number[] = [];
    await page.keyboard.press("Home");
    for (let index = 0; index < 9; index += 1) {
      const started = performance.now();
      await page.keyboard.press(index % 2 === 0 ? "PageDown" : "PageUp");
      await frames();
      times.push(performance.now() - started);
    }
    return times.sort((a, b) => a - b)[4];
  };
  for (let step = 0; step < 4; step += 1) await page.keyboard.press("=");
  const scrolled = [await scroll()];

  // From asking for the lane to chords on the screen, for the whole piece.
  let started = performance.now();
  await page.keyboard.press("h");
  await expect(fresh.first()).toBeVisible();
  const firstReading = performance.now() - started;

  const times: [string, number][] = [];
  const measure = async (name: string, act: () => Promise<void>, text: RegExp) => {
    times.push([name, await timeToPaint(page, act, status(page), text)]);
  };
  await page.keyboard.press("y");
  const panel = page.getByRole("dialog", { name: "Key and mode" });
  await panel.getByLabel("Scale or mode").selectOption("phrygian");
  await panel.getByRole("combobox", { name: "Tonic" }).selectOption("4");
  await measure(
    "declare",
    () => panel.getByRole("button", { name: /^Declare E Phrygian/ }).click(),
    /^Declare E Phrygian/,
  );
  await expect(fresh.first()).toBeVisible();
  scrolled.push(await scroll());

  await page.keyboard.press("Home");
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.waitForTimeout(500);
  const before = await audio(page);
  await measure("focus", () => page.keyboard.press("f"), /^Editing Low/);
  await measure("select outside", () => page.keyboard.press("q"), /^Selected .* outside/);
  await measure("transpose them", () => page.keyboard.press("ArrowDown"), /^Transpose .* down/);
  started = performance.now();
  await expect(laneRow).toHaveClass(/stale/);
  await expect(laneRow).not.toHaveClass(/stale/);
  const rereading = performance.now() - started;
  await measure("undo", () => page.keyboard.press("Control+z"), /^Undid/);
  await measure("same pitch class", () => page.keyboard.press("p"), /^Selected every/);
  await measure("mark intentional", () => page.keyboard.press("d"), /intentional/);
  started = performance.now();
  await page.keyboard.press("w");
  await expect(page.getByRole("region", { name: "Notes outside the scale" })).toBeVisible();
  await frames();
  times.push(["open review", performance.now() - started]);

  // Playback never paused: the audio clock kept running, and the notes kept arriving.
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  const after = await audio(page);
  const onsets = after.sounded
    .map(({ start }) => start)
    .filter((at) => at > before.now && at < after.now)
    .sort((a, b) => a - b);
  const gaps = onsets.slice(1).map((at, index) => at - onsets[index]);
  expect(Math.max(...gaps)).toBeLessThan(0.3);

  console.log(
    `20,000-note H1 input to painted frame, playing: ${times
      .map(([name, ms]) => `${name} ${ms.toFixed(0)}`)
      .join(", ")} ms; chords first read in ${firstReading.toFixed(0)} ms, ` +
      `again after an edit in ${rereading.toFixed(0)} ms; page scroll without and with ` +
      `guidance ${scrolled.map((ms) => ms.toFixed(0)).join(" and ")} ms`,
  );
  // Loose bounds for slower machines; measured values are in the workspace guide.
  for (const [name, ms] of times) expect(ms, name).toBeLessThan(1500);
  expect(rereading).toBeLessThan(10_000);
});
