import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { EMPTY_OWNERSHIP, withOwner } from "../../domain/midi/noteOwnership";
import { visiblePitchRange } from "../piano-roll/pitchViewportWindow";
import {
  enterFocus,
  homeSelection,
  leaveFocus,
  NO_TRACK_FOCUS,
  pitchWindowForNotes,
  type ReconstructionPlace,
} from "./trackFocus";

const pitched = (...pitches: number[]) => pitches.map((pitch) => ({ pitch }) as MidiNote);
const SPAN = { lowestPitch: 21, highestPitch: 108 };

const home: ReconstructionPlace = {
  time: { startTick: 1920, spanTicks: 7680 },
  pitch: { zoomLevel: 2, panPitch: 40 },
  selection: { noteIds: ["a", "b", "c"], anchorId: "a" },
  ownership: withOwner(EMPTY_OWNERSHIP, ["b"], "bass"),
  editTool: false,
};

/** A track of notes at these pitches, one per beat from bar 2, all in the home passage. */
const track = (id: string, pitches: readonly number[], selected: readonly number[] = []) => {
  const notes = pitches.map(
    (pitch, index) =>
      ({
        id: `${id}-${index}`,
        pitch,
        startTick: 1920 + index * 480,
        endTick: 2300 + index * 480,
      }) as MidiNote,
  );
  return { id, notes, selected: selected.map((index) => notes[index]) };
};
const bass = track("bass", [36, 40, 43]);
const lead = track("lead", [79, 84, 88]);
const fittedBass = pitchWindowForNotes(bass.notes, SPAN)!;

describe("pitchWindowForNotes", () => {
  it("shows the whole track with room around it", () => {
    const { lowestPitch, highestPitch } = visiblePitchRange(
      SPAN,
      pitchWindowForNotes(pitched(36, 72), SPAN)!,
    );
    expect(lowestPitch).toBeLessThanOrEqual(34);
    expect(highestPitch).toBeGreaterThanOrEqual(74);
    expect(highestPitch - lowestPitch).toBeLessThan(50);
  });

  it("keeps a one-note track in about two octaves, inside the piece's range", () => {
    const { lowestPitch, highestPitch } = visiblePitchRange(
      SPAN,
      pitchWindowForNotes(pitched(22), SPAN)!,
    );
    expect(lowestPitch).toBe(21);
    expect(highestPitch - lowestPitch).toBeGreaterThanOrEqual(23);
  });

  it("has no window for an empty track, and never zooms out past the piece", () => {
    expect(pitchWindowForNotes([], SPAN)).toBeNull();
    expect(pitchWindowForNotes(pitched(21, 108), SPAN)!.zoomLevel).toBe(1);
  });
});

describe("focusing and returning", () => {
  const focused = {
    time: { startTick: 48000, spanTicks: 960 },
    pitch: { zoomLevel: 4, panPitch: 30 },
    editTool: true,
  };
  const visited = leaveFocus(enterFocus(NO_TRACK_FOCUS, bass, home, SPAN).state, focused).state;

  it("keeps the passage, fits the pitch, and restores the reconstruction view exactly", () => {
    const entered = enterFocus(NO_TRACK_FOCUS, bass, home, SPAN);
    expect(entered.view).toEqual({ time: home.time, pitch: fittedBass, editTool: false });
    const left = leaveFocus(entered.state, focused);
    expect(left.home).toBe(home);
    expect(left.state.trackId).toBeNull();
  });

  it("comes back to the focused passage only if the reconstruction view has not moved", () => {
    expect(enterFocus(visited, bass, home, SPAN).view).toEqual(focused);
    const moved = { ...home, time: { startTick: 96000, spanTicks: 7680 } };
    const again = enterFocus(visited, bass, moved, SPAN);
    expect(again.view.time).toBe(moved.time);
    expect(again.view.pitch).toBe(focused.pitch);
  });

  it("does not open another track at the passage last seen on this one", () => {
    expect(enterFocus(visited, lead, home, SPAN).view.time).toBe(home.time);
  });

  it("stays at the selected notes rather than hiding them behind an old passage", () => {
    const selected = track("bass", [36, 40, 43], [1]);
    expect(enterFocus(visited, selected, home, SPAN).view.time).toBe(home.time);
  });

  it("fits the track again if the remembered pitch range no longer shows it", () => {
    // Focused while empty at a bass register, then filled with a melody.
    const empty = enterFocus(visited, track("new", []), { ...home, pitch: fittedBass }, SPAN);
    const left = leaveFocus(empty.state, { ...focused, pitch: fittedBass });
    const filled = enterFocus(left.state, track("new", [79, 84, 88]), home, SPAN);
    const { lowestPitch, highestPitch } = visiblePitchRange(SPAN, filled.view.pitch);
    expect(lowestPitch).toBeLessThanOrEqual(79);
    expect(highestPitch).toBeGreaterThanOrEqual(88);
  });

  it("carries the passage between tracks and remembers each track's pitch window", () => {
    const first = enterFocus(NO_TRACK_FOCUS, bass, home, SPAN);
    const inBass = {
      ...home,
      time: { startTick: 9, spanTicks: 99 },
      pitch: focused.pitch,
      editTool: true,
    };
    const second = enterFocus(first.state, lead, inBass, SPAN);
    expect(second.view.time).toBe(inBass.time);
    expect(second.view.pitch).toEqual(pitchWindowForNotes(lead.notes, SPAN));
    expect(second.view.editTool).toBe(true);
    // Home is where focusing began, not the track passed through.
    expect(second.state.home).toBe(home);
    expect(second.state.previousTrackId).toBe("bass");
    const back = enterFocus(second.state, bass, { ...inBass, pitch: second.view.pitch }, SPAN);
    expect(back.view.pitch).toBe(inBass.pitch);
  });

  it("returns home exactly after many round trips and switches", () => {
    let state = NO_TRACK_FOCUS;
    for (let trip = 0; trip < 25; trip += 1) {
      for (const target of [bass, lead, bass]) {
        const now = state.home ? { ...home, ...focused } : home;
        state = enterFocus(state, target, now, SPAN).state;
      }
      const left = leaveFocus(state, focused);
      expect(left.home).toBe(home);
      state = left.state;
    }
  });
});

describe("homeSelection", () => {
  const live = (...ids: string[]) => ids.map((id) => ({ id }) as MidiNote);

  it("brings back every note that still exists with the owner it had", () => {
    expect(homeSelection(home, live("a", "b", "c", "x"), home.ownership)).toEqual({
      noteIds: ["a", "b", "c"],
      anchorId: "a",
    });
  });

  it("leaves out deleted notes and notes moved to another owner", () => {
    const moved = withOwner(home.ownership, ["b"], "lead");
    expect(homeSelection(home, live("b", "c"), moved)).toEqual({ noteIds: ["c"], anchorId: null });
  });
});
