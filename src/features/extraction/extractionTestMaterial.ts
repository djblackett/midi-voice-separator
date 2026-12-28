import type {
  MidiNote,
  MidiProject,
  TempoChange,
  TimeSignature,
} from "../../domain/midi/midiProject";

/**
 * Original, deterministic test music for the part-extraction workspace, plus a
 * minimal Standard MIDI File writer and reader used only by tests.
 *
 * The reader is deliberately independent of the Rust engine: checking an export
 * with the code that wrote it could hide a shared mistake. Nothing here is
 * imported by the application.
 */
export interface MaterialNote {
  /** Ground-truth part, never written to the MIDI file. */
  readonly part: string;
  readonly sourceTrack: number;
  readonly channel: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly startTick: number;
  readonly endTick: number;
}

export interface Material {
  readonly fileName: string;
  readonly ppq: number;
  readonly notes: readonly MaterialNote[];
  readonly tempoChanges: readonly TempoChange[];
  readonly timeSignatures: readonly TimeSignature[];
}

const PPQ = 480;

/** mulberry32: small, seedable and identical on every platform. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roots and chord shapes of an eight-bar progression, semitones above C. */
const PROGRESSION: readonly { root: number; chord: readonly number[] }[] = [
  { root: 0, chord: [0, 4, 7, 11] },
  { root: 9, chord: [0, 3, 7, 10] },
  { root: 5, chord: [0, 4, 7, 11] },
  { root: 7, chord: [0, 4, 7, 10] },
  { root: 4, chord: [0, 3, 7, 10] },
  { root: 9, chord: [0, 4, 7, 10] },
  { root: 2, chord: [0, 3, 7, 10] },
  { root: 7, chord: [0, 5, 7, 10] },
];

/**
 * A dense passage shaped like an audio-to-MIDI transcription: bass, melody, a
 * crossing inner voice, chordal accompaniment and an arpeggio all in one track
 * and channel, with onset jitter and release bleed, a meter change, three
 * tempos and a four-bar melody rest. A sustained pad in a second source track
 * shares the same channel, so some of its notes enclose same-pitch notes.
 */
export function transcriptionMaterial(bars = 40, seed = 7): Material {
  const random = seededRandom(seed);
  const notes: MaterialNote[] = [];
  const jitter = () => Math.round((random() - 0.5) * 28);
  const bleed = () => Math.round(random() * 60);
  const lastEnd = new Map<string, number>();

  const add = (
    part: string,
    pitch: number,
    start: number,
    length: number,
    velocity: number,
    sourceTrack = 1,
  ) => {
    const key = `${sourceTrack}:${pitch}`;
    // One source track and channel cannot hold overlapping notes of one pitch,
    // so a repeated pitch is cut where the next begins, as a transcriber does.
    const startTick = Math.max(0, start + jitter(), lastEnd.get(key) ?? 0);
    const endTick = Math.max(startTick + 30, start + length + bleed());
    lastEnd.set(key, endTick);
    notes.push({
      part,
      sourceTrack,
      channel: 0,
      pitch,
      velocity: Math.max(1, Math.min(127, Math.round(velocity + (random() - 0.5) * 20))),
      startTick,
      endTick,
    });
  };

  const meterChangeBar = Math.floor(bars / 2);
  let barStart = 0;
  let meterChangeTick = 0;
  for (let bar = 0; bar < bars; bar += 1) {
    const beats = bar >= meterChangeBar ? 3 : 4;
    if (bar === meterChangeBar) {
      meterChangeTick = barStart;
    }
    const { root, chord } = PROGRESSION[bar % PROGRESSION.length];
    const events: (() => void)[] = [];

    for (let beat = 0; beat < beats; beat += 1) {
      const at = barStart + beat * PPQ;
      const bassPitch = 36 + root + (beat % 2 === 1 ? 7 : 0);
      events.push(() => add("Bass", bassPitch, at, PPQ - 60, 92));
      if (beat % 2 === 0) {
        chord.forEach((interval) =>
          events.push(() => add("Chords", 55 + ((root + interval) % 12), at, PPQ - 40, 64)),
        );
      }
      for (let step = 0; step < 4; step += 1) {
        const interval = chord[(step + beat) % chord.length];
        events.push(() =>
          add("Arpeggio", 67 + ((root + interval) % 12), at + (step * PPQ) / 4, PPQ / 4 - 10, 58),
        );
      }
      const melodyRests = bar % 16 >= 10 && bar % 16 < 14;
      if (!melodyRests) {
        const interval = chord[(bar + beat) % chord.length];
        events.push(() => add("Melody", 79 + ((root + interval) % 12), at, PPQ - 30, 104));
      }
      // Rises through the chord register and back, crossing the accompaniment.
      const contour = 60 + Math.round(9 * Math.sin((bar * 4 + beat) / 5));
      events.push(() => add("Inner voice", contour, at + PPQ / 2, PPQ / 2 - 20, 76));
    }
    if (bar % 2 === 0) {
      events.push(() => add("Pad", 55 + root, barStart, beats * PPQ * 2 - 80, 48, 2));
    }
    events.forEach((event) => event());
    barStart += beats * PPQ;
  }

  return {
    fileName: "extraction-transcription.mid",
    ppq: PPQ,
    notes,
    tempoChanges: [
      { tick: 0, microsecondsPerQuarter: 500_000 },
      { tick: 8 * 4 * PPQ, microsecondsPerQuarter: 560_000 },
      { tick: meterChangeTick + 2 * 3 * PPQ, microsecondsPerQuarter: 461_538 },
    ],
    timeSignatures: [
      { tick: 0, numerator: 4, denominator: 4 },
      { tick: meterChangeTick, numerator: 3, denominator: 4 },
    ],
  };
}

