import type { Page, TestInfo } from "@playwright/test";
import {
  auditionMaterial,
  type Material,
  type MaterialNote,
} from "../src/features/extraction/extractionTestMaterial";
import {
  attacksOf,
  audio,
  expectedPasses,
  installAudioLog,
  pitchesAt,
  secondsAt,
} from "./audioLog";
import { chooseFile, expect, test } from "./fixtures";
import {
  box,
  destination,
  focusedTrack,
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

// W3: looping a passage while working on it. Sound is checked against the score
// (see audioLog.ts), gestures against the roll's own reported viewport.

const BAR = 1920;
const material = auditionMaterial();
/** The same music with a tempo change on and inside the looped bars. */
const changing: Material = {
  ...material,
  fileName: "tempo-scene.mid",
  tempoChanges: [
    { tick: 0, microsecondsPerQuarter: 500_000 },
    { tick: 2 * BAR, microsecondsPerQuarter: 400_000 },
    { tick: 2 * BAR + 720, microsecondsPerQuarter: 250_000 },
  ],
};
const part = (...names: string[]) => material.notes.filter((note) => names.includes(note.part));
const inLoop = (notes: readonly MaterialNote[], [start, end]: readonly [number, number]) =>
  notes.filter((note) => note.startTick < end && note.endTick > start);
const pitches = (notes: readonly MaterialNote[]) => new Set(notes.map((note) => note.pitch));

const ruler = (page: Page) => page.getByRole("img", { name: /Bar ruler/ });
const loopButton = (page: Page) => page.getByRole("button", { name: "Loop", exact: true });
const range = (page: Page) => page.getByTestId("loop-range");
const band = (page: Page) => page.getByTestId("loop-band");
const handle = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const pause = (page: Page) => page.getByRole("button", { name: "Pause" });
const playButton = (page: Page) => page.getByRole("button", { name: "Play", exact: true });
const speed = (page: Page) => page.getByLabel("Playback speed");
const chooseLoop = async (page: Page, item: string) => {
  await page.getByRole("button", { name: "Loop menu" }).click();
  await page
    .getByRole("menu", { name: "Loop" })
    .getByRole("menuitem", { name: new RegExp(`^${item}( ⇧.*)?$`) })
    .click();
};

async function region(page: Page) {
  const read = async (name: string) => Number(await band(page).getAttribute(name));
  return [await read("data-start-tick"), await read("data-end-tick")] as const;
}

/** Drags along the ruler between two ticks, at a height within it. */
async function dragRuler(page: Page, from: number, to: number, height = 7) {
  const view = await geometry(page);
  const y = (await ruler(page).boundingBox())!.y + height;
  await page.mouse.move(view.x(from), y);
  await page.mouse.down();
  await page.mouse.move(view.x((from + to) / 2), y, { steps: 3 });
  await page.mouse.move(view.x(to), y, { steps: 3 });
  await page.mouse.up();
}

/** Drags one of the loop's own handles by a number of ticks. */
async function dragHandle(page: Page, name: string, ticks: number, release = true) {
  const at = (await handle(page, name).boundingBox())!;
  const view = await geometry(page);
  const dx = view.x(ticks) - view.x(0);
  const [x, y] = [at.x + at.width / 2, at.y + 5];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 3 });
  await page.mouse.move(x + dx, y, { steps: 3 });
  if (release) await page.mouse.up();
}

async function open(page: Page, testInfo: TestInfo, music = material) {
  await installAudioLog(page);
  await openMaterial(page, testInfo, music);
}

/** Starts the loop and returns the audio time its first pass began. */
async function startLoop(page: Page) {
  const before = (await audio(page)).sounded.length;
  await page.keyboard.press("Space");
  await expect(pause(page)).toBeVisible();
  const { sounded } = await audio(page);
  return Math.min(...sounded.slice(before).map((entry) => entry.start));
}
const waitUntil = (page: Page, time: number) =>
  // Polled closely: the default backs off to a second and would overshoot a beat.
  expect
    .poll(async () => (await audio(page)).now, { timeout: 15_000, intervals: [20] })
    .toBeGreaterThan(time);

