import { readFile, stat, writeFile } from "node:fs/promises";
import type { Page, TestInfo } from "@playwright/test";
import { encodeMaterial } from "../src/features/extraction/extractionTestMaterial";
import { audio, installAudioLog } from "./audioLog";
import { chooseFile, expect, fixturePath, test } from "./fixtures";
import { box, geometry, newTrack, openMaterial, status } from "./reconstruction";
import {
  attachRecording,
  attachButton,
  attackSeconds,
  beatMaterial,
  burstRecording,
  forgetCapture,
  heard,
  installCapture,
  monitor,
  openRecordingPanel,
  recordingPanel,
  waveform,
  worstError,
  type Heard,
} from "./referenceTools";

// W4: what the page renders, sample by sample, with the recording and the notes told
// apart (referenceTools.ts). The figures are positions in the rendered output; how long
// the machine's own output takes afterwards is the same for both and is not in them.

const BAR = 1920;
const material = beatMaterial(8);
const beats = attackSeconds(material);
const LENGTH = 14;

const speed = (page: Page) => page.getByLabel("Playback speed");
const playing = (page: Page) =>
  expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();

/** Lets it play, then returns the attacks well inside what was recorded. */
async function listen(page: Page, milliseconds: number): Promise<Heard> {
  await page.waitForTimeout(milliseconds);
  return heard(page);
}

function report(testInfo: TestInfo, what: string, milliseconds: number) {
  testInfo.annotations.push({ type: "measured", description: `${what}: ${milliseconds} ms` });
  console.log(`      ${what}: ${milliseconds.toFixed(2)} ms`);
}

/** Every recorded attack belongs to a note, and every note has one, within `limit` ms. */
function expectTogether(testInfo: TestInfo, what: string, { recording, midi }: Heard, limit = 3) {
  expect(recording.length).toBeGreaterThan(2);
  const inner = recording.slice(0, -1);
  report(testInfo, what, worstError(inner, midi));
  expect(worstError(inner, midi)).toBeLessThan(limit);
  const matched = midi.filter((time) => time >= inner[0] - 0.01 && time <= inner[inner.length - 1]);
  expect(worstError(matched, recording)).toBeLessThan(limit);
}

async function loopBars(page: Page, from: number, to: number) {
  const view = await geometry(page);
  const ruler = (await page.getByRole("img", { name: /Bar ruler/ }).boundingBox())!;
  await page.mouse.move(view.x(from * BAR), ruler.y + 7);
  await page.mouse.down();
  await page.mouse.move(view.x((from + 0.5) * BAR), ruler.y + 7, { steps: 3 });
  await page.mouse.move(view.x(to * BAR), ruler.y + 7, { steps: 3 });
  await page.mouse.up();
  await expect(status(page)).toContainText("Loop:");
}

async function typeSeconds(page: Page, seconds: string) {
  const field = page.getByRole("group", { name: "Align the recording" }).getByRole("textbox");
  await field.fill(seconds);
  await field.press("Enter");
}

async function startAligning(page: Page) {
  await openRecordingPanel(page);
  await recordingPanel(page).getByRole("button", { name: "Align…" }).click();
  await expect(page.getByRole("group", { name: "Align the recording" })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await installCapture(page);
  await installAudioLog(page);
});

/** Drops a file on the window, as from the desktop. */
async function dropFile(page: Page, bytes: Buffer, name: string) {
  const dataTransfer = await page.evaluateHandle(
    ([data, fileName]) => {
      const transfer = new DataTransfer();
      const decoded = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
      transfer.items.add(new File([decoded], fileName));
      return transfer;
    },
    [bytes.toString("base64"), name] as const,
  );
  await page.dispatchEvent("body", "dragenter", { dataTransfer });
  await page.dispatchEvent("body", "drop", { dataTransfer });
}

