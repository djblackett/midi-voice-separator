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
const fitted = { zoomLevel: 4, panPitch: 30 };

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
  it("keeps the passage, fits the pitch, and restores the reconstruction view exactly", () => {
    const entered = enterFocus(NO_TRACK_FOCUS, "bass", home, fitted);
    expect(entered.view).toEqual({ time: home.time, pitch: fitted, editTool: false });
    const left = leaveFocus(entered.state, {
      time: { startTick: 5000, spanTicks: 960 },
      pitch: { zoomLevel: 8, panPitch: 35 },
      editTool: true,
    });
    expect(left.home).toBe(home);
    expect(left.state.trackId).toBeNull();
  });

  it("comes back to the focused passage only if the reconstruction view has not moved", () => {
    const focused = {
      time: { startTick: 5000, spanTicks: 960 },
      pitch: { zoomLevel: 8, panPitch: 35 },
      editTool: true,
    };
    const { state } = leaveFocus(enterFocus(NO_TRACK_FOCUS, "bass", home, fitted).state, focused);
    expect(enterFocus(state, "bass", home, fitted).view).toEqual(focused);
    const moved = { ...home, time: { startTick: 96000, spanTicks: 7680 } };
    const again = enterFocus(state, "bass", moved, fitted);
    expect(again.view.time).toBe(moved.time);
    expect(again.view.pitch).toBe(focused.pitch);
  });

  it("carries the passage between tracks and remembers each track's pitch window", () => {
    const bass = enterFocus(NO_TRACK_FOCUS, "bass", home, fitted);
    const inBass = { ...home, time: { startTick: 9, spanTicks: 99 }, editTool: true };
    const lead = enterFocus(bass.state, "lead", inBass, { zoomLevel: 3, panPitch: 70 });
    expect(lead.view.time).toBe(inBass.time);
    expect(lead.view.pitch.panPitch).toBe(70);
    expect(lead.view.editTool).toBe(true);
    // Home is where focusing began, not the track passed through.
    expect(lead.state.home).toBe(home);
    const back = enterFocus(lead.state, "bass", { ...inBass, pitch: lead.view.pitch }, fitted);
    expect(back.view.pitch).toBe(inBass.pitch);
  });

  it("returns home exactly after many round trips and switches", () => {
    let state = NO_TRACK_FOCUS;
    for (let trip = 0; trip < 25; trip += 1) {
      for (const track of ["bass", "lead", "bass"]) {
        const entered = enterFocus(
          state,
          track,
          state.home ? { ...home, ...fitted } : home,
          fitted,
        );
        state = entered.state;
      }
      const left = leaveFocus(state, { time: home.time, pitch: fitted, editTool: true });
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