test("a loop is drawn, adjusted, moved, switched off and cleared without touching the notes", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await box(page, [50, 34]);
  const selected = await selection(page).textContent();
  await expect(undoButton(page)).toBeDisabled();

  await page.keyboard.press("c");
  await expect(status(page)).toHaveText(/^Drag across the bar ruler/);
  await expect(band(page)).toHaveCount(0);

  await dragRuler(page, 2 * BAR + 60, 4 * BAR - 50);
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  await expect(range(page)).toHaveText("3.1 – 5.1");
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
  await dragHandle(page, "Loop end", 480);
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR + 480]);
  await dragHandle(page, "Loop start", -960);
  expect(await region(page)).toEqual([2 * BAR - 960, 4 * BAR + 480]);
  await dragHandle(page, "Loop", 960);
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR + 1440]);

  // Off keeps the region; a drag then adjusts it without turning it on.
  await page.keyboard.press("c");
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("loop-shade")).toHaveCount(0);
  await dragHandle(page, "Loop end", -1440);
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("c");
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");

  // Escape abandons a drag, and only the drag.
  await dragHandle(page, "Loop end", 1920, false);
  expect(await region(page)).toEqual([2 * BAR, 5 * BAR]);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  await expect(selection(page)).toHaveText(selected!);

  // A click on the ruler, the loop's own strip included, still moves the playhead.
  const view = await geometry(page);
  const top = (await ruler(page).boundingBox())!.y;
  await page.mouse.click(view.x(3 * BAR + 60), top + 5);
  await expect(page.getByTestId("position")).toHaveText(/^4\.1/);
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);

  await chooseLoop(page, "Clear the loop");
  await expect(band(page)).toHaveCount(0);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
  // None of it was an edit.
  await expect(undoButton(page)).toBeDisabled();
  await expect(selection(page)).toHaveText(selected!);
});

test("the loop stays on its bars while the view zooms, scrolls and resizes, even mid-drag", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await dragRuler(page, 2 * BAR, 4 * BAR);
  const aligned = async () => {
    const view = await geometry(page);
    const at = (await band(page).boundingBox())!;
    const shade = (await page.getByTestId("loop-shade").boundingBox())!;
    for (const [start, width] of [
      [at.x, at.width],
      [shade.x, shade.width],
    ]) {
      expect(Math.abs(start - view.x(2 * BAR))).toBeLessThan(1.5);
      expect(Math.abs(start + width - view.x(4 * BAR))).toBeLessThan(1.5);
    }
  };
  await aligned();
  await page.keyboard.press("=");
  await aligned();
  await page.setViewportSize({ width: 1000, height: 700 });
  await expect.poll(async () => (await geometry(page)).right).toBeLessThan(1000);
  await aligned();

  // Held still while the wheel scrolls underneath, a boundary follows the music.
  await page.keyboard.press("0");
  await page.keyboard.press("=");
  const before = await geometry(page);
  const at = (await handle(page, "Loop end").boundingBox())!;
  await page.mouse.move(at.x + 2, at.y + 5);
  await page.mouse.down();
  await page.mouse.move(at.x + 22, at.y + 5, { steps: 4 });
  await page.keyboard.down("Shift");
  await page.mouse.wheel(0, 240);
  await page.keyboard.up("Shift");
  await expect.poll(async () => (await viewport(page)).start).not.toBe(before.start);
  const after = await geometry(page);
  await page.mouse.up();
  const pointed =
    after.start +
    ((at.x + 22 - after.left) / (after.right - after.left)) * (after.end - after.start);
  const [start, end] = await region(page);
  expect(start).toBe(2 * BAR);
  expect(Math.abs(end - pointed)).toBeLessThanOrEqual(260); // the nearest beat
});