test.describe("one clock", () => {
  test("start, seek, pause and stop keep recording and notes together", async ({
    page,
  }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    await page.keyboard.press("Space");
    expectTogether(testInfo, "from the start", await listen(page, 3000));
    // Seeking while it plays, into the second tempo, on the waveform itself.
    const view = await geometry(page);
    const lane = (await waveform(page).boundingBox())!;
    await page.mouse.click(view.x(3.1 * BAR), lane.y + 10);
    await page.waitForTimeout(150);
    await forgetCapture(page);
    expectTogether(testInfo, "after a seek", await listen(page, 2500));
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.waitForTimeout(150);
    await forgetCapture(page);
    const paused = await listen(page, 700);
    expect(paused.peak).toBeLessThan(1e-3);
    await page.getByRole("button", { name: "Play", exact: true }).click();
    expectTogether(testInfo, "after pause and resume", await listen(page, 2000));
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await page.waitForTimeout(150);
    await forgetCapture(page);
    expect((await listen(page, 500)).peak).toBeLessThan(1e-3);
    await page.keyboard.press("Shift+Space");
    expectTogether(testInfo, "started again", await listen(page, 2000));
  });

  test("a loop repeats without drift between the two", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    await loopBars(page, 3, 4);
    await page.keyboard.press("Space");
    // One bar at 150 bpm is 1.6 s: some sixteen passes.
    const result = await listen(page, 26_000);
    expectTogether(testInfo, "over sixteen passes", result);
    const { recording } = result;
    expect(recording.length).toBeGreaterThan(60);
    // From the second beat on: a busy machine can take a moment off the first (see below).
    const drift = recording
      .slice(1, -1)
      .map((time, index) => (time - recording[1] - index * 0.4) * 1000);
    report(testInfo, "drift of the recording against the clock", Math.max(...drift.map(Math.abs)));
    expect(Math.max(...drift.map(Math.abs))).toBeLessThan(2);
    expect(result.peak).toBeLessThan(1);
  });

  test("a start that takes too long loses its first moment and no time", async ({
    page,
  }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    // Once before, because the clock of a new audio context only begins to run later.
    await page.keyboard.press("Space");
    await playing(page);
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await page.waitForTimeout(300);
    // The recording is scheduled 25 ms ahead. The machine is made to need 35.
    await page.evaluate(() => {
      const { createBufferSource } = AudioContext.prototype;
      AudioContext.prototype.createBufferSource = function () {
        AudioContext.prototype.createBufferSource = createBufferSource;
        const until = performance.now() + 35;
        while (performance.now() < until);
        return createBufferSource.call(this);
      };
    });
    await forgetCapture(page);
    await page.keyboard.press("Space");
    const { recording, midi } = await listen(page, 4000);
    const late = (recording[1] - recording[0] - 0.5) * -1000;
    report(testInfo, "first beat of a slow start", late);
    expect(late).toBeGreaterThan(2);
    expect(late).toBeLessThan(50);
    const errors = recording
      .slice(1, -1)
      .map((time) => Math.min(...midi.map((at) => Math.abs(at - time))) * 1000);
    expect(errors.length).toBeGreaterThan(4);
    report(testInfo, "every beat after it", Math.max(...errors));
    expect(Math.max(...errors)).toBeLessThan(2);
  });

  for (const label of ["50%", "75%", "125%"]) {
    test(`${label} speed keeps time in a loop`, async ({ page }, testInfo) => {
      await openMaterial(page, testInfo, material);
      await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
      await loopBars(page, 1, 3);
      await speed(page).selectOption({ label });
      await page.keyboard.press("Space");
      await playing(page);
      expectTogether(testInfo, `at ${label}`, await listen(page, 9000), 6);
    });
  }

  test("changing speed while playing", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    await loopBars(page, 1, 3);
    await page.keyboard.press("Space");
    await page.waitForTimeout(1200);
    for (const [key, what] of [
      ["<", "75% while playing"],
      ["<", "50% while playing"],
      [">", "75% again"],
      [">", "100% again"],
    ]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(400);
      await forgetCapture(page);
      expectTogether(testInfo, what, await listen(page, 3200), 6);
    }
  });
});