/**
 * A small, fully hand-specified scene for listening-filter tests, at a constant
 * 120 BPM in 4/4 (one tick is 1/960 s). Every note is placed by rule, so a test
 * can say exactly which notes any filter should leave sounding:
 *
 * - Bass: pitch 36 then 43, a half note each, every bar.
 * - Harmony: pitches 55, 59 and 62 held a whole bar plus 90 ticks, so each chord
 *   overlaps the next and the same pitch overlaps itself (on alternating tracks).
 * - Ornament: four sixteenths (79, 81, 83, 84) on beats 2 and 4.
 * - Problem: one pitch-61 note held across bar 3 beat 2 into bar 4, a semitone
 *   from the chord's 62 and 59.
 */
export function auditionMaterial(bars = 10): Material {
  const BAR = 4 * PPQ;
  const notes: MaterialNote[] = [];
  const add = (
    part: string,
    pitch: number,
    startTick: number,
    length: number,
    velocity: number,
    sourceTrack = 1,
  ) =>
    notes.push({
      part,
      sourceTrack,
      channel: 0,
      pitch,
      velocity,
      startTick,
      endTick: startTick + length,
    });
  for (let bar = 0; bar < bars; bar += 1) {
    const at = bar * BAR;
    add("Bass", 36, at, 2 * PPQ - 60, 96);
    add("Bass", 43, at + 2 * PPQ, 2 * PPQ - 60, 90);
    for (const pitch of [55, 59, 62]) {
      // Alternate source tracks, so a chord that rings into the next bar overlaps
      // its own pitch without making one track's note pairing ambiguous.
      add("Harmony", pitch, at, BAR + 90, 60, 2 + (bar % 2));
    }
    for (const beat of [1, 3]) {
      [79, 81, 83, 84].forEach((pitch, step) =>
        add("Ornament", pitch, at + beat * PPQ + step * (PPQ / 4), PPQ / 4 - 20, 100),
      );
    }
  }
  add("Problem", 61, 2 * BAR + PPQ, BAR - PPQ + 700, 70);
  return {
    fileName: "audition-scene.mid",
    ppq: PPQ,
    notes,
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
  };
}

/** Uniformly dense polyphony for timing the workspace, not for listening. */
export function stressMaterial(noteCount: number, seed = 11): Material {
  const random = seededRandom(seed);
  const notes: MaterialNote[] = [];
  const busyUntil = new Map<number, number>();
  for (let index = 0; index < noteCount; index += 1) {
    const startTick = Math.floor(index / 8) * 120 + Math.round(random() * 24);
    let pitch = 28 + Math.floor(random() * 72);
    while ((busyUntil.get(pitch) ?? 0) > startTick) {
      pitch = 28 + ((pitch - 27) % 72);
    }
    const endTick = startTick + 60 + Math.round(random() * 360);
    busyUntil.set(pitch, endTick);
    notes.push({
      part: `Layer ${index % 8}`,
      sourceTrack: 1,
      channel: 0,
      pitch,
      velocity: 40 + Math.floor(random() * 80),
      startTick,
      endTick,
    });
  }
  return {
    fileName: `stress-${noteCount}.mid`,
    ppq: PPQ,
    notes,
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
  };
}

