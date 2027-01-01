import { audio, installAudioLog } from "./audioLog";
import { readFile, writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import {
  encodeMaterial,
  noteFacts,
  parseMidiFile,
  stressMaterial,
  type MaterialNote,
} from "../src/features/extraction/extractionTestMaterial";
import { chooseFile, expect, test } from "./fixtures";

const pitches = [60, 67, 64, 62, 69, 65];
const starts = [0, 120, 300, 480, 600, 840];
function phrase(start: number, shift: number, scale = 1): MaterialNote[] {
  return pitches.map((pitch, index) => ({
    part: "phrase",
    sourceTrack: 1,
    channel: 0,
    pitch: pitch + shift,
    velocity: 90,
    startTick: start + starts[index] * scale,
    endTick: start + (starts[index] + 90) * scale,
  }));
}
const seed = phrase(0, 0);
const firstMatch = phrase(18000, 5);
const secondMatch = phrase(24000, -5, 2);
const other: MaterialNote[] = Array.from({ length: 32 }, (_, index) => ({
  part: "accompaniment",
  sourceTrack: 1,
  channel: 0,
  pitch: 35 + (index % 3),
  velocity: 80,
  startTick: index * 800,
  endTick: index * 800 + 300,
}));
const notes = [...seed, ...firstMatch, ...secondMatch, ...other];
const roll = (page: Page) => page.getByRole("img", { name: "Extraction piano roll" });
const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });

async function selectSeed(page: Page) {
  const box = (await roll(page).boundingBox())!;
  const data = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  const start = Number(data.startTick);
  const end = Number(data.endTick);
  const low = Number(data.lowestPitch);
  const high = Number(data.highestPitch);
  const gutter = Number(data.gutter);
  const x = (tick: number) =>
    box.x + gutter + ((tick - start) / (end - start)) * (box.width - gutter);
  const y = (pitch: number) => box.y + ((high - pitch + 0.5) / (high - low + 1)) * box.height;
  await page.mouse.move(x(0) + 1, y(71));
  await page.mouse.down();
  await page.mouse.move(x(1000), y(58), { steps: 6 });
  await page.mouse.up();
  await expect(page.getByTestId("selection")).toHaveText("6 notes selected");
}

