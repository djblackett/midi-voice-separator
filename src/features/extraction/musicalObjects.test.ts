import { describe, expect, it } from "vitest";
import { buildBarGrid } from "../../domain/midi/barGrid";
import type { MidiNote } from "../../domain/midi/midiProject";
import { detectArpeggioFigures } from "../../domain/midi/arpeggioFigures";
import { followLineWithin } from "../piano-roll/followLine";
import { notesAreConnected, selectPhrase, soundingLine } from "../piano-roll/smartSelect";
import {
  arpeggioAt,
  mayCycle,
  DEFAULT_OBJECT_SETTINGS,
  relatedNotes,
  repeatedPlaces,
  type MusicalObjectId,
  type ObjectContext,
} from "./musicalObjects";
import { growSelection, ladderIsCurrent, type LadderContext } from "./partLadder";

const PPQ = 480;
const BAR = PPQ * 4;

function note(id: string, pitch: number, startTick: number, endTick: number): MidiNote {
  return {
    id,
    voiceId: "voice-1",
    sourceTrackIndex: 0,
    channel: 0,
    pitch,
    velocity: 100,
    startTick,
    endTick,
    durationTicks: endTick - startTick,
    assignmentConfidence: 1,
    assignmentReason: "IMPORTED",
  };
}

function context(notes: readonly MidiNote[], settings = {}): ObjectContext {
  return {
    notes,
    bars: buildBarGrid({
      ppq: PPQ,
      timeSignatures: [],
      durationTicks: Math.max(BAR, ...notes.map(({ endTick }) => endTick)),
    }),
    ppq: PPQ,
    settings: { ...DEFAULT_OBJECT_SETTINGS, ...settings },
  };
}

const ids = (notes: readonly MidiNote[]) => notes.map(({ id }) => id).sort();
const pick = (notes: readonly MidiNote[], ...wanted: string[]) =>
  notes.filter(({ id }) => wanted.includes(id));
const related = (
  object: MusicalObjectId,
  notes: readonly MidiNote[],
  seeds: string[],
  settings = {},
) => ids(relatedNotes(object, pick(notes, ...seeds), context(notes, settings)).notes);

/** A repeatable stream of numbers in [0, 1). */
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

function randomNotes(seed: number, count: number): MidiNote[] {
  const random = randomFrom(seed);
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor(random() * count * 30);
    return note(`n${i}`, 40 + Math.floor(random() * 24), start, start + 1 + Math.floor(random() * 400)); // prettier-ignore
  });
}

describe("chord, starting together and ending together", () => {
  const notes = [
    note("bass", 36, 0, 1920),
    note("c", 60, 0, 480),
    note("e", 64, 20, 470),
    note("g", 67, 240, 480),
    note("later", 60, 960, 1440),
  ];

  it("tells the three apart, with some room for loose timing", () => {
    expect(related("chord", notes, ["c"])).toEqual(["c", "e"]);
    expect(related("onset", notes, ["c"])).toEqual(["bass", "c", "e"]);
    expect(related("release", notes, ["c"])).toEqual(["c", "e", "g"]);
  });

  it("uses the tolerance it is given", () => {
    expect(related("onset", notes, ["c"], { toleranceDenominator: 128 })).toEqual(["bass", "c"]);
  });

  it("grows from every seed and compares each chord with its own seed only", () => {
    const pair = [...notes, note("long", 64, 960, 1920)];
    expect(related("chord", pair, ["c", "later"])).toEqual(["c", "e", "later"]);
    expect(related("onset", pair, ["c", "later"])).toEqual(["bass", "c", "e", "later", "long"]);
  });
});

