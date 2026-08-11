import { describe, expect, it } from "vitest";
import type { ArpeggioFigure } from "../../domain/midi/arpeggioFigures";
import { buildArpeggioNoteIndex, detectArpeggioFigures } from "../../domain/midi/arpeggioFigures";
import type { MidiNote } from "../../domain/midi/midiProject";
import { buildVoiceThreadSegments, visibleThreadSegments } from "./voiceThreads";

const PPQ = 480;
const SIXTEENTH = PPQ / 4;

function makeNote(
  id: string,
  voiceId: string,
  pitch: number,
  startTick: number,
  durationTicks = SIXTEENTH,
): MidiNote {
  return {
    id,
    voiceId,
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

function pairs(segments: ReturnType<typeof buildVoiceThreadSegments>): string[] {
  return segments.map((segment) => `${segment.fromNoteId}->${segment.toNoteId}`);
}

describe("buildVoiceThreadSegments", () => {
  it("links a voice's notes in time order", () => {
    const notes = [
      makeNote("a", "voice-1", 60, 0),
      makeNote("b", "voice-1", 62, SIXTEENTH),
      makeNote("c", "voice-1", 64, SIXTEENTH * 2),
    ];
    expect(pairs(buildVoiceThreadSegments(notes))).toEqual(["a->b", "b->c"]);
  });

  it("orders by tick regardless of input order", () => {
    const notes = [
      makeNote("c", "voice-1", 64, SIXTEENTH * 2),
      makeNote("a", "voice-1", 60, 0),
      makeNote("b", "voice-1", 62, SIXTEENTH),
    ];
    expect(pairs(buildVoiceThreadSegments(notes))).toEqual(["a->b", "b->c"]);
  });

  it("never links across voices", () => {
    const notes = [
      makeNote("a1", "voice-1", 60, 0),
      makeNote("b1", "voice-2", 72, SIXTEENTH),
      makeNote("a2", "voice-1", 62, SIXTEENTH * 2),
      makeNote("b2", "voice-2", 74, SIXTEENTH * 3),
    ];
    expect(pairs(buildVoiceThreadSegments(notes)).sort()).toEqual(["a1->a2", "b1->b2"]);
  });

  it("emits nothing for a voice with a single note", () => {
    expect(buildVoiceThreadSegments([makeNote("only", "voice-1", 60, 0)])).toEqual([]);
  });

  it("emits nothing for no notes", () => {
    expect(buildVoiceThreadSegments([])).toEqual([]);
  });

  describe("rests", () => {
    it("does not draw a thread across a long silence", () => {
      // A rest is not a leap. Drawing one produced huge false diagonals
      // across a dense file — visually identical to a real octave jump.
      const notes = [
        makeNote("before", "voice-1", 60, 0),
        makeNote("after", "voice-1", 62, PPQ * 8),
      ];
      expect(buildVoiceThreadSegments(notes, new Map(), PPQ * 2)).toEqual([]);
    });

    it("still connects across a short rest", () => {
      const notes = [makeNote("a", "voice-1", 60, 0), makeNote("b", "voice-1", 62, PPQ * 2)];
      expect(pairs(buildVoiceThreadSegments(notes, new Map(), PPQ * 2))).toEqual(["a->b"]);
    });

    it("treats the gap as end-to-start, not start-to-start", () => {
      // A held note followed immediately by another is not a rest, however
      // far apart the two onsets are.
      const notes = [
        makeNote("held", "voice-1", 60, 0, PPQ * 8),
        makeNote("next", "voice-1", 62, PPQ * 8),
      ];
      expect(pairs(buildVoiceThreadSegments(notes, new Map(), PPQ))).toEqual(["held->next"]);
    });

    it("never breaks a collapsed arpeggio, whose anchors span the figure", () => {
      // The two anchors are the figure's first and last notes, so the gap
      // between them is large by construction. Applying the rest rule here
      // would delete every collapsed segment.
      const arp = Array.from({ length: 12 }, (_, index) =>
        makeNote(`arp-${index}`, "voice-1", [60, 64, 67][index % 3], index * SIXTEENTH),
      );
      const index = buildArpeggioNoteIndex(detectArpeggioFigures(arp, { ppq: PPQ }));
      const segments = buildVoiceThreadSegments(arp, index, 1);

      expect(pairs(segments)).toEqual(["arp-0->arp-11"]);
      expect(segments[0].collapsedFigure).toBe(true);
    });
  });

  describe("solo", () => {
    const notes = [
      makeNote("a1", "voice-1", 60, 0),
      makeNote("a2", "voice-1", 62, SIXTEENTH),
      makeNote("b1", "voice-2", 40, 0),
      makeNote("b2", "voice-2", 41, SIXTEENTH),
    ];
    const all = buildVoiceThreadSegments(notes);

    it("shows every voice when nothing is soloed", () => {
      expect(pairs(visibleThreadSegments(all, null))).toHaveLength(2);
    });

    it("shows only the soloed voice's threads", () => {
      // The view's question is singular; eight curves at once cannot be
      // read one at a time.
      expect(pairs(visibleThreadSegments(all, "voice-2"))).toEqual(["b1->b2"]);
    });

    it("shows nothing when the soloed voice has no threads", () => {
      expect(visibleThreadSegments(all, "voice-9")).toEqual([]);
    });

    it("does not mutate the segments it was given", () => {
      const before = pairs(all);
      visibleThreadSegments(all, "voice-1");
      expect(pairs(all)).toEqual(before);
    });
  });

  it("breaks a same-tick tie by pitch so the order is deterministic", () => {
    const notes = [
      makeNote("high", "voice-1", 67, 0),
      makeNote("low", "voice-1", 60, 0),
      makeNote("later", "voice-1", 62, SIXTEENTH),
    ];
    expect(pairs(buildVoiceThreadSegments(notes))).toEqual(["low->high", "high->later"]);
  });

  describe("arpeggio collapsing", () => {
    // Twelve notes cycling C-E-G, all in one voice — the sawtooth this
    // view would otherwise misreport as a pile of leaps.
    const arpNotes = Array.from({ length: 12 }, (_, index) =>
      makeNote(`arp-${index}`, "voice-1", [60, 64, 67][index % 3], index * SIXTEENTH),
    );
    const figures = detectArpeggioFigures(arpNotes, { ppq: PPQ });
    const index = buildArpeggioNoteIndex(figures);

    it("has a figure to work with", () => {
      expect(figures).toHaveLength(1);
    });

    it("collapses the whole figure to one straight segment", () => {
      const segments = buildVoiceThreadSegments(arpNotes, index);
      expect(pairs(segments)).toEqual(["arp-0->arp-11"]);
      expect(segments[0].collapsedFigure).toBe(true);
    });

    it("draws the eleven-segment sawtooth when figures are not supplied", () => {
      // The regression this guards: threads without arpeggio awareness.
      expect(buildVoiceThreadSegments(arpNotes)).toHaveLength(11);
    });

    it("connects the notes on either side of a collapsed figure", () => {
      // The neighbours are held notes, which is what keeps them out of the
      // figure: a short note at the same pulse would simply join the run
      // and push it past the distinct-pitch bound, so nothing would be
      // detected at all.
      const held = makeNote("before", "voice-1", 55, 0, PPQ * 2);
      const figure = Array.from({ length: 12 }, (_, offset) =>
        makeNote(
          `arp-${offset}`,
          "voice-1",
          [60, 64, 67][offset % 3],
          PPQ * 2 + offset * SIXTEENTH,
        ),
      );
      const tail = makeNote("after", "voice-1", 72, PPQ * 5, PPQ * 2);
      const notes = [held, ...figure, tail];
      const withFigures = buildArpeggioNoteIndex(detectArpeggioFigures(notes, { ppq: PPQ }));

      expect(pairs(buildVoiceThreadSegments(notes, withFigures))).toEqual([
        "before->arp-0",
        "arp-0->arp-11",
        "arp-11->after",
      ]);
    });

    it("collapses per voice when one figure is split across several", () => {
      // The shredded case: the same figure landed in two voices, so each
      // voice collapses its own members rather than one voice swallowing
      // the other's.
      const split = arpNotes.map((note) =>
        note.pitch === 67 ? { ...note, voiceId: "voice-2" } : note,
      );
      const splitIndex = buildArpeggioNoteIndex(detectArpeggioFigures(split, { ppq: PPQ }));
      const segments = buildVoiceThreadSegments(split, splitIndex);

      expect(pairs(segments).sort()).toEqual(["arp-0->arp-10", "arp-2->arp-11"]);
      expect(segments.every((segment) => segment.collapsedFigure)).toBe(true);
    });

    it("leaves a lone figure member as an ordinary anchor", () => {
      // One note of the figure in its own voice cannot collapse against
      // itself, and must not be dropped from that voice's thread.
      // Kept close together on purpose: the point here is that a lone
      // figure member behaves as an ordinary anchor, so the neighbours
      // must be near enough that the rest rule does not remove them and
      // hide what is being tested.
      const notes = [
        makeNote("solo-before", "voice-2", 50, 2 * SIXTEENTH),
        { ...arpNotes[3], voiceId: "voice-2" },
        makeNote("solo-after", "voice-2", 52, 6 * SIXTEENTH),
      ];
      const lonelyIndex: ReadonlyMap<string, ArpeggioFigure> = new Map([
        [arpNotes[3].id, figures[0]],
      ]);
      expect(pairs(buildVoiceThreadSegments(notes, lonelyIndex))).toEqual([
        "solo-before->arp-3",
        "arp-3->solo-after",
      ]);
    });
  });
});