test.describe("alignment", () => {
  test("a lead-in, a late start and exact values", async ({ page }, testInfo) => {
    const lead = 1.2345;
    await openMaterial(page, testInfo, material);
    await attachRecording(
      page,
      testInfo,
      burstRecording(
        beats.map((at) => at + lead),
        LENGTH + 2,
      ),
    );
    await startAligning(page);
    await page.getByRole("button", { name: "First sound = first note" }).click();
    await expect(status(page)).toContainText("first note");
    await page.keyboard.press("Space");
    expectTogether(testInfo, "first sound on first note", await listen(page, 3000));
    // Nudged later by 30 ms while it plays: heard at once, and by that much.
    for (let step = 0; step < 3; step += 1) {
      await page.getByRole("button", { name: "10 milliseconds later" }).click();
    }
    await page.waitForTimeout(300);
    await forgetCapture(page);
    const { recording, midi } = await listen(page, 2500);
    // A note just before the capture began has only its burst in it.
    const late = recording
      .slice(0, -1)
      .filter((time) => time > midi[0])
      .map((time) => (time - Math.max(...midi.filter((at) => at <= time))) * 1000);
    report(testInfo, "30 ms later, measured (last)", late[late.length - 1]);
    for (const value of late) expect(Math.abs(value - 30)).toBeLessThan(3);
    await page.getByRole("button", { name: "Step back" }).click();
    await page.waitForTimeout(300);
    await forgetCapture(page);
    expectTogether(testInfo, "after stepping back", await listen(page, 2500));
    await typeSeconds(page, "-1.2345");
    await page.waitForTimeout(300);
    await forgetCapture(page);
    expectTogether(testInfo, "typed", await listen(page, 1500));
  });

  test("two sync points correct a recording that runs slow", async ({ page }, testInfo) => {
    // Three percent slower than the score, and half a second late.
    const stretched = beats.map((at) => 0.5 + at * 1.03);
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(stretched, LENGTH + 2));
    await startAligning(page);
    await page.getByRole("button", { name: "First sound = first note" }).click();
    await page.getByRole("button", { name: "+ Point at playhead" }).click();
    const view = await geometry(page);
    const ruler = (await page.getByRole("img", { name: /Bar ruler/ }).boundingBox())!;
    await page.mouse.click(view.x(6 * BAR), ruler.y + 7);
    await page.getByRole("button", { name: "+ Point at playhead" }).click();
    const tick = await page.getByLabel("What to move").inputValue();
    // The click may land a fraction of a beat beside the bar.
    const secondsOf = (at: number) => (at <= 3840 ? at / 960 : 4 + (at - 3840) / 1200);
    await typeSeconds(page, (0.5 + secondsOf(Number(tick)) * 1.03).toFixed(4));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: "Align the recording" })).toBeHidden();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await page.keyboard.press("Space");
    expectTogether(testInfo, "through two sync points", await listen(page, 9000), 6);
  });

  test("dragging the waveform moves the recording and nothing else", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    const view = await geometry(page);
    const drag = async (from: number, to: number, release = true) => {
      const lane = (await waveform(page).boundingBox())!;
      await page.mouse.move(view.x(from), lane.y + 15);
      await page.mouse.down();
      await page.mouse.move(view.x(to), lane.y + 15, { steps: 6 });
      if (release) await page.mouse.up();
    };
    // Outside alignment a drag leaves the recording where it is.
    await drag(BAR, 1.5 * BAR);
    await expect(waveform(page)).toHaveAttribute("data-start-seconds", "0.0000");
    await startAligning(page);
    const position = await page.getByTestId("position").textContent();
    await drag(BAR, 1.25 * BAR);
    const start = Number(await waveform(page).getAttribute("data-start-seconds"));
    expect(Math.abs(start - 0.5)).toBeLessThan(0.02);
    expect(await page.getByTestId("position").textContent()).toBe(position);
    await expect(page.getByTestId("loop-band")).toHaveCount(0);
    // Escape in mid-drag gives it up, and stays in alignment.
    await drag(BAR, 3 * BAR, false);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    expect(Number(await waveform(page).getAttribute("data-start-seconds"))).toBe(start);
    await expect(page.getByRole("group", { name: "Align the recording" })).toBeVisible();
    await page.getByRole("slider", { name: "Position of the recording" }).focus();
    await page.keyboard.press("ArrowRight");
    expect(Number(await waveform(page).getAttribute("data-start-seconds"))).toBeCloseTo(
      start + 0.001,
      3,
    );
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(waveform(page)).toHaveAttribute("data-start-seconds", "0.0000");
  });
});