test("every pass plays the passage exactly, across tempo changes", async ({ page }, testInfo) => {
  await open(page, testInfo, changing);
  const loop = [2 * BAR - 480, 3 * BAR] as const;
  await dragRuler(page, ...loop);
  expect(await region(page)).toEqual(loop);
  const origin = await startLoop(page);
  const period = secondsAt(changing, loop[1]) - secondsAt(changing, loop[0]);
  await waitUntil(page, origin + 3 * period);
  const { sounded } = await audio(page);
  // The harmony of the bar before rings 90 ticks into the loop's bars, and is there too.
  expect(attacksOf(sounded, origin, origin + 4 * period)).toEqual(
    expectedPasses(changing, changing.notes, loop, 4),
  );
  // The playhead goes round with it.
  await expect(page.getByTestId("position")).toHaveText(/^[23]\./);

  // Off: the music simply goes on past the end of the region.
  await page.keyboard.press("c");
  await expect(page.getByTestId("position")).toHaveText(/^4\./, { timeout: 5_000 });
  // On again from outside goes to the loop's start; Stop waits there too.
  await page.keyboard.press("c");
  await expect(page.getByTestId("position")).toHaveText(/^2\.4/);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByTestId("position")).toHaveText(/^2\.4/);
  await expect.poll(async () => (await audio(page)).live).toBe(0);
});

test("a loop from the selection fits as chosen and then stands on its own", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await page.keyboard.press("Shift+c");
  await expect(status(page)).toHaveText(/^Select some notes first/);
  // The problem note alone, which runs from bar 3 into bar 4.
  await box(page, [61.4, 60.6]);
  await expect(selection(page)).toHaveText("1 note selected");
  const problem = part("Problem")[0];
  await page.keyboard.press("Shift+c");
  // Whole beats: it already starts on one.
  const lastBeat = Math.ceil(problem.endTick / 480) * 480;
  expect(await region(page)).toEqual([problem.startTick, lastBeat]);
  await chooseLoop(page, "Exactly");
  expect(await region(page)).toEqual([problem.startTick, problem.endTick]);
  await chooseLoop(page, "Whole bars, one more each side");
  expect(await region(page)).toEqual([BAR, 5 * BAR]);
  await chooseLoop(page, "Whole bars");
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  await expect(selection(page)).toHaveText("1 note selected");

  await box(page, [50, 34], { ticks: [6 * BAR, 8 * BAR] });
  await page.keyboard.press("Escape");
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  // Asked for again, it uses the fit last chosen.
  await box(page, [61.4, 60.6]);
  await page.keyboard.press("Shift+c");
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
});

test("Space plays whatever was clicked last, and types in a text field", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await dragRuler(page, 2 * BAR, 4 * BAR);
  const toggles = async (what: string) => {
    await page.keyboard.press("Space");
    await expect(pause(page), `Space after ${what} starts`).toBeVisible();
    await page.keyboard.press("Space");
    await expect(playButton(page), `Space after ${what} pauses`).toBeVisible();
  };
  await toggles("drawing a loop");
  await dragHandle(page, "Loop end", 480);
  await toggles("a loop bracket");
  await dragHandle(page, "Loop", 480);
  await toggles("moving the loop");
  await loopButton(page).click();
  await toggles("the loop button");
  await loopButton(page).click();
  await chooseLoop(page, "Show the loop");
  await toggles("the loop menu");
  await speed(page).selectOption("0.75");
  await toggles("the speed list");
  await page.getByRole("button", { name: "Exclude selected" }).click();
  await page.getByRole("button", { name: "Normal", exact: true }).click();
  await toggles("an audition button");
  await page.keyboard.press("n");
  await page.getByRole("button", { name: "Solo Track 1" }).click();
  await page.getByRole("button", { name: "Solo Track 1" }).click();
  await toggles("a track button");
  await page.getByRole("button", { name: "Rename Track 1" }).click();
  await page.keyboard.type("a c b");
  await expect(playButton(page)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(lane(page, "a c b")).toBeVisible();
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
  await toggles("naming a track");

  // Reached with Tab, a bracket is worked with the arrow keys.
  await handle(page, "Loop start").focus();
  const [start, end] = await region(page);
  await page.keyboard.press("ArrowRight");
  expect(await region(page)).toEqual([start + 480, end]);
  await page.keyboard.press("Shift+ArrowLeft");
  expect((await region(page))[0]).toBeLessThan(start + 480);
});