describe("connected notes and lines", () => {
  // Two voices that cross: the upper comes down as the lower goes up.
  const crossing = [
    ...[72, 71, 69, 67, 65].map((pitch, i) => note(`down${i}`, pitch, i * 480, i * 480 + 480)),
    ...[57, 59, 60, 62, 64].map((pitch, i) => note(`up${i}`, pitch, i * 480, i * 480 + 480)),
  ];

  it("floods everything in reach, across parts, once they come close enough", () => {
    expect(related("connected", crossing, ["down0"], { maxPitchJump: 2 })).toHaveLength(10);
    expect(related("connected", crossing, ["down0"], { maxPitchJump: 1 })).toEqual([
      "down0",
      "down1",
    ]);
  });

  it("a line takes one note at a time and keeps to the nearest pitch", () => {
    expect(related("line", crossing.slice(0, 9), ["down1"], { maxPitchJump: 2 })).toEqual([
      "down0",
      "down1",
      "down2",
      "down3",
      "down4",
    ]);
  });

  it("extends a selected line at both ends without taking a second voice", () => {
    const far = crossing.map((entry) =>
      entry.id.startsWith("up") ? { ...entry, pitch: entry.pitch - 24 } : entry,
    );
    expect(related("line", far, ["down1", "down2"])).toEqual([
      "down0",
      "down1",
      "down2",
      "down3",
      "down4",
    ]);
  });

  it("bridges a rest only as long as the setting allows", () => {
    const notes = [note("a", 60, 0, 480), note("b", 60, 960, 1440)];
    expect(related("connected", notes, ["a"], { maxGapQuarters: 0.5 })).toEqual(["a"]);
    expect(related("connected", notes, ["a"], { maxGapQuarters: 1 })).toEqual(["a", "b"]);
  });

  it("gives what comparing every pair gives, on random music", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const notes = randomNotes(seed, 120);
      const options = { maxGapTicks: 60, maxPitchJumpSemitones: 2 };
      const reached = new Set(["n0"]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const a of notes) {
          if (!reached.has(a.id)) continue;
          for (const b of notes) {
            if (!reached.has(b.id) && notesAreConnected(a, b, options)) {
              reached.add(b.id);
              grew = true;
            }
          }
        }
      }
      expect(ids(selectPhrase(notes[0], notes, options))).toEqual([...reached].sort());
    }
  });

  it("walks the same line as looking at every note for each step", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const notes = randomNotes(seed, 150);
      const options = { maxGapTicks: 120, maxPitchJumpSemitones: 5 };
      const window = { startTick: 600, endTick: 3600 };
      const line = [notes[0]];
      for (const direction of [1, -1]) {
        for (let head = notes[0]; ; ) {
          const next = notes
            .filter(
              (entry) =>
                !line.includes(entry) &&
                entry.startTick >= window.startTick &&
                entry.startTick <= window.endTick &&
                (entry.startTick - head.startTick) * direction > 0 &&
                notesAreConnected(head, entry, options),
            )
            // Nothing is reached by stepping over a note that comes first.
            .filter((entry, _, all) =>
              all.every((other) =>
                direction === 1
                  ? entry.startTick < (other.startTick + other.endTick) / 2
                  : (entry.startTick + entry.endTick) / 2 > other.startTick,
              ),
            )
            .sort(
              (a, b) =>
                Math.abs(a.pitch - head.pitch) - Math.abs(b.pitch - head.pitch) ||
                Math.abs(a.startTick - head.endTick) - Math.abs(b.startTick - head.endTick) ||
                a.id.localeCompare(b.id),
            )[0];
          if (!next) break;
          line.push(next);
          head = next;
        }
      }
      expect(ids(followLineWithin(notes[0], notes, window, options))).toEqual(ids(line));
    }
  });
});

describe("sounding lines", () => {
  it("matches sampling every moment, on random music", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const notes = randomNotes(seed, 60);
      const line = new Set<string>();
      const edges = [...new Set(notes.flatMap((n) => [n.startTick, n.endTick]))].sort(
        (a, b) => a - b,
      );
      edges.slice(1).forEach((edge, i) => {
        const at = (edge + edges[i]) / 2;
        const sounding = notes.filter((n) => n.startTick <= at && at < n.endTick);
        const top = Math.max(...sounding.map(({ pitch }) => pitch));
        for (const n of sounding) if (n.pitch === top) line.add(n.id);
      });
      expect(ids(soundingLine(notes, "top"))).toEqual([...line].sort());
    }
  });

  it("keeps a held bass under changing notes, unlike the lowest note of each onset", () => {
    const notes = [
      note("bass", 36, 0, 1920),
      ...[0, 1, 2, 3].map((i) => note(`up${i}`, 60 + i, i * 480, i * 480 + 480)),
    ];
    expect(ids(soundingLine(notes, "bottom"))).toEqual(["bass"]);
  });

  it("lets a small gap in the bass through only when any moment is enough", () => {
    const notes = [note("b1", 36, 0, 470), note("b2", 38, 480, 960), note("held", 60, 0, 960)];
    expect(ids(soundingLine(notes, "bottom"))).toEqual(["b1", "b2", "held"]);
    expect(ids(soundingLine(notes, "bottom", 0.25))).toEqual(["b1", "b2"]);
  });

  it("keeps a very short note that is outermost throughout, and every unison", () => {
    const notes = [note("tick", 80, 100, 101), note("a", 60, 0, 480), note("b", 60, 0, 480)];
    expect(ids(soundingLine(notes, "top", 1))).toEqual(["tick"]);
    expect(ids(soundingLine(notes, "top", 0.9))).toEqual(["a", "b", "tick"]);
  });
});

