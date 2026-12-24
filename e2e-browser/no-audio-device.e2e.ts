import { chooseFile, expect, fixturePath, importFixture, test } from "./fixtures";

// Simulates a machine with no usable audio output: Web Audio is missing
// entirely, or the context cannot be created. Playback must report that it is
// unavailable while import, editing and export keep working.

for (const variant of ["missing", "throws"] as const) {
  test(`editing and export work when Web Audio is ${variant}`, async ({ page }) => {
    await page.addInitScript((mode) => {
      if (mode === "missing") {
        Reflect.deleteProperty(window, "AudioContext");
        Reflect.deleteProperty(window, "webkitAudioContext");
      } else {
        window.AudioContext = class {
          constructor() {
            throw new DOMException("No audio output device", "NotSupportedError");
          }
        } as unknown as typeof AudioContext;
      }
    }, variant);
    await page.goto("/");
    await importFixture(page, "two-note-smoke.mid");

    await page.getByRole("button", { name: "Play" }).click();
    await expect(page.getByText(/Audio playback is unavailable on this machine/)).toBeVisible();

    // A recording can still be looked at, even if it cannot be heard.
    await page.getByRole("button", { name: "Part extraction" }).click();
    await chooseFile(
      page,
      () => page.getByRole("button", { name: "Attach recording" }).click(),
      fixturePath("audio/bursts.flac"),
    );
    await expect(page.getByTestId("waveform-lane")).toBeVisible();
    await page.getByRole("button", { name: "Separation editor" }).click();

    // Audition on click must not throw either (pageErrors would catch it).
    await page.getByLabel("Select notes in Voice 1", { exact: true }).click();
    await page.getByRole("button", { name: "+ New voice" }).click();
    await expect(page.locator(".voice-legend li")).toHaveCount(2);

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export MIDI" }).click();
    await download;
    await expect(page.getByLabel("Export round-trip verification")).toContainText(
      "Verified application model",
    );
  });
}
