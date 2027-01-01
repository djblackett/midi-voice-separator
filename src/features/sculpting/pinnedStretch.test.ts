import { describe, expect, it } from "vitest";
import type { MidiNote } from "../../domain/midi/midiProject";
import { seededRandom } from "../extraction/extractionTestMaterial";
import {
  anchorAt,
  applyTimes,
  changedRange,
  changesInside,
  createPassage,
  holdEnd,
  holdMoment,
  momentAt,
  moveMoment,
  releaseMoment,
  setLengths,
  unstretched,
  type Outcome,
  type Passage,
  type Stretch,
} from "./pinnedStretch";

const PPQ = 480;
const BAR = 4 * PPQ;

function note(id: string, startTick: number, endTick: number, pitch = 60): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 90,
    startTick,
    endTick,
    durationTicks: endTick - startTick,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

/** Two bars of quarter notes: q0 to q7. */
const quarters = Array.from({ length: 8 }, (_, index) =>
  note(`q${index}`, index * PPQ, (index + 1) * PPQ, 60 + index),
);

const passageOf = (notes: readonly MidiNote[]): Passage => createPassage(notes, PPQ)!;

/** Every note's present start and end, changed or not. */
function landed(passage: Passage, { times }: Stretch): Record<string, [number, number]> {
  return Object.fromEntries(
    applyTimes(passage.notes, times).map(({ id, startTick, endTick }) => [
      id,
      [startTick, endTick],
    ]),
  );
}
const starts = (passage: Passage, stretch: Stretch) =>
  Object.values(landed(passage, stretch)).map(([start]) => start);

function done({ stretch, problem }: Outcome): Stretch {
  expect(problem).toBeNull();
  return stretch;
}

describe("a passage", () => {
  it("runs from the first start to the last end, and begins with nothing changed", () => {
    const passage = passageOf([...quarters].reverse());
    const stretch = unstretched(passage);
    expect(stretch.anchors.map(({ source, target }) => [source, target])).toEqual([
      [0, 0],
      [2 * BAR, 2 * BAR],
    ]);
    expect(stretch.times.size).toBe(0);
    expect(changedRange(passage, stretch)).toBeNull();
  });

  it("does not exist for nothing, or for notes that span no time", () => {
    expect(createPassage([], PPQ)).toBeNull();
    expect(createPassage([note("a", 480, 480), note("b", 480, 480)], PPQ)).toBeNull();
  });
});

