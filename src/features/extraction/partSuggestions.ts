import { formatPitchName, type MidiNote, type MidiVoice } from "../../domain/midi/midiProject";
import type { DestinationTrack } from "../../domain/midi/partExtraction";
import {
  arpeggioAt,
  DEFAULT_OBJECT_SETTINGS,
  repeatedPlaces,
  toleranceTicks,
} from "./musicalObjects";
import type { MusicalGrid } from "./timeline";

/**
 * Hints about what the notes still to be extracted might be. Each names unassigned notes
 * only, says why, and moves nothing: a track holds what the musician put there.
 */
export type SuggestionSource = "repeats" | "continue" | "voice" | "arpeggio";

export const SUGGESTION_SOURCES: readonly {
  readonly id: SuggestionSource;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: "repeats",
    label: "Same as a track elsewhere",
    hint: "Bars where the unassigned notes repeat what one of your tracks plays in another bar",
  },
  {
    id: "continue",
    label: "Continuing a track",
    hint: "The automatic separation, run again with your tracks held fixed",
  },
  {
    id: "voice",
    label: "Automatic voices",
    hint: "What the separation made of the notes when the file was opened",
  },
  { id: "arpeggio", label: "Arpeggios", hint: "Even figures cycling through a few pitches" },
];

export interface Suggestion {
  readonly id: string;
  readonly source: SuggestionSource;
  readonly title: string;
  /** Why, and what speaks against it. */
  readonly reasons: readonly string[];
  readonly noteIds: readonly string[];
  /** The track it is about; `null` where only the musician can say. */
  readonly trackId: string | null;
}

/** Fewer notes than this are quicker to select than to judge. */
const MIN_NOTES = 4;
const MIN_REPEAT = 3;
/** The part of a bar that must return for the bar to count as the same. */
const REPEAT_SHARE = 0.75;

function pitchSpan(notes: readonly MidiNote[]): string {
  const low = Math.min(...notes.map(({ pitch }) => pitch));
  const high = Math.max(...notes.map(({ pitch }) => pitch));
  return low === high ? formatPitchName(low) : `${formatPitchName(low)}–${formatPitchName(high)}`;
}

/** Notes sounding against another of the same set: none in a single line. */
export function overlapCount(notes: readonly MidiNote[], slackTicks: number): number {
  let end = Number.NEGATIVE_INFINITY;
  let count = 0;
  for (const note of [...notes].sort((a, b) => a.startTick - b.startTick)) {
    if (note.startTick < end - slackTicks) count += 1;
    end = Math.max(end, note.endTick);
  }
  return count;
}

function lineReason(notes: readonly MidiNote[], slack: number): string {
  const overlaps = overlapCount(notes, slack);
  return overlaps === 0
    ? "one note at a time"
    : `${overlaps.toLocaleString()} of ${notes.length.toLocaleString()} notes start while another sounds`;
}

export interface SuggestionContext {
  readonly notes: readonly MidiNote[];
  readonly unassigned: readonly MidiNote[];
  readonly tracks: readonly DestinationTrack[];
  readonly notesOf: (trackId: string) => readonly MidiNote[];
  readonly voices: readonly MidiVoice[];
  readonly grid: MusicalGrid;
  readonly ppq: number;
}

export function voiceSuggestions({ unassigned, voices, ppq }: SuggestionContext): Suggestion[] {
  const byVoice = new Map<string, MidiNote[]>();
  for (const note of unassigned) {
    const list = byVoice.get(note.voiceId);
    if (list) list.push(note);
    else byVoice.set(note.voiceId, [note]);
  }
  return [...byVoice]
    .filter(([, notes]) => notes.length >= MIN_NOTES)
    .map(([voiceId, notes]) => ({
      id: `voice:${voiceId}`,
      source: "voice" as const,
      title: voices.find(({ id }) => id === voiceId)?.label ?? voiceId,
      reasons: [pitchSpan(notes), lineReason(notes, ppq / 8)],
      noteIds: notes.map(({ id }) => id),
      trackId: null,
    }))
    .sort((a, b) => b.noteIds.length - a.noteIds.length);
}

