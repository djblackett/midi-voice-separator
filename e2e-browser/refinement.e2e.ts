import type { Page } from "@playwright/test";
import { transcriptionMaterial } from "../src/features/extraction/extractionTestMaterial";
import { expect, importFixture, test } from "./fixtures";

// Selection refinement (the generalised length split) against the real app:
// narrowing by pitch, velocity and onset position, inverting, and hearing the
// result with Selected only.

const FILE = "extraction-transcription.mid";
const material = transcriptionMaterial();
const total = material.notes.length;
const bass = material.notes.filter((note) => note.pitch <= 50);
/** Counts as the app shows them, with thousands separators. */
const n = (count: number) => count.toLocaleString("en-US");

const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });
const selection = (page: Page) => page.getByTestId("selection");
const statusLine = (page: Page) => page.locator(".extraction-status [role='status']");
const refine = (page: Page) => page.getByRole("combobox", { name: "Refine selection" });

async function open(page: Page) {
  await page.goto("/");
  await importFixture(page, FILE);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await page.keyboard.press("0");
}

/** Top note of each onset group, computed independently of the app. */
function expectedTopNotes(toleranceTicks: number): number {
  const sorted = [...material.notes].sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
  let kept = 0;
  let group: typeof sorted = [];
  const flush = () => {
    if (group.length === 0) return;
    const top = Math.max(...group.map((note) => note.pitch));
    kept += group.filter((note) => note.pitch === top).length;
  };
  for (const note of sorted) {
    if (group.length > 0 && note.startTick - group[0].startTick <= toleranceTicks) {
      group.push(note);
    } else {
      flush();
      group = [note];
    }
  }
  flush();
  return kept;
}

test("refines a selection by pitch, inverts it, and hears only what is left", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText(`${n(total)} notes selected`);

  await refine(page).selectOption({ label: "Pitch range" });
  const strip = page.getByRole("group", { name: "Keep notes in a pitch range" });
  await strip.getByRole("spinbutton", { name: "Lowest pitch" }).fill("0");
  await strip.getByRole("spinbutton", { name: "Highest pitch" }).fill("50");
  await strip.getByRole("button", { name: "Keep" }).click();
  await expect(selection(page)).toHaveText(`${bass.length} notes selected`);
  await expect(statusLine(page)).toHaveText(
    `Kept ${n(bass.length)} of ${n(total)} notes: pitch range`,
  );

  // Selected only plays exactly the refined notes.
  await page.keyboard.press("i");
  await expect(page.getByLabel(`${bass.length} selected notes audible`)).toBeVisible();
  await page.keyboard.press("i");

  await page.keyboard.press("Control+i");
  await expect(selection(page)).toHaveText(`${n(total - bass.length)} notes selected`);
  await expect(statusLine(page)).toHaveText(`Inverted: ${n(total - bass.length)} notes selected`);
});

test("keeps the top note of each onset with the chosen tolerance", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Control+a");
  await refine(page).selectOption({ label: "Top note of each onset" });
  const strip = page.getByRole("group", { name: "Keep the top note of each onset" });
  await strip.getByRole("combobox", { name: "Onset tolerance" }).selectOption({
    label: "1/16 note",
  });
  await strip.getByRole("button", { name: "Keep" }).click();
  await expect(selection(page)).toHaveText(
    `${n(expectedTopNotes(material.ppq / 4))} notes selected`,
  );
});

test("a refinement that matches nothing leaves the selection as it was", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Control+a");
  await refine(page).selectOption({ label: "Velocity range" });
  const strip = page.getByRole("group", { name: "Keep notes in a velocity range" });
  await strip.getByRole("spinbutton", { name: "Lowest velocity" }).fill("0");
  await strip.getByRole("spinbutton", { name: "Highest velocity" }).fill("0");
  await strip.getByRole("button", { name: "Keep" }).click();
  await expect(selection(page)).toHaveText(`${n(total)} notes selected`);
  await expect(statusLine(page)).toContainText("the selection is unchanged");
});

test("shrinks the track lanes to the minimum and restores the earlier height", async ({ page }) => {
  await open(page);
  const divider = page.getByRole("separator", { name: "Resize the arrangement and piano roll" });
  const before = Number(await divider.getAttribute("aria-valuenow"));
  expect(before).toBeGreaterThan(128);
  await page.getByRole("button", { name: "Shrink tracks" }).click();
  await expect(divider).toHaveAttribute("aria-valuenow", "128");
  await page.getByRole("button", { name: "Restore tracks" }).click();
  await expect(divider).toHaveAttribute("aria-valuenow", String(before));
  await divider.dblclick();
  await expect(divider).toHaveAttribute("aria-valuenow", "128");
});