test("restart goes back to the start of the passage", async ({ page }, testInfo) => {
  await open(page, testInfo);
  await dragRuler(page, 2 * BAR, 4 * BAR);
  await startLoop(page);
  await expect(page.getByTestId("position")).toHaveText(/^3\.[34]/);
  await page.keyboard.press("Shift+Space");
  await expect(page.getByTestId("position")).toHaveText(/^3\.1/);
  await expect(pause(page)).toBeVisible();
  // Without a loop it is where Play last began.
  await page.keyboard.press("Space");
  await page.keyboard.press("c");
  const view = await geometry(page);
  await page.mouse.click(view.x(6 * BAR), (await ruler(page).boundingBox())!.y + 25);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("position")).toHaveText(/^7\.[23]/);
  await page.keyboard.press("Shift+Space");
  await expect(page.getByTestId("position")).toHaveText(/^7\.1/);
});

test("speed changes the time between notes and nothing else", async ({ page }, testInfo) => {
  await open(page, testInfo);
  const loop = [2 * BAR, 3 * BAR] as const;
  await dragRuler(page, ...loop);
  await page.keyboard.press("<");
  await page.keyboard.press("<");
  await expect(speed(page)).toHaveValue("0.5");
  await page.keyboard.press("<");
  await expect(status(page)).toHaveText("Speed 50% (slowest)");
  const origin = await startLoop(page);
  await waitUntil(page, origin + 4);
  const { sounded } = await audio(page);
  expect(attacksOf(sounded, origin, origin + 4)).toEqual(
    expectedPasses(material, material.notes, loop, 1, 0.5),
  );
  // Back to full speed mid-pass: the playhead goes on from where it is.
  await expect(page.getByTestId("position")).toHaveText(/^3\.3/);
  await speed(page).selectOption("1");
  await expect(page.getByTestId("position")).toHaveText(/^3\.[34]/);
  await expect(page.getByTestId("position")).toHaveText(/^3\.4/);
  await expect(undoButton(page)).toBeDisabled();
});

test("the piano loops like the synth, also when chosen mid-pass", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    const samples: { start: number; stop: number }[] = [];
    let live = 0;
    const { start, stop } = AudioBufferSourceNode.prototype;
    const known = new WeakMap<AudioBufferSourceNode, { stop: number }>();
    AudioBufferSourceNode.prototype.start = function (when = 0, ...rest: number[]) {
      const entry = { start: when, stop: Infinity };
      samples.push(entry);
      known.set(this, entry);
      live += 1;
      // Once: Chromium can report the end of one node twice.
      this.addEventListener("ended", () => (live -= 1), { once: true });
      return start.call(this, when, ...(rest as []));
    };
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      const entry = known.get(this);
      if (entry) entry.stop = when;
      return stop.call(this, when);
    };
    Object.assign(window, { pianoLog: () => ({ samples, live }) });
  });
  const piano = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          pianoLog: () => { samples: { start: number; stop: number }[]; live: number };
        }
      ).pianoLog(),
    );
  await open(page, testInfo);
  const loop = [2 * BAR, 3 * BAR] as const;
  await dragRuler(page, ...loop);
  const origin = await startLoop(page);
  const period = secondsAt(material, BAR);
  await page.getByLabel("Playback sound").selectOption("piano");
  await expect.poll(async () => (await piano()).samples.length).toBeGreaterThan(0);
  const switched = (await audio(page)).now;
  await waitUntil(page, switched + 0.1);
  const synth = (await audio(page)).sounded;
  expect(synth.filter(({ stop }) => stop > switched + 0.1)).toEqual([]);

  // Whole passes after the change have each onset of the score once, on time.
  const pass = Math.ceil((switched - origin) / period);
  await waitUntil(page, origin + (pass + 1) * period);
  const onsets = (await piano()).samples
    .filter(({ start, stop }) => stop > start)
    .map(({ start }) => start - origin - pass * period)
    .filter((start) => start > -1e-3 && start < 2 * period - 1e-3)
    .map((start) => start.toFixed(3))
    .sort();
  const expected = [0, 1]
    .flatMap((k) =>
      inLoop(material.notes, loop).map(
        (note) => k * period + secondsAt(material, Math.max(note.startTick, loop[0]) - loop[0]),
      ),
    )
    .map((start) => start.toFixed(3))
    .sort();
  expect(onsets).toEqual(expected);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect.poll(async () => (await piano()).live).toBe(0);
});

