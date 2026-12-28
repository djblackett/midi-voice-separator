import { stressMaterial } from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import {
  box,
  count,
  geometry,
  newTrack,
  openMaterial,
  roll,
  selection,
  timeToPaint,
} from "./reconstruction";

// Timings of the selection tools, structure analysis, suggestions and experiments on the
// 20,000-note benchmark: random notes, denser than music and so a hard case for searches.
// Run this file on its own when the numbers matter.

test("tools, analysis and suggestions stay usable with 20,000 notes", async ({
  page,
}, testInfo) => {
  test.setTimeout(100_000);
  page.setDefaultTimeout(8_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openMaterial(page, testInfo, stressMaterial(20_000));
  await newTrack(page, "Low", 1);
  await page.keyboard.press("Escape");
  const times: [string, number][] = [];
  const some = /^(?!0 notes)[\d,]+ notes? selected$/;
  const measure = async (name: string, act: () => Promise<void>, text = some) =>
    times.push([name, await timeToPaint(page, act, selection(page), text)]);

  const at = await geometry(page);
  const middle = (at.start + at.end) / 2;
  const small = { ticks: [middle, middle + (at.end - at.start) / 300] } as const;
  await box(page, [70, 60], small);
  await measure("grow", () => page.keyboard.press("Shift+E"));
  await page.keyboard.press("Escape");
  await box(page, [70, 60], small);
  await page.keyboard.press("z");
  await measure("follow line", () => page.keyboard.press("n"));
  await page.keyboard.press("Escape");
  await page.keyboard.press("z");
  await page.keyboard.press("q");
  await page.getByLabel("Highest pitch").fill("50");
  await measure("rule", () => page.locator("[data-testid=rule-count] + button").click());
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // A brush stroke across the view, while everything plays.
  await page.keyboard.press("z");
  await page.keyboard.press("b");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.evaluate(() => {
    const frames = { last: performance.now(), longest: 0 };
    Object.assign(globalThis, { frames });
    const next = () => {
      const now = performance.now();
      frames.longest = Math.max(frames.longest, now - frames.last);
      frames.last = now;
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
  const longest = () =>
    page.evaluate(() => {
      const { frames } = globalThis as unknown as { frames: { last: number; longest: number } };
      const value = frames.longest;
      frames.longest = 0;
      return value;
    });
  await longest();
  await page.mouse.move(at.left + 50, at.y(60));
  await page.mouse.down();
  await page.mouse.move(at.left + 900, at.y(66), { steps: 40 });
  const brushFrame = await longest();
  await page.mouse.up();
  await expect(selection(page)).toHaveText(some);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // Analysis runs in the engine, so the page keeps drawing.
  const panel = page.getByRole("region", { name: "Musical structure" });
  const said = panel.getByRole("status").first();
  await page.keyboard.press("Shift+K");
  await longest();
  const analysed = await timeToPaint(
    page,
    () => panel.getByRole("button", { name: "Analyse", exact: true }).click(),
    said,
    /^Analysed the whole piece: 20,000 notes/,
  );
  const analysisFrame = await longest();
  const engine = await said.textContent();
  await panel.getByRole("button", { name: "Analyse again" }).click();
  const cancelled = await timeToPaint(
    page,
    () => panel.getByRole("button", { name: "Cancel" }).click(),
    said,
    /^(?!Analysing)/,
  );
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await panel.getByRole("button", { name: /^Analyse/ }).click();
  await expect(said).toHaveText(/^Analysed/);
  const marks = panel.getByRole("button", { name: "Mark chords on the roll" });
  const overlay = async () => {
    const started = Date.now();
    await marks.click();
    await expect(marks).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
    return Date.now() - started;
  };
  times.push(["chord marks", await overlay()]);

  // Suggestions for what is left after taking the low notes.
  await box(page, [50, 28]);
  await page.keyboard.press("x");
  const hints = page.getByRole("region", { name: "Suggestions" });
  const kind = hints.getByLabel("Kind of suggestion");
  const started = Date.now();
  await page.keyboard.press("Shift+J");
  await expect(hints).toBeVisible();
  times.push(["open suggestions", Date.now() - started]);
  await kind.selectOption("continue");
  const run = Date.now();
  await hints.getByRole("button", { name: "Run the separator" }).click();
  await expect(hints.getByRole("button", { name: /^More of Low/ })).toBeVisible({
    timeout: 60_000,
  });
  const separator = Date.now() - run;

  await page.getByRole("button", { name: "Evaluate", exact: true }).click();
  const lab = page.getByRole("region", { name: "Evaluate and try" });
  await lab.getByLabel(/^Offer tools/).check();
  const compare = await timeToPaint(
    page,
    () => lab.getByRole("button", { name: "Compare", exact: true }).click(),
    lab.getByRole("status").last(),
    /in the whole piece$/,
  );
  await expect(roll(page)).toBeVisible();

  console.log(
    [
      `${count(20_000)}, input to painted frame: ${times.map(([name, ms]) => `${name} ${ms.toFixed(0)}`).join(", ")} ms`,
      `Longest frame while playing: brushing ${brushFrame.toFixed(0)}, analysing ${analysisFrame.toFixed(0)} ms`,
      `Analysis ${analysed.toFixed(0)} ms (${engine}), cancel ${cancelled.toFixed(0)}, separator ${separator}, compare repeats ${compare.toFixed(0)} ms`,
    ].join("\n"),
  );
  // Loose bounds for slower machines; measured values are in the workspace guide.
  for (const [name, ms] of times) expect(ms, name).toBeLessThan(2000);
  expect(cancelled).toBeLessThan(1500);
});
