import { readFile } from "node:fs/promises";
import { chooseFile, expect, fixturePath, importFixture, test } from "./fixtures";

// These specs drive the real frontend against the real Rust engine through the
// browser-mode server. Nothing is mocked: note counts, voices and verification
// verdicts below are what the engine actually computes for the fixtures.
//
// Every test also enforces the offline and no-page-error checks in fixtures.ts.

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("reports the real browser-mode backend as ready", async ({ page }) => {
  await expect(page.getByText("Chiptune Voice Separator backend ready")).toBeVisible();
});

test("imports a real MIDI file and separates it into voices", async ({ page }) => {
  await importFixture(page, "boss-battle-6-separate-tracks.mid");

  await expect(page.getByLabel("Imported file details")).toContainText("parallel");
  // Track names become voice labels on import (engine behaviour, not a mock).
  await expect(page.getByLabel("Select notes in Bass", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Select notes in Percussion", { exact: true })).toBeVisible();
});

test("re-runs separation with a different strategy and search mode", async ({ page }) => {
  await importFixture(page, "boss-battle-6-combined.mid");
  const legend = page.locator(".voice-legend li");
  const before = await legend.count();
  expect(before).toBeGreaterThan(1);

  await page.getByLabel("Maximum voice count for re-run separation").fill("3");
  await page
    .getByLabel("Separation strategy for re-run separation")
    .selectOption("REGISTER_PRIORITY");
  await page.getByLabel("Assignment search mode for re-run separation").selectOption("GLOBAL");
  await page.getByRole("button", { name: "Re-run separation" }).click();

  await expect(legend).toHaveCount(3);
});

test("manual reassignment, export, download and reimport preserve the edit", async ({ page }) => {
  await importFixture(page, "two-note-smoke.mid");

  // The smoke fixture is two sequential notes, which the engine puts in one
  // voice. Split the first note into a new voice by hand.
  const legend = page.locator(".voice-legend li");
  await expect(legend).toHaveCount(1);
  await page.getByLabel("Select notes in Voice 1", { exact: true }).click();
  await expect(page.locator(".selection-details")).toContainText("2 notes selected");
  await page.getByRole("button", { name: "+ New voice" }).click();
  await expect(legend).toHaveCount(2);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export MIDI" }).click();
  const exported = await download;
  expect(exported.suggestedFilename()).toBe("two-note-smoke-voices.mid");

  await expect(page.locator(".export-success")).toContainText("Exported 2 notes");
  const verification = page.getByLabel("Export round-trip verification");
  await expect(verification).toContainText("Verified application model");
  await expect(verification).toContainText("Note content: preserved");
  await expect(verification).toContainText("Voice partition: preserved");

  const bytes = await readFile(await exported.path());
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("MThd");

  // Reimport the downloaded file: the voice structure must survive.
  page.on("dialog", (dialog) => void dialog.accept());
  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Import MIDI" }).click(),
    await exported.path(),
  );
  await expect(page.locator(".summary-bar")).toContainText("Loaded");
  await expect(legend).toHaveCount(2);
});

test("compares the editor against an external MIDI file", async ({ page }) => {
  await importFixture(page, "boss-battle-6-combined.mid");

  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Compare external MIDI…" }).click(),
    fixturePath("boss-battle-6-combined.mid"),
  );

  await expect(page.getByText("External reference: boss-battle-6-combined.mid")).toBeVisible();
  const summary = page.getByLabel("External MIDI comparison summary");
  await expect(summary).toContainText("Reference matcher coverage");
  await expect(summary).toContainText("1231 total · 1231 exact");
});

test("saves a session as a download and reopens it", async ({ page }) => {
  await importFixture(page, "two-note-smoke.mid");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save session" }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe("two-note-smoke.cvsproj");

  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Open session" }).click(),
    await saved.path(),
  );
  await expect(page.locator(".summary-bar")).toContainText("Loaded two-note-smoke.mid");
});

test("imports a MIDI file dropped onto the window", async ({ page }) => {
  const bytes = await readFile(fixturePath("two-note-smoke.mid"));
  const dataTransfer = await page.evaluateHandle((data) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(data)], "dropped.mid", { type: "audio/midi" }));
    return transfer;
  }, Array.from(bytes));

  await page.dispatchEvent("body", "dragenter", { dataTransfer });
  await page.dispatchEvent("body", "drop", { dataTransfer });

  await expect(page.locator(".summary-bar")).toContainText("Loaded dropped.mid");
});
