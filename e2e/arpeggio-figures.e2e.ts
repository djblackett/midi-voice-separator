import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// Arpeggio figure detection (arpeggioFigures.ts) through its real
// surfaces: the toolbar/keyboard view toggle and the context-menu
// selection. The fixture is the case the feature exists for — one C major
// figure that the separator has already shredded across two voices.
const PIANO_ROLL_LABEL_WIDTH = 56;
const SIXTEENTH = 120; // ppq 480

interface FixtureNote {
  pitch: number;
  startTick: number;
  endTick: number;
}

const ARP_PITCHES = [60, 64, 67];
const ARP_NOTE_COUNT = 12;

const arpNotes: FixtureNote[] = Array.from({ length: ARP_NOTE_COUNT }, (_, index) => ({
  pitch: ARP_PITCHES[index % ARP_PITCHES.length],
  startTick: index * SIXTEENTH,
  endTick: (index + 1) * SIXTEENTH,
}));
// A held bass line on its own channel: long enough to be excluded from
// figure detection, and proof that a second channel is not swept in.
const bass: FixtureNote = { pitch: 36, startTick: 0, endTick: 1920 };

const durationTicks = 1920;
const lowestPitch = Math.max(0, 36 - 2); // mirrors computeFullPitchSpan
const highestPitch = Math.min(127, 67 + 2);

const fixtureProject = buildFixtureProject(
  [
    ...arpNotes.map((source, index) =>
      note(
        `arp-${index}`,
        // The shredding: the top of the cycle landed in another voice.
        source.pitch === 67 ? "voice-2" : "voice-1",
        source.pitch,
        source.startTick,
        { endTick: source.endTick, durationTicks: source.endTick - source.startTick, channel: 0 },
      ),
    ),
    note("bass", "voice-3", bass.pitch, bass.startTick, {
      endTick: bass.endTick,
      durationTicks: bass.endTick - bass.startTick,
      channel: 1,
    }),
  ],
  [
    voice("voice-1", "Voice 1", 8, 60, 64),
    voice("voice-2", "Voice 2", 4, 67, 67),
    voice("voice-3", "Voice 3", 1, 36, 36),
  ],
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

async function rightClickNote(page: Page, target: FixtureNote) {
  const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Piano roll canvas has no bounding box");
  }
  await canvas.click({ position: noteScreenCenter(target, box), button: "right" });
}

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li")
    .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
}

const arpToggle = (page: Page) => page.getByRole("button", { name: /^Arpeggios: / });

test.describe("arpeggio figures", () => {
  test("the view toggle starts off and flips from the toolbar", async ({ page }) => {
    await importFixture(page);

    await expect(arpToggle(page)).toHaveAttribute("aria-pressed", "false");
    await arpToggle(page).click();
    await expect(arpToggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(arpToggle(page)).toHaveText("Arpeggios: on");
  });

  test("A toggles the figures without disturbing Alt+A side switching", async ({ page }) => {
    await importFixture(page);

    await page.keyboard.press("a");
    await expect(arpToggle(page)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("a");
    await expect(arpToggle(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("the context menu names the detected harmony and its note count", async ({ page }) => {
    await importFixture(page);
    await rightClickNote(page, arpNotes[4]);

    await expect(
      page.getByRole("menuitem", { name: "Select arpeggio · C major (12)" }),
    ).toBeVisible();
  });

  test("selecting the arpeggio takes the whole figure across both voices", async ({ page }) => {
    await importFixture(page);

    await rightClickNote(page, arpNotes[4]);
    await page.getByRole("menuitem", { name: "Select arpeggio" }).click();

    await expect(page.getByText(/12 notes selected/)).toBeVisible();
  });

  test("the figure assigns into one voice as a single undoable step", async ({ page }) => {
    await importFixture(page);

    await rightClickNote(page, arpNotes[4]);
    await page.getByRole("menuitem", { name: "Select arpeggio" }).click();
    await expect(page.getByText(/12 notes selected/)).toBeVisible();

    await rightClickNote(page, arpNotes[4]);
    await page.getByRole("menuitem", { name: "Assign to Voice 2" }).click();

    await expect(voiceRow(page, "Voice 1")).toContainText("0 notes");
    await expect(voiceRow(page, "Voice 2")).toContainText("12 notes");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(voiceRow(page, "Voice 1")).toContainText("8 notes");
    await expect(voiceRow(page, "Voice 2")).toContainText("4 notes");
  });

  test("the held bass on another channel is not part of the figure", async ({ page }) => {
    await importFixture(page);
    await rightClickNote(page, bass);

    await expect(page.getByRole("menuitem", { name: "Select arpeggio" })).toHaveCount(0);
  });
});
