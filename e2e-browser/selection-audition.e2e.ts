import { readFile, writeFile } from "node:fs/promises";
import type { Page, TestInfo } from "@playwright/test";
import {
  auditionMaterial,
  encodeMaterial,
  noteFacts,
  parseMidiFile,
  type MaterialNote,
} from "../src/features/extraction/extractionTestMaterial";
import { chooseFile, expect, test } from "./fixtures";

// Selection auditioning against the real engine. These tests do not trust the
// buttons: they record every oscillator the playback engine creates (its pitch,
// start and stop on the audio clock) and compare that schedule with a set of
// expected notes computed here, from the generated music, in plain code.

const material = auditionMaterial();
const TICKS_PER_SECOND = 960; // 120 BPM at 480 ticks per quarter note
const total = material.notes.length;
const part = (name: string) => material.notes.filter((note) => note.part === name);
const without = (...names: string[]) => material.notes.filter((note) => !names.includes(note.part));
const bass = part("Bass");
const ornament = part("Ornament");
const roll = (page: Page) => page.getByRole("img", { name: "Extraction piano roll" });
const lane = (page: Page, name: string) =>
  page.getByRole("listitem", { name: new RegExp(`^${name}, `) });
const status = (page: Page) => page.locator(".extraction-status [role=status]");
const auditionMode = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });

async function installAudioLog(page: Page) {
  await page.addInitScript(() => {
    interface Entry {
      hz: number;
      start: number;
      stop: number;
    }
    const entries: Entry[] = [];
    const contexts: AudioContext[] = [];
    const Base = window.AudioContext;
    window.AudioContext = class extends Base {
      constructor(options?: AudioContextOptions) {
        super(options);
        contexts.push(this);
      }
    } as typeof AudioContext;
    const known = new WeakMap<OscillatorNode, Entry>();
    const start = OscillatorNode.prototype.start;
    const stop = OscillatorNode.prototype.stop;
    OscillatorNode.prototype.start = function (when = 0) {
      const entry = { hz: this.frequency.value, start: when, stop: Infinity };
      entries.push(entry);
      known.set(this, entry);
      return start.call(this, when);
    };
    OscillatorNode.prototype.stop = function (when = 0) {
      const entry = known.get(this);
      if (entry) entry.stop = when;
      return stop.call(this, when);
    };
    Object.assign(window, { audioLog: { entries, now: () => contexts[0]?.currentTime ?? 0 } });
  });
}

/**
 * The span of the score the engine is certain to have scheduled at any moment.
 * It builds audio nodes only for a lookahead window (3 s, topped up every
 * 250 ms), so the comparisons below cover the notes starting before this many
 * seconds after the snapshot; later notes have no audio nodes yet.
 */
const WINDOW_SECONDS = 2.5;

interface Heard {
  /**
   * Notes (as "pitch@stop") still going to sound at least `ahead` seconds from
   * the snapshot, among those starting within the window.
   */
  keys: string[];
  now: number;
  /** Every oscillator ever created. */
  created: number;
  starts: number[];
  /** The start time of every oscillator ever created. */
  allStarts: number[];
}

/** Oscillators created for notes starting before `bound`: they change only if something is rescheduled. */
const attacksBefore = (heard: Heard, bound: number) =>
  heard.allStarts.filter((start) => start < bound).length;

async function snapshot(page: Page, ahead = 0.1): Promise<Heard> {
  return page.evaluate(
    ([margin, span]) => {
      const { audioLog } = window as unknown as {
        audioLog: {
          entries: { hz: number; start: number; stop: number }[];
          now: () => number;
        };
      };
      const now = audioLog.now();
      const live = audioLog.entries.filter(
        (entry) => entry.stop > now + margin && entry.start < now + span,
      );
      return {
        now,
        created: audioLog.entries.length,
        allStarts: audioLog.entries.map((entry) => entry.start),
        keys: live
          .map(
            (entry) =>
              `${Math.round(69 + 12 * Math.log2(entry.hz / 440))}@${entry.stop.toFixed(3)}`,
          )
          .sort(),
        starts: live.map((entry) => entry.start),
      };
    },
    [ahead, WINDOW_SECONDS] as const,
  );
}

