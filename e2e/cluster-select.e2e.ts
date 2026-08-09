import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// The three boundary-alignment families (smartSelect.ts's `selectCluster`)
// driven through their real gestures: the right-click context menu and the
// plain/Alt/Shift double-click.
//
// Deliberately its own fixture rather than a share of smart-select.e2e.ts's:
// distinguishing the three families needs notes that agree on one boundary
// and disagree on the other, which that fixture's block chord cannot express
// without shifting every count assertion in it.
const PIANO_ROLL_LABEL_WIDTH = 56;

interface FixtureNote {
  pitch: number;
  startTick: number;
  endTick: number;
}

// Anchored on `stackLow`, the three families give three different answers:
//   chord   → stackLow, stackHigh                       (2)
//   onset   → + pedal, which starts with them but holds (3)
//   release → + rollMid, rollTop, rolled in but released together (4)
const stackLow: FixtureNote = { pitch: 60, startTick: 480, endTick: 960 };
const stackHigh: FixtureNote = { pitch: 64, startTick: 480, endTick: 960 };
const pedal: FixtureNote = { pitch: 52, startTick: 480, endTick: 1920 };
const rollMid: FixtureNote = { pitch: 67, startTick: 600, endTick: 960 };
const rollTop: FixtureNote = { pitch: 72, startTick: 720, endTick: 960 };
const far: FixtureNote = { pitch: 76, startTick: 2400, endTick: 2880 };

const durationTicks = 2880;
const lowestPitch = Math.max(0, 52 - 2); // mirrors computeFullPitchSpan
const highestPitch = Math.min(127, 76 + 2);

function fixtureNote(id: string, voiceId: string, source: FixtureNote) {
  return note(id, voiceId, source.pitch, source.startTick, {
    endTick: source.endTick,
    durationTicks: source.endTick - source.startTick,
  });
}

const fixtureProject = buildFixtureProject(
  [
    fixtureNote("stack-low", "voice-1", stackLow),
    fixtureNote("stack-high", "voice-1", stackHigh),
    fixtureNote("pedal", "voice-1", pedal),
    fixtureNote("roll-mid", "voice-1", rollMid),
    fixtureNote("roll-top", "voice-1", rollTop),
    fixtureNote("far", "voice-2", far),
  ],
  [voice("voice-1", "Voice 1", 5, 52, 72), voice("voice-2", "Voice 2", 1, 76, 76)],
);

function noteScreenCenter(targetNote: FixtureNote, canvasBox: { width: number; height: number }) {
  const rollWidth = canvasBox.width - PIANO_ROLL_LABEL_WIDTH;
  const pitchCount = highestPitch - lowestPitch + 1;
  const rowHeight = canvasBox.height / pitchCount;

  const noteX = PIANO_ROLL_LABEL_WIDTH + (targetNote.startTick / durationTicks) * rollWidth;
  const noteEndX = PIANO_ROLL_LABEL_WIDTH + (targetNote.endTick / durationTicks) * rollWidth;
  const noteY = ((highestPitch - targetNote.pitch) / pitchCount) * canvasBox.height;

  return { x: (noteX + noteEndX) / 2, y: noteY + rowHeight / 2 };
}

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

// Re-resolved before every gesture: an intervening locator click may
// auto-scroll the page and shift the canvas. Same gotcha as
// smart-select.e2e.ts.
async function pianoCanvas(page: Page) {
  const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Piano roll canvas has no bounding box");
  }
  return { canvas, box };
}

async function rightClickNote(page: Page, target: FixtureNote) {
  const { canvas, box } = await pianoCanvas(page);
  await canvas.click({ position: noteScreenCenter(target, box), button: "right" });
}

async function doubleClickNote(page: Page, target: FixtureNote, modifiers: Array<"Alt" | "Shift">) {
  const { canvas, box } = await pianoCanvas(page);
  await canvas.dblclick({ position: noteScreenCenter(target, box), modifiers });
}

test.describe("boundary-alignment cluster selection", () => {
  test("the context menu labels each family with what it would select", async ({ page }) => {
    await importFixture(page);
    await rightClickNote(page, stackLow);

    await expect(page.getByRole("menuitem", { name: "Select chord (2)" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Select same start (3)" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Select same end (4)" })).toBeVisible();
  });

  test("select chord takes only the notes aligned on both boundaries", async ({ page }) => {
    await importFixture(page);

    await rightClickNote(page, stackLow);
    await page.getByRole("menuitem", { name: "Select chord (2)" }).click();

    await expect(page.getByText(/2 notes selected/)).toBeVisible();
  });

  test("select same start adds the held pedal the chord refuses", async ({ page }) => {
    await importFixture(page);

    await rightClickNote(page, stackLow);
    await page.getByRole("menuitem", { name: "Select same start (3)" }).click();

    await expect(page.getByText(/3 notes selected/)).toBeVisible();
  });

  test("select same end catches the whole rolled chord", async ({ page }) => {
    await importFixture(page);

    await rightClickNote(page, stackLow);
    await page.getByRole("menuitem", { name: "Select same end (4)" }).click();

    await expect(page.getByText(/4 notes selected/)).toBeVisible();
  });

  test("anchoring on a rolled note still finds the release cluster", async ({ page }) => {
    await importFixture(page);

    // rollTop shares no onset with anything, so its chord is itself alone
    // while its release cluster is the same four notes.
    await rightClickNote(page, rollTop);
    await expect(page.getByRole("menuitem", { name: "Select chord (1)" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Select same end (4)" }).click();

    await expect(page.getByText(/4 notes selected/)).toBeVisible();
  });

  test("plain, Alt and Shift double-click pick the three families", async ({ page }) => {
    await importFixture(page);

    await doubleClickNote(page, stackLow, []);
    await expect(page.getByText(/2 notes selected/)).toBeVisible();

    await doubleClickNote(page, stackLow, ["Alt"]);
    await expect(page.getByText(/3 notes selected/)).toBeVisible();

    await doubleClickNote(page, stackLow, ["Shift"]);
    await expect(page.getByText(/4 notes selected/)).toBeVisible();
  });

  test("a release cluster assigns to a voice as one selection", async ({ page }) => {
    await importFixture(page);

    await rightClickNote(page, stackLow);
    await page.getByRole("menuitem", { name: "Select same end (4)" }).click();
    await expect(page.getByText(/4 notes selected/)).toBeVisible();

    await rightClickNote(page, stackLow);
    await page.getByRole("menuitem", { name: "Assign to Voice 2" }).click();

    const voiceRow = (label: string) =>
      page
        .locator(".voice-legend li")
        .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });

    await expect(voiceRow("Voice 1")).toContainText("1 notes");
    await expect(voiceRow("Voice 2")).toContainText("5 notes");
  });
});
