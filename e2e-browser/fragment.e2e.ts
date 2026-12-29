import {
  noteFacts,
  transcriptionMaterial,
  stressMaterial,
} from "../src/features/extraction/extractionTestMaterial";
import { expect, test } from "./fixtures";
import { exportParts, box, newTrack, openMaterial, selection, lane, count } from "./reconstruction";

for (const material of [transcriptionMaterial(), stressMaterial(20000)]) {
  test("Paste and audition on " + material.notes.length + " notes", async ({ page }, info) => {
    await openMaterial(page, info, material);
    await newTrack(page, "Target", 1);
    await page.getByRole("button", { name: "All tracks", exact: true }).click();
    const measure = async (label: string, act: () => Promise<unknown>) => {
      const start = performance.now();
      await act();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
      console.log(label, Math.round(performance.now() - start));
    };
    await measure("marquee", () => box(page, [50, 34]));
    const size = Number((await selection(page).textContent())!.replace(/\D/g, ""));
    expect(size).toBeGreaterThan(0);
    const press = (key: string) => page.keyboard.press(key);
    await press("Control+c");
    await press("Shift+m");
    await page
      .getByRole("button", { name: "Mix + Selection" })
      .getAttribute("aria-pressed")
      .then((v) => expect(v).toBe("true"));
    await press("Space");
    await measure("add while playing", () => box(page, [62, 50], { key: "Shift" }));
    await press("Space");
    await measure("preview", async () => {
      await press("Control+Shift+v");
      await expect(page.getByRole("dialog")).toBeVisible();
    });
    await page.getByLabel("Destination tick").fill("1920");
    await page.getByRole("combobox", { name: "Align", exact: true }).selectOption("bar");
    await page.getByRole("button", { name: "+12", exact: true }).click();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    const track = lane(page, "Target");
    await expect(track).toHaveAccessibleName("Target, 0 notes");
    await press("Control+Shift+v");
    await page.getByLabel("Destination tick").fill("1920");
    await page.getByLabel("Semitones").fill("1");
    const verify = async (n: number) =>
      expect(track).toHaveAccessibleName("Target, " + n + " notes");
    await measure("paste", async () => {
      await page.getByRole("button", { name: "Paste notes" }).click();
      await verify(size);
    });
    await expect(selection(page)).toHaveText(count(size) + " selected");
    if (material.notes.length < 2000) {
      const source = material.notes.filter((note) => note.pitch >= 34 && note.pitch <= 50);
      expect(source.length).toBe(size);
      const first = Math.min(...source.map((n) => n.startTick));
      const delta = 1920 - first + (first % material.ppq);
      const [exported] = await exportParts(page, info.outputPath("paste.mid"));
      expect(noteFacts(exported.notes)).toEqual(
        noteFacts(
          source.map((n) => ({
            ...n,
            pitch: n.pitch + 1,
            startTick: n.startTick + delta,
            endTick: n.endTick + delta,
          })),
        ),
      );
    }
    await measure("undo", async () => {
      await press("Control+z");
      await verify(0);
    });
    await measure("redo", async () => {
      await press("Control+Shift+z");
      await verify(size);
    });
    await press("Control+v");
    await verify(size * 2);
  });
}