/**
 * The run's tick-zero time on the audio clock, from the earliest note it scheduled
 * (which starts at `firstTick` when the audition leaves nothing at tick zero).
 */
async function originOfRun(page: Page, fromIndex = 0, firstTick = 0): Promise<number> {
  const earliest = await page.evaluate((from) => {
    const { audioLog } = window as unknown as {
      audioLog: { entries: { start: number }[] };
    };
    return Math.min(...audioLog.entries.slice(from).map((entry) => entry.start));
  }, fromIndex);
  return earliest - firstTick / TICKS_PER_SECOND;
}

/** What a correct audition leaves sounding at `heard.now`, worked out from the score alone. */
function expectedKeys(
  notes: readonly MaterialNote[],
  origin: number,
  heard: Heard,
  ahead = 0.1,
): string[] {
  return notes
    .filter((note) => origin + note.startTick / TICKS_PER_SECOND < heard.now + WINDOW_SECONDS)
    .map((note) => ({ pitch: note.pitch, stop: origin + note.endTick / TICKS_PER_SECOND }))
    .filter(({ stop }) => stop > heard.now + ahead)
    .map(({ pitch, stop }) => `${pitch}@${stop.toFixed(3)}`)
    .sort();
}

async function writeScene(testInfo: TestInfo): Promise<string> {
  const path = testInfo.outputPath(material.fileName);
  await writeFile(path, encodeMaterial(material));
  return path;
}

async function openWorkspace(page: Page, testInfo: TestInfo) {
  await installAudioLog(page);
  await page.goto("/");
  const scene = await writeScene(testInfo);
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), scene);
  await expect(page.locator(".summary-bar")).toContainText(`Loaded ${material.fileName}`);
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await page.keyboard.press("0");
  return scene;
}

async function rollGeometry(page: Page) {
  const box = (await roll(page).boundingBox())!;
  const data = await roll(page).evaluate((element) => ({ ...(element as HTMLElement).dataset }));
  const [start, end, lowest, highest, gutter] = [
    data.startTick,
    data.endTick,
    data.lowestPitch,
    data.highestPitch,
    data.gutter,
  ].map(Number);
  return {
    contentLeft: box.x + gutter,
    contentWidth: box.width - gutter,
    x: (tick: number) => box.x + gutter + ((tick - start) / (end - start)) * (box.width - gutter),
    y: (pitch: number) => box.y + ((highest - pitch + 0.5) / (highest - lowest + 1)) * box.height,
  };
}

/** Drags across whole pitch rows for the full visible time, selecting what is there. */
async function selectPitches(page: Page, fromPitch: number, toPitch: number) {
  const view = await rollGeometry(page);
  await page.mouse.move(view.contentLeft + 1, view.y(fromPitch));
  await page.mouse.down();
  await page.mouse.move(view.contentLeft + view.contentWidth / 2, view.y(toPitch));
  await page.mouse.move(view.contentLeft + view.contentWidth - 2, view.y(toPitch));
  await page.mouse.up();
}
const selectBass = (page: Page) => selectPitches(page, 50, 34);
const selectOrnament = (page: Page) => selectPitches(page, 86, 77);

async function playUntil(page: Page, seconds: number, firstTick = 0) {
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect.poll(async () => (await snapshot(page)).now).toBeGreaterThan(0);
  const origin = await originOfRun(page, 0, firstTick);
  await expect.poll(async () => (await snapshot(page)).now - origin).toBeGreaterThan(seconds);
  return origin;
}

/** Waits past the cut fade, then returns what is still going to sound. */
async function settled(page: Page): Promise<Heard> {
  await page.waitForTimeout(120);
  return snapshot(page);
}

const playheadX = async (page: Page) => (await page.getByTestId("playhead").boundingBox())!.x;