test("scenario A: comparing a muddy harmony in its loop without stopping", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  const loop = [2 * BAR, 3 * BAR] as const;
  await dragRuler(page, ...loop);
  await box(page, [63, 54]); // the harmony and the note that muddies it
  const origin = await startLoop(page);
  const beat = secondsAt(material, 480);
  // The next whole pass is already scheduled, so what it will sound can be compared
  // with the score, beat by beat, on the clock of the very first pass.
  const expectNextPass = async (audible: readonly MaterialNote[]) => {
    await page.waitForTimeout(60);
    const { sounded, now } = await audio(page);
    const from = Math.ceil((now - origin) / beat);
    for (let index = from; index < from + 4; index += 1) {
      const tick = loop[0] + ((index % 4) + 0.55) * 480;
      const expected = audible
        .filter((note) => note.startTick <= tick && note.endTick > tick)
        .map((note) => note.pitch);
      expect(pitchesAt(sounded, origin + (index + 0.55) * beat), `beat ${index}`).toEqual(
        [...new Set(expected)].sort((x, y) => x - y),
      );
    }
  };
  const chord = part("Harmony", "Problem");
  const others = part("Bass", "Ornament");
  await expectNextPass(material.notes);
  await page.keyboard.press("i");
  await expectNextPass(chord);
  await page.keyboard.press("o");
  await expectNextPass(others);
  // Every note is still unassigned. The new mode changes the upcoming pass
  // on the same clock and the old exclude filter can be restored in place.
  await page.keyboard.press("Shift+m");
  await expectNextPass(chord);
  await page.keyboard.press("o");
  await expectNextPass(others);
  // Refine it while it plays: without the problem note, first apart and then alone.
  await box(page, [61.4, 60.6], { key: "Alt" });
  await expectNextPass([...others, ...part("Problem")]);
  await page.keyboard.press("i");
  await expectNextPass(part("Harmony"));
  await page.keyboard.press("i");
  await expectNextPass(material.notes);
  await expect(pause(page)).toBeVisible();
  expect(await region(page)).toEqual(loop);
});

test("scenario B: slowing a decorative run, extracting it and hearing both sides", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  const loop = [4 * BAR, 6 * BAR] as const;
  // Clear of the harmony that rings 90 ticks over each bar line.
  await box(page, [84, 36], { ticks: [loop[0] + 120, loop[1] - 30] });
  await chooseLoop(page, "Whole bars");
  await page.keyboard.press("<");
  await page.keyboard.press("<");
  await startLoop(page);

  // Selected by length, then trimmed with a subtractive box: only the ornament is left.
  await page.getByRole("button", { name: "Split by length" }).click();
  await page.getByRole("button", { name: /^Keep short/ }).click();
  await box(page, [70, 36], { key: "Alt" });
  const ornament = inLoop(part("Ornament"), loop);
  expect(await region(page)).toEqual(loop);
  await expect(selection(page)).toHaveText(`${ornament.length} notes selected`);
  await page.getByRole("button", { name: "New track from selection" }).click();
  await expect(lane(page, "Track 1")).toHaveAccessibleName(`Track 1, ${ornament.length} notes`);
  await expect(pause(page)).toBeVisible();

  await showing(page, "All tracks").click();
  await box(page, [86, 78], { ticks: [loop[0] + 100, loop[1] - 10] });
  await expect(selection(page)).toHaveText(`${ornament.length} notes selected`);
  await page.keyboard.press("i");
  await page.waitForTimeout(150);
  let state = await audio(page);
  const ahead = (entries: typeof state) =>
    new Set(
      entries.sounded.filter((s) => s.start > entries.now && s.stop > s.start).map((s) => s.pitch),
    );
  expect([...ahead(state)].every((pitch) => pitches(ornament).has(pitch))).toBe(true);
  expect(ahead(state).size).toBeGreaterThan(0);
  await page.keyboard.press("o");
  await page.waitForTimeout(150);
  state = await audio(page);
  expect([...ahead(state)].some((pitch) => pitches(ornament).has(pitch))).toBe(false);
  await page.keyboard.press(">");
  await page.keyboard.press(">");
  await expect(speed(page)).toHaveValue("1");
  await expect(pause(page)).toBeVisible();
});