describe("moving a moment", () => {
  it("spreads the notes on both sides evenly, and leaves the edges", () => {
    const passage = passageOf(quarters);
    const stretch = done(moveMoment(passage, unstretched(passage), BAR, BAR + 480));
    // Four quarters now take 2400 ticks, and the four after them 1440.
    expect(starts(passage, stretch)).toEqual([0, 600, 1200, 1800, 2400, 2760, 3120, 3480]);
    expect(landed(passage, stretch).q7).toEqual([3480, 2 * BAR]);
    // Each note still ends where the next starts.
    expect(landed(passage, stretch).q1).toEqual([600, 1200]);
  });

  it("returns to exactly what was written", () => {
    const passage = passageOf(quarters);
    const moved = done(moveMoment(passage, unstretched(passage), BAR, BAR + 317));
    const back = done(moveMoment(passage, moved, BAR, BAR));
    expect(back.times.size).toBe(0);
    expect(done(releaseMoment(passage, moved, BAR)).times.size).toBe(0);
  });

  it("keeps several moved moments where they were put", () => {
    const passage = passageOf(quarters);
    let stretch = done(moveMoment(passage, unstretched(passage), 2 * PPQ, 2 * PPQ + 100));
    stretch = done(moveMoment(passage, stretch, 6 * PPQ, 6 * PPQ - 200));
    stretch = done(moveMoment(passage, stretch, BAR, BAR + 60));
    const at = landed(passage, stretch);
    expect([at.q2[0], at.q4[0], at.q6[0]]).toEqual([1060, 1980, 2680]);
    expect([at.q0[0], at.q7[1]]).toEqual([0, 2 * BAR]);
  });

  it("keeps a syncopation against a held note, in proportion", () => {
    // Off-beats tied over the bar line, over one note that lasts throughout.
    const offbeats = [240, 720, 1680, 2160, 3120].map((start, index) =>
      note(`s${index}`, start, start + (index === 2 ? 480 : 360), 70 + index),
    );
    const passage = passageOf([note("pedal", 0, 2 * BAR, 40), ...offbeats]);
    const at = landed(passage, done(moveMoment(passage, unstretched(passage), 1680, 1890)));
    // Before it time runs 9/8 as long; after it 65/72.
    expect(at.s0).toEqual([270, 675]);
    expect(at.s1).toEqual([810, 1215]);
    expect(at.s2).toEqual([1890, Math.round(1890 + (480 * 1950) / 2160)]);
    expect(at.s4[0]).toBe(Math.round(1890 + (1440 * 1950) / 2160));
    expect(at.pedal).toEqual([0, 2 * BAR]);
  });

  it("stretches the whole passage from an edge", () => {
    const passage = passageOf(quarters);
    const stretch = done(moveMoment(passage, unstretched(passage), 2 * BAR, 3 * BAR));
    expect(starts(passage, stretch)).toEqual([0, 720, 1440, 2160, 2880, 3600, 4320, 5040]);
  });

  it("stops before tick 0", () => {
    const passage = passageOf(quarters.map((n) => note(n.id, n.startTick + 100, n.endTick + 100)));
    const { stretch, problem } = moveMoment(passage, unstretched(passage), 100, -500);
    expect(problem?.kind).toBe("pieceStart");
    expect(landed(passage, stretch).q0[0]).toBe(0);
  });

  it("stops before a neighbour, and names it", () => {
    const passage = passageOf(quarters);
    const held = done(holdMoment(passage, unstretched(passage), 5 * PPQ));
    const { stretch, problem } = moveMoment(passage, held, BAR, 3 * BAR);
    expect(problem).toMatchObject({ kind: "squeezed", tick: 5 * PPQ });
    // A fifth of the quarter between them is left.
    expect(landed(passage, stretch).q4[0]).toBe(5 * PPQ - 96);
    expect(landed(passage, stretch).q5[0]).toBe(5 * PPQ);
  });

  it("gets equally far however the pointer came there", () => {
    const passage = passageOf(quarters);
    const far = moveMoment(passage, unstretched(passage), BAR, 99_999).stretch;
    let stepped = unstretched(passage);
    for (let tick = BAR; tick < 6000; tick += 37) {
      stepped = moveMoment(passage, stepped, BAR, tick).stretch;
    }
    expect(Math.abs(anchorAt(stepped, BAR)!.target - anchorAt(far, BAR)!.target)).toBeLessThan(2);
  });
});

describe("simultaneous notes", () => {
  it("keeps chords together, including one note released later", () => {
    const passage = passageOf([
      note("a", 0, 480, 60),
      note("b", 480, 960, 60),
      note("c", 480, 960, 64),
      note("d", 480, 1440, 67),
      note("e", 1440, 1920, 60),
    ]);
    const at = landed(passage, done(moveMoment(passage, unstretched(passage), 480, 700)));
    expect([at.b[0], at.c[0], at.d[0]]).toEqual([700, 700, 700]);
    expect(at.b[1]).toBe(at.c[1]);
    expect(at.d[1]).toBe(at.e[0]);
  });

  it("keeps the spread of a chord that was played unevenly", () => {
    const passage = passageOf([
      note("a", 0, 480),
      note("c1", 960, 1900, 60),
      note("c2", 968, 1900, 64),
      note("c3", 981, 1900, 67),
      note("z", 1920, 2400),
    ]);
    expect(momentAt(passage, 975)).toBe(960);
    const at = landed(passage, done(moveMoment(passage, unstretched(passage), 2400, 4800)));
    expect([at.c1[0], at.c2[0], at.c3[0]]).toEqual([1920, 1928, 1941]);
  });

  it("stretches a fast arpeggio evenly instead of taking it for chords", () => {
    // Ten ticks a note, each leaning two ticks into the next.
    const arpeggio = Array.from({ length: 24 }, (_, i) => note(`n${i}`, i * 10, i * 10 + 12));
    const passage = passageOf(arpeggio);
    expect(passage.moments).toHaveLength(24);
    const at = starts(passage, done(moveMoment(passage, unstretched(passage), 242, 484)));
    const gaps = at.slice(1).map((tick, index) => tick - at[index]);
    expect(new Set(gaps)).toEqual(new Set([20]));
  });
});