test("searches from an extracted phrase, reviews, auditions, rejects and accepts with undoable ownership", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    const events: { pitch: number; when: number }[] = [];
    Object.assign(window, { patternAudio: events });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when = 0) {
      events.push({ pitch: Math.round(69 + 12 * Math.log2(this.frequency.value / 440)), when });
      start.call(this, when);
    };
  });
  const audio = () =>
    page.evaluate(
      () => (window as unknown as { patternAudio: { pitch: number; when: number }[] }).patternAudio,
    );
  const source = testInfo.outputPath("pattern-study.mid");
  await writeFile(
    source,
    encodeMaterial({
      fileName: "pattern-study.mid",
      ppq: 480,
      notes,
      tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500000 }],
      timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    }),
  );
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), source);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await selectSeed(page);
  await page.keyboard.press("Shift+N");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 6 notes");
  await page.getByRole("button", { name: "Active track" }).click();
  await selectSeed(page);
  await page.getByRole("button", { name: "Find similar" }).click();
  const panel = page.getByRole("region", { name: "Pattern search" });
  await expect(panel.getByRole("status")).toContainText("2 ranked matches");
  const matches = panel.getByRole("list", { name: "Ranked pattern matches" }).getByRole("button");
  await matches.first().click();
  await expect(roll(page)).toHaveAttribute("data-preview-count", "6");
  // The preview is visible even though the selected track hides these notes.
  expect(
    await roll(page).evaluate((element) => {
      const canvas = element as HTMLCanvasElement;
      const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] === 45 && pixels[i + 1] === 212 && pixels[i + 2] === 191) return true;
      }
      return false;
    }),
  ).toBe(true);
  expect(Number(await roll(page).getAttribute("data-start-tick"))).toBeGreaterThan(0);
  await expect(panel.getByRole("table").getByRole("row")).toHaveCount(7);
  const rollBounds = (await roll(page).boundingBox())!;
  const pitchButton = (await page.getByRole("button", { name: "Scroll pitch up" }).boundingBox())!;
  expect(pitchButton.y + pitchButton.height).toBeLessThanOrEqual(rollBounds.y + rollBounds.height);
  await page.screenshot({ path: testInfo.outputPath("w1-pattern-match.png") });
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 6 notes");
  await panel.getByRole("button", { name: "Audition seed" }).click();
  await expect(page.getByLabel("Listen to")).toHaveValue("pattern");
  await expect.poll(async () => (await audio()).length).toBe(6);
  const seedAudio = await audio();
  expect(seedAudio.map((event) => event.pitch)).toEqual(pitches);
  seedAudio.forEach((event, index) =>
    expect(event.when - seedAudio[0].when).toBeCloseTo(starts[index] / 960, 3),
  );
  await matches.first().click();
  await panel.getByRole("button", { name: "Audition match" }).click();
  await expect(page.getByLabel("Listen to")).toHaveValue("pattern");
  await expect.poll(async () => (await audio()).length).toBe(12);
  const matchAudio = (await audio()).slice(6);
  expect(matchAudio.map((event) => event.pitch)).toEqual(pitches.map((pitch) => pitch + 5));
  matchAudio.forEach((event, index) =>
    expect(event.when - matchAudio[0].when).toBeCloseTo(starts[index] / 960, 3),
  );
  await panel.getByRole("button", { name: "Reject match" }).click();
  await expect(matches).toHaveCount(1);
  await panel.getByLabel("Pattern variation").selectOption("exact");
  await expect(panel.getByRole("status")).toContainText("No meaningful matches found");
  await panel.getByLabel("Pattern variation").selectOption("transposed");
  await expect(panel.getByRole("status")).toContainText("1 ranked match");
  await matches.first().click();
  await panel.getByRole("button", { name: "Extract match to Track 1" }).click();
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 12 notes");
  await expect(panel.getByRole("button", { name: "Extract match to Track 1" })).toBeDisabled();
  await page.keyboard.press("Control+z");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 6 notes");
  await page.keyboard.press("Control+Shift+Z");
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 12 notes");
  await page.getByRole("button", { name: "+ Track", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Extract match to Track 2" })).toBeDisabled();
  await expect(panel.getByText("A matched note belongs to another track.")).toBeVisible();
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 12 notes");
  await expect(lane(page, "Track 2")).toHaveAccessibleName("Track 2, 0 notes");
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save session" }).click();
  const sessionPath = await (await saved).path();
  page.on("dialog", (dialog) => void dialog.accept());
  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Open session" }).click(),
    sessionPath,
  );
  await expect(panel).toHaveCount(0);
  await expect(lane(page, "Track 1")).toHaveAccessibleName("Track 1, 12 notes");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  const output = parseMidiFile(await readFile(await (await download).path()));
  const written = output.tracks.filter((track) => track.notes.length);
  expect(noteFacts(written[0].notes)).toEqual(noteFacts([...seed, ...firstMatch]));
  expect(noteFacts(written.flatMap((track) => track.notes))).toEqual(noteFacts(notes));
});

test("retrieves a transposed phrase across a dense 10,000-note browser import", async ({
  page,
}, testInfo) => {
  const background = stressMaterial(10_000);
  const dense = background.notes.map((note) => ({
    ...note,
    sourceTrack: 2,
    startTick: note.startTick + 2000,
    endTick: note.endTick + 2000,
  }));
  const end = dense.reduce((last, note) => Math.max(last, note.endTick), 0);
  const distant = phrase(end + 1000, 5);
  const path = testInfo.outputPath("dense-pattern.mid");
  await writeFile(path, encodeMaterial({ ...background, notes: [...seed, ...dense, ...distant] }));
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), path);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await selectSeed(page);
  const started = performance.now();
  await page.getByRole("button", { name: "Find similar" }).click();
  const panel = page.getByRole("region", { name: "Pattern search" });
  const first = panel
    .getByRole("list", { name: "Ranked pattern matches" })
    .getByRole("button")
    .first();
  await expect(first).toContainText("Exact structure · +5 st · ×1", { timeout: 10_000 });
  console.log(
    `Dense 10,012-note browser search and render: ${(performance.now() - started).toFixed(0)}ms`,
  );
  await first.click();
  await expect(roll(page)).toHaveAttribute("data-preview-count", "6");
  await expect(lane(page, "Unassigned")).toHaveAccessibleName("Unassigned, 10012 notes");
});

