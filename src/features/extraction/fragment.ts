import type { MidiNote } from "../../domain/midi/midiProject";
import { cellAt } from "./passageLoop";
import type { MusicalGrid } from "./timeline";

export type Alignment = "onset" | "beat" | "bar";
export function copyFragment(notes: readonly MidiNote[], grid: MusicalGrid) {
  const onset = notes.reduce((first, n) => Math.min(first, n.startTick), Infinity);
  return {
    notes,
    onset,
    beat: onset - cellAt(grid, onset, "beat").startTick,
    bar: onset - cellAt(grid, onset, "bar").startTick,
  };
}
export type Fragment = ReturnType<typeof copyFragment>;

export function planPaste(
  fragment: Fragment,
  grid: MusicalGrid,
  tick: number,
  mode: Alignment,
  transpose: number,
  single: boolean,
) {
  if (!Number.isSafeInteger(tick) || tick < 0 || tick >= grid.endTick)
    return { error: "Choose a tick inside the timeline" };
  let start = tick;
  if (mode !== "onset") {
    const cell = cellAt(grid, tick, mode);
    start = cell.startTick + fragment[mode];
    if (start >= cell.endTick)
      return {
        error: "The source offset exceeds this " + mode + ". Choose another position or use onset.",
      };
  }
  if (!Number.isInteger(transpose)) return { error: "Choose whole semitones" };
  const delta = start - fragment.onset;
  const firstPitch = fragment.notes.find((note) => note.startTick === fragment.onset)!.pitch;
  const notes = fragment.notes.map(({ pitch, startTick, endTick, channel, velocity, voiceId }) => ({
    pitch: (single ? firstPitch : pitch) + transpose,
    startTick: startTick + delta,
    endTick: endTick + delta,
    channel,
    velocity,
    voiceId,
  }));
  if (notes.some((n) => n.pitch < 0 || n.pitch > 127))
    return { error: "Pitch outside MIDI range 0 to 127" };
  if (notes.some((n) => n.endTick > 0xffffffff))
    return { error: "Fragment exceeds the MIDI tick range" };
  return { notes, start };
}
