import { describe, expect, it } from "vitest";
import {
  buildArpeggioNoteIndex,
  describeChord,
  detectArpeggioFigures,
  formatArpeggioFigureSummary,
} from "./arpeggioFigures";
import type { MidiNote } from "./midiProject";

const PPQ = 480;
const SIXTEENTH = PPQ / 4; // 120 ticks

function makeNote(
  id: string,
  pitch: number,
  startTick: number,
  durationTicks: number,
  overrides: Partial<MidiNote> = {},
): MidiNote {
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
    ...overrides,
  };
}

/**
 * `count` notes cycling through `pitches` at a steady sixteenth — the
 * canonical NES fake chord.
 */
function arpNotes(
  pitches: readonly number[],
  count: number,
  overrides: Partial<MidiNote> = {},
  startTick = 0,
  step = SIXTEENTH,
  idPrefix = "arp",
): MidiNote[] {
  return Array.from({ length: count }, (_, index) =>
    makeNote(
      `${idPrefix}-${index}`,
      pitches[index % pitches.length],
      startTick + index * step,
      step,
      overrides,
    ),
  );
}

function detect(notes: readonly MidiNote[]) {
  return detectArpeggioFigures(notes, { ppq: PPQ });
}

describe("detectArpeggioFigures", () => {
  it("finds a three-pitch major arpeggio and names its harmony", () => {
    const figures = detect(arpNotes([60, 64, 67], 12));

    expect(figures).toHaveLength(1);
    expect(figures[0]).toMatchObject({
      period: 3,
      cycleCount: 4,
      pitches: [60, 64, 67],
      label: "C major",
      channel: 0,
    });
    expect(figures[0].noteIds).toHaveLength(12);
    expect(figures[0].startTick).toBe(0);
    expect(figures[0].endTick).toBe(12 * SIXTEENTH);
  });

  it("finds a two-pitch alternation", () => {
    const figures = detect(arpNotes([60, 67], 8));
    expect(figures).toHaveLength(1);
    expect(figures[0].period).toBe(2);
  });

  it("finds a four-pitch cycle (Alberti-shaped)", () => {
    const figures = detect(arpNotes([60, 67, 64, 67], 12));
    expect(figures).toHaveLength(1);
    expect(figures[0].period).toBe(4);
    expect(figures[0].pitches).toEqual([60, 64, 67]);
  });

  it("keeps a trailing partial cycle in the figure", () => {
    // 11 notes of a 3-cycle: two full cycles plus C-E.
    const figures = detect(arpNotes([60, 64, 67], 11));
    expect(figures[0].noteIds).toHaveLength(11);
    expect(figures[0].cycleCount).toBe(3);
  });

  it("reports every voice a figure is currently split across", () => {
    // Exactly the case this exists for: the separator shredded one
    // figure into three voices by register.
    const notes = arpNotes([60, 64, 67], 12).map((note) =>
      note.pitch === 60
        ? { ...note, voiceId: "voice-1" }
        : note.pitch === 64
          ? { ...note, voiceId: "voice-2" }
          : { ...note, voiceId: "voice-3" },
    );
    expect(detect(notes)[0].voiceIds).toHaveLength(3);
  });

  it("ignores a repeated single pitch — it cycles through nothing", () => {
    expect(detect(arpNotes([60], 12))).toEqual([]);
  });

  it("ignores an ascending scale run", () => {
    const scale = [60, 62, 64, 65, 67, 69, 71, 72].map((pitch, index) =>
      makeNote(`s-${index}`, pitch, index * SIXTEENTH, SIXTEENTH),
    );
    expect(detect(scale)).toEqual([]);
  });

  it("ignores a run too short to establish the cycle", () => {
    // Four notes of a 2-cycle: below the six-note floor, so a trill
    // cannot masquerade as a figure.
    expect(detect(arpNotes([60, 67], 4))).toEqual([]);
  });

  it("ignores notes too long to be figuration", () => {
    expect(detect(arpNotes([60, 64, 67], 12, {}, 0, PPQ))).toEqual([]);
  });

  it("breaks the figure where the pulse changes", () => {
    const even = arpNotes([60, 64, 67], 12);
    const afterTriplets = arpNotes([60, 64, 67], 12, {}, 12 * SIXTEENTH, PPQ / 3, "trip");
    const figures = detect([...even, ...afterTriplets]);

    expect(figures).toHaveLength(2);
    expect(figures[0].noteIds[0]).toBe("arp-0");
    expect(figures[1].noteIds).toContain("trip-11");
  });

  it("ends the figure where a chord interrupts the channel", () => {
    // A second note sounding at 720 means the channel is not monophonic
    // there, so the line cannot continue through it. What precedes the
    // interruption is still a genuine figure and is kept — truncated, not
    // discarded, since seven notes cycling C-E-G is an arpeggio whatever
    // happens afterwards.
    const notes = [
      ...arpNotes([60, 64, 67], 12),
      makeNote("stack-a", 72, 6 * SIXTEENTH, SIXTEENTH),
    ];
    const figures = detect(notes);

    expect(figures).toHaveLength(1);
    expect(figures[0].noteIds).toEqual([
      "arp-0",
      "arp-1",
      "arp-2",
      "arp-3",
      "arp-4",
      "arp-5",
      "arp-6",
    ]);
    expect(figures[0].noteIds).not.toContain("stack-a");
  });

  it("separates figures playing simultaneously on different channels", () => {
    const lead = arpNotes([60, 64, 67], 12, { channel: 0 }, 0, SIXTEENTH, "lead");
    const bass = arpNotes([36, 43], 12, { channel: 1 }, 0, SIXTEENTH, "bass");
    const figures = detect([...lead, ...bass]);

    expect(figures).toHaveLength(2);
    expect(figures.map((figure) => figure.channel).sort()).toEqual([0, 1]);
  });

  it("does not fuse the same pitches across two tracks on the same channel", () => {
    const trackOne = arpNotes([60, 64, 67], 12, { sourceTrackIndex: 0 }, 0, SIXTEENTH, "t0");
    const trackTwo = arpNotes([60, 64, 67], 12, { sourceTrackIndex: 1 }, 0, SIXTEENTH, "t1");
    expect(detect([...trackOne, ...trackTwo])).toHaveLength(2);
  });

  it("rejects a cycle spanning more than two octaves", () => {
    expect(detect(arpNotes([36, 64, 96], 12))).toEqual([]);
  });

  it("returns figures ordered by start tick", () => {
    const late = arpNotes([60, 64, 67], 12, { channel: 0 }, 8 * PPQ, SIXTEENTH, "late");
    const early = arpNotes([36, 43], 12, { channel: 1 }, 0, SIXTEENTH, "early");
    expect(detect([...late, ...early]).map((figure) => figure.startTick)).toEqual([0, 8 * PPQ]);
  });

  it("tolerates a slightly uneven pulse within the tolerance", () => {
    const notes = arpNotes([60, 64, 67], 12).map((note, index) =>
      index % 2 === 0 ? note : { ...note, startTick: note.startTick + 3 },
    );
    expect(detect(notes)).toHaveLength(1);
  });

  it("finds nothing in an empty note list", () => {
    expect(detect([])).toEqual([]);
  });
});

