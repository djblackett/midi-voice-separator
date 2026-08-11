import type { ArpeggioFigure } from "../../domain/midi/arpeggioFigures";
import type { MidiNote } from "../../domain/midi/midiProject";

/**
 * Voice threads: the polyline connecting each voice's notes in time order,
 * drawn over the roll as a spaghetti/parallel-coordinates plot.
 *
 * The point is to change what the eye is asked to do. Judging a separation
 * by note colour means discriminating one of twelve blues from its
 * neighbours, which people are bad at. Judging it by thread shape means
 * spotting a curve that zigzags among curves that don't, which people are
 * extremely good at. A correct separation reads as smooth, mostly-parallel
 * lines; a wrong one has a thread that leaps an octave and back.
 *
 * Pure geometry-free segment building, kept out of `drawPianoRoll.ts` for
 * the same unit-testability reason as `smartSelect.ts`.
 */

export interface VoiceThreadSegment {
  readonly voiceId: string;
  readonly fromNoteId: string;
  readonly toNoteId: string;
  /**
   * True when this segment spans a whole arpeggio figure rather than two
   * adjacent notes — drawn as one straight line in place of the figure's
   * internal sawtooth.
   */
  readonly collapsedFigure: boolean;
}

function byVoice(notes: readonly MidiNote[]): Map<string, MidiNote[]> {
  const grouped = new Map<string, MidiNote[]>();
  for (const note of notes) {
    const voiceNotes = grouped.get(note.voiceId) ?? [];
    voiceNotes.push(note);
    grouped.set(note.voiceId, voiceNotes);
  }
  return grouped;
}

/**
 * The anchor notes a voice's thread bends at.
 *
 * Normally every note is an anchor. The exception is a run of consecutive
 * notes belonging to one arpeggio figure: those collapse to just their
 * first and last, so the figure contributes a single straight segment
 * instead of a sawtooth.
 *
 * This is the whole reason arpeggio detection had to land before threads.
 * A fast arpeggio is a hard zigzag across a third or a fifth, repeated —
 * precisely the shape this view teaches you to distrust — so without the
 * collapse, threads would slander the most idiomatic figure in a chiptune
 * file every time it appeared.
 */
function threadAnchors(
  sorted: readonly MidiNote[],
  arpeggioByNoteId: ReadonlyMap<string, ArpeggioFigure>,
): Array<{ note: MidiNote; endsCollapsedFigure: boolean }> {
  const anchors: Array<{ note: MidiNote; endsCollapsedFigure: boolean }> = [];
  let index = 0;

  while (index < sorted.length) {
    const figure = arpeggioByNoteId.get(sorted[index].id);
    if (figure) {
      let last = index;
      while (last + 1 < sorted.length && arpeggioByNoteId.get(sorted[last + 1].id) === figure) {
        last += 1;
      }
      if (last > index) {
        anchors.push({ note: sorted[index], endsCollapsedFigure: false });
        anchors.push({ note: sorted[last], endsCollapsedFigure: true });
        index = last + 1;
        continue;
      }
    }
    anchors.push({ note: sorted[index], endsCollapsedFigure: false });
    index += 1;
  }

  return anchors;
}

/**
 * Every thread segment for `notes`, grouped by voice and ordered in time.
 *
 * `notes` should be the already-filtered set the roll is drawing (the
 * "only changed notes" view included), so the threads can never describe a
 * connection between notes the user cannot see.
 */
/**
 * Two beats at the common 480 PPQ. Callers should pass the project's own
 * resolution; this exists so the default can never be "span any silence".
 */
export const DEFAULT_THREAD_GAP_TICKS = 960;

/**
 * Threads for the soloed voice only, when one is soloed.
 *
 * The question this view answers is singular — *is this line coherent?* —
 * and at eight simultaneous threads the eye cannot isolate one curve to
 * ask it. Solo is already the app's "let me concentrate on this voice"
 * gesture, so it carries the meaning without inventing a second control:
 * soloing dims the other voices' notes and now removes their threads
 * entirely, leaving one contour to read against the rest of the texture.
 *
 * Faintly ghosting the others was the alternative and is worse: at the
 * opacity that stops them competing they are invisible anyway, so they
 * cost render time to communicate nothing.
 */
export function visibleThreadSegments(
  segments: readonly VoiceThreadSegment[],
  soloVoiceId: string | null,
): VoiceThreadSegment[] {
  if (!soloVoiceId) {
    return [...segments];
  }
  return segments.filter((segment) => segment.voiceId === soloVoiceId);
}

export function buildVoiceThreadSegments(
  notes: readonly MidiNote[],
  arpeggioByNoteId: ReadonlyMap<string, ArpeggioFigure> = new Map(),
  maxGapTicks: number = DEFAULT_THREAD_GAP_TICKS,
): VoiceThreadSegment[] {
  const segments: VoiceThreadSegment[] = [];

  for (const [voiceId, voiceNotes] of byVoice(notes)) {
    const sorted = [...voiceNotes].sort(
      (left, right) => left.startTick - right.startTick || left.pitch - right.pitch,
    );
    const anchors = threadAnchors(sorted, arpeggioByNoteId);
    for (let index = 1; index < anchors.length; index += 1) {
      const from = anchors[index - 1].note;
      const to = anchors[index].note;
      const collapsedFigure = anchors[index].endsCollapsedFigure;

      // A rest is not a leap. Without this the thread drew a single line
      // across several bars of silence, which looks exactly like a huge
      // melodic jump and is the one thing this view must not misreport —
      // on a dense file those false diagonals were most of what made it
      // unreadable.
      //
      // Exempt for a collapsed figure, whose two anchors are the first and
      // last notes of one arpeggio and so are far apart by construction:
      // the notes between them are contiguous, and breaking there would
      // delete every collapsed segment.
      if (!collapsedFigure && to.startTick - from.endTick > maxGapTicks) {
        continue;
      }

      segments.push({
        voiceId,
        fromNoteId: from.id,
        toNoteId: to.id,
        collapsedFigure,
      });
    }
  }

  return segments;
}
