import { stressMaterial } from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import {
  box,
  ghostButton,
  newTrack,
  openMaterial,
  selection,
  showing,
  status,
  timeToPaint,
} from "./reconstruction";

// Timings of the W2.5 operations on the 20,000-note benchmark. Run this file on
// its own when the numbers matter: other browsers on the machine slow it down.

test("focus, subtraction and reassignment stay responsive with 20,000 notes", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMaterial(page, testInfo, stressMaterial(20_000));
  await newTrack(page, "Low", 1);
  const times: [string, number][] = [];
  const measure = async (name: string, act: () => Promise<void>, text: RegExp) => {
    times.push([name, await timeToPaint(page, act, status(page), text)]);
  };
  await box(page, [63, 20]);
  await measure("extract half", () => page.keyboard.press("x"), /^Moved .* to Low$/);
  await newTrack(page, "High", 2);
  await box(page, [110, 64]);
  await page.keyboard.press("x");
  await showing(page, "All tracks").click();
  await page.keyboard.press("Control+a");
  await expect(selection(page)).toHaveText("20,000 notes selected");
  await measure("subtract half", () => box(page, [63, 20], { key: "Shift" }), /^Removed/);
  await measure(
    "reassign half",
    async () => {
      await page.keyboard.press("t");
      await page.keyboard.press("1");
    },
    /^Moved .* to Low$/,
  );
  await measure("undo", () => page.keyboard.press("Control+z"), /^Undid/);
  await measure("redo", () => page.keyboard.press("Control+Shift+z"), /^Redid/);
  await page.keyboard.press("Control+z");
  await measure("focus", () => page.keyboard.press("f"), /^Editing High/);
  await measure("switch track", () => page.keyboard.press("1"), /^Editing Low/);
  await measure("show both ghosts", () => ghostButton(page, "Both").click(), /^Ghost notes: both/);
  await measure("switch with ghosts", () => page.keyboard.press("2"), /^Editing High/);
  await measure("return", () => page.keyboard.press("f"), /^Back to reconstruction/);
  console.log(
    `20,000-note W2.5 input to painted frame: ${times
      .map(([name, ms]) => `${name} ${ms.toFixed(0)}`)
      .join(", ")} ms`,
  );
  // Loose bounds for slower machines; measured values are in the workspace guide.
  for (const [name, ms] of times) expect(ms, name).toBeLessThan(1500);
});