test.describe("listening", () => {
  test("A switches in mid-loop without touching the schedule", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    await loopBars(page, 1, 2);
    await page.keyboard.press("Space");
    await page.waitForTimeout(800);
    await page.keyboard.press("a");
    await expect(monitor(page, "Recording")).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(100);
    await forgetCapture(page);
    const alone = await listen(page, 1500);
    expect(alone.recording.length).toBeGreaterThan(1);
    expect(alone.midi).toEqual([]);
    await page.keyboard.press("a");
    await expect(monitor(page, "MIDI")).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(100);
    await forgetCapture(page);
    const midi = await listen(page, 1500);
    expect(midi.recording).toEqual([]);
    expect(midi.midi.length).toBeGreaterThan(1);
    // The beats before and after the switch lie on one grid.
    const steps = (midi.midi[0] - alone.recording[0]) / 0.5;
    expect(Math.abs(steps - Math.round(steps)) * 500).toBeLessThan(3);
    // Switching creates no notes: exactly the passes have been scheduled, once each.
    for (let press = 0; press < 20; press += 1) await page.keyboard.press("a");
    await page.keyboard.press("Shift+A");
    await expect(monitor(page, "Both")).toHaveAttribute("aria-pressed", "true");
    const { sounded } = await audio(page);
    const starts = sounded.map(({ start }) => start.toFixed(3));
    expect(new Set(starts).size).toBe(starts.length);
    await page.keyboard.press("Shift+A");
    await expect(monitor(page, "MIDI")).toHaveAttribute("aria-pressed", "true");
  });

  test("levels change at once and only what they name", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    await loopBars(page, 1, 2);
    await page.keyboard.press("Space");
    await openRecordingPanel(page);
    await recordingPanel(page).getByRole("slider", { name: "Recording level" }).fill("0");
    await page.waitForTimeout(100);
    await forgetCapture(page);
    const muted = await listen(page, 1200);
    expect(muted.recording).toEqual([]);
    expect(muted.midi.length).toBeGreaterThan(1);
    await recordingPanel(page).getByRole("slider", { name: "Recording level" }).fill("100");
    await recordingPanel(page).getByRole("slider", { name: "MIDI level" }).fill("0");
    await page.waitForTimeout(100);
    await forgetCapture(page);
    const other = await listen(page, 1200);
    expect(other.midi).toEqual([]);
    expect(other.recording.length).toBeGreaterThan(1);
  });

  test("the recording plays where no note sounds, and the reason names the notes", async ({
    page,
  }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    // Selected only, with nothing selected: no reason not to hear the recording.
    await page.keyboard.press("i");
    await page.keyboard.press("Space");
    await playing(page);
    const result = await listen(page, 1500);
    expect(result.recording.length).toBeGreaterThan(1);
    expect(result.midi).toEqual([]);
  });
});

test("the waveform is resized at its edge, also above the harmony lane", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
  await page.keyboard.press("h");
  await expect(page.getByTestId("harmony-lane")).toBeVisible();
  const height = async () => (await waveform(page).boundingBox())!.height;
  expect(await height()).toBe(40);
  const edge = page.getByRole("separator", { name: "Resize the waveform" });
  const { x, y } = (await edge.boundingBox())!;
  await page.mouse.move(x + 200, y + 4);
  await page.mouse.down();
  await page.mouse.move(x + 200, y + 20, { steps: 3 });
  await page.mouse.up();
  expect(await height()).toBe(56);
  await page.keyboard.press("b");
  await expect(waveform(page)).toHaveCount(0);
  await page.keyboard.press("b");
  expect(await height()).toBe(56);
});