test("workbench compares without selecting and carries only reviewed pitches", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  const source = testInfo.outputPath("pattern-study.mid");
  await writeFile(
    source,
    encodeMaterial({
      fileName: "pattern-study.mid",
      ppq: 480,
      notes,
      tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500000 }],
      timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    }),
  );
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), source);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await selectSeed(page);

  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const panel = page.getByRole("region", { name: "Musical workbench" });
  await page
    .getByRole("group", { name: "Panels" })
    .getByRole("button", { name: /^Evaluate/ })
    .click();
  const started = performance.now();
  await button("Workbench").click();
  await button("Capture A").click();
  console.log("Ordinary open and capture, ms", Math.round(performance.now() - started));
  await roll(page).hover();
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection")).toContainText("50 notes");
  await button("Capture B").click();
  await expect(panel).toContainText(/B only . 44/);
  await button("Hear A").click();
  await button("Loop difference").click();
  await expect.poll(async () => (await audio(page)).sounded.length).toBeGreaterThan(0);
  expect((await audio(page)).sounded.every((n) => n.pitch > 50)).toBe(true);
  await button("Hear B").click();
  await expect.poll(async () => (await audio(page)).sounded.some((n) => n.pitch < 40)).toBe(true);
  await button("Stop").click();
  await expect(page.getByTestId("selection")).toContainText("50 notes");
  await expect(panel).toContainText("repeating ticks");
  await button("Next").focus();
  await page.keyboard.press("ArrowRight");
  await expect(panel).toContainText(/2 \/ 31/);
  await button("Restore listening").click();
  await button("Try edit").click();
  await expect(panel).toContainText("Different writes");
  await button("Compare").click();
  await button("Select A").click();
  await expect(page.getByTestId("selection")).toHaveText("6 notes selected");
  await button("Find similar").click();
  await expect(
    page.getByRole("region", { name: "Pattern search" }).getByRole("status"),
  ).toContainText("2 ranked matches");

  await button("Workbench").click();
  await expect(panel.getByRole("row")).toHaveCount(4);
  await panel.getByRole("button", { name: "Accept", exact: true }).first().click();
  await panel.getByRole("button", { name: "Protect", exact: true }).last().click();
  const apply = panel.getByRole("button", { name: /Apply reviewed pitches/ });
  await expect(apply).toBeEnabled();
  await button("Trial").click();
  await button("Align").click();
  await expect(apply).toBeEnabled();
  await panel.getByLabel("Include seed correction").check();
  await expect(apply).toContainText("(2)");
  await button("Clear review").click();
  await expect(apply).toBeDisabled();
  await panel.getByRole("button", { name: "Accept", exact: true }).first().click();
  await apply.click();
  await expect(apply).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await page.getByLabel("Include unassigned").check();
  async function exported() {
    const download = page.waitForEvent("download");
    await button("Export parts").click();
    return noteFacts(
      parseMidiFile(await readFile(await (await download).path())).tracks.flatMap((t) => t.notes),
    );
  }
  expect(await exported()).toEqual(noteFacts(notes));
  await button("Redo").click();
  const changed = await exported();
  expect(
    [firstMatch, secondMatch].some(
      (row) =>
        JSON.stringify(
          noteFacts(notes.map((n) => (n === row[1] ? { ...n, pitch: n.pitch + 1 } : n))),
        ) === JSON.stringify(changed),
    ),
  ).toBe(true);
  await button("Compare").click();
  await button("Close").click();
  await page
    .getByRole("group", { name: "Panels" })
    .getByRole("button", { name: /^Evaluate/ })
    .click();
  await button("Workbench").click();
  await expect(button("Replace A")).toBeVisible();
  page.on("dialog", (dialog) => void dialog.accept());
  await chooseFile(page, () => button("Import MIDI").click(), source);
  await expect(panel).toHaveCount(0);
  const workspace = button("Part extraction");
  if (await workspace.isVisible()) await workspace.click();
  await page
    .getByRole("group", { name: "Panels" })
    .getByRole("button", { name: /^Evaluate/ })
    .click();
  await button("Workbench").click();
  await expect(button("Capture A")).toBeDisabled();
  await button("Close").click();
  await expect(panel).toHaveCount(0);
});

test("workbench dense comparison and escape on 10000 events", async ({ page }, testInfo) => {
  const path = testInfo.outputPath("dense-compare.mid");
  await writeFile(path, encodeMaterial(stressMaterial(10000)));
  await page.goto("/");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), path);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await roll(page).hover();
  await page.keyboard.press("Control+a");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page
    .getByRole("group", { name: "Panels" })
    .getByRole("button", { name: /^Evaluate/ })
    .click();
  const start = performance.now();
  await button("Workbench").click();
  await button("Capture A").click();
  await button("Capture B").click();
  const panel = page.getByRole("region", { name: "Musical workbench" });
  await expect(panel).toContainText("No membership differences");
  const compare = performance.now();
  await button("Hear A").click();
  await button("Hear B").click();
  await expect(button("Hear B")).toHaveAttribute("aria-pressed", "true");
  console.log(
    "Dense open and two captures / two filters, ms",
    Math.round(compare - start),
    Math.round(performance.now() - compare),
  );
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page
    .getByRole("group", { name: "Panels" })
    .getByRole("button", { name: /^Evaluate/ })
    .click();
  await button("Workbench").click();
  await expect(button("Replace A")).toBeEnabled();
});