/** The material as an imported project, for tests that do not need the engine. */
export function materialProject(material: Material): MidiProject {
  const notes: MidiNote[] = material.notes
    .map((note, index) => ({
      id: `t${note.sourceTrack}-c${note.channel}-p${note.pitch}-s${note.startTick}-e${note.endTick}-n${index}`,
      voiceId: "voice-1",
      sourceTrackIndex: note.sourceTrack,
      channel: note.channel,
      pitch: note.pitch,
      velocity: note.velocity,
      startTick: note.startTick,
      endTick: note.endTick,
      durationTicks: note.endTick - note.startTick,
      assignmentConfidence: 1,
      assignmentReason: "IMPORTED" as const,
    }))
    .sort((left, right) => left.startTick - right.startTick || left.pitch - right.pitch);
  return {
    fileName: material.fileName,
    format: "parallel",
    ppq: material.ppq,
    durationTicks: notes.reduce((end, note) => Math.max(end, note.endTick), 0),
    trackCount: 2,
    voices: [
      {
        id: "voice-1",
        label: "Voice 1",
        noteCount: notes.length,
        lowestPitch: 0,
        highestPitch: 127,
      },
    ],
    notes,
    tempoChanges: [...material.tempoChanges],
    timeSignatures: [...material.timeSignatures],
    warnings: [],
    separationSummary: { meanConfidence: 1, lowConfidenceNoteCount: 0, voiceCount: 1 },
    strategySuggestion: { strategy: "BALANCED", reason: "test material" },
  };
}

function variableLength(value: number): number[] {
  const bytes = [value & 0x7f];
  for (let rest = value >>> 7; rest > 0; rest >>>= 7) {
    bytes.unshift((rest & 0x7f) | 0x80);
  }
  return bytes;
}

function uint32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

interface RawEvent {
  readonly tick: number;
  /** Releases sort before anything else at the same tick. */
  readonly order: number;
  readonly bytes: readonly number[];
}

function trackChunk(events: readonly RawEvent[]): number[] {
  const body: number[] = [];
  let previousTick = 0;
  for (const event of [...events].sort(
    (left, right) => left.tick - right.tick || left.order - right.order,
  )) {
    body.push(...variableLength(event.tick - previousTick), ...event.bytes);
    previousTick = event.tick;
  }
  body.push(0, 0xff, 0x2f, 0);
  return [0x4d, 0x54, 0x72, 0x6b, ...uint32(body.length), ...body];
}

/** Encodes a format 1 file; `extraEvents` go to the first note track. */
/**
 * Eight bars of E Phrygian as a transcription might deliver them: bass, triads and a
 * lead. Four C notes of the lead, in two octaves, arrived a semitone sharp, and so did
 * one in the chords. The G#5 in the last bar is meant to be there.
 */
export function phrygianMaterial(): Material {
  const bar = PPQ * 4;
  const triads = [
    [52, 55, 59],
    [53, 57, 60],
    [52, 55, 59],
    [50, 53, 57],
    [57, 60, 64],
    [53, 57, 60],
    [50, 53, 57],
    [52, 55, 59],
  ];
  const lead = [
    [76, 79, 83, 79],
    [77, 73, 81, 77],
    [76, 71, 79, 76],
    [74, 73, 77, 74],
    [84, 81, 76, 85],
    [77, 81, 73, 77],
    [74, 77, 81, 74],
    [76, 80, 83, 76],
  ];
  const notes: MaterialNote[] = [];
  const add = (part: string, pitch: number, startTick: number, length: number) =>
    notes.push({
      part,
      sourceTrack: 1,
      channel: 0,
      pitch,
      velocity: 90,
      startTick,
      endTick: startTick + length,
    });
  triads.forEach((triad, index) => {
    const at = index * bar;
    add("Bass", triad[0] - 12, at, bar - 40);
    triad.forEach((pitch) => add("Chords", index === 1 && pitch === 60 ? 61 : pitch, at, bar - 40));
    lead[index].forEach((pitch, beat) => add("Lead", pitch, at + beat * PPQ, PPQ - 40));
  });
  return {
    fileName: "phrygian.mid",
    ppq: PPQ,
    notes,
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
  };
}