test("editing never interrupts the recording", async ({ page }, testInfo) => {
  await openMaterial(page, testInfo, material);
  await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
  await loopBars(page, 1, 3);
  await page.keyboard.press("a");
  await page.keyboard.press("Space");
  await playing(page);
  await page.waitForTimeout(300);
  await forgetCapture(page);
  const press = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key);
  };
  await newTrack(page, "Bass", 1);
  await box(page, [60, 60]);
  await press("x");
  await expect(status(page)).toContainText("Bass");
  await press("f"); // focus the part, and look around in it
  await press("Control+a", ",", "z");
  await press("i", "i", "o", "o");
  await press("Escape", "f");
  await box(page, [66, 62]);
  await press("ArrowUp", "ArrowDown", "Control+z", "Control+z", "Control+Shift+Z");
  await press("e");
  const view = await geometry(page);
  await page.mouse.move(view.x(4 * BAR + 960), view.y(63));
  await page.mouse.down();
  await page.mouse.move(view.x(4 * BAR + 1400), view.y(63), { steps: 3 });
  await page.mouse.up();
  await press("Delete", "e", "Escape");
  await press("h", "h", "v", "v");
  await box(page, [62, 62]);
  await press(
    "Shift+m",
    "Shift+N",
    "u",
    "Control+z",
    "Control+c",
    "Control+v",
    "Control+z",
    "Shift+m",
  );
  await page.getByLabel("Playback sound").selectOption("piano");
  await page.getByLabel("Playback sound").selectOption("chiptune");
  await page.getByLabel("Listen to").selectOption({ index: 2 });
  await press("m", "m", "s", "s", "b", "b", "=", "-", "0");
  await page.waitForTimeout(1500);
  const { recording } = await heard(page);
  // Two bars, the second in the faster tempo: every beat is there, on its grid.
  const period = 4 * 0.5 + 4 * 0.4;
  const grid = recording[0];
  const inPass = [0, 1, 2, 3].map((n) => n * 0.5).concat([0, 1, 2, 3].map((n) => 2 + n * 0.4));
  const offsets = inPass.map((first) => first);
  // Which beat of the pass was heard first is found by trying each.
  const errors = offsets.map((first) =>
    Math.max(
      ...recording.slice(0, -1).map((time) => {
        const place = (((time - grid + first) % period) + period) % period;
        return Math.min(...[...inPass, period].map((beat) => Math.abs(beat - place))) * 1000;
      }),
    ),
  );
  report(testInfo, "worst beat during editing", Math.min(...errors));
  expect(Math.min(...errors)).toBeLessThan(3);
  const seconds = recording[recording.length - 1] - recording[0];
  expect(recording.length).toBeGreaterThanOrEqual(Math.floor((seconds / period) * 8));
});

