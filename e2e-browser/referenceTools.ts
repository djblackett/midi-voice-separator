import { writeFile } from "node:fs/promises";
import type { Page, TestInfo } from "@playwright/test";
import type { Material } from "../src/features/extraction/extractionTestMaterial";
import { secondsAt } from "./audioLog";
import { chooseFile, expect } from "./fixtures";

// A recording whose every attack is known, and the sound the page really produced.
//
// The recording sounds on the left channel only and the notes sound equally on both. So
// in what the page renders, the right channel is the MIDI and left minus right is the
// recording, and the two can be timed against each other in one and the same signal.

export const RATE = 44_100;
const BURST_HZ = 1500;
const BURST_SECONDS = 0.08;

/** 16-bit PCM. */
export function encodeWav(channels: readonly Float32Array[], sampleRate = RATE): Buffer {
  const frames = channels[0].length;
  const bytes = Buffer.alloc(44 + frames * channels.length * 2);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(channels.length, 22);
  bytes.writeUInt32LE(sampleRate, 24);
  bytes.writeUInt32LE(sampleRate * channels.length * 2, 28);
  bytes.writeUInt16LE(channels.length * 2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(frames * channels.length * 2, 40);
  let at = 44;
  for (let frame = 0; frame < frames; frame += 1) {
    for (const channel of channels) {
      at = bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channel[frame])) * 32767), at);
    }
  }
  return bytes;
}

/** Short tone bursts that start at full level at exactly these seconds, on the left. */
export function burstRecording(attacks: readonly number[], seconds: number): Buffer {
  const left = new Float32Array(Math.round(seconds * RATE));
  for (const attack of attacks) {
    const from = Math.round(attack * RATE);
    for (let frame = 0; frame < BURST_SECONDS * RATE && from + frame < left.length; frame += 1) {
      if (from + frame < 0) continue;
      const time = frame / RATE;
      left[from + frame] = 0.6 * Math.cos(2 * Math.PI * BURST_HZ * time) * Math.exp(-time / 0.015);
    }
  }
  return encodeWav([left, new Float32Array(left.length)]);
}

/** One note on every beat, with a tempo change, so that a wrong mapping cannot hide. */
export function beatMaterial(bars: number, fileName = "beats.mid"): Material {
  const ppq = 480;
  return {
    fileName,
    ppq,
    tempoChanges: [
      { tick: 0, microsecondsPerQuarter: 500_000 },
      { tick: 2 * 4 * ppq, microsecondsPerQuarter: 400_000 },
    ],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    notes: Array.from({ length: bars * 4 }, (_, beat) => ({
      pitch: 60 + (beat % 4) * 2,
      startTick: beat * ppq,
      endTick: beat * ppq + ppq / 2,
      velocity: 100,
      channel: 0,
      part: "Beats",
      sourceTrack: 0,
    })),
  };
}

export const attackSeconds = (material: Material) =>
  [...new Set(material.notes.map(({ startTick }) => startTick))]
    .sort((a, b) => a - b)
    .map((tick) => secondsAt(material, tick));

/** Records everything that reaches the speakers' node, on the audio clock. */
export async function installCapture(page: Page) {
  await page.addInitScript(() => {
    const processor = `registerProcessor("capture", class extends AudioWorkletProcessor {
      process([input]) {
        if (input.length > 0) {
          this.port.postMessage([currentFrame, input[0].slice(), (input[1] ?? input[0]).slice()]);
        }
        return true;
      }
    });`;
    const capture = {
      context: null as AudioContext | null,
      blocks: [] as [number, Float32Array, Float32Array][],
      ready: false,
    };
    Object.assign(window, { capture });
    const { connect } = AudioNode.prototype;
    const waiting: AudioNode[] = [];
    let node: AudioWorkletNode | null = null;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        if (!capture.context) {
          capture.context = this.context;
          const url = URL.createObjectURL(new Blob([processor], { type: "text/javascript" }));
          void this.context.audioWorklet.addModule(url).then(() => {
            node = new AudioWorkletNode(capture.context!, "capture", { numberOfOutputs: 1 });
            node.port.onmessage = ({ data }) => capture.blocks.push(data);
            for (const source of waiting) connect.call(source, node);
            capture.ready = true;
          });
        }
        if (node) connect.call(this, node);
        else waiting.push(this);
      }
      return connect.apply(this, args as Parameters<AudioNode["connect"]>);
    } as typeof AudioNode.prototype.connect;
  });
}

export const forgetCapture = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { capture: { blocks: unknown[] } }).capture.blocks.length = 0;
  });

export interface Heard {
  /** Attacks of the recording and of the notes, in seconds of the audio clock. */
  readonly recording: readonly number[];
  readonly midi: readonly number[];
  /** Attacks of whatever is on the left; of a mono recording when it is heard alone. */
  readonly left: readonly number[];
  readonly peak: number;
  readonly from: number;
  readonly to: number;
}

/** Finds the attacks in what was rendered: loud after at least 30 ms of near silence. */
export async function heard(page: Page): Promise<Heard> {
  return page.evaluate(() => {
    const { capture } = window as unknown as {
      capture: { context: AudioContext; blocks: [number, Float32Array, Float32Array][] };
    };
    const rate = capture.context.sampleRate;
    const find = (threshold: number, sample: (l: number, r: number) => number) => {
      const attacks: number[] = [];
      // What already sounds when the capture begins did not start there.
      let lastLoud = capture.blocks[0]?.[0] ?? 0;
      for (const [frame, left, right] of capture.blocks) {
        for (let index = 0; index < left.length; index += 1) {
          if (Math.abs(sample(left[index], right[index])) > threshold) {
            if (frame + index - lastLoud > 0.03 * rate) attacks.push((frame + index) / rate);
            lastLoud = frame + index;
          }
        }
      }
      return attacks;
    };
    let peak = 0;
    for (const [, left, right] of capture.blocks) {
      for (const value of left) peak = Math.max(peak, Math.abs(value));
      for (const value of right) peak = Math.max(peak, Math.abs(value));
    }
    const first = capture.blocks[0]?.[0] ?? 0;
    const last = capture.blocks[capture.blocks.length - 1]?.[0] ?? 0;
    return {
      recording: find(0.03, (left, right) => left - right),
      midi: find(0.002, (_, right) => right),
      left: find(0.03, (left) => left),
      peak,
      from: first / rate,
      to: last / rate,
    };
  });
}

export const attachButton = (page: Page) => page.getByRole("button", { name: "Attach recording" });
export const monitor = (page: Page, name: "MIDI" | "Both" | "Recording") =>
  page.getByRole("group", { name: "Hear" }).getByRole("button", { name, exact: true });
export const waveform = (page: Page) => page.getByTestId("waveform-lane");
export const recordingPanel = (page: Page) =>
  page.getByRole("dialog", { name: "Reference recording" });
export const openRecordingPanel = async (page: Page) => {
  await page.getByRole("button", { name: "Recording settings", exact: true }).click();
  await expect(recordingPanel(page)).toBeVisible();
};

export async function attachRecording(
  page: Page,
  testInfo: TestInfo,
  bytes: Buffer,
  name = "recording.wav",
) {
  const path = testInfo.outputPath(name);
  await writeFile(path, bytes);
  await chooseFile(page, () => attachButton(page).click(), path);
  await expect(monitor(page, "Both")).toBeVisible();
  return path;
}

/** Largest distance of each attack from the nearest expected one, in milliseconds. */
export function worstError(found: readonly number[], expected: readonly number[]): number {
  return Math.max(
    ...found.map((time) => Math.min(...expected.map((at) => Math.abs(at - time))) * 1000),
  );
}
