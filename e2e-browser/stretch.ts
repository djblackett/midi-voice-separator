import type { Page } from "@playwright/test";
import type { Material, MaterialNote } from "../src/features/extraction/extractionTestMaterial";
import { expect } from "./fixtures";
import { box, geometry } from "./reconstruction";

// Driving the pinned stretch, on a phrase whose every time is known.

export const PPQ = 480;
export const BAR = 4 * PPQ;
/** One note a beat, one pitch a beat of the bar, so a note is found by its pitch. */
export const MELODY = [72, 74, 76, 77, 79, 81, 83, 84];

/**
 * Six bars. The melody runs in quarters, two bars to a phrase; each bar has a held chord.
 * `extra` notes are added as they are.
 */
export function phraseMaterial(
  options: Partial<Pick<Material, "tempoChanges" | "timeSignatures" | "fileName">> & {
    readonly extra?: readonly MaterialNote[];
  } = {},
): Material {
  const { extra = [], ...rest } = options;
  const notes: MaterialNote[] = [];
  for (let beat = 0; beat < 24; beat += 1) {
    notes.push({
      part: "Melody",
      sourceTrack: 1,
      channel: 0,
      pitch: MELODY[beat % 8],
      velocity: 100,
      startTick: beat * PPQ,
      endTick: (beat + 1) * PPQ,
    });
  }
  for (let bar = 0; bar < 6; bar += 1) {
    for (const pitch of [48, 52, 55]) {
      notes.push({
        part: "Chords",
        sourceTrack: 2,
        channel: 1,
        pitch,
        velocity: 70,
        startTick: bar * BAR,
        endTick: (bar + 1) * BAR,
      });
    }
  }
  return {
    fileName: "phrase.mid",
    ppq: PPQ,
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    ...rest,
    notes: [...notes, ...extra],
  };
}

export const strip = (page: Page) => page.getByRole("group", { name: "Stretch time" });
export const layer = (page: Page) => page.getByTestId("stretch-layer");
export const summary = (page: Page) => page.getByTestId("stretch-summary");
export const notice = (page: Page) => page.getByTestId("stretch-notice");
export const grip = (page: Page, source: number) => page.locator(`[data-source="${source}"]`);

/** Experimental tools are offered only once the musician has asked for them. */
export const offerExperiments = (page: Page) =>
  page.addInitScript(() => localStorage.setItem("chiptune-voice-separator.experiments", "on"));

/** Picks up the tool on the second phrase of the melody: bars 3 and 4. */
export async function stretchPhrase(page: Page) {
  await box(page, [85, 71], { ticks: [2 * BAR + 20, 4 * BAR - 20] });
  await page.keyboard.press("Shift+T");
  await expect(strip(page)).toBeVisible();
}

/** Drags from a note, near its start, by a number of ticks. */
export async function dragNote(
  page: Page,
  pitch: number,
  startTick: number,
  ticks: number,
  options: { readonly release?: boolean; readonly alt?: boolean } = {},
) {
  const view = await geometry(page);
  const x = view.x(startTick) + 6;
  await page.mouse.move(x, view.y(pitch));
  await page.mouse.down();
  if (options.alt) await page.keyboard.down("Alt");
  const dx = view.x(startTick + ticks) - view.x(startTick);
  await page.mouse.move(x + dx / 2, view.y(pitch), { steps: 3 });
  await page.mouse.move(x + dx, view.y(pitch), { steps: 3 });
  if (options.release !== false) await page.mouse.up();
  if (options.alt) await page.keyboard.up("Alt");
}

/** Clicks the half of a note that holds its start or its end. */
export async function clickHalf(
  page: Page,
  pitch: number,
  [startTick, endTick]: readonly [number, number],
  part: "start" | "end",
) {
  const view = await geometry(page);
  const share = part === "start" ? 0.2 : 0.8;
  await page.mouse.click(view.x(startTick + (endTick - startTick) * share), view.y(pitch));
}