describe("holding", () => {
  it("holds a start without holding its end", () => {
    const passage = passageOf(quarters);
    let stretch = done(holdMoment(passage, unstretched(passage), 2 * PPQ));
    stretch = done(moveMoment(passage, stretch, 3 * PPQ, 3 * PPQ + 120));
    expect(landed(passage, stretch).q2).toEqual([960, 1560]);
    expect(landed(passage, stretch).q1).toEqual([480, 960]);
    expect(moveMoment(passage, stretch, 2 * PPQ, 1000).problem?.kind).toBe("held");
  });

  it("holds an end without holding its start, and lets others past it", () => {
    const pedal = note("pedal", 480, 3000, 36);
    const passage = passageOf([...quarters, pedal]);
    let stretch = done(holdEnd(passage, unstretched(passage), "pedal", true));
    stretch = done(moveMoment(passage, stretch, 6 * PPQ, 3300));
    const at = landed(passage, stretch);
    expect(at.pedal).toEqual([550, 3000]);
    expect(at.q5).toEqual([2750, 3300]);
  });

  it("holds a whole note with both", () => {
    const passage = passageOf(quarters);
    let stretch = done(holdMoment(passage, unstretched(passage), 3 * PPQ));
    stretch = done(holdEnd(passage, stretch, "q3", true));
    stretch = done(moveMoment(passage, stretch, 5 * PPQ, 5 * PPQ + 300));
    stretch = done(moveMoment(passage, stretch, PPQ, PPQ + 200));
    expect(stretch.times.has("q3")).toBe(false);
    // It overlaps nothing it did not: the next note moved later.
    expect(landed(passage, stretch).q4[0]).toBeGreaterThan(1920);
  });

  it("holds a time where no note starts", () => {
    const passage = passageOf(quarters);
    let stretch = done(holdMoment(passage, unstretched(passage), BAR + 240));
    stretch = done(moveMoment(passage, stretch, BAR, BAR + 90));
    expect(landed(passage, stretch).q4[0]).toBe(2010);
    expect(landed(passage, stretch).q5).toEqual([2400, 2880]);
  });

  it("refuses a hold that something moved has already passed, changing nothing", () => {
    const passage = passageOf(quarters);
    const moved = done(moveMoment(passage, unstretched(passage), BAR, BAR + 700));
    const { stretch, problem } = holdMoment(passage, moved, 5 * PPQ);
    expect(problem).toMatchObject({ kind: "neighbour", tick: BAR });
    expect(stretch).toBe(moved);
  });

  it("stops a note's start before its held end", () => {
    const short = note("short", 960, 1020, 72);
    const passage = passageOf([...quarters, short]);
    const held = done(holdEnd(passage, unstretched(passage), "short", true));
    const { stretch, problem } = moveMoment(passage, held, 960, 1500);
    expect(problem).toMatchObject({ kind: "heldEnd", noteId: "short" });
    expect(landed(passage, stretch).short).toEqual([1019, 1020]);
  });

  it("refuses to hold an end the note has already moved past", () => {
    const passage = passageOf([...quarters, note("short", 960, 1020, 72)]);
    const moved = done(moveMoment(passage, unstretched(passage), 960, 1300));
    const refused = holdEnd(passage, moved, "short", true);
    expect(refused.problem?.kind).toBe("heldEnd");
    expect(refused.stretch).toBe(moved);
  });
});

describe("lengths", () => {
  it("can keep every length while the starts move", () => {
    const passage = passageOf(quarters.map((n) => note(n.id, n.startTick, n.endTick - 240)));
    const moved = done(moveMoment(passage, unstretched(passage), BAR, BAR + 400));
    const kept = done(setLengths(passage, moved, "keep"));
    for (const [start, end] of Object.values(landed(passage, kept))) expect(end - start).toBe(240);
    expect(starts(passage, kept)[4]).toBe(BAR + 400);
    expect(done(setLengths(passage, kept, "follow")).times).toEqual(moved.times);
  });

  it("keeps notes that came without length as they are", () => {
    const passage = passageOf([...quarters, note("click", 960, 960, 90)]);
    const at = landed(passage, done(moveMoment(passage, unstretched(passage), 960, 1100)));
    expect(at.click).toEqual([1100, 1100]);
  });
});