export function encodeMaterial(
  material: Material,
  extraEvents: readonly { readonly tick: number; readonly bytes: readonly number[] }[] = [],
): Uint8Array {
  const conductor: RawEvent[] = [
    ...material.tempoChanges.map((change) => ({
      tick: change.tick,
      order: 1,
      bytes: [0xff, 0x51, 3, ...uint32(change.microsecondsPerQuarter).slice(1)],
    })),
    ...material.timeSignatures.map((signature) => ({
      tick: signature.tick,
      order: 1,
      bytes: [0xff, 0x58, 4, signature.numerator, Math.log2(signature.denominator), 24, 8],
    })),
  ];
  const sourceTracks = [...new Set(material.notes.map((note) => note.sourceTrack))].sort(
    (left, right) => left - right,
  );
  const chunks = [trackChunk(conductor)];
  sourceTracks.forEach((sourceTrack, index) => {
    const events: RawEvent[] = material.notes
      .filter((note) => note.sourceTrack === sourceTrack)
      .flatMap((note) => [
        {
          tick: note.startTick,
          order: 2,
          bytes: [0x90 | note.channel, note.pitch, note.velocity],
        },
        { tick: note.endTick, order: 0, bytes: [0x80 | note.channel, note.pitch, 0] },
      ]);
    if (index === 0) {
      events.push(...extraEvents.map((event) => ({ ...event, order: 1 })));
    }
    chunks.push(trackChunk(events));
  });
  return new Uint8Array([
    ...[0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, chunks.length],
    ...[(material.ppq >>> 8) & 0xff, material.ppq & 0xff],
    ...chunks.flat(),
  ]);
}

export interface ParsedNote {
  readonly channel: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly startTick: number;
  readonly endTick: number;
}

export interface ParsedTrack {
  readonly name: string | null;
  readonly notes: readonly ParsedNote[];
  /** Channel messages other than notes, as `tick:byte,byte,...`. */
  readonly controllers: readonly string[];
}

export interface ParsedFile {
  readonly ppq: number;
  readonly tracks: readonly ParsedTrack[];
  readonly tempoChanges: readonly TempoChange[];
  readonly timeSignatures: readonly TimeSignature[];
}

/** Reads a Standard MIDI File, pairing releases first-in first-out. */
export function parseMidiFile(bytes: Uint8Array): ParsedFile {
  let offset = 0;
  const take = (count: number) => bytes.subarray(offset, (offset += count));
  const number = (count: number) => take(count).reduce((value, byte) => value * 256 + byte, 0);
  const variable = () => {
    let value = 0;
    for (;;) {
      const byte = bytes[offset++];
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) {
        return value;
      }
    }
  };

  offset = 8;
  number(2);
  const trackCount = number(2);
  const ppq = number(2);
  const tempoChanges: TempoChange[] = [];
  const timeSignatures: TimeSignature[] = [];
  const tracks: ParsedTrack[] = [];

  for (let index = 0; index < trackCount; index += 1) {
    offset += 4;
    const end = number(4) + offset;
    let tick = 0;
    let status = 0;
    let name: string | null = null;
    const notes: ParsedNote[] = [];
    const controllers: string[] = [];
    const sounding = new Map<number, { startTick: number; velocity: number }[]>();
    while (offset < end) {
      tick += variable();
      if (bytes[offset] >= 0x80) {
        status = bytes[offset++];
      }
      if (status === 0xff) {
        const type = number(1);
        const data = take(variable());
        if (type === 0x03) {
          name = new TextDecoder().decode(data);
        } else if (type === 0x51) {
          tempoChanges.push({
            tick,
            microsecondsPerQuarter: data.reduce((value, byte) => value * 256 + byte, 0),
          });
        } else if (type === 0x58) {
          timeSignatures.push({ tick, numerator: data[0], denominator: 2 ** data[1] });
        }
        continue;
      }
      if (status === 0xf0 || status === 0xf7) {
        take(variable());
        continue;
      }
      const kind = status & 0xf0;
      const channel = status & 0x0f;
      const data = take(kind === 0xc0 || kind === 0xd0 ? 1 : 2);
      if (kind !== 0x80 && kind !== 0x90) {
        controllers.push(`${tick}:${[status, ...data].join(",")}`);
        continue;
      }
      const key = channel * 128 + data[0];
      const queue = sounding.get(key) ?? [];
      sounding.set(key, queue);
      if (kind === 0x90 && data[1] > 0) {
        queue.push({ startTick: tick, velocity: data[1] });
      } else {
        const started = queue.shift();
        if (started) {
          notes.push({ channel, pitch: data[0], ...started, endTick: tick });
        }
      }
    }
    tracks.push({ name, notes, controllers });
  }
  return { ppq, tracks, tempoChanges, timeSignatures };
}

