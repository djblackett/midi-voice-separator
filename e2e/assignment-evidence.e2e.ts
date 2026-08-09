import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// "Why this voice?" (assignmentEvidence.ts): the musical evidence for the
// note's current voice and every alternative, plus one-click moves.
//
// The fixture is built so every number in the panel can be checked by hand:
// the subject is E4 (64) at tick 960 on channel 0.
const PPQ = 480;

const subject = note("subject", "voice-1", 64, PPQ * 2, {
  endTick: PPQ * 3,
  durationTicks: PPQ,
  channel: 0,
});

const fixtureProject = buildFixtureProject(
  [
    // Lead: last note D4 (62) ending exactly where the subject starts.
    note("lead-a", "voice-1", 60, 0, { endTick: PPQ, durationTicks: PPQ, channel: 0 }),
    note("lead-b", "voice-1", 62, PPQ, { endTick: PPQ * 2, durationTicks: PPQ, channel: 0 }),
    subject,
    // Bass: two notes establishing a low register, on another channel,
    // ending a beat before the subject.
    note("bass-a", "voice-2", 40, 0, { endTick: PPQ, durationTicks: PPQ, channel: 1 }),
    note("bass-b", "voice-2", 43, PPQ, { endTick: PPQ + PPQ / 2, durationTicks: PPQ / 2, channel: 1 }), // prettier-ignore
    // Pad: a long note still sounding when the subject starts, so it
    // cannot take it at all.
    note("pad-a", "voice-3", 55, 0, { endTick: PPQ * 6, durationTicks: PPQ * 6, channel: 2 }),
  ],
  [
    voice("voice-1", "Lead", 3, 60, 64),
    voice("voice-2", "Bass", 2, 40, 43),
    voice("voice-3", "Pad", 1, 55, 55),
  ],
);

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

const inspector = (page: Page) => page.getByLabel("Selected note details");

const PIANO_ROLL_LABEL_WIDTH = 56;
const DURATION_TICKS = PPQ * 6;
// Mirrors computeFullPitchSpan over the fixture's 40..64 span.
const LOWEST_PITCH = 40 - 2;
const HIGHEST_PITCH = 64 + 2;

/**
 * Clicks the subject note itself. A time-ruler drag will not do: it selects
 * every note *sounding* in the range, which here would also catch the held
 * pad note and leave two notes selected.
 */
async function selectSubject(page: Page) {
  const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Piano roll canvas has no bounding box");
  }
  const rollWidth = box.width - PIANO_ROLL_LABEL_WIDTH;
  const pitchCount = HIGHEST_PITCH - LOWEST_PITCH + 1;
  const rowHeight = box.height / pitchCount;
  const left = PIANO_ROLL_LABEL_WIDTH + (subject.startTick / DURATION_TICKS) * rollWidth;
  const right = PIANO_ROLL_LABEL_WIDTH + (subject.endTick / DURATION_TICKS) * rollWidth;

  await canvas.click({
    position: {
      x: (left + right) / 2,
      y: ((HIGHEST_PITCH - subject.pitch) / pitchCount) * box.height + rowHeight / 2,
    },
  });
}

async function openEvidence(page: Page) {
  await selectSubject(page);
  await expect(inspector(page)).toContainText("Pitch64");
  await inspector(page).getByText("Why this voice?").click();
}

test.describe("why this voice", () => {
  test("is hidden until a single note is selected", async ({ page }) => {
    await importFixture(page);
    await expect(inspector(page).getByText("Why this voice?")).toHaveCount(0);
  });

  test("glosses the assignment reason and confidence", async ({ page }) => {
    await importFixture(page);
    await openEvidence(page);

    await expect(inspector(page)).toContainText("was the closest continuation by pitch");
    await expect(inspector(page)).toContainText("% confident");
  });

  test("shows the current voice first with its own evidence", async ({ page }) => {
    await importFixture(page);
    await openEvidence(page);

    const rows = inspector(page).locator(".assignment-evidence-list li");
    await expect(rows.first()).toContainText("Lead (current)");
    // Lead's last note is D4 (62), one channel-0 beat earlier, ending
    // exactly where the subject starts.
    await expect(rows.first()).toContainText("same channel");
    await expect(rows.first()).toContainText("2 semitones from its last note");
    await expect(rows.first()).toContainText("no gap");
  });

  test("measures an alternative's channel, leap, gap and register", async ({ page }) => {
    await importFixture(page);
    await openEvidence(page);

    const bass = inspector(page).locator(".assignment-evidence-list li", { hasText: "Bass" });
    // Bass last sounded G2 (43) on channel 1, ending at tick 720 — so a
    // 21-semitone leap, a 240-tick gap, and 21 above its 40-43 register.
    await expect(bass).toContainText("different channel");
    await expect(bass).toContainText("21 semitones from its last note");
    await expect(bass).toContainText("240-tick gap");
    await expect(bass).toContainText("21 outside its register");
  });

  test("refuses a voice that is still sounding", async ({ page }) => {
    await importFixture(page);
    await openEvidence(page);

    const pad = inspector(page).locator(".assignment-evidence-list li", { hasText: "Pad" });
    await expect(pad).toContainText("still sounding here");
    await expect(pad.getByRole("button", { name: "Move here" })).toBeDisabled();
  });

  test("moving to an alternative reassigns the note undoably", async ({ page }) => {
    await importFixture(page);
    await openEvidence(page);

    const bass = inspector(page).locator(".assignment-evidence-list li", { hasText: "Bass" });
    await bass.getByRole("button", { name: "Move here" }).click();

    const voiceRow = (label: string) =>
      page
        .locator(".voice-legend li")
        .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
    await expect(voiceRow("Lead")).toContainText("2 notes");
    await expect(voiceRow("Bass")).toContainText("3 notes");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(voiceRow("Lead")).toContainText("3 notes");
  });

  test("says plainly that these are not the separator's own scores", async ({ page }) => {
    await importFixture(page);
    await openEvidence(page);

    await expect(inspector(page)).toContainText("not the separator's own scores");
  });
});