describe("tempo and meter", () => {
  it("finds real changes inside the passage only", () => {
    const passage = passageOf(quarters);
    const ticks = changesInside(passage, {
      tempoChanges: [
        { tick: 0, microsecondsPerQuarter: 400_000 },
        { tick: 960, microsecondsPerQuarter: 400_000 },
        { tick: 1440, microsecondsPerQuarter: 500_000 },
        { tick: 9000, microsecondsPerQuarter: 300_000 },
      ],
      timeSignatures: [
        { tick: 0, numerator: 4, denominator: 4 },
        { tick: BAR, numerator: 3, denominator: 4 },
      ],
    });
    expect(ticks).toEqual([1440, BAR]);
    const stretch = unstretched(passage, ticks);
    const at = landed(passage, done(moveMoment(passage, stretch, PPQ, PPQ + 200)));
    // Nothing crosses the change or moves beyond it.
    expect([at.q3, at.q4, at.q7]).toEqual([
      [1440, 1920],
      [1920, 2400],
      [3360, 3840],
    ]);
  });
});

describe("whatever is done to whatever music", () => {
  /** Chords, rolls, arpeggios, long notes and gaps, at a coarse or a fine resolution. */
  function music(random: () => number, ppq: number): MidiNote[] {
    const notes: MidiNote[] = [];
    let tick = Math.floor(random() * ppq);
    while (notes.length < 40) {
      const voices = random() < 0.3 ? 3 : 1;
      for (let voice = 0; voice < voices; voice += 1) {
        const start = tick + (random() < 0.3 ? Math.floor(random() * (ppq / 16)) : 0);
        const length = Math.floor(random() ** 3 * ppq * 6) + (random() < 0.05 ? 0 : 1);
        notes.push(note(`n${notes.length}`, start, start + length, 40 + voice * 5));
      }
      tick += Math.max(1, Math.floor((random() * ppq) / (random() < 0.3 ? 16 : 1)));
    }
    return notes;
  }

  it("keeps order, equality, lengths and everything held, in 400 random sessions", () => {
    const limits = new Map<string, number>();
    for (let seed = 1; seed <= 400; seed += 1) {
      const random = seededRandom(seed);
      const ppq = seed % 3 === 0 ? 96 : 480;
      const passage = createPassage(music(random, ppq), ppq)!;
      const span = passage.endTick - passage.startTick;
      const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)];
      let stretch = unstretched(passage);
      for (let step = 0; step < 12; step += 1) {
        const before = stretch;
        const source = pick([...passage.moments, passage.endTick]);
        const action = random();
        const ended = pick(passage.notes);
        const outcome =
          action < 0.6
            ? moveMoment(passage, stretch, source, Math.round(source + (random() - 0.5) * span))
            : action < 0.75
              ? holdMoment(passage, stretch, source)
              : action < 0.9
                ? holdEnd(passage, stretch, ended.id, random() < 0.7)
                : setLengths(passage, stretch, random() < 0.5 ? "keep" : "follow");
        if (outcome.problem) {
          limits.set(outcome.problem.kind, (limits.get(outcome.problem.kind) ?? 0) + 1);
        }
        ({ stretch } = outcome);
        for (const anchor of before.anchors) {
          // A note without length is held as a moment, so that one may change too.
          const other = ended.durationTicks === 0 && momentAt(passage, ended.startTick);
          if (anchor.source !== source && anchor.source !== other) {
            expect(anchorAt(stretch, anchor.source)).toEqual(anchor);
          }
        }
        const now = applyTimes(passage.notes, stretch.times);
        for (let index = 0; index < now.length; index += 1) {
          const written = passage.notes[index];
          const { startTick, endTick, id } = now[index];
          if (!Number.isInteger(startTick) || !Number.isInteger(endTick) || startTick < 0) {
            throw new Error(`${seed}: ${id} at ${startTick}-${endTick}`);
          }
          if (Math.sign(endTick - startTick) !== Math.sign(written.durationTicks)) {
            throw new Error(`${seed}: ${id} lost its length`);
          }
          if (stretch.heldEnds.has(id) && endTick !== written.endTick) {
            throw new Error(`${seed}: ${id} did not keep its end`);
          }
          const held = anchorAt(stretch, momentAt(passage, written.startTick))?.held;
          if (held && startTick !== written.startTick) {
            throw new Error(`${seed}: ${id} did not keep its start`);
          }
          const next = passage.notes[index + 1];
          const order = next && Math.sign(next.startTick - written.startTick);
          if (next && Math.sign(now[index + 1].startTick - startTick) !== order) {
            throw new Error(`${seed}: ${id} and ${next.id} changed order`);
          }
        }
      }
    }
    // The sessions did run into every kind of limit.
    expect([...limits.keys()].sort()).toEqual([
      "held",
      "heldEnd",
      "neighbour",
      "pieceStart",
      "squeezed",
    ]);
  });
});