/** A sorted, comparable statement of exactly what a set of notes says. */
export function noteFacts(notes: readonly ParsedNote[]): string[] {
  return notes
    .map((note) =>
      [note.startTick, note.endTick, note.pitch, note.velocity, note.channel].join("/"),
    )
    .sort();
}

/**
 * Sixteen original bars of 4/4 in one track and channel, holding one clear example of
 * each thing the musical tools look for, with the faults of a transcription:
 *
 * - Bass: a whole note per bar under everything, doubled an octave up from bar 13.
 * - Motif: six notes in bars 1, 5, 9 and 13; a fourth higher in bars 3 and 7; with another
 *   rhythm in bar 11. Bar 9 lacks its third note, and bar 13 plays one note late.
 * - Ostinato: the same eight eighths in each of bars 5 to 12.
 * - Rolled: three notes starting one after another and ending together, bars 1 to 4.
 * - Arpeggio: sixteenths cycling through three pitches in bars 13 to 16.
 * - Noise: four very short notes nobody played.
 */
export function structureMaterial(): Material {
  const bar = PPQ * 4;
  const eighth = PPQ / 2;
  const notes: MaterialNote[] = [];
  const add = (part: string, pitch: number, startTick: number, length: number, velocity = 90) =>
    notes.push({
      part,
      sourceTrack: 1,
      channel: 0,
      pitch,
      velocity,
      startTick,
      endTick: startTick + length,
    });
  const motif = [72, 74, 76, 79, 76, 74];
  const evenly = [0, 1, 2, 3, 4, 6].map((step) => step * eighth);
  const dotted = [0, 1.5, 2, 3.5, 4, 6].map((step) => step * eighth);
  for (let index = 0; index < 16; index += 1) {
    const at = index * bar;
    const root = [36, 33, 41, 43][index % 4];
    add("Bass", root, at, bar - 20, 100);
    if (index >= 12) add("Bass", root + 12, at, bar - 20, 70);
    const shift = index === 2 || index === 6 ? 5 : 0;
    if (index % 4 === 0 || shift > 0 || index === 10) {
      motif.forEach((pitch, step) => {
        if (index === 8 && step === 2) return;
        const late = index === 12 && step === 3 ? 25 : 0;
        const start = (index === 10 ? dotted : evenly)[step];
        add("Motif", pitch + shift, at + start + late, (step < 4 ? eighth : PPQ) - 10 - late);
      });
    }
    if (index >= 4 && index < 12) {
      [55, 60, 55, 62, 55, 60, 55, 63].forEach((pitch, step) =>
        add("Ostinato", pitch, at + step * eighth, eighth - 10, 75),
      );
    }
    if (index < 4) {
      [52, 55, 59].forEach((pitch, step) =>
        add("Rolled", pitch, at + 3 * PPQ + step * 60, PPQ - 20 - step * 60, 65),
      );
    }
    if (index >= 12) {
      for (let step = 0; step < 16; step += 1) {
        add("Arpeggio", [60, 64, 67][step % 3], at + (step * PPQ) / 4, PPQ / 4 - 5, 60);
      }
    }
  }
  for (const [pitch, startTick] of [
    [90, 700],
    [31, 8500],
    [86, 15000],
    [58, 24100],
  ]) {
    add("Noise", pitch, startTick, 24, 25);
  }
  notes.sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
  return {
    fileName: "structures.mid",
    ppq: PPQ,
    notes,
    tempoChanges: [{ tick: 0, microsecondsPerQuarter: 500_000 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
  };
}
