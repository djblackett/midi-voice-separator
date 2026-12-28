import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { followLineWithin, followStrokeNotes } from "./followLine";
import { selectPhrase } from "./smartSelect";

const PPQ = 480;
const options = { maxGapTicks: PPQ, maxPitchJumpSemitones: 5 };

function makeNote(id: string, pitch: number, startTick: number, durationTicks = PPQ): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 80,
    startTick,
    endTick: startTick + durationTicks,
    durationTicks,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

function ids(notes: MidiNote[]): string[] {
  return notes.map((note) => note.id);
}

/** A rising lead and a static bass, sounding at the same times. */
const lead = [60, 62, 64, 65].map((pitch, index) => makeNote(`lead-${index}`, pitch, index * PPQ));
const bass = [36, 36, 36, 36].map((pitch, index) => makeNote(`bass-${index}`, pitch, index * PPQ));
const twoParts = [...lead, ...bass];

describe("followLineWithin", () => {
  it("walks the line forward as the window opens", () => {
    const line = followLineWithin(lead[0], lead, { startTick: 0, endTick: PPQ * 2 }, options);
    expect(ids(line)).toEqual(["lead-0", "lead-1", "lead-2"]);
  });

  it("stops at the window edge rather than running to the end", () => {
    const line = followLineWithin(lead[0], lead, { startTick: 0, endTick: 0 }, options);
    expect(ids(line)).toEqual(["lead-0"]);
  });

  it("walks backward when the pointer moves left of the anchor", () => {
    const line = followLineWithin(lead[3], lead, { startTick: PPQ * 3, endTick: 0 }, options);
    expect(ids(line)).toEqual(["lead-0", "lead-1", "lead-2", "lead-3"]);
  });

  it("takes only the part under it in a two-part texture", () => {
    // The point of the tool. A geometric brush wide enough to sweep this
    // quickly would take the bass too; following continuity does not.
    const line = followLineWithin(lead[0], twoParts, { startTick: 0, endTick: PPQ * 3 }, options);
    expect(ids(line)).toEqual(["lead-0", "lead-1", "lead-2", "lead-3"]);
  });

  it("follows the bass when started on the bass", () => {
    const line = followLineWithin(bass[0], twoParts, { startTick: 0, endTick: PPQ * 3 }, options);
    expect(ids(line)).toEqual(["bass-0", "bass-1", "bass-2", "bass-3"]);
  });

  it("does not step over a note to reach the same pitch sooner", () => {
    // Eighths C-D-C-E-C, each ringing slightly into the next, as transcribed notes do.
    const turn = [60, 62, 60, 64, 60].map((pitch, i) => makeNote(`t${i}`, pitch, i * 240, 250));
    const everywhere = { startTick: 0, endTick: PPQ * 8 };
    expect(ids(followLineWithin(turn[0], turn, everywhere, options))).toEqual(ids(turn));
    expect(ids(followLineWithin(turn[4], turn, everywhere, options))).toEqual(ids(turn));
  });

  it("stops where the line breaks by pitch", () => {
    const run = [
      makeNote("a", 60, 0),
      makeNote("b", 62, PPQ),
      makeNote("c", 76, PPQ * 2), // 14 semitones — a different line
    ];
    expect(ids(followLineWithin(run[0], run, { startTick: 0, endTick: PPQ * 3 }, options))).toEqual(
      ["a", "b"],
    );
  });

  it("stops where the line breaks by silence", () => {
    const run = [makeNote("a", 60, 0), makeNote("b", 60, PPQ * 4)];
    expect(ids(followLineWithin(run[0], run, { startTick: 0, endTick: PPQ * 8 }, options))).toEqual(
      ["a"],
    );
  });

  it("picks the nearest pitch when the line forks", () => {
    // Both continuations are connected; a line follower must choose one,
    // and the nearer one is the line.
    const fork = [makeNote("start", 60, 0), makeNote("near", 61, PPQ), makeNote("far", 65, PPQ)];
    const line = followLineWithin(fork[0], fork, { startTick: 0, endTick: PPQ * 2 }, options);
    expect(ids(line)).toContain("near");
    expect(ids(line)).not.toContain("far");
  });

  it("differs from the wand, which floods both forks", () => {
    // Same connectivity, different use of it: this is the distinction the
    // tool exists to draw.
    const fork = [makeNote("start", 60, 0), makeNote("near", 61, PPQ), makeNote("far", 65, PPQ)];
    expect(ids(selectPhrase(fork[0], fork, options)).sort()).toEqual(["far", "near", "start"]);
  });

  it("returns the anchor alone when nothing connects", () => {
    const lonely = makeNote("only", 60, 0);
    expect(
      ids(followLineWithin(lonely, [lonely], { startTick: 0, endTick: PPQ * 8 }, options)),
    ).toEqual(["only"]);
  });

  it("keeps the anchor even when it sits outside the window", () => {
    // The window is built from the stroke's own start, so this should not
    // arise — but dropping the anchor would return a line the user never
    // touched, which is worse than a redundant guard.
    const line = followLineWithin(
      lead[3],
      lead,
      { startTick: PPQ * 10, endTick: PPQ * 12 },
      options,
    );
    expect(ids(line)).toEqual(["lead-3"]);
  });

  it("returns notes in time order", () => {
    const line = followLineWithin(lead[2], lead, { startTick: PPQ * 2, endTick: 0 }, options);
    expect(line.map((note) => note.startTick)).toEqual([0, PPQ, PPQ * 2]);
  });
});

describe("followStrokeNotes", () => {
  it("resolves the anchor by id and extends to the pointer", () => {
    const notes = followStrokeNotes(
      { anchorNoteId: "lead-0", anchorTick: 0 },
      twoParts,
      PPQ * 2,
      options,
    );
    expect(ids(notes)).toEqual(["lead-0", "lead-1", "lead-2"]);
  });

  it("yields nothing when the stroke started off any note", () => {
    expect(
      followStrokeNotes({ anchorNoteId: "missing", anchorTick: 0 }, twoParts, PPQ * 4, options),
    ).toEqual([]);
  });
});
