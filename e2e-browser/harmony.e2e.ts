import type { Page, TestInfo } from "@playwright/test";
import { phrygianMaterial } from "../src/features/extraction/extractionTestMaterial";
import { audio, installAudioLog } from "./audioLog";
import { expect, test } from "./fixtures";
import {
  box,
  exportParts,
  geometry,
  lane,
  newTrack,
  openMaterial,
  selection,
  showing,
  status,
  undoButton,
  viewport,
} from "./reconstruction";

// H1: a declared key guides the eye and the selection, never the notes. The material is
// E Phrygian; the lead has four C notes that arrived a semitone sharp, in two octaves,
// and one G sharp that is meant to be there. One more C sharp hides in the chords.

const BAR = 1920;
const material = phrygianMaterial();
const NO_ACCIDENTALS = [{ tick: 0, bytes: [0xff, 0x59, 2, 0, 0] }];

const panel = (page: Page) => page.getByRole("dialog", { name: "Key and mode" });
const review = (page: Page) => page.getByRole("region", { name: "Notes outside the scale" });
const keyButton = (page: Page) => page.locator(".tonality-button");
const chords = (page: Page) => page.getByRole("group", { name: "Chords" }).locator("button");
const tonalities = (page: Page) =>
  page.getByRole("group", { name: "Tonalities" }).locator("button");

async function openLead(page: Page, testInfo: TestInfo) {
  await openMaterial(page, testInfo, material, NO_ACCIDENTALS);
  await newTrack(page, "Lead", 1);
  await box(page, [87, 66]);
  await page.keyboard.press("x");
  await expect(lane(page, "Lead")).toHaveAccessibleName("Lead, 32 notes");
}

async function declare(page: Page, tonic: string, scale: string, target?: RegExp) {
  if (!(await panel(page).isVisible())) await page.keyboard.press("y");
  await panel(page).getByLabel("Scale or mode").selectOption({ label: scale });
  await panel(page).getByRole("combobox", { name: "Tonic" }).selectOption({ label: tonic });
  if (target) {
    const labels = await panel(page).getByLabel("Applies to").locator("option").allTextContents();
    await panel(page)
      .getByLabel("Applies to")
      .selectOption({ label: labels.find((label) => target.test(label))! });
  }
  await panel(page)
    .getByRole("button", { name: /^Declare/ })
    .click();
  await expect(panel(page)).toBeHidden();
}

async function leadPitches(page: Page, testInfo: TestInfo) {
  const tracks = await exportParts(page, testInfo.outputPath("parts.mid"));
  return tracks
    .find(({ name }) => name === "Lead")!
    .notes.toSorted((a, b) => a.startTick - b.startTick)
    .map(({ pitch }) => pitch);
}

const LEAD = material.notes.filter(({ part }) => part === "Lead").map(({ pitch }) => pitch);
const CORRECTED = LEAD.map((pitch) => (pitch % 12 === 1 ? pitch - 1 : pitch));

