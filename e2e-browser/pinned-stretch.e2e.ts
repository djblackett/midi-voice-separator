import type { Page } from "@playwright/test";
import { noteFacts, type Material } from "../src/features/extraction/extractionTestMaterial";
import { attacksOf, audio, expectedPasses, installAudioLog } from "./audioLog";
import { expect, test } from "./fixtures";
import {
  box,
  exportParts,
  geometry,
  newTrack,
  openMaterial,
  selection,
  showing,
  status,
  undoButton,
} from "./reconstruction";
import {
  attachRecording,
  attackSeconds,
  beatMaterial,
  burstRecording,
  heard,
  installCapture,
  worstError,
} from "./referenceTools";
import {
  BAR,
  clickHalf,
  dragNote,
  grip,
  layer,
  MELODY,
  notice,
  offerExperiments,
  phraseMaterial,
  PPQ,
  stretchPhrase,
  strip,
  summary,
} from "./stretch";

// Pinned time stretching (docs/musical-sculpting.md), as a musician uses it, with what
// was changed read back from the exported file by an independent reader.

const PHRASE = 2 * BAR;
const material = phraseMaterial();

test.beforeEach(({ page }) => offerExperiments(page));

/** The phrase's notes as they should be exported: bars 3 and 4, by pitch. */
type Times = Readonly<Record<number, readonly [number, number]>>;
const withPhrase = (from: Material, times: Times) =>
  noteFacts(
    from.notes.map((note) => {
      const time = note.startTick >= PHRASE && note.startTick < 4 * BAR && times[note.pitch];
      return time && note.channel === 0 ? { ...note, startTick: time[0], endTick: time[1] } : note;
    }),
  );
const exported = async (page: Page, path: string) =>
  noteFacts((await exportParts(page, path)).flatMap(({ notes }) => notes));

/** Beat five of the phrase half a beat late: four beats take 2160 ticks, four take 1680. */
const LATE: Times = Object.fromEntries(
  MELODY.map((pitch, beat) => {
    const at = (index: number) => PHRASE + (index <= 4 ? index * 540 : 2160 + (index - 4) * 420);
    return [pitch, [at(beat), at(beat + 1)]];
  }),
);

test("a phrase gives way around one dragged note, and becomes one step in the history", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await stretchPhrase(page);
  await expect(summary(page)).toHaveText("0 of 8 change");
  await dragNote(page, MELODY[4], 3 * BAR, 240, { release: false });
  // Counted while it is dragged, and not yet a change of the document.
  await expect(summary(page)).toHaveText("8 of 8 change");
  await page.mouse.up();
  await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(3 * BAR + 240));
  await expect(undoButton(page)).toBeDisabled();
  expect(await exported(page, testInfo.outputPath("preview.mid"))).toEqual(
    noteFacts(material.notes),
  );

  await page.keyboard.press("Enter");
  await expect(strip(page)).toHaveCount(0);
  await expect(status(page)).toHaveText("Stretch 8 notes in time");
  await expect(selection(page)).toHaveText("8 notes selected");
  expect(await exported(page, testInfo.outputPath("applied.mid"))).toEqual(
    withPhrase(material, LATE),
  );
  await undoButton(page).click();
  await expect(undoButton(page)).toBeDisabled();
  await expect(selection(page)).toHaveText("8 notes selected");
  expect(await exported(page, testInfo.outputPath("undone.mid"))).toEqual(
    noteFacts(material.notes),
  );
  await page.keyboard.press("Control+Shift+Z");
  expect(await exported(page, testInfo.outputPath("redone.mid"))).toEqual(
    withPhrase(material, LATE),
  );
});