export function arpeggioSuggestions({ notes, unassigned, ppq }: SuggestionContext): Suggestion[] {
  const free = new Set(unassigned.map(({ id }) => id));
  const context = { notes, bars: [], ppq, settings: DEFAULT_OBJECT_SETTINGS };
  const done = new Set<string>();
  const byChord = new Map<string, { notes: string[]; figures: number }>();
  for (const note of unassigned) {
    if (done.has(note.id)) continue;
    const figure = arpeggioAt(note, context);
    if (!figure) continue;
    for (const id of figure.noteIds) done.add(id);
    // One already begun in a track belongs with that track, which "continuing" covers.
    if (!figure.noteIds.every((id) => free.has(id))) continue;
    const group = byChord.get(figure.label) ?? { notes: [], figures: 0 };
    group.notes.push(...figure.noteIds);
    group.figures += 1;
    byChord.set(figure.label, group);
  }
  return [...byChord].map(([label, { notes: noteIds, figures }]) => ({
    id: `arpeggio:${label}`,
    source: "arpeggio" as const,
    title: `Arpeggio ${label}`,
    reasons: [`${figures} figure${figures === 1 ? "" : "s"}`],
    noteIds: [...new Set(noteIds)],
    trackId: null,
  }));
}

/** "2, 4–6": bars counted from one. */
export function barList(bars: readonly number[]): string {
  const sorted = [...new Set(bars)].sort((a, b) => a - b);
  const runs: [number, number][] = [];
  for (const bar of sorted) {
    const last = runs[runs.length - 1];
    if (last && last[1] === bar - 1) last[1] = bar;
    else runs.push([bar, bar]);
  }
  return runs.map(([a, b]) => (a === b ? `${a + 1}` : `${a + 1}–${b + 1}`)).join(", ");
}

export function repeatSuggestions(context: SuggestionContext): Suggestion[] {
  const { notes, unassigned, tracks, notesOf, grid, ppq } = context;
  const free = new Set(unassigned.map(({ id }) => id));
  const tolerance = toleranceTicks(ppq, DEFAULT_OBJECT_SETTINGS);
  return tracks.flatMap((track) => {
    const owned = notesOf(track.id);
    const chosen = new Set<string>();
    const bars: number[] = [];
    let whole = 0;
    for (const bar of grid.bars) {
      const seeds = owned.filter(
        ({ startTick }) => startTick >= bar.startTick && startTick < bar.endTick,
      );
      if (seeds.length < MIN_REPEAT) continue;
      const most = seeds.length - Math.max(MIN_REPEAT, Math.ceil(seeds.length * REPEAT_SHARE));
      for (const place of repeatedPlaces(seeds, { notes, bars: grid.bars }, tolerance, most)) {
        const found = place.noteIds.filter((id) => id !== null);
        // Notes of another track are that track's; a bar already in this one needs nothing.
        if (!found.every((id) => free.has(id))) continue;
        for (const id of found) chosen.add(id);
        if (!bars.includes(place.firstBar)) {
          bars.push(place.firstBar);
          if (found.length === seeds.length) whole += 1;
        }
      }
    }
    if (chosen.size === 0) return [];
    return [
      {
        id: `repeats:${track.id}`,
        source: "repeats" as const,
        title: `${track.name} again in bar${bars.length === 1 ? "" : "s"} ${barList(bars)}`,
        reasons: [
          "same pitches at the same place in the bar",
          whole === bars.length
            ? "complete in every bar"
            : `${bars.length - whole} of ${bars.length} bars lack a note`,
        ],
        noteIds: notes.filter(({ id }) => chosen.has(id)).map(({ id }) => id),
        trackId: track.id,
      },
    ];
  });
}

/** Reads a separator run in which every owned note was held in a voice named after its track. */
export function continuationSuggestions(
  assigned: readonly MidiNote[],
  { unassigned, tracks, notesOf, ppq }: SuggestionContext,
): Suggestion[] {
  const voiceOf = new Map(assigned.map(({ id, voiceId }) => [id, voiceId]));
  return tracks.flatMap((track) => {
    const notes = unassigned.filter(({ id }) => voiceOf.get(id) === track.id);
    const owned = notesOf(track.id);
    if (notes.length === 0 || owned.length === 0) return [];
    const low = Math.min(...owned.map(({ pitch }) => pitch));
    const high = Math.max(...owned.map(({ pitch }) => pitch));
    const within = notes.filter(({ pitch }) => pitch >= low && pitch <= high).length;
    const before = overlapCount(owned, ppq / 8);
    const after = overlapCount([...owned, ...notes], ppq / 8);
    return [
      {
        id: `continue:${track.id}`,
        source: "continue" as const,
        title: `More of ${track.name}`,
        reasons: [
          `${within.toLocaleString()} of ${notes.length.toLocaleString()} within its range ${pitchSpan(owned)}`,
          after > before
            ? `would add ${(after - before).toLocaleString()} overlapping notes`
            : "adds no overlap",
        ],
        noteIds: notes.map(({ id }) => id),
        trackId: track.id,
      },
    ];
  });
}