test("scenario C: refining a focused part keeps the loop going, there and back", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await newTrack(page, "Bass", 1);
  await box(page, [50, 34]);
  await page.keyboard.press("x");
  await dragRuler(page, 2 * BAR, 4 * BAR);
  await startLoop(page);
  const loop = await region(page);
  await page.keyboard.press("f");
  await expect(focusedTrack(page)).toBeVisible();
  await expect(pause(page)).toBeVisible();
  expect(await region(page)).toEqual(loop);
  await expect(page.getByTestId("loop-shade")).toBeVisible();
  await page
    .getByRole("group", { name: "Ghost notes" })
    .getByRole("button", { name: "Both" })
    .click();

  // Transpose two notes of the loop while it plays: the next pass has the new pitch.
  await box(page, [44, 42], { ticks: [2 * BAR, 4 * BAR] });
  await expect(selection(page)).toHaveText("2 notes selected");
  await page.keyboard.press("e");
  await page.keyboard.press("Alt+ArrowUp");
  await expect
    .poll(async () => {
      const { sounded, now } = await audio(page);
      return sounded.some(({ pitch, start }) => pitch === 44 && start > now - 1);
    })
    .toBe(true);
  const { sounded, now } = await audio(page);
  expect(sounded.filter(({ pitch, start }) => pitch === 43 && start > now)).toEqual([]);
  await page.keyboard.press("e");
  await expect(pause(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await leaveButton(page).click();
  expect(await region(page)).toEqual(loop);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
  await expect(pause(page)).toBeVisible();
});

test("scenario D: moving notes to another track, compared with undo, inside the loop", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await newTrack(page, "Bass", 1);
  await box(page, [63, 34]); // the bass and, wrongly, the harmony
  await page.keyboard.press("x");
  await newTrack(page, "Harmony", 2);
  await page.keyboard.press("1");
  await expect(destination(page)).toContainText("Bass");
  await dragRuler(page, 2 * BAR, 3 * BAR);
  await page.getByRole("button", { name: "Solo Bass" }).click();
  await startLoop(page);
  const upcoming = async () => {
    await page.waitForTimeout(150);
    const { sounded, now } = await audio(page);
    return [...new Set(sounded.filter((s) => s.start > now).map((s) => s.pitch))].sort(
      (a, b) => a - b,
    );
  };
  expect(await upcoming()).toEqual([36, 43, 55, 59, 61, 62]);
  await showing(page, "All tracks").click();
  await box(page, [63, 54]);
  await page.keyboard.press("t");
  await page.keyboard.press("2");
  await expect(status(page)).toContainText("to Harmony");
  expect(await upcoming()).toEqual([36, 43]);
  await page.keyboard.press("Control+z");
  expect(await upcoming()).toEqual([36, 43, 55, 59, 61, 62]);
  await page.keyboard.press("Control+Shift+z");
  expect(await upcoming()).toEqual([36, 43]);
  expect(await region(page)).toEqual([2 * BAR, 3 * BAR]);
  await expect(pause(page)).toBeVisible();
  await expect(roll(page)).toBeVisible();
});

test("an empty or muted loop says why it is silent, and a new file has no loop", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await box(page, [50, 34], { ticks: [6 * BAR, 7 * BAR] });
  await dragRuler(page, 2 * BAR, 3 * BAR);
  await startLoop(page);
  await page.keyboard.press("i");
  await expect(status(page)).toContainText("The selected notes are outside the loop");
  await page.keyboard.press("i");
  await expect(status(page)).not.toContainText("outside the loop");

  const other = testInfo.outputPath("other.mid");
  const { encodeMaterial } = await import("../src/features/extraction/extractionTestMaterial");
  const { writeFile } = await import("node:fs/promises");
  page.on("dialog", (dialog) => void dialog.accept()); // replacing unsaved work
  await writeFile(other, encodeMaterial({ ...material, fileName: "other.mid" }));
  await chooseFile(
    page,
    () => page.getByRole("button", { name: /^(Import|Open).*MIDI/ }).click(),
    other,
  );
  await expect(page.getByText("other.mid").first()).toBeVisible();
  await expect(band(page)).toHaveCount(0);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
});