test("Escape abandons a drag, then the tool, and the work can be picked up again", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await stretchPhrase(page);
  await dragNote(page, MELODY[4], 3 * BAR, 240);
  await dragNote(page, MELODY[2], PHRASE + 2 * 540, 200, { release: false });
  await expect(grip(page, PHRASE + 2 * PPQ)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(grip(page, PHRASE + 2 * PPQ)).toHaveCount(0);
  await page.mouse.up();
  await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(3 * BAR + 240));
  await expect(layer(page)).toHaveAttribute("data-changed", "8");

  // A cancelled pointer (a touch taken over by the system) is abandoned the same way.
  await dragNote(page, MELODY[2], PHRASE + 2 * 540, 200, { release: false });
  await layer(page).dispatchEvent("pointercancel", { pointerId: 1 });
  await page.mouse.up();
  await expect(grip(page, PHRASE + 2 * PPQ)).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(strip(page)).toHaveCount(0);
  await expect(status(page)).toContainText("every note is as it was");
  await expect(selection(page)).toHaveText("8 notes selected");
  await expect(undoButton(page)).toBeDisabled();
  expect(await exported(page, testInfo.outputPath("left.mid"))).toEqual(noteFacts(material.notes));

  await page.keyboard.press("Shift+T");
  await expect(summary(page)).toHaveText("8 of 8 change");
  await strip(page)
    .getByRole("button", { name: /^Apply/ })
    .click();
  expect(await exported(page, testInfo.outputPath("resumed.mid"))).toEqual(
    withPhrase(material, LATE),
  );
});

