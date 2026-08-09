import { expect, test, type Page } from "@playwright/test";
import { buildFixtureProject, installFakeTauri, note, voice } from "./fixtures/tauriMock";

// The follow-line brush (followLine.ts). The fixture is the case that
// justifies the tool: a lead and a bass sounding at the same times, close
// enough on screen that a geometric brush sweeping the lead would take the
// bass with it.
const PPQ = 480;
const PIANO_ROLL_LABEL_WIDTH = 56;

const lead = [60, 62, 64, 65].map((pitch, index) =>
  note(`lead-${index}`, "voice-1", pitch, index * PPQ, {
    endTick: (index + 1) * PPQ,
    durationTicks: PPQ,
  }),
);
// Only three semitones below the lead, so both parts share a narrow band of
// the roll — a radius wide enough to sweep quickly covers both.
const bass = [57, 57, 57, 57].map((pitch, index) =>
  note(`bass-${index}`, "voice-2", pitch, index * PPQ, {
    endTick: (index + 1) * PPQ,
    durationTicks: PPQ,
  }),
);

const fixtureProject = buildFixtureProject(
  [...lead, ...bass],
  [voice("voice-1", "Lead", 4, 60, 65), voice("voice-2", "Bass", 4, 57, 57)],
);

const DURATION_TICKS = PPQ * 4;
const LOWEST_PITCH = 57 - 2;
const HIGHEST_PITCH = 65 + 2;

async function importFixture(page: Page) {
  await installFakeTauri(page, { importedProject: fixtureProject });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li")
    .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
}

async function rollGeometry(page: Page) {
  const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Piano roll canvas has no bounding box");
  }
  const pitchCount = HIGHEST_PITCH - LOWEST_PITCH + 1;
  const rowHeight = box.height / pitchCount;
  const rollWidth = box.width - PIANO_ROLL_LABEL_WIDTH;
  return {
    canvas,
    box,
    at: (pitch: number, tick: number) => ({
      x: PIANO_ROLL_LABEL_WIDTH + (tick / DURATION_TICKS) * rollWidth,
      y: ((HIGHEST_PITCH - pitch) / pitchCount) * box.height + rowHeight / 2,
    }),
  };
}

/** Presses the pointer on one note and sweeps horizontally to another tick. */
async function sweep(
  page: Page,
  from: { pitch: number; tick: number },
  toTick: number,
): Promise<void> {
  const { box, at } = await rollGeometry(page);
  const start = at(from.pitch, from.tick);
  const end = at(from.pitch, toTick);

  await page.mouse.move(box.x + start.x, box.y + start.y);
  await page.mouse.down();
  for (let step = 1; step <= 8; step += 1) {
    const progress = step / 8;
    await page.mouse.move(
      box.x + start.x + (end.x - start.x) * progress,
      box.y + start.y + (end.y - start.y) * progress,
    );
  }
  await page.mouse.up();
}

const followButton = (page: Page) => page.getByRole("button", { name: "Follow", exact: true });

/** Sets the active paint voice, enters paint mode, and picks Follow. */
async function enterFollowPaint(page: Page, voiceLabel: string) {
  await page.getByLabel(`Select notes in ${voiceLabel}`, { exact: true }).click();
  await page.getByRole("button", { name: "Paint mode: off" }).click();
  await followButton(page).click();
  await expect(followButton(page)).toHaveAttribute("aria-pressed", "true");
}

test.describe("follow-line brush", () => {
  test("F selects the tool and it appears in the cheatsheet", async ({ page }) => {
    await importFixture(page);
    await page.keyboard.press("f");

    await expect(followButton(page)).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("?");
    await expect(page.getByRole("dialog")).toContainText("Follow-line brush");
  });

  test("sweeping the lead paints only the lead", async ({ page }) => {
    await importFixture(page);
    await enterFollowPaint(page, "Bass");

    // Start on the lead's first note and sweep right across the whole
    // passage. The bass sits three semitones away throughout.
    await sweep(page, { pitch: 60, tick: PPQ / 2 }, PPQ * 3.5);

    await expect(voiceRow(page, "Bass")).toContainText("8 notes");
    await expect(voiceRow(page, "Lead")).toContainText("0 notes");
  });

  test("sweeping the bass paints only the bass", async ({ page }) => {
    await importFixture(page);
    await enterFollowPaint(page, "Lead");

    await sweep(page, { pitch: 57, tick: PPQ / 2 }, PPQ * 3.5);

    await expect(voiceRow(page, "Lead")).toContainText("8 notes");
    await expect(voiceRow(page, "Bass")).toContainText("0 notes");
  });

  test("a short sweep takes only as far as the pointer reached", async ({ page }) => {
    await importFixture(page);
    await enterFollowPaint(page, "Bass");

    // Stop halfway: two lead notes, not four.
    await sweep(page, { pitch: 60, tick: PPQ / 2 }, PPQ * 1.5);

    await expect(voiceRow(page, "Bass")).toContainText("6 notes");
    await expect(voiceRow(page, "Lead")).toContainText("2 notes");
  });

  test("the whole stroke is one undo step", async ({ page }) => {
    await importFixture(page);
    await enterFollowPaint(page, "Bass");
    await sweep(page, { pitch: 60, tick: PPQ / 2 }, PPQ * 3.5);
    await expect(voiceRow(page, "Bass")).toContainText("8 notes");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(voiceRow(page, "Bass")).toContainText("4 notes");
    await expect(voiceRow(page, "Lead")).toContainText("4 notes");
  });

  test("a stroke starting off any note paints nothing", async ({ page }) => {
    await importFixture(page);
    await enterFollowPaint(page, "Bass");

    // Well above the lead, on empty roll.
    await sweep(page, { pitch: 67, tick: PPQ / 2 }, PPQ * 3.5);

    await expect(voiceRow(page, "Bass")).toContainText("4 notes");
    await expect(voiceRow(page, "Lead")).toContainText("4 notes");
  });
});