test("declare a key, hear every C sharp of a part alone, keep one note, correct the rest", async ({
  page,
}, testInfo) => {
  await installAudioLog(page);
  await openLead(page, testInfo);
  await expect(keyButton(page)).toHaveText("Key…");

  // The key signature fits C major and A minor alike, and declares neither of them.
  await page.keyboard.press("y");
  await expect(panel(page)).toContainText("no sharps or flats");
  await expect(panel(page).getByRole("button", { name: "C major" })).toBeVisible();
  await expect(panel(page).getByLabel("Scale or mode")).toHaveValue("none");
  await declare(page, "E", "Phrygian");
  await expect(keyButton(page)).toHaveText("E Phrygian");
  expect(await leadPitches(page, testInfo)).toEqual(LEAD);

  // Focus, one C sharp, all of them in every octave; the one in the chords is not ours.
  await page.keyboard.press("f");
  const view = await geometry(page);
  await page.mouse.click(view.x(BAR + 700), view.y(73));
  await expect(selection(page)).toHaveText("1 note selected");
  await page.keyboard.press("p");
  await expect(selection(page)).toHaveText("4 notes selected");
  await expect(status(page)).toHaveText(/^Selected every C# in Lead, all octaves: 4 notes/);

  // Loop bars 2 to 6 around them, and hear only them.
  await page.keyboard.press("Shift+C");
  await page.keyboard.press("i");
  await page.keyboard.press(" ");
  await expect.poll(async () => (await audio(page)).sounded.length).toBeGreaterThan(0);
  expect((await audio(page)).sounded.every(({ pitch }) => pitch % 12 === 1)).toBe(true);

  // Lowered while the loop plays: heard at once, without a restart, and one undo step.
  await page.keyboard.press("ArrowDown");
  await expect(status(page)).toHaveText(/^Transpose 4 notes down 1 semitone/i);
  await expect
    .poll(async () => (await audio(page)).sounded.filter(({ pitch }) => pitch % 12 === 0).length)
    .toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.keyboard.press("i");
  await page.keyboard.press(" ");
  expect(await leadPitches(page, testInfo)).toEqual(CORRECTED);

  // What is left outside is the G sharp, which is intentional.
  await page.keyboard.press("q");
  await expect(status(page)).toHaveText("Selected 1 note outside E Phrygian in Lead");
  await page.keyboard.press("d");
  await expect(status(page)).toHaveText(/^Mark 1 note as intentional\. The notes are unchanged/);
  await page.keyboard.press("w");
  await expect(review(page)).toContainText("Nothing left to look at");
  await expect(review(page)).toContainText("1 intentional");
  expect(await leadPitches(page, testInfo)).toEqual(CORRECTED);

  await page.keyboard.press("Control+z");
  await expect(review(page)).toContainText("1 note to look at");
  await page.keyboard.press("Control+z");
  await expect(review(page)).toContainText("5 notes to look at");
});

test("the review finds, steps through, plays and settles groups of notes", async ({
  page,
}, testInfo) => {
  await openLead(page, testInfo);
  await page.keyboard.press("w");
  await expect(review(page)).toContainText("Nothing is declared");
  await review(page).getByRole("button", { name: "Declare a key or mode…" }).click();
  await declare(page, "E", "Phrygian");

  // Only what this view may touch; the rest of the project on request.
  await expect(review(page)).toContainText("1 note to look at");
  await review(page).getByLabel("Review scope").selectOption("project");
  await expect(review(page)).toContainText("6 notes to look at");

  // The lead is not selectable in this view, so choosing its notes says where it went.
  await review(page).getByRole("button", { name: "Select every C#: 4 notes" }).click();
  await expect(status(page)).toHaveText(/^Showing all tracks\. Selected 4 notes/);
  await expect(selection(page)).toHaveText("4 notes selected");
  await expect(showing(page, "All tracks")).toHaveAttribute("aria-pressed", "true");

  for (let step = 0; step < 6; step += 1) await page.keyboard.press("=");
  const lead = review(page).locator(".chromatic-section").nth(1);
  await lead.getByRole("button", { name: "Previous C#" }).click();
  await expect(status(page)).toHaveText("C#5 at 6.3 in Lead");
  const shown = await viewport(page);
  expect(shown.start).toBeLessThanOrEqual(5 * BAR + 960);
  expect(shown.end).toBeGreaterThan(5 * BAR + 960);
  await lead.getByRole("button", { name: "Next C#" }).click();
  await expect(status(page)).toHaveText("C#5 at 2.2 in Lead");

  // Space belongs to the transport after a click in the review.
  await lead.getByRole("button", { name: "Hear only C#" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByTestId("audition-count")).toHaveText("4 selected");
  await page.keyboard.press(" ");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await lead.getByRole("button", { name: "Hear only C#" }).click();
  await expect(page.getByTestId("audition-count")).toBeHidden();

  await lead.getByRole("button", { name: "Mark every C# as intentional" }).click();
  await expect(review(page)).toContainText("2 notes to look at");
  await review(page).getByRole("button", { name: "4 intentional" }).click();
  await review(page).getByRole("button", { name: "Clear the intentional mark on C#" }).click();
  await expect(review(page)).toContainText("6 notes to look at");

  // Pattern search and review take turns in the one dock.
  await lead.getByRole("button", { name: "Select every C#: 4 notes" }).click();
  await page.getByRole("button", { name: "Find similar" }).click();
  await expect(page.getByRole("region", { name: "Pattern search" })).toBeVisible();
  await expect(review(page)).toBeHidden();
  await page.keyboard.press("w");
  await expect(review(page)).toBeVisible();
  await expect(page.getByRole("region", { name: "Pattern search" })).toBeHidden();
});

test("correcting while stepping skips no note, and a suggestion never echoes a declaration", async ({
  page,
}, testInfo) => {
  await openLead(page, testInfo);
  await page.keyboard.press("y");
  const suggestion = panel(page).locator(".tonality-suggestions p").last();
  await expect(suggestion).toHaveText("The notes suggest A natural minor");
  await declare(page, "F", "Major (Ionian)");
  await page.keyboard.press("y");
  await expect(suggestion).toHaveText("The notes suggest A natural minor");
  await declare(page, "E", "Phrygian");

  await page.keyboard.press("f");
  await page.keyboard.press("w");
  const next = review(page).getByRole("button", { name: "Next C#" });
  for (const place of ["C#5 at 2.2", "C#5 at 4.2", "C#6 at 5.4"]) {
    await next.click();
    await expect(status(page)).toHaveText(`${place} in Lead`);
    await page.keyboard.press("ArrowDown");
    await expect(review(page).getByLabel("Position among C#")).toHaveText(/^–/);
  }

  // A mark also reaches the second half of a note that is at another pitch just now.
  await next.click();
  await expect(status(page)).toHaveText("C#5 at 6.3 in Lead");
  await page.keyboard.press("d");
  await page.keyboard.press("ArrowUp");
  const view = await geometry(page);
  const ruler = (await page
    .getByRole("img", { name: /Bar ruler/ })
    .last()
    .boundingBox())!;
  await page.mouse.click(view.x(5 * BAR + 960 + 240), ruler.y + ruler.height - 4);
  await page.keyboard.press("k");
  await expect(status(page)).toHaveText(/^Split 1 note/);
  await page.keyboard.press("ArrowDown");
  await review(page).getByLabel("Review scope").selectOption("project");
  await expect(review(page)).toContainText("2 intentional");
  await page.keyboard.press("Escape");

  // A region without a tonality shows that, and not the project's key.
  await page.keyboard.press("w");
  await page.keyboard.press("f");
  await page.keyboard.press("h");
  await showing(page, "All tracks").click();
  await expect(chords(page).first()).toBeVisible();
  await box(page, [85, 66], { ticks: [6 * BAR + 10, 8 * BAR - 1] });
  await expect(selection(page)).toHaveText("8 notes selected");
  await page.keyboard.press("y");
  await panel(page).getByLabel("Scale or mode").selectOption("none");
  await panel(page).getByLabel("Applies to").selectOption("selection");
  await panel(page).getByRole("button", { name: "Declare no tonality here" }).click();
  await tonalities(page).nth(1).click();
  await expect(panel(page).getByLabel("Scale or mode")).toHaveValue("none");
});

test("regions, marks and chord names survive transfers, undo and a crash", async ({
  page,
}, testInfo) => {
  await openLead(page, testInfo);
  await declare(page, "E", "Phrygian");
  await page.keyboard.press("h");
  await expect(tonalities(page)).toHaveText(["E Phrygian"]);

  // The last two bars, by way of a selection.
  await showing(page, "All tracks").click();
  await box(page, [87, 66], { ticks: [6 * BAR + 10, 8 * BAR - 1] });
  await declare(page, "A", "Harmonic minor", /New region: selection/);
  await expect(tonalities(page)).toHaveText(["E Phrygian", "A harmonic minor"]);
  await page.keyboard.press("Escape");
  // G sharp now belongs; a third of C sharps does not.
  await page.getByLabel("Destination track").selectOption({ label: "Lead" });
  await page.keyboard.press("q");
  await expect(status(page)).toHaveText(/^Selected 4 notes outside the declared scale in Lead/);
  await page.keyboard.press("d");

  // Given to another track and back, the notes stay marked.
  await page.keyboard.press("u");
  await page.keyboard.press("w");
  await review(page).getByLabel("Review scope").selectOption("project");
  await expect(review(page)).toContainText("4 intentional");
  await page.keyboard.press("w");

  // A chord of the musician's own, over the reading.
  await expect(chords(page).nth(3)).toHaveText("Dm");
  await chords(page).nth(3).click();
  const details = page.getByRole("dialog", { name: /^Chord Dm/ });
  await expect(details).toContainText("not a probability of being right");
  await details.getByLabel("Chord name").fill("Dm7/A");
  await details.getByRole("button", { name: "Use this name" }).click();
  await expect(chords(page).nth(3)).toHaveText("Dm7/A");
  await expect(chords(page).nth(3)).toHaveClass(/named/);

  // Its boundary drags to the beat; Escape gives the drag up.
  const edge = page.getByRole("slider", { name: "End of Dm7/A" });
  const at = (await edge.boundingBox())!;
  const view = await geometry(page);
  const beat = view.x(480) - view.x(0);
  const drag = async () => {
    await page.mouse.move(at.x + 3, at.y + 6);
    await page.mouse.down();
    await page.mouse.move(at.x + 3 - beat * 0.9, at.y + 6, { steps: 4 });
  };
  await drag();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(edge).toHaveAttribute("aria-valuenow", String(4 * BAR));
  await drag();
  await page.mouse.up();
  await expect(edge).toHaveAttribute("aria-valuenow", String(4 * BAR - 480));
  await expect(status(page)).toHaveText(/^Move a chord's boundary/);

  await page.getByText(/^Autosaved/).waitFor();
  await page.reload();
  await page
    .getByRole("button", { name: /Restore|Recover/ })
    .first()
    .click();
  await expect(lane(page, "Lead")).toBeVisible();
  await expect(tonalities(page)).toHaveText(["E Phrygian", "A harmonic minor"]);
  await expect(chords(page).nth(3)).toHaveText("Dm7/A");
  await page.keyboard.press("w");
  await review(page).getByLabel("Review scope").selectOption("project");
  await expect(review(page)).toContainText("4 intentional");
});

test("the harmony lane loops, follows edits and stays aligned with the roll", async ({
  page,
}, testInfo) => {
  await openLead(page, testInfo);
  await page.keyboard.press("h");
  // Suggested, not declared: no note is outside anything.
  await expect(tonalities(page).first()).toHaveClass(/suggested/);
  await expect(keyButton(page)).toHaveText("Key…");
  await expect(chords(page).nth(1)).toHaveText("Faug");

  const before = await geometry(page);
  const boxOf = (await chords(page).nth(1).boundingBox())!;
  expect(Math.abs(boxOf.x - before.x(BAR))).toBeLessThan(2);
  const playhead = await page.getByTestId("position").textContent();
  await chords(page).nth(1).dblclick();
  await expect(page.getByTestId("roll-loop-band")).toHaveAttribute("data-start-tick", `${BAR}`);
  await expect(page.getByTestId("roll-loop-band")).toHaveAttribute("data-end-tick", `${2 * BAR}`);
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await page.getByTestId("position").textContent()).toBe(playhead);

  // The C sharp in the chords is corrected with the arrow keys; the reading follows.
  await showing(page, "All tracks").click();
  const view = await geometry(page);
  await page.mouse.click(view.x(BAR + 900), view.y(61));
  await page.keyboard.press("ArrowDown");
  await expect(chords(page).nth(1)).toHaveText("F");

  // Zoomed and scrolled, the lane is still on the roll's time axis.
  await page.keyboard.press("=");
  await page.keyboard.press("PageDown");
  const zoomed = await geometry(page);
  const last = (await chords(page).last().boundingBox())!;
  const label = (await chords(page).last().getAttribute("aria-label"))!;
  const bar = Number(/bars (\d+)\.1/.exec(label)![1]) - 1;
  expect(Math.abs(last.x - Math.max(zoomed.left, zoomed.x(bar * BAR)))).toBeLessThan(2);

  // Keyboard: the arrow keys walk the chords and never reach the selected note.
  const pitches = await leadPitches(page, testInfo);
  await chords(page).first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await expect(chords(page).nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByLabel("Chord name")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(chords(page).nth(1)).toBeFocused();
  expect(await leadPitches(page, testInfo)).toEqual(pitches);
});

test("a button clicked before the key panel does not get Space back from it", async ({
  page,
}, testInfo) => {
  await openLead(page, testInfo);
  await showing(page, "All tracks").click();
  await declare(page, "E", "Phrygian");
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("a custom collection, no scale snapping, and nothing invented for an older session", async ({
  page,
}, testInfo) => {
  await openLead(page, testInfo);
  await page.keyboard.press("y");
  await panel(page).getByLabel("Scale or mode").selectOption("custom");
  await expect(
    panel(page).getByRole("button", { name: "Choose at least one note" }),
  ).toBeDisabled();
  for (const name of ["C", "E", "G"]) {
    await panel(page).getByRole("button", { name, exact: true }).click();
  }
  await panel(page)
    .getByRole("button", { name: /^Declare Custom/ })
    .click();
  await expect(keyButton(page)).toHaveText(/^Custom .*\(3 notes\)$/);

  // Any pitch can still be drawn and reached.
  await page.keyboard.press("f");
  await page.keyboard.press("e");
  const view = await geometry(page);
  await page.mouse.move(view.x(4 * BAR + 500), view.y(78));
  await page.mouse.down();
  await page.mouse.move(view.x(4 * BAR + 900), view.y(78), { steps: 3 });
  await page.mouse.up();
  await page.keyboard.press("ArrowUp");
  await expect(status(page)).toHaveText(/^Transpose 1 note up 1 semitone/i);
  expect(await leadPitches(page, testInfo)).toContain(79);

  const undo = undoButton(page);
  while (await undo.isEnabled()) await page.keyboard.press("Control+z");
  await expect(keyButton(page)).toHaveText("Key…");
});