test("selected only and exclude selected play complementary notes while the transport runs", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await selectBass(page);
  await expect(page.getByTestId("selection")).toHaveText(`${bass.length} notes selected`);

  const origin = await playUntil(page, 1.2);
  let heard = await snapshot(page);
  expect(heard.keys).toEqual(expectedKeys(material.notes, origin, heard));
  const windowEnd = heard.now + WINDOW_SECONDS;
  const attacks = attacksBefore(heard, windowEnd);
  const playheadBefore = await playheadX(page);

  // Normal -> Selected only: the bass stays, everything else goes, and nothing restarts.
  await page.keyboard.press("i");
  await expect(auditionMode(page, "Selected only")).toHaveAttribute("aria-pressed", "true");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  expect(new Set(heard.keys).size).toBe(heard.keys.length); // no duplicated attacks
  expect(attacksBefore(heard, windowEnd)).toBe(attacks); // nothing was rescheduled
  expect(await playheadX(page)).toBeGreaterThanOrEqual(playheadBefore);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  const selectedKeys = new Set(heard.keys);

  // Selected only -> Exclude selected: the exact complement.
  await page.keyboard.press("o");
  await expect(auditionMode(page, "Exclude selected")).toHaveAttribute("aria-pressed", "true");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(without("Bass"), origin, heard));
  expect(new Set(heard.keys).size).toBe(heard.keys.length);
  for (const key of heard.keys) {
    expect(selectedKeys.has(key), `${key} sounds in both modes`).toBe(false);
  }

  // Back to Normal restores the full texture, notes already part-way in re-entering with
  // their original ends rather than being skipped or lengthened.
  await auditionMode(page, "Normal").click();
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(material.notes, origin, heard));
  expect(new Set(heard.keys).size).toBe(heard.keys.length);

  // Rapid switching converges on the last request.
  for (const key of ["i", "o", "i", "o", "i"]) {
    await page.keyboard.press(key);
  }
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  expect(new Set(heard.keys).size).toBe(heard.keys.length);
  expect(await playheadX(page)).toBeGreaterThan(playheadBefore);

  // Stopping silences the lot, and starting again honours the mode still on.
  await page.getByRole("button", { name: "Stop" }).click();
  await expect.poll(async () => (await snapshot(page, 0.03)).keys.length).toBe(0);
  const restartedAt = (await snapshot(page)).created;
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  const restart = await settled(page);
  expect(restart.created).toBeGreaterThan(restartedAt);
  const restartOrigin = await originOfRun(page, restartedAt);
  expect(restart.keys).toEqual(expectedKeys(bass, restartOrigin, restart));
});

test("changing the selection while playing retargets the audition; seeking keeps the mode", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await selectBass(page);
  await page.keyboard.press("i");
  const origin = await playUntil(page, 0.6);
  let heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));

  // A new selection takes over without stopping the transport.
  await selectOrnament(page);
  await expect(page.getByTestId("selection")).toHaveText(`${ornament.length} notes selected`);
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(ornament, origin, heard));
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

  // Clearing it leaves the transport running, silently, and says why.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("selection")).toHaveText("0 notes selected");
  heard = await settled(page);
  expect(heard.keys).toEqual([]);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(status(page)).toContainText("Select some notes to hear them");

  // Select only the problem note, then seek into the middle of it.
  await selectPitches(page, 61.4, 60.6);
  await expect(page.getByTestId("selection")).toHaveText("1 note selected");
  const view = await rollGeometry(page);
  const ruler = page.getByRole("img", { name: /Bar ruler/ });
  const rulerBox = (await ruler.boundingBox())!;
  const seekTick = 2 * 1920 + 480 + 900; // inside the problem note
  await page.mouse.click(view.x(seekTick), rulerBox.y + 5);
  await expect.poll(async () => (await snapshot(page)).keys.length).toBe(1);
  heard = await settled(page);
  expect(heard.keys).toHaveLength(1);
  expect(heard.keys[0].startsWith("61@")).toBe(true);
  // The note enters at the seek, with its remaining length, not from its start.
  const problem = part("Problem")[0];
  const remainingSeconds = (problem.endTick - seekTick) / TICKS_PER_SECOND;
  const stopAt = Number(heard.keys[0].split("@")[1]);
  expect(stopAt - heard.starts[0]).toBeGreaterThan(remainingSeconds - 0.3);
  expect(stopAt - heard.starts[0]).toBeLessThan(remainingSeconds + 0.05);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("selected only never falls back to playing everything", async ({ page }, testInfo) => {
  await openWorkspace(page, testInfo);
  await page.keyboard.press("i");
  await page.keyboard.press("Space");
  await expect(status(page)).toContainText("Select some notes to hear them");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  expect((await snapshot(page)).created).toBe(0);

  // Exclude selected with nothing selected excludes nothing: the whole piece plays.
  await page.keyboard.press("o");
  const origin = await playUntil(page, 0.5);
  const heard = await snapshot(page);
  expect(heard.keys).toEqual(expectedKeys(material.notes, origin, heard));

  // Selecting everything leaves Exclude selected with nothing, silently but running.
  await page.keyboard.press("Control+a");
  await expect(page.getByTestId("selection")).toHaveText(`${total} notes selected`);
  expect((await settled(page)).keys).toEqual([]);
  await expect(status(page)).toContainText("Everything left to play is selected");
});