describe("describeChord", () => {
  it("names the common triads", () => {
    expect(describeChord([60, 64, 67])).toBe("C major");
    expect(describeChord([60, 63, 67])).toBe("C minor");
    expect(describeChord([60, 63, 66])).toBe("C dim");
    expect(describeChord([60, 64, 68])).toBe("C aug");
    expect(describeChord([60, 65, 67])).toBe("C sus4");
  });

  it("attaches seventh-chord suffixes directly to the root", () => {
    expect(describeChord([60, 64, 67, 70])).toBe("C7");
    expect(describeChord([60, 64, 67, 71])).toBe("Cmaj7");
    expect(describeChord([60, 63, 67, 70])).toBe("Cm7");
  });

  it("is octave- and order-independent", () => {
    expect(describeChord([67, 76, 84])).toBe("C major");
  });

  it("prefers the hinted root, since an arpeggio starts on it", () => {
    // {C, E, A} is A minor in root position and C major's relative — the
    // hint is what stops a first-inversion A minor being called C-ish.
    expect(describeChord([60, 64, 69], 69)).toBe("A minor");
    expect(describeChord([60, 64, 69], 60)).toBe("A minor");
  });

  it("lists the pitch classes rather than inventing a name it cannot justify", () => {
    expect(describeChord([60, 61, 62])).toBe("C·C#·D");
    expect(describeChord([60, 67])).toBe("C·G");
  });

  it("returns an empty string for no pitches", () => {
    expect(describeChord([])).toBe("");
  });
});

describe("buildArpeggioNoteIndex", () => {
  it("maps every member note back to its figure", () => {
    const figures = detect(arpNotes([60, 64, 67], 12));
    const index = buildArpeggioNoteIndex(figures);

    expect(index.get("arp-5")).toBe(figures[0]);
    expect(index.size).toBe(12);
    expect(index.get("not-a-note")).toBeUndefined();
  });
});

describe("formatArpeggioFigureSummary", () => {
  it("reads as one object, and says when it is split", () => {
    const [whole] = detect(arpNotes([60, 64, 67], 12));
    expect(formatArpeggioFigureSummary(whole)).toBe("C major · 12 notes, 4× 3-note cycle");

    const split = detect(
      arpNotes([60, 64, 67], 12).map((note) =>
        note.pitch === 60 ? note : { ...note, voiceId: "voice-2" },
      ),
    )[0];
    expect(formatArpeggioFigureSummary(split)).toContain("split across 2 voices");
  });
});