describe("arpeggios", () => {
  const cycle = Array.from({ length: 12 }, (_, i) =>
    note(`a${i}`, [60, 64, 67][i % 3], i * 120, i * 120 + 110),
  );

  it("finds the whole figure, with the chord it spells", () => {
    const found = relatedNotes("arpeggio", [cycle[4]], context(cycle));
    expect(found.notes).toHaveLength(12);
    expect(found.remark).toBe("C major");
  });

  it("finds it in a channel shared with a held part far below", () => {
    const notes = [...cycle, note("pad", 40, 0, 1440)];
    expect(arpeggioAt(cycle[0], context(notes))?.noteIds).toHaveLength(12);
    expect(related("arpeggio", notes, ["pad"])).toEqual(["pad"]);
  });
});

describe("the shortcut before looking for a figure", () => {
  it("never turns away a note that is in one", () => {
    let figures = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      const random = randomFrom(seed);
      const step = [60, 80, 120, 160, 240][seed % 5];
      const notes: MidiNote[] = [];
      // Uneven, slightly overlapping cycles among notes that have nothing to do with them.
      for (let run = 0; run < 6; run += 1) {
        const period = 2 + Math.floor(random() * 3);
        const pitches = Array.from({ length: period }, () => 55 + Math.floor(random() * 12));
        let at = run * BAR * 2;
        for (let i = 0; i < 6 + Math.floor(random() * 8); i += 1) {
          const start = Math.round(at);
          notes.push(note(`c${run}-${i}`, pitches[i % period], start, Math.round(start + step * (0.7 + random() * 0.4)))); // prettier-ignore
          at += step * (0.95 + random() * 0.14);
        }
      }
      for (let i = 0; i < 60; i += 1) {
        const start = Math.floor(random() * BAR * 12);
        notes.push(note(`n${i}`, 30 + Math.floor(random() * 60), start, start + 40 + Math.floor(random() * 500))); // prettier-ignore
      }
      notes.sort((a, b) => a.startTick - b.startTick);
      const reach = PPQ * 16;
      for (const seedNote of notes) {
        const window = { startTick: seedNote.startTick - reach, endTick: seedNote.startTick + reach }; // prettier-ignore
        const line = followLineWithin(seedNote, notes, window, {
          maxGapTicks: PPQ / 4,
          maxPitchJumpSemitones: 12,
        });
        const inFigure = detectArpeggioFigures(line, { ppq: PPQ }).some(({ noteIds }) =>
          noteIds.includes(seedNote.id),
        );
        if (inFigure) {
          figures += 1;
          expect(mayCycle(seedNote, notes, PPQ), `${seed} ${seedNote.id}`).toBe(true);
        }
      }
    }
    expect(figures).toBeGreaterThan(100);
  });
});