/** Everything the audition must never change: the mix, the source and ownership. */
async function mixState(page: Page) {
  return {
    listen: await page.getByLabel("Listen to").inputValue(),
    muted: await page.locator('[aria-label^="Mute "][aria-pressed="true"]').allTextContents(),
    mutedNames: await page
      .locator('[aria-label^="Mute "][aria-pressed="true"]')
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label"))),
    soloedNames: await page
      .locator('[aria-label^="Solo "][aria-pressed="true"]')
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label"))),
    lanes: await page
      .locator(".extraction-lanes [role=listitem]")
      .evaluateAll((items) => items.map((item) => item.getAttribute("aria-label"))),
    undo: await page.getByRole("button", { name: "Undo" }).isEnabled(),
    redo: await page.getByRole("button", { name: "Redo" }).isEnabled(),
  };
}

async function extractBassToTrack(page: Page) {
  await page.keyboard.press("n");
  await selectBass(page);
  await page.keyboard.press("x");
  await expect(lane(page, "Track 1")).toHaveAccessibleName(`Track 1, ${bass.length} notes`);
}

test("selected only auditions notes from a muted Unassigned lane, then the mix returns", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await extractBassToTrack(page);
  await page.getByRole("button", { name: "Mute Unassigned" }).click();
  await selectOrnament(page);
  await expect(page.getByTestId("selection")).toHaveText(`${ornament.length} notes selected`);
  const before = await mixState(page);

  // Normal: only the reconstructed bass is heard, as the mix says.
  const origin = await playUntil(page, 0.8);
  let heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  await auditionMode(page, "Mix + Selection").click();
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys([...bass, ...ornament], origin, heard));
  await page.keyboard.press("Escape");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  await selectOrnament(page);
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys([...bass, ...ornament], origin, heard));
  await auditionMode(page, "Normal").click();
  heard = await settled(page);
  const attacks = heard.created;

  // Selected only: the muted, unassigned ornaments sound, and nothing else, with no restart.
  await page.keyboard.press("i");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(ornament, origin, heard));
  expect(new Set(heard.keys).size).toBe(heard.keys.length);
  // The muted ornaments were never scheduled as sound, so they are started now;
  // the bass, audible before and not after, is cut rather than restarted.
  expect(heard.created).toBeGreaterThan(attacks);
  await expect(page.getByTestId("audition-count")).toHaveText(`${ornament.length} selected`);

  // Exclude selected: the mix minus the selection (the ornaments were not in the mix).
  await page.keyboard.press("o");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));

  // Selected only again, then Normal: the original mix is restored at once.
  await page.keyboard.press("o");
  await page.keyboard.press("i");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(ornament, origin, heard));
  await auditionMode(page, "Normal").click();
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

  // Mute, solo, source and ownership were never touched.
  expect(await mixState(page)).toEqual(before);
  await expect(page.getByRole("button", { name: "Mute Unassigned" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("selected only auditions notes from a muted assigned track", async ({ page }, testInfo) => {
  await openWorkspace(page, testInfo);
  await extractBassToTrack(page);
  await page.getByRole("button", { name: "All tracks" }).click();
  await page.getByRole("button", { name: "Mute Track 1" }).click();
  await selectBass(page);
  await expect(page.getByTestId("selection")).toHaveText(`${bass.length} notes selected`);
  const before = await mixState(page);

  const origin = await playUntil(page, 0.8);
  let heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(without("Bass"), origin, heard));

  await page.keyboard.press("i");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));

  // Exclude selected still honours the mute: the bass stays out.
  await page.keyboard.press("o");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(without("Bass"), origin, heard));

  await auditionMode(page, "Normal").click();
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(without("Bass"), origin, heard));
  expect(await mixState(page)).toEqual(before);
});