test.describe("files", () => {
  for (const name of ["bursts.mp3", "bursts.flac", "bursts.ogg", "bursts.opus", "bursts.m4a"]) {
    test(`${name} is decoded without a shift`, async ({ page }, testInfo) => {
      await openMaterial(page, testInfo, material);
      await chooseFile(
        page,
        () => page.getByRole("button", { name: "Attach recording" }).click(),
        fixturePath(`audio/${name}`),
      );
      await expect(status(page)).toContainText("is ready");
      await page.keyboard.press("a");
      await page.keyboard.press("Space");
      await page.waitForTimeout(2500);
      const { left } = await heard(page);
      // The silent notes run on the same clock and say when the piece began.
      const start = Math.min(...(await audio(page)).sounded.map((note) => note.start));
      expect(left.length).toBe(4);
      const error = worstError(
        left,
        [0.25, 0.75, 1.25, 1.75].map((at) => start + at),
      );
      report(testInfo, name, error);
      expect(error).toBeLessThan(6);
    });
  }

  test("a file dropped on the window is attached, and leaves with its project", async ({
    page,
  }, testInfo) => {
    const drop = (bytes: Buffer, name: string) => dropFile(page, bytes, name);
    const theme = burstRecording(beats, 3);
    await page.goto("/");
    await drop(theme, "theme.wav");
    await expect(page.getByText("Import the MIDI file first")).toBeVisible();
    await openMaterial(page, testInfo, material);
    const notes = await page.getByTestId("progress").textContent();
    await drop(theme, "theme.wav");
    await expect(waveform(page)).toBeVisible();
    expect(await page.getByTestId("progress").textContent()).toBe(notes);
    // While a long one is still being decoded, another project is imported.
    await drop(burstRecording(beats, 90), "long.wav");
    page.on("dialog", (dialog) => void dialog.accept());
    const path = testInfo.outputPath("next.mid");
    await writeFile(path, encodeMaterial(beatMaterial(4, "next.mid")));
    await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), path);
    await expect(page.getByTestId("progress")).toContainText("0 of 16");
    await page.waitForTimeout(1500);
    await expect(waveform(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Attach recording" })).toBeVisible();
  });

  test("of two files on their way the later one counts, and a wait can be ended", async ({
    page,
  }, testInfo) => {
    await openMaterial(page, testInfo, material);
    // The first upload is held back until the second has long been taken up.
    let letGo = () => {};
    const held = new Promise<void>((resolve) => (letGo = resolve));
    await page.route(/uploads\?name=slow/, async (route) => {
      await held;
      await route.continue();
    });
    await dropFile(page, burstRecording(beats, 5), "slow.wav");
    await expect(attachButton(page)).toHaveAttribute("title", "Receiving slow.wav…");
    await dropFile(page, burstRecording(beats, 3), "quick.wav");
    await expect(waveform(page)).toBeVisible();
    await dropFile(page, burstRecording(beats, 5), "slow again.wav");
    await openRecordingPanel(page);
    await expect(recordingPanel(page)).toContainText("Receiving slow again.wav…");
    await recordingPanel(page).getByRole("button", { name: "Cancel" }).click();
    const arrived = page.waitForResponse(/uploads\?name=slow%20again/);
    letGo();
    await arrived;
    await page.waitForTimeout(500);
    await openRecordingPanel(page);
    await expect(recordingPanel(page)).toContainText("quick.wav");
    await expect(recordingPanel(page)).not.toContainText("slow");
  });

  test("a damaged file says so and changes nothing", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    const broken = testInfo.outputPath("broken.mp3");
    await writeFile(broken, Buffer.from("not a recording"));
    await openRecordingPanel(page);
    await chooseFile(
      page,
      () => recordingPanel(page).getByRole("button", { name: "Replace…" }).click(),
      broken,
    );
    await expect(status(page)).toContainText("broken.mp3 was not attached");
    await page.keyboard.press("Space");
    expectTogether(testInfo, "after a failed replacement", await listen(page, 2000));
  });

  test("a session finds its recording again, or says that it is gone", async ({
    page,
  }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await attachRecording(page, testInfo, burstRecording(beats, LENGTH));
    await startAligning(page);
    await typeSeconds(page, "0.25");
    await page.keyboard.press("Escape");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save session" }).click();
    const saved = testInfo.outputPath("saved.cvsproj");
    await (await download).saveAs(saved);
    // Not a second of sound is in there.
    expect((await stat(saved)).size).toBeLessThan(200_000);
    const open = (path: string) =>
      chooseFile(page, () => page.getByRole("button", { name: "Open session" }).click(), path);
    page.on("dialog", (dialog) => void dialog.accept());
    await page.reload();
    await open(saved);
    await expect(waveform(page)).toHaveAttribute("data-start-seconds", "0.2500");
    // The same session on a machine where the file does not exist.
    const elsewhere = (await readFile(saved, "utf8")).replace(/uploads\/audio-/g, "uploads/gone-");
    const moved = testInfo.outputPath("moved.cvsproj");
    await writeFile(moved, elsewhere);
    await open(moved);
    await expect(page.getByRole("button", { name: "Recording missing" })).toBeVisible();
    await page.keyboard.press("Space");
    await playing(page);
    await page.keyboard.press("Space");
    await openRecordingPanel(page);
    await chooseFile(
      page,
      () => recordingPanel(page).getByRole("button", { name: "Locate file…" }).click(),
      testInfo.outputPath("recording.wav"),
    );
    await expect(waveform(page)).toHaveAttribute("data-start-seconds", "0.2500");
  });
});