test("a start, an end, a whole note and a time are held, each in its own way", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await stretchPhrase(page);
  const beat = (index: number) => PHRASE + index * PPQ;
  // Beat 3 is held whole, by its two halves; the end of beat 6 alone.
  await clickHalf(page, MELODY[2], [beat(2), beat(3)], "start");
  await clickHalf(page, MELODY[2], [beat(2), beat(3)], "end");
  await expect(strip(page).getByRole("button", { name: "Whole" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await clickHalf(page, MELODY[5], [beat(5), beat(6)], "end");
  await expect(strip(page).getByRole("button", { name: "End" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(strip(page).getByRole("button", { name: "Start" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(summary(page)).toHaveText("0 of 8 change, 2 held");
  await dragNote(page, MELODY[4], beat(4), 240);
  // Nothing before the held start moved; the held note did not change at all.
  const expected: Times = {
    [MELODY[3]]: [beat(3) + 120, beat(4) + 240],
    [MELODY[4]]: [beat(4) + 240, beat(5) + 180],
    [MELODY[5]]: [beat(5) + 180, beat(6)],
    [MELODY[6]]: [beat(6) + 120, beat(7) + 60],
    [MELODY[7]]: [beat(7) + 60, beat(8)],
  };
  await expect(summary(page)).toHaveText("5 of 8 change, 2 held");

  // A held note does not move, and says why.
  await dragNote(page, MELODY[2], beat(2), 240);
  await expect(notice(page)).toContainText("Held at 3.3");
  await expect(summary(page)).toHaveText("5 of 8 change, 2 held");

  // A time with no note of its own: beat 7 and a half, on the rail.
  const view = await geometry(page);
  const rail = (await page.getByTestId("stretch-rail").boundingBox())!;
  await page.mouse.click(view.x(beat(7) + 240), rail.y + 8);
  await expect(grip(page, beat(7) + 240)).toHaveAttribute("data-held", "true");
  // Its pin takes it off again.
  await grip(page, beat(7) + 240).click();
  await expect(grip(page, beat(7) + 240)).toHaveCount(0);

  await page.keyboard.press("Enter");
  expect(await exported(page, testInfo.outputPath("held.mid"))).toEqual(
    withPhrase(material, expected),
  );
});

test("a drag stops at what is in the way and names it, and a hold that cannot be is refused", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await stretchPhrase(page);
  const beat = (index: number) => PHRASE + index * PPQ;
  await clickHalf(page, MELODY[6], [beat(6), beat(7)], "start");
  await dragNote(page, MELODY[4], beat(4), 3 * BAR);
  await expect(notice(page)).toHaveText("No more room next to 4.3");
  // A fifth of the two beats between them is left.
  await expect(grip(page, beat(4))).toHaveAttribute("data-target", String(beat(6) - 192));
  await expect(grip(page, beat(6))).toHaveClass(/blocking/);
  // Beat 6 was overtaken, so it cannot be held where it was written.
  await clickHalf(page, MELODY[5], [beat(6) - 96, beat(6)], "start");
  await expect(notice(page)).toContainText("No more room");
  await expect(grip(page, beat(5))).toHaveCount(0);
  await expect(grip(page, beat(4))).toHaveAttribute("data-target", String(beat(6) - 192));
});

test("the keys move a moment, step back and apply, and cannot edit anything else", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await stretchPhrase(page);
  await page.keyboard.press("ArrowRight");
  await expect(status(page)).toContainText("Click a note or a handle first");
  await clickHalf(page, MELODY[4], [3 * BAR, 3 * BAR + PPQ], "end");
  await page.keyboard.press("Control+z"); // The hold, not the document.
  await expect(summary(page)).toHaveText("0 of 8 change");
  for (let press = 0; press < 2; press += 1) await page.keyboard.press("ArrowRight");
  await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(3 * BAR + 240));
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(3 * BAR + 239));
  // Repeats of one nudge are one step.
  await page.keyboard.press("Control+z");
  await expect(layer(page)).toHaveAttribute("data-changed", "0");
  await page.keyboard.press("Control+Shift+Z");
  await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(3 * BAR + 239));

  // The exact place, typed.
  const field = strip(page).getByLabel("Moved by, ticks");
  await field.fill("240");
  await field.press("Enter");
  await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(3 * BAR + 240));
  await expect(strip(page)).toBeVisible();

  // Up and Down go from handle to handle; Delete lets one go.
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("stretch-active")).toHaveText("Passage start");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Delete");
  await expect(layer(page)).toHaveAttribute("data-changed", "0");
  await page.keyboard.press("Control+z");

  for (const key of ["x", "u", "n", "Control+a", "Shift+ArrowUp"]) {
    await page.keyboard.press(key);
    await expect(status(page)).toContainText("Finish the stretch first");
  }
  // Enter presses a button that was reached with the keyboard, and does not apply.
  await strip(page).getByRole("button", { name: /^Loop/ }).focus();
  await page.keyboard.press("Enter");
  await expect(strip(page).getByRole("button", { name: /^Loop/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Enter");
  await expect(strip(page)).toBeVisible();
  // A handle reached with Tab has the same keys.
  await grip(page, 3 * BAR).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(3 * BAR + 120));
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  expect(await exported(page, testInfo.outputPath("keys.mid"))).toEqual(withPhrase(material, LATE));
});

test("chords stay together when everything in two bars is stretched, and lengths can be kept", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await box(page, [85, 47], { ticks: [PHRASE + 20, 4 * BAR - 20] });
  await expect(selection(page)).toHaveText("14 notes selected");
  await page.keyboard.press("Shift+T");
  await dragNote(page, MELODY[4], 3 * BAR, 240);
  await strip(page).getByLabel("Note lengths").selectOption("keep");
  await page.keyboard.press("Enter");
  const notes = (await exportParts(page, testInfo.outputPath("chords.mid"))).flatMap(
    (track) => track.notes,
  );
  const second = notes.filter(({ startTick }) => startTick === 3 * BAR + 240);
  expect(second.map(({ pitch }) => pitch).sort()).toEqual([48, 52, 55, MELODY[4]]);
  for (const note of second) {
    expect(note.endTick - note.startTick).toBe(note.pitch === MELODY[4] ? PPQ : BAR);
  }
});

test("a meter and a tempo change inside the passage are held until let go", async ({
  page,
}, testInfo) => {
  const changing = phraseMaterial({
    tempoChanges: [
      { tick: 0, microsecondsPerQuarter: 500_000 },
      { tick: PHRASE + 2 * PPQ, microsecondsPerQuarter: 400_000 },
    ],
    timeSignatures: [
      { tick: 0, numerator: 4, denominator: 4 },
      { tick: 3 * BAR, numerator: 2, denominator: 4 },
    ],
  });
  await openMaterial(page, testInfo, changing);
  await stretchPhrase(page);
  for (const tick of [PHRASE + 2 * PPQ, 3 * BAR]) {
    await expect(grip(page, tick)).toHaveAttribute("data-held", "true");
  }
  await dragNote(page, MELODY[1], PHRASE + PPQ, 120);
  await page.keyboard.press("Enter");
  expect(await exported(page, testInfo.outputPath("changes.mid"))).toEqual(
    withPhrase(changing, {
      [MELODY[0]]: [PHRASE, PHRASE + 600],
      [MELODY[1]]: [PHRASE + 600, PHRASE + 960],
    }),
  );
});

test("the tool is offered only on request, and closes when its notes are no longer shown", async ({
  page,
}, testInfo) => {
  await openMaterial(page, testInfo, material);
  await page.evaluate(() => localStorage.clear());
  await page.addInitScript(() => localStorage.clear());
  await openMaterial(page, testInfo, material);
  await box(page, [85, 71], { ticks: [PHRASE + 20, 4 * BAR - 20] });
  const button = page.getByRole("button", { name: "Stretch…" });
  await expect(button).toHaveCount(0);
  await page.keyboard.press("Shift+T");
  await expect(strip(page)).toHaveCount(0);
  await page.getByLabel(/^Offer tools/).check();
  await button.click();
  await expect(strip(page)).toBeVisible();
  await dragNote(page, MELODY[4], 3 * BAR, 240);
  await showing(page, "Active track").click();
  await expect(strip(page)).toHaveCount(0);
  await expect(status(page)).toContainText("Nothing was applied");
  await expect(undoButton(page)).toBeDisabled();
});

for (const [width, height] of [
  [1100, 720],
  [1280, 720],
] as const) {
  test(`everything in the strip can be reached, and low rows show their notes, at ${width}x${height}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height });
    // High and low notes, so that a row is only a pixel or two.
    const wide = phraseMaterial({
      extra: [24, 103].map((pitch) => ({
        part: "Ends",
        sourceTrack: 2,
        channel: 1,
        pitch,
        velocity: 70,
        startTick: 0,
        endTick: BAR,
      })),
    });
    await openMaterial(page, testInfo, wide);
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Shift+T");
    await expect(strip(page)).toBeVisible();
    // The widest it gets: a note chosen and moved, something held, and something to say.
    await dragNote(page, MELODY[4], BAR, 240);
    await clickHalf(page, MELODY[0], [4032, 4500], "start");
    await dragNote(page, MELODY[4], BAR + 240, 4000);
    await expect(notice(page)).not.toBeEmpty();
    const inside = (await strip(page).boundingBox())!;
    expect(inside.x + inside.width).toBeLessThanOrEqual(width);
    for (const name of [/^Loop/, /^Original/, "Cancel", /^Apply/]) {
      const button = (await strip(page).getByRole("button", { name }).boundingBox())!;
      expect(button.x + button.width).toBeLessThanOrEqual(inside.x + inside.width);
    }
    expect((await notice(page).boundingBox())!.width).toBeGreaterThan(80);
    // The proposal's own colour is on the canvas, not only its outlines.
    const teal = await layer(page)
      .locator("canvas")
      .evaluate((canvas: HTMLCanvasElement) => {
        const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
        let found = 0;
        for (let at = 0; at < data.length; at += 4) {
          if (data[at] === 0x5e && data[at + 1] === 0xea && data[at + 2] === 0xd4) found += 1;
        }
        return found / canvas.width;
      });
    expect(teal).toBeGreaterThan(1);
  });
}

test("in a focused track only that track's notes give way, whatever sounds beside them", async ({
  page,
}, testInfo) => {
  // A doubling of the melody in another track, on the same pitches and starts.
  const doubled = phraseMaterial({
    extra: MELODY.map((pitch, beat) => ({
      part: "Double",
      sourceTrack: 3,
      channel: 2,
      pitch,
      velocity: 60,
      startTick: PHRASE + beat * PPQ,
      endTick: PHRASE + beat * PPQ + PPQ / 2,
    })),
  });
  await openMaterial(page, testInfo, doubled);
  await newTrack(page, "Chords", 1);
  await box(page, [56, 47]);
  await page.keyboard.press("x");
  await page.getByRole("button", { name: "Focus Chords" }).click();
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText("18 notes selected");
  await page.keyboard.press("Shift+T");
  await dragNote(page, 52, 3 * BAR, 240);
  await expect(summary(page)).toHaveText("18 of 18 change");
  await page.keyboard.press("Enter");
  await expect(status(page)).toHaveText("Stretch 18 notes in time");

  // Three bars now take 6000 ticks and three 5520. Both edges stay, and so does all the rest.
  const line = (bar: number) => (bar <= 3 ? bar * 2000 : 6000 + (bar - 3) * 1840);
  expect(await exported(page, testInfo.outputPath("focused.mid"))).toEqual(
    noteFacts(
      doubled.notes.map((note) =>
        note.channel === 1
          ? { ...note, startTick: line(note.startTick / BAR), endTick: line(note.endTick / BAR) }
          : note,
      ),
    ),
  );
});

test.describe("listening", () => {
  test.beforeEach(({ page }) => installAudioLog(page));
  const play = (page: Page) => page.getByRole("button", { name: "Pause", exact: true });

  /** The material with the phrase as it is previewed. */
  const late: Material = {
    ...material,
    notes: material.notes.map((note) =>
      note.channel === 0 && note.startTick >= PHRASE && note.startTick < 4 * BAR
        ? { ...note, startTick: LATE[note.pitch][0], endTick: LATE[note.pitch][1] }
        : note,
    ),
  };
  /** Attacks of one pass of the loop that began last, relative to its start. */
  async function passFrom(page: Page, origin: number) {
    const { sounded } = await audio(page);
    return attacksOf(sounded, origin, origin + 4);
  }
  // The default backs off to once a second, too late to press a key before a given beat.
  const waitFor = (page: Page, time: number) =>
    expect
      .poll(async () => (await audio(page)).now, { timeout: 20_000, intervals: [25] })
      .toBeGreaterThan(time);

  test("the preview loops in place, the original can be held, and the own loop comes back", async ({
    page,
  }, testInfo) => {
    await openMaterial(page, testInfo, material);
    // The musician's own loop: bar 1, switched on.
    await box(page, [85, 71], { ticks: [20, BAR - 20] });
    await page.keyboard.press("Shift+C");
    const band = page.getByTestId("loop-band").first();
    await expect(band).toHaveAttribute("data-end-tick", String(BAR));

    await stretchPhrase(page);
    await dragNote(page, MELODY[4], 3 * BAR, 240);
    await page.keyboard.press("c");
    await expect(play(page)).toBeVisible();
    await expect(band).toHaveAttribute("data-start-tick", String(PHRASE));
    await expect(band).toHaveAttribute("data-end-tick", String(4 * BAR));
    const { sounded } = await audio(page);
    const origin = Math.min(...sounded.map(({ start }) => start));
    await waitFor(page, origin + 1.5);
    // One pass of the two bars takes four seconds at 120 bpm.
    expect(await passFrom(page, origin)).toEqual(
      expectedPasses(late, late.notes, [PHRASE, 4 * BAR], 1),
    );

    // The next pass is heard as written while the key is down, without a restart.
    await waitFor(page, origin + 3.6);
    await page.keyboard.down("Shift");
    await page.keyboard.down("o");
    await expect(strip(page).getByRole("button", { name: /^Original/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await waitFor(page, origin + 7.8);
    expect(await passFrom(page, origin + 4)).toEqual(
      expectedPasses(material, material.notes, [PHRASE, 4 * BAR], 1),
    );
    await page.keyboard.up("o");
    await page.keyboard.up("Shift");
    await expect(strip(page).getByRole("button", { name: /^Original/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await waitFor(page, origin + 9.5);
    expect(await passFrom(page, origin + 8)).toEqual(
      expectedPasses(late, late.notes, [PHRASE, 4 * BAR], 1),
    );

    await page.keyboard.press("Escape");
    await expect(strip(page)).toHaveCount(0);
    await expect(band).toHaveAttribute("data-start-tick", "0");
    await expect(band).toHaveAttribute("data-end-tick", String(BAR));
    await expect(play(page)).toBeVisible();
    await expect(page.getByTestId("position")).toHaveText(/^1\./);
  });

  test("a tap stays on the original, and the button can be held", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await stretchPhrase(page);
    await dragNote(page, MELODY[4], 3 * BAR, 240);
    const original = strip(page).getByRole("button", { name: /^Original/ });
    await page.keyboard.press("Shift+O");
    await expect(original).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Shift+O");
    await expect(original).toHaveAttribute("aria-pressed", "false");
    await original.hover();
    await page.mouse.down();
    await expect(original).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(500);
    await page.mouse.up();
    await expect(original).toHaveAttribute("aria-pressed", "false");
    await original.click();
    await expect(original).toHaveAttribute("aria-pressed", "true");
  });

  test("dragging while it plays leaves no stuck or doubled notes", async ({ page }, testInfo) => {
    await openMaterial(page, testInfo, material);
    await stretchPhrase(page);
    await page.keyboard.press("c");
    await expect(play(page)).toBeVisible();
    let at = 3 * BAR;
    for (const ticks of [360, -600, 480, -240, 120, 120]) {
      await dragNote(page, MELODY[4], at, ticks);
      at += ticks;
      await expect(grip(page, 3 * BAR)).toHaveAttribute("data-target", String(at));
      await page.keyboard.press("Shift+O");
      await page.keyboard.press("Shift+O");
    }
    expect(at).toBe(3 * BAR + 240);
    // Three chord notes and one or two of the melody at any time, and nothing else.
    const now = async () => {
      const log = await audio(page);
      return log.sounded.filter(({ start, stop }) => start <= log.now && stop > log.now);
    };
    for (let check = 0; check < 8; check += 1) {
      const sounding = (await now()).map(({ pitch }) => pitch);
      expect(new Set(sounding).size).toBe(sounding.length);
      expect(sounding.length).toBeLessThanOrEqual(5);
      await page.waitForTimeout(120);
    }
    await page.keyboard.press("Enter");
    await expect(play(page)).toBeVisible();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await expect.poll(async () => (await audio(page)).live).toBe(0);
    expect(await exported(page, testInfo.outputPath("dragged.mid"))).toEqual(
      withPhrase(material, LATE),
    );
  });
});

test("the recording keeps its own time while the notes under it are stretched", async ({
  page,
}, testInfo) => {
  await installCapture(page);
  const beats = beatMaterial(8);
  const written = attackSeconds(beats);
  await openMaterial(page, testInfo, beats);
  await attachRecording(page, testInfo, burstRecording(written, 14));
  // Bar 1, all at 120 bpm: its third beat is put 60 ticks, or 62.5 ms, late.
  await box(page, [67, 59], { ticks: [20, BAR - 20] });
  await expect(selection(page)).toHaveText("4 notes selected");
  await page.keyboard.press("Shift+T");
  await dragNote(page, 64, 2 * PPQ, 60, { alt: true });
  const moved = Number(await grip(page, 2 * PPQ).getAttribute("data-target")) - 2 * PPQ;
  expect(Math.abs(moved - 60)).toBeLessThan(6);
  await page.keyboard.press("Space");
  await expect.poll(async () => (await heard(page)).recording.length).toBeGreaterThan(5);
  const { recording, midi } = await heard(page);
  const late = (moved / PPQ) * 0.5;
  // The sound that breaks the silence is not reported, so the first is the second beat.
  const origin = recording[0] - 0.5;
  const at = (times: readonly number[]) => times.map((time) => time - origin);
  // The recording's attacks are where they were; the notes' follow the stretch. The
  // passage ends with its last note, half a beat after the fourth.
  expect(worstError(at(recording.slice(0, 4)), written)).toBeLessThan(3);
  const expected = [0.5 + late / 2, 1 + late, 1.5 + late / 3, 2, 2.5];
  expect(worstError(expected, at(midi))).toBeLessThan(3);
  expect(worstError(at(midi.slice(0, 5)), expected)).toBeLessThan(3);
});