test("selected only plays unassigned notes while Assigned tracks only is the source", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await extractBassToTrack(page);
  await page.getByLabel("Listen to").selectOption({ label: "Assigned tracks only" });
  await selectOrnament(page);
  const before = await mixState(page);

  const origin = await playUntil(page, 0.8);
  let heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));

  await page.keyboard.press("i");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(ornament, origin, heard));

  await page.keyboard.press("o");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));

  await auditionMode(page, "Normal").click();
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  expect(await mixState(page)).toEqual(before);
});

test("selected only reaches notes outside the soloed track, and an emptied selection is silent", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await extractBassToTrack(page);
  await page.getByRole("button", { name: "Solo Track 1" }).click();
  await selectOrnament(page);
  const before = await mixState(page);

  const origin = await playUntil(page, 0.8);
  let heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  await page.keyboard.press("i");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(ornament, origin, heard));

  // Clearing the selection under Selected only is silence, not a fallback to the mix.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("selection")).toHaveText("0 notes selected");
  heard = await settled(page);
  expect(heard.keys).toEqual([]);
  await expect(status(page)).toContainText("Select some notes to hear them");

  await auditionMode(page, "Normal").click();
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(bass, origin, heard));
  expect(await mixState(page)).toEqual(before);
});

test("a selection spanning tracks and the remainder sounds in full under Selected only", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await extractBassToTrack(page);
  await page.getByRole("button", { name: "All tracks" }).click();
  await page.getByRole("button", { name: "Mute Track 1" }).click();
  await page.getByRole("button", { name: "Mute Unassigned" }).click();
  // Bass (Track 1) plus the ornaments (Unassigned): both lanes are muted.
  await selectPitches(page, 86, 34);
  const mixed = [...bass, ...part("Harmony"), ...part("Problem"), ...ornament];
  await expect(page.getByTestId("selection")).toHaveText(`${mixed.length} notes selected`);
  await page.keyboard.press("i");
  const origin = await playUntil(page, 0.8);
  const heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(mixed, origin, heard));
});

test("starting Selected only with a muted selection plays it, and says nothing is wrong", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await extractBassToTrack(page);
  await page.getByRole("button", { name: "Mute Unassigned" }).click();
  await selectOrnament(page);
  await page.keyboard.press("i");
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(status(page)).not.toContainText("not part of");
  const heard = await settled(page);
  const origin = await originOfRun(page, 0, 480);
  expect(heard.keys).toEqual(expectedKeys(ornament, origin, heard));
});

test("split by length, audition, compare, then extract — and nothing changes until extraction", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);

  // A broad passage across the middle and top: harmony, the odd note and the ornaments.
  await selectPitches(page, 86, 53);
  const broad = [...part("Harmony"), ...part("Problem"), ...ornament];
  await expect(page.getByTestId("selection")).toHaveText(`${broad.length} notes selected`);
  await page.getByRole("button", { name: "Split by length" }).click();
  await page.keyboard.press(",");
  await expect(page.getByTestId("selection")).toHaveText(`${ornament.length} notes selected`);

  // Audition the short notes alone, then everything but them, then Normal.
  await page.keyboard.press("i");
  const origin = await playUntil(page, 1.5, 480);
  let heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(ornament, origin, heard));
  await page.keyboard.press("o");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(without("Ornament"), origin, heard));
  await page.keyboard.press("o"); // the active mode's own key returns to Normal
  await expect(auditionMode(page, "Normal")).toHaveAttribute("aria-pressed", "true");
  heard = await settled(page);
  expect(heard.keys).toEqual(expectedKeys(material.notes, origin, heard));

  // So far nothing was edited: no tracks, no ownership change, nothing to undo.
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await expect(page.locator(".extraction-lanes [role=listitem]")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();

  // Extract the refined selection.
  await page.getByRole("button", { name: "Pause" }).click();
  await page.keyboard.press("Shift+N");
  await expect(lane(page, "Track 1")).toHaveAccessibleName(`Track 1, ${ornament.length} notes`);
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(
    `Unassigned, ${total - ornament.length} notes`,
  );
});

