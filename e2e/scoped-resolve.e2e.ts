import { expect, test, type Page } from "@playwright/test";
import {
  buildFixtureProject,
  installFakeTauri,
  note,
  voice,
  type ReassignArgs,
} from "./fixtures/tauriMock";

// Scoped re-solve (scopedResolve.ts): pin everything outside the selection,
// let the solver re-decide only what is inside it.
//
// The mock below is the real test of the idea. It tries to move EVERY note
// to voice-2, but honours `locked` first — so whatever stays put proves the
// scoping worked, because only genuinely free notes could have moved.
const PPQ = 480;

const fixtureNotes = [
  note("in-1", "voice-1", 60, 0, { endTick: PPQ, durationTicks: PPQ }),
  note("in-2", "voice-1", 62, PPQ, { endTick: PPQ * 2, durationTicks: PPQ }),
  note("in-3", "voice-1", 64, PPQ * 2, { endTick: PPQ * 3, durationTicks: PPQ }),
  note("out-1", "voice-1", 66, PPQ * 8, { endTick: PPQ * 9, durationTicks: PPQ }),
  note("out-2", "voice-1", 67, PPQ * 9, { endTick: PPQ * 10, durationTicks: PPQ }),
  // Bass keeps notes of its own throughout. Without them, after the solve
  // the voice holding the moved notes would out-overlap the original Lead
  // and inherit its label through voice correspondence, which is correct
  // app behaviour but makes these assertions unreadable.
  note("bass-1", "voice-2", 40, 0, { endTick: PPQ * 2, durationTicks: PPQ * 2 }),
  note("bass-2", "voice-2", 41, PPQ * 8, { endTick: PPQ * 10, durationTicks: PPQ * 2 }),
];

const fixtureProject = buildFixtureProject(fixtureNotes, [
  voice("voice-1", "Lead", 5, 60, 67),
  voice("voice-2", "Bass", 2, 40, 41),
]);

/** Greedily moves everything it is allowed to move into Bass. */
function greedyIntoBass(args: ReassignArgs) {
  return {
    ...args.project,
    voices: [voice("voice-1", "Lead", 2, 66, 67), voice("voice-2", "Bass", 5, 40, 64)],
    notes: args.project.notes.map((source) => ({
      ...source,
      voiceId: args.locked[source.id] ?? "voice-2",
    })),
  };
}

async function importFixture(page: Page) {
  await installFakeTauri(page, {
    importedProject: fixtureProject,
    reassign: greedyIntoBass as (args: ReassignArgs) => never,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Import MIDI" }).click();
  await page.waitForSelector(".voice-legend");
}

const inspector = (page: Page) => page.getByLabel("Selected note details");
const resolveButton = (page: Page) =>
  inspector(page).getByRole("button", { name: /^Re-solve selection/ });

function voiceRow(page: Page, label: string) {
  return page
    .locator(".voice-legend li")
    .filter({ has: page.getByLabel(`Select notes in ${label}`, { exact: true }) });
}

const PIANO_ROLL_LABEL_WIDTH = 56;
const DURATION_TICKS = PPQ * 10;
const LOWEST_PITCH = 40 - 2;
const HIGHEST_PITCH = 67 + 2;

async function clickNote(
  page: Page,
  target: { pitch: number; startTick: number },
  additive = false,
) {
  const canvas = page.getByLabel("Piano roll note visualization", { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Piano roll canvas has no bounding box");
  }
  const rollWidth = box.width - PIANO_ROLL_LABEL_WIDTH;
  const pitchCount = HIGHEST_PITCH - LOWEST_PITCH + 1;
  const rowHeight = box.height / pitchCount;
  const left = PIANO_ROLL_LABEL_WIDTH + (target.startTick / DURATION_TICKS) * rollWidth;
  const right = PIANO_ROLL_LABEL_WIDTH + ((target.startTick + PPQ) / DURATION_TICKS) * rollWidth;

  await canvas.click({
    position: {
      x: (left + right) / 2,
      y: ((HIGHEST_PITCH - target.pitch) / pitchCount) * box.height + rowHeight / 2,
    },
    modifiers: additive ? ["Shift"] : [],
  });
}

/** Selects the three notes of the region. */
async function selectRegion(page: Page) {
  await clickNote(page, { pitch: 60, startTick: 0 });
  await clickNote(page, { pitch: 62, startTick: PPQ }, true);
  await clickNote(page, { pitch: 64, startTick: PPQ * 2 }, true);
  await expect(page.getByText(/3 notes selected/)).toBeVisible();
}

test.describe("scoped re-solve", () => {
  test("stays present but disabled with nothing selected", async ({ page }) => {
    await importFixture(page);

    // Deliberately always rendered: this panel sits above the piano roll,
    // so appearing only on selection would push the roll down mid-gesture
    // and break the second click of a double-click.
    await expect(inspector(page)).toContainText("Select notes to re-solve.");
    await expect(resolveButton(page)).toBeDisabled();
  });

  test("offers the free count and warns when there are no seeds", async ({ page }) => {
    await importFixture(page);
    await selectRegion(page);

    await expect(inspector(page)).toContainText(
      "Re-solve 3 notes — no seeds, so the solver is unconstrained here.",
    );
    await expect(resolveButton(page)).toBeEnabled();
  });

  test("only re-decides the selection, leaving the rest of the file alone", async ({ page }) => {
    await importFixture(page);
    await selectRegion(page);
    await resolveButton(page).click();

    // The mock would have taken all five notes into Bass. Only the three
    // selected ones could move, because the other two were pinned.
    await expect(voiceRow(page, "Bass")).toContainText("5 notes");
    await expect(voiceRow(page, "Lead")).toContainText("2 notes");
  });

  test("keeps a hand-corrected note in the selection as a seed", async ({ page }) => {
    await importFixture(page);

    // Correct one note by hand first — that is the scribble.
    await clickNote(page, { pitch: 60, startTick: 0 });
    await page.keyboard.press("1");
    await selectRegion(page);
    await expect(inspector(page)).toContainText("Re-solve 2 notes around your 1 seed.");

    await resolveButton(page).click();

    // in-1 stayed in Lead because it was seeded; in-2 and in-3 moved.
    await expect(voiceRow(page, "Lead")).toContainText("3 notes");
    await expect(voiceRow(page, "Bass")).toContainText("4 notes");
  });

  test("reports what the solve actually did", async ({ page }) => {
    await importFixture(page);
    await selectRegion(page);
    await resolveButton(page).click();

    await expect(inspector(page)).toContainText("Re-solved 3 notes; 3 moved.");
  });

  test("disables itself when every selected note is already pinned", async ({ page }) => {
    await importFixture(page);

    await clickNote(page, { pitch: 60, startTick: 0 });
    await page.keyboard.press("1");
    await expect(inspector(page)).toContainText(
      "Every selected note is pinned — nothing left to re-solve.",
    );
    await expect(resolveButton(page)).toBeDisabled();
  });

  test("is undoable like any other re-run", async ({ page }) => {
    await importFixture(page);
    await selectRegion(page);
    await resolveButton(page).click();
    await expect(voiceRow(page, "Bass")).toContainText("5 notes");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(voiceRow(page, "Lead")).toContainText("5 notes");
    await expect(voiceRow(page, "Bass")).toContainText("2 notes");
  });
});