test("a pattern preview sounds once, and the loop shown as waiting returns after it", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await dragRuler(page, 6 * BAR, 7 * BAR);
  await box(page, [84, 78], { ticks: [100, BAR - 10] });
  await expect(selection(page)).toHaveText("8 notes selected");
  await page.getByRole("button", { name: "Find similar" }).click();
  const panel = page.getByRole("region", { name: "Pattern search" });
  await expect(panel.getByRole("status")).toContainText("ranked match");
  await panel.getByRole("button", { name: "Audition seed" }).click();
  await expect(page.getByLabel("Listen to")).toHaveValue("pattern");
  // Nothing on screen claims that what is heard is the loop.
  await expect(page.locator(".loop-control.on")).toHaveCount(0);
  await expect(page.getByTestId("loop-shade")).toHaveCount(0);
  await expect(playButton(page)).toBeVisible({ timeout: 5_000 });
  expect((await audio(page)).sounded).toHaveLength(8);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.locator(".loop-control.on")).toHaveCount(1);
  await chooseLoop(page, "Show the loop"); // the preview scrolled to its own notes
  await expect(page.getByTestId("loop-shade")).toBeVisible();
  expect(await region(page)).toEqual([6 * BAR, 7 * BAR]);
});

test("the loop returns with a saved session, and leaves with the separation editor and back", async ({
  page,
}, testInfo) => {
  await open(page, testInfo);
  await dragRuler(page, 2 * BAR, 4 * BAR);
  await page.keyboard.press("c");
  await page.getByRole("button", { name: "← Separation editor" }).click();
  await expect(page.getByText(/^Loop 0:04-0:08/)).toBeVisible();
  await page.getByRole("button", { name: "Part extraction" }).click();
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("c");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save session" }).click();
  const path = testInfo.outputPath("loop.cvsproj");
  await (await download).saveAs(path);
  await page.reload();
  page.on("dialog", (dialog) => void dialog.accept());
  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Open session" }).first().click(),
    path,
  );
  await expect(band(page)).toBeVisible();
  expect(await region(page)).toEqual([2 * BAR, 4 * BAR]);
  await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");
});

for (const [width, height, scale] of [
  [1280, 720, 1],
  [1440, 900, 1],
  [1920, 1080, 1],
  [1440, 900, 2],
] as const) {
  test.describe(`${width}x${height} at ${scale}x`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: scale });
    test("the transport shows loop, sound, speed and state without crowding", async ({
      page,
    }, testInfo) => {
      await open(page, testInfo);
      await newTrack(page, "Bass", 1);
      await box(page, [50, 34]);
      await page.keyboard.press("x");
      await dragRuler(page, 2 * BAR, 4 * BAR);
      await showing(page, "All tracks").click();
      await box(page, [63, 54]);
      await page.keyboard.press("o");
      await page.keyboard.press("<");
      await startLoop(page);
      const bar = page.locator(".extraction-toolbar");
      for (const text of ["Pause", "3.1 – 5.1"]) await expect(bar).toContainText(text);
      await expect(speed(page)).toHaveValue("0.75");
      await expect(page.getByTestId("audition-count")).toBeVisible();
      const inside = await bar.evaluate((element) => {
        const outer = element.getBoundingClientRect();
        const boxes = [
          ...element.querySelectorAll("button, select, output, .extraction-position"),
        ].map((child) => child.getBoundingClientRect());
        return {
          height: outer.height,
          fits: boxes.every((b) => b.left >= outer.left && b.right <= outer.right + 0.5),
          overlaps: boxes.some((a, i) =>
            boxes.some(
              (b, j) =>
                j > i &&
                a.left < b.right - 1.5 &&
                b.left < a.right - 1.5 &&
                a.top < b.bottom - 1.5 &&
                b.top < a.bottom - 1.5,
            ),
          ),
        };
      });
      expect(inside.fits).toBe(true);
      expect(inside.overlaps).toBe(false);
      expect(inside.height).toBeLessThan(50); // one row, with the loop, speed and count showing
      expect((await roll(page).boundingBox())!.height).toBeGreaterThan(height * 0.25);
      await page.screenshot({ path: testInfo.outputPath(`loop-${width}-${scale}x.png`) });
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Focus Bass" }).click();
      await expect(focusedTrack(page)).toBeVisible();
      await expect(page.getByTestId("loop-shade")).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`focus-${width}-${scale}x.png`) });
    });
  });
}
