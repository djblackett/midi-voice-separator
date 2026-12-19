import { readFile } from "node:fs/promises";
import { expect, importFixture, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("dense analysis, evidence and report keep the editor session unchanged", async ({ page }) => {
  await importFixture(page, "boss-battle-6-combined.mid");
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save session", exact: true }).click();
  await saved;
  await expect(page.locator(".session-name")).not.toHaveClass(/unsaved/);
  const session = await page.locator(".session-name").innerText();
  const voices = await page.locator(".voice-legend").innerText();
  await page.getByRole("button", { name: "Analysis Laboratory", exact: true }).click();
  const lab = page.getByRole("region", { name: "Musical Analysis Laboratory" });
  await expect(lab).toContainText("Experimental · read-only");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/invoke/analyze_music"));
  await lab.getByRole("button", { name: "Run analysis", exact: true }).click();
  const result = await response;
  expect(result.ok()).toBeTruthy();
  expect((await result.body()).length).toBeLessThanOrEqual(4 * 1024 * 1024);
  await expect(lab).toContainText("Analysis ready", { timeout: 40_000 });
  const ribbon = page.getByLabel("Musical analysis timeline");
  await expect(ribbon).toBeVisible();
  const chord = ribbon.locator('[data-layer="harmony"] button').first();
  const witnesses = page.waitForResponse((r) =>
    r.url().endsWith("/api/invoke/inspect_music_structure"),
  );
  await chord.click();
  expect((await witnesses).ok()).toBeTruthy();
  const inspector = page.getByLabel("Musical structure inspector");
  await expect(inspector).toContainText("Observed musical facts");
  await expect(inspector).toContainText("Inferred interpretation");
  await expect(inspector).toContainText("Diagnostic support scores");
  await expect(inspector).toContainText("not probabilities");
  await expect(inspector.getByText("Loading supporting and contrary notes…")).toHaveCount(0);
  await inspector.getByLabel("User observation (unreviewed)").fill("Review this interpretation.");
  await inspector.getByRole("button", { name: /Add example/ }).click();
  const download = page.waitForEvent("download");
  await lab.getByRole("button", { name: "Export analysis examples" }).click();
  const report = JSON.parse(await readFile(await (await download).path(), "utf8"));
  expect(report.evidenceStatus).toContain("unreviewed hypotheses");
  expect(report.examples[0].userObservation).toBe("Review this interpretation.");
  await lab.getByRole("checkbox", { name: "Chords", exact: true }).uncheck();
  await expect(ribbon.locator('[data-layer="harmony"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await expect(page.locator(".session-name")).toHaveText(session);
  expect(await page.locator(".voice-legend").innerText()).toBe(voices);
  await page.getByRole("button", { name: "Analysis Laboratory", exact: true }).click();
  await expect(ribbon).toHaveCount(0);
});

test("analyzes the larger dense multi-track fixture and pans the timeline", async ({ page }) => {
  await importFixture(page, "boss-battle-6-separate-tracks.mid");
  await page.getByRole("button", { name: "Analysis Laboratory", exact: true }).click();
  const lab = page.getByRole("region", { name: "Musical Analysis Laboratory" });
  await lab.getByRole("button", { name: "Run analysis", exact: true }).click();
  await expect(lab).toContainText("Analysis ready", { timeout: 40_000 });
  const ribbon = page.getByLabel("Musical analysis timeline");
  await expect(ribbon.locator('[data-layer="harmony"] button').first()).toBeVisible();
  const noteCanvas = page.locator(".piano-roll-shell canvas").nth(1);
  await noteCanvas.hover();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -500);
  await page.keyboard.up("Control");
  await expect(ribbon).toBeVisible();
  await expect(page.getByRole("button", { name: /Reset zoom/ })).toBeVisible();
  await page.getByRole("button", { name: "Fullscreen workspace" }).click();
  await expect(ribbon).toBeVisible();
  const canvas = await noteCanvas.boundingBox();
  expect(canvas?.height ?? 0).toBeGreaterThan(40);
  await page.getByRole("button", { name: "Exit fullscreen" }).click();
});

test("real result arriving after a repair is discarded, and analysis can be rerun", async ({
  page,
}) => {
  await importFixture(page, "two-note-smoke.mid");
  await page.getByRole("button", { name: "Analysis Laboratory", exact: true }).click();
  const lab = page.getByRole("region", { name: "Musical Analysis Laboratory" });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let received!: () => void;
  const ready = new Promise<void>((resolve) => {
    received = resolve;
  });
  await page.route(
    "**/api/invoke/analyze_music",
    async (route) => {
      const response = await route.fetch();
      received();
      await held;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await lab.getByRole("button", { name: "Run analysis", exact: true }).click();
  await ready;
  try {
    await page.getByLabel("Select notes in Voice 1", { exact: true }).click();
    await page.getByRole("button", { name: "Repair mode: off" }).click();
    await page
      .locator(".selection-details")
      .getByRole("button", { name: "Raise", exact: true })
      .click();
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeEnabled();
  } finally {
    release();
  }
  await expect(lab).toContainText("notes changed while the analysis ran");
  await expect(page.getByLabel("Musical analysis timeline")).toHaveCount(0);
  await lab.getByRole("button", { name: "Run analysis", exact: true }).click();
  await expect(lab).toContainText("Analysis ready");
});

test("real engine refusal is visible and retry succeeds", async ({ page }) => {
  await importFixture(page, "two-note-smoke.mid");
  await page.getByRole("button", { name: "Analysis Laboratory", exact: true }).click();
  const lab = page.getByRole("region", { name: "Musical Analysis Laboratory" });
  await page.route(
    "**/api/invoke/analyze_music",
    async (route) => {
      const request = route.request().postDataJSON();
      request.request.snapshot.ppq = 0;
      const response = await route.fetch({ postData: request });
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await lab.getByRole("button", { name: "Run analysis", exact: true }).click();
  await expect(lab.getByRole("alert")).toContainText("INVALID_ANALYSIS_REQUEST");
  await expect(page.getByLabel("Musical analysis timeline")).toHaveCount(0);
  await lab.getByRole("button", { name: "Run analysis", exact: true }).click();
  await expect(lab).toContainText("Analysis ready");
});