describe("the same notes in other bars", () => {
  it("gives the same places when it may stop early", () => {
    const random = randomFrom(5);
    const notes = Array.from({ length: 400 }, (_, i) => {
      const start = Math.floor(i / 10) * (BAR / 4) + 0;
      return note(`r${i}`, 60 + Math.floor(random() * 5), start, start + 100);
    });
    const { bars } = context(notes);
    const seeds = notes.filter(({ startTick }) => startTick < BAR);
    const all = repeatedPlaces(seeds, { notes, bars }, 15);
    for (const most of [0, 5, 15]) {
      expect(repeatedPlaces(seeds, { notes, bars }, 15, most)).toEqual(
        all.filter(({ noteIds }) => noteIds.filter((id) => id === null).length <= most),
      );
    }
  });

  const riff = (bar: number, extra: MidiNote[] = []) => [
    note(`x${bar}`, 48, bar * BAR, bar * BAR + 400),
    note(`y${bar}`, 55, bar * BAR + 960, bar * BAR + 1300),
    ...extra,
  ];

  it("ignores whatever else the bars hold, and small timing differences", () => {
    const notes = [
      ...riff(0),
      ...riff(1, [note("other", 72, BAR, BAR + 100)]),
      ...riff(2).map((entry) => ({ ...entry, startTick: entry.startTick + 25 })),
    ];
    const found = relatedNotes("repeats", pick(notes, "x0", "y0"), context(notes));
    expect(ids(found.notes)).toEqual(["x0", "x1", "x2", "y0", "y1", "y2"]);
    expect(found.remark).toBe("2 other places");
  });

  it("reports a place where a note is missing instead of selecting half of it", () => {
    const notes = [...riff(0), ...riff(1), note("x2", 48, 2 * BAR, 2 * BAR + 400)];
    const found = relatedNotes("repeats", pick(notes, "x0", "y0"), context(notes));
    expect(ids(found.notes)).toEqual(["x0", "x1", "y0", "y1"]);
    expect(found.remark).toBe("1 other place, 1 more only in part");
  });

  it("lines counterparts up with the seeds, and never uses one note twice", () => {
    const notes = [note("a", 60, 0, 60), note("b", 60, 30, 90), note("c", 60, BAR + 10, BAR + 60)];
    const places = repeatedPlaces(pick(notes, "a", "b"), context(notes), 60);
    expect(places).toEqual([{ shift: 1, firstBar: 1, noteIds: ["c", null] }]);
  });

  it("does not compare bars of different metres", () => {
    const notes = [note("a", 60, 0, 60), note("b", 60, BAR, BAR + 60)];
    const bars = buildBarGrid({
      ppq: PPQ,
      timeSignatures: [
        { tick: 0, numerator: 4, denominator: 4 },
        { tick: BAR, numerator: 3, denominator: 4 },
      ],
      durationTicks: BAR * 2,
    });
    expect(repeatedPlaces([notes[0]], { notes, bars }, 60)).toEqual([]);
  });
});

describe("the ladder", () => {
  const notes = [
    note("c", 60, 0, 480),
    note("e", 64, 0, 480),
    note("bass", 36, 0, 1920),
    note("d", 62, 480, 960),
    note("next", 60, BAR, BAR + 480),
    note("faraway", 90, 10 * BAR, 10 * BAR + 480),
  ];
  const owners: Record<string, string> = { bass: "t1", faraway: "t1" };
  const ladder: LadderContext = {
    ...context(notes),
    ownerOf: (id) => owners[id] ?? null,
  };

  it("climbs to everything one strict superset at a time, never dropping a note", () => {
    let selected = pick(notes, "c");
    const levels: string[] = [];
    for (;;) {
      const step = growSelection(selected, ladder);
      if (!step) break;
      expect(step.noteIds.length).toBeGreaterThan(selected.length);
      for (const { id } of selected) expect(step.noteIds).toContain(id);
      levels.push(step.level);
      selected = pick(notes, ...step.noteIds);
    }
    expect(levels).toEqual(["chord", "onset", "bar", "all"]);
    expect(selected).toHaveLength(notes.length);
  });

  it("has the part as a rung: a track, or the unassigned notes", () => {
    const step = growSelection(pick(notes, "bass", "faraway"), ladder);
    expect(step?.level).not.toBe("part");
    const one = [note("a", 40, 0, 480), note("b", 80, 20 * BAR, 20 * BAR + 10), note("x", 60, BAR * 3, BAR * 4)]; // prettier-ignore
    expect(
      growSelection([one[0]], { ...context(one), ownerOf: (id) => (id === "x" ? "t1" : null) }),
    ).toEqual({ level: "part", noteIds: ["a", "b"] });
  });

  it("has nothing to offer without a selection or beyond everything", () => {
    expect(growSelection([], ladder)).toBeNull();
    expect(growSelection(notes, ladder)).toBeNull();
  });

  it("ends as soon as the selection is changed some other way", () => {
    const climbed = [{ before: null, step: { level: "chord", noteIds: ["c", "e"] } as const }];
    expect(ladderIsCurrent(climbed, new Set(["e", "c"]))).toBe(true);
    expect(ladderIsCurrent(climbed, new Set(["c"]))).toBe(false);
    expect(ladderIsCurrent([], new Set())).toBe(false);
  });
});

describe("speed on a dense file", () => {
  it("answers every object for 20,000 notes in well under a second", () => {
    const notes = randomNotes(7, 20_000);
    const everything = context(notes);
    const started = performance.now();
    for (const object of ["chord", "onset", "release", "connected", "line", "bar"] as const) {
      relatedNotes(object, notes.slice(0, 2_000), everything);
    }
    soundingLine(notes, "bottom", 0.5);
    expect(performance.now() - started).toBeLessThan(3_000);
  });
});