test("auditioning leaves the exported MIDI identical to the imported notes", async ({
  page,
}, testInfo) => {
  await openWorkspace(page, testInfo);
  await selectBass(page);
  await page.keyboard.press("i");
  await playUntil(page, 0.5);
  await page.keyboard.press("o");
  await page.keyboard.press("Control+a");
  await page.getByRole("button", { name: "Pause" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export parts" }).click();
  const exportPath = testInfo.outputPath("exported.mid");
  await (await download).saveAs(exportPath);
  const written = parseMidiFile(await readFile(exportPath));
  expect(noteFacts(written.tracks.flatMap((track) => track.notes))).toEqual(
    noteFacts(material.notes),
  );
});

test("audition starts at Normal again for a new import and when the workspace is reopened", async ({
  page,
}, testInfo) => {
  page.on("dialog", (dialog) => void dialog.accept());
  const scene = await openWorkspace(page, testInfo);
  await selectBass(page);
  await page.keyboard.press("i");
  await expect(auditionMode(page, "Selected only")).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Separation editor" }).click();
  await page.getByRole("button", { name: "Part extraction" }).click();
  await expect(auditionMode(page, "Normal")).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("o");
  await expect(auditionMode(page, "Exclude selected")).toHaveAttribute("aria-pressed", "true");
  await chooseFile(page, () => page.getByRole("button", { name: "Import MIDI" }).click(), scene);
  await expect(lane(page, "Unassigned")).toHaveAccessibleName(`Unassigned, ${total} notes`);
  await expect(auditionMode(page, "Normal")).toHaveAttribute("aria-pressed", "true");
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`the audition control fits the transport at ${viewport.width}x${viewport.height}, with the pattern dock open`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(viewport);
    await openWorkspace(page, testInfo);
    await selectBass(page);
    await page.getByRole("button", { name: "Find similar" }).click();
    await expect(page.getByRole("region", { name: "Pattern search" })).toBeVisible();

    const group = page.getByRole("group", { name: "Audition selection" });
    await expect(group).toBeVisible();
    const box = (await group.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    // The transport never scrolls sideways or clips its contents.
    const toolbarFits = await page
      .locator(".extraction-toolbar")
      .evaluate((element) => element.scrollWidth <= element.clientWidth + 1);
    expect(toolbarFits).toBe(true);
    // The labels are not truncated.
    for (const label of ["Normal", "Selected only", "Exclude selected"]) {
      const button = auditionMode(page, label);
      const fits = await button.evaluate((element) => element.scrollWidth <= element.clientWidth);
      expect(fits, `${label} is clipped`).toBe(true);
    }
    // The dock does not hide it, and it still works with the dock open.
    const dock = page.getByRole("region", { name: "Pattern search" });
    await expect(dock).not.toContainText("Searching"); // or the result arrives in between
    const patternStatus = await dock.innerText();
    await auditionMode(page, "Selected only").click();
    await expect(auditionMode(page, "Selected only")).toHaveAttribute("aria-pressed", "true");
    // Auditioning is not an edit: the pattern results stay exactly as they were.
    expect(await page.getByRole("region", { name: "Pattern search" }).innerText()).toBe(
      patternStatus,
    );
    // Selected only is a note-level solo, so it counts the selection alone.
    await expect(page.getByTestId("audition-count")).toHaveText(`${bass.length} selected`);
    await page.screenshot({
      path: testInfo.outputPath(`transport-${viewport.width}.png`),
      clip: { x: 0, y: 0, width: viewport.width, height: Math.min(viewport.height, 240) },
    });
  });
}
