import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// Repeat-group propagation (repeatGroups.ts): correct a figure once, apply
// it to every other copy. The fixture is a four-note figure repeated across
// three identical 4/4 bars, which is the loop-based shape the feature
// exists for.
const PPQ = 480;
const BAR = PPQ * 4;
const FIGURE_PITCHES = [60, 64, 67, 72];

function figure(barIndex: number, prefix: string) {
  return FIGURE_PITCHES.map((pitch, index) =>
    note(`${prefix}-${index}`, "voice-1", pitch, barIndex * BAR + index * PPQ, {
      endTick: barIndex * BAR + index * PPQ + PPQ,
      durationTicks: PPQ,
    }),
  );
}

const fixtureProject = buildFixtureProject(
  [...figure(0, "a"), ...figure(1, "b"), ...figure(2, "c")],
  [voice("voice-1", "Lead", 12, 60, 72), voice("voice-2", "Bass", 0, 60, 60)],
  { timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }] },
);

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

const panel = (page: Page) => page.getByRole("region", { name: "Repeated figures" });
const propagateButton = (page: Page) =>
  panel(page).getByRole("button", { name: "Propagate to repeats" });

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li")
    .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
}

/** Selects the whole Lead voice, then narrows to one note via the roll. */
async function selectFirstBarNote(page: Page) {
  await page.getByLabel("Select notes in Lead", { exact: true }).click();
  await expect(page.getByText(/12 notes selected/)).toBeVisible();
}

const PIANO_ROLL_LABEL_WIDTH = 56;

/**
 * A time-ruler drag selects every note sounding in the range. Dispatched as
 * synthetic pointer events on the ruler canvas, matching
 * `conflicts-and-ruler.e2e.ts` — a raw `page.mouse` drag lands on the note
 * canvas and starts a marquee instead.
 */
async function dragRulerRange(page: Page, startTick: number, endTick: number) {
  const ruler = page.locator(".piano-roll-time-ruler");
  await ruler.scrollIntoViewIfNeeded();
  await expect(ruler).toBeVisible();
  const box = await ruler.boundingBox();
  if (!box) {
    throw new Error("Time ruler has no bounding box");
  }
  const rollWidth = box.width - PIANO_ROLL_LABEL_WIDTH;
  const total = BAR * 3;
  const startX = PIANO_ROLL_LABEL_WIDTH + (startTick / total) * rollWidth;
  const endX = PIANO_ROLL_LABEL_WIDTH + (endTick / total) * rollWidth;

  await ruler.evaluate(
    (element, payload) => {
      const target = element as HTMLCanvasElement;
      const { startX: from, endX: to, y } = payload;
      const at = (x: number, type: string) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: 1,
            pointerId: 1,
            clientX: target.getBoundingClientRect().left + x,
            clientY: target.getBoundingClientRect().top + y,
          }),
        );
      at(from, "pointerdown");
      for (let index = 1; index <= 8; index += 1) {
        at(from + (to - from) * (index / 8), "pointermove");
      }
      at(to, "pointerup");
    },
    { startX, endX, y: box.height / 2 },
  );
}

test.describe("repeat groups", () => {
  test("selecting notes does not move the piano roll", async ({ page }) => {
    // The Repeats panel sits above the roll and its offer line is
    // selection-dependent, so it is the remaining candidate for the
    // layout-shift hazard that broke voice-lane double-click. Measured
    // without scrollIntoViewIfNeeded, which would scroll the canvas back
    // and hide the shift.
    await importFixture(page);
    const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
    await canvas.scrollIntoViewIfNeeded();
    const before = await canvas.boundingBox();

    await dragRulerRange(page, 10, BAR - 10);
    await expect(page.getByText(/4 notes selected/)).toBeVisible();
    await expect(panel(page)).toContainText("Apply to 8 notes");

    const after = await canvas.boundingBox();
    expect(after?.y).toBe(before?.y);
    expect(after?.height).toBe(before?.height);
  });

  test("detects the repeated bars and says so", async ({ page }) => {
    await importFixture(page);
    await expect(panel(page)).toContainText("1 repeated figure covering 3 of 3 bars.");
  });

  test("asks for a selection before it can offer anything", async ({ page }) => {
    await importFixture(page);
    await expect(panel(page)).toContainText("Select corrected notes inside a repeated bar");
    await expect(propagateButton(page)).toBeDisabled();
  });

  test("offers nothing when every copy is already in the selection", async ({ page }) => {
    await importFixture(page);
    await selectFirstBarNote(page);

    // The whole Lead voice is selected, so every note is a source and each
    // one's only counterparts are other sources — there is nothing left to
    // propagate onto, and the offer must not pretend otherwise.
    await expect(panel(page)).toContainText("no counterparts in a repeated bar");
    await expect(propagateButton(page)).toBeDisabled();
  });

  test("propagates one bar's correction across the repeats", async ({ page }) => {
    await importFixture(page);

    await dragRulerRange(page, 10, BAR - 10);
    await expect(page.getByText(/4 notes selected/)).toBeVisible();
    await page.keyboard.press("2");
    await expect(voiceRow(page, "Bass")).toContainText("4 notes");

    await expect(panel(page)).toContainText("Apply to 8 notes across 2 other bars");
    await propagateButton(page).click();

    await expect(voiceRow(page, "Bass")).toContainText("12 notes");
    await expect(voiceRow(page, "Lead")).toContainText("0 notes");
  });

  test("the propagation is a single undo step", async ({ page }) => {
    await importFixture(page);

    await dragRulerRange(page, 10, BAR - 10);
    await page.keyboard.press("2");
    await propagateButton(page).click();
    await expect(voiceRow(page, "Bass")).toContainText("12 notes");

    // One undo returns the eight propagated notes, leaving the original
    // four-note correction intact.
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(voiceRow(page, "Bass")).toContainText("4 notes");
    await expect(voiceRow(page, "Lead")).toContainText("8 notes");
  });
});
