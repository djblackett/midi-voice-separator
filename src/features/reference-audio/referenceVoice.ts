import {
  audioAt,
  isUnscaled,
  scoreAt,
  type ReferenceMap,
} from "../../domain/audio/referenceAlignment";
import { StretchPlan } from "./stretchPlan";
import type { StretchRenderer, StretchStream } from "./stretchRenderer";
import { FIRST_FRAME, FRAMES_AHEAD, stretchHop, TimeStretcher } from "./timeStretch";

/** Everything needed to sound a recording. A new object means a new recording or alignment. */
export interface ReferenceSource {
  readonly recording: AudioBuffer;
  /** Where something is struck, in recording seconds. */
  readonly attacks: Float64Array;
  readonly map: ReferenceMap;
}

/** The running transport as the recording needs to know it. */
export interface ReferenceClock {
  readonly rate: number;
  readonly loop: { readonly startSeconds: number; readonly endSeconds: number } | null;
  /** Nothing sounds before this audio-clock time: the notes begin then too. */
  readonly notBefore: number;
  /** The pass under way. */
  readonly pass: number;
  /** The audio-clock time at which a pass reaches a place in the score. */
  readonly timeOf: (pass: number, scoreSeconds: number) => number;
}

/**
 * How far ahead the first sample is scheduled. Unlike a note, a buffer that starts late
 * stays late, so its start must never already be in the past when the audio thread sees it.
 */
export const REFERENCE_LEAD_SECONDS = 0.025;
/** The same when the first piece has to be stretched before it can be played. */
export const STRETCHED_LEAD_SECONDS = 0.08;
/** Left for the work between reading the clock and scheduling. */
const LEAD_SLACK_SECONDS = 0.01;
/**
 * Two passes, and an old and a new alignment, cross over in this time. It lies before the
 * place where the new one takes over, so what is struck on a loop's first beat is whole.
 */
export const CROSSFADE_SECONDS = 0.003;
const SAME_TIME_SECONDS = 0.0005;
/** A rest of a pass shorter than this is not worth starting. */
const MIN_PIECE_SECONDS = 0.02;
const FIRST_PIECE_HOPS = 10;
const PIECE_HOPS = 24;
/** A stretched pass this far behind has lost its place (a suspended machine). */
const HOPELESS_SECONDS = 1;

/** One uninterrupted stretch of the recording: a pass of the loop, or what is left of one. */
interface Strand {
  readonly source: ReferenceSource;
  readonly rate: number;
  /** The audio-clock time at which this pass is, or would have been, at score second 0. */
  readonly origin: number;
  /** From here it sounds in full; the crossfade lies before. */
  readonly startTime: number;
  endTime: number;
  readonly gain: GainNode;
  readonly nodes: Set<AudioBufferSourceNode>;
  readonly stretch: Stretching | null;
  isOver: boolean;
  /** Once replaced: when its last fade begins. */
  fadesAt: number;
}

interface Stretching {
  readonly stream: StretchStream;
  readonly plan: StretchPlan;
  readonly hop: number;
  /** The audio-clock time of output sample 0. */
  readonly firstTime: number;
  renderedHops: number;
  isBusy: boolean;
}

/** A pass the recording should be heard in. */
interface WantedStrand {
  readonly origin: number;
  readonly startTime: number;
  readonly endTime: number;
}

/**
 * Sounds the recording along with a run of the playback engine, which owns the clock. The
 * engine says what is playing; `sync` compares that with the strands there are, leaves
 * alone what is right, and changes only the rest. Editing notes therefore never reaches
 * the recording.
 */
export class ReferenceVoice {
  private strands: Strand[] = [];
  /** Replaced, and sounding only until its successor takes over. */
  private readonly fading = new Set<Strand>();
  private lookaheadSeconds = 0;

  constructor(
    private readonly context: AudioContext,
    private readonly output: AudioNode,
    private readonly renderer: StretchRenderer,
  ) {}

  /** How much earlier than its first sample a run with this source has to be scheduled. */
  static leadFor(source: ReferenceSource | null, rate: number): number {
    if (!source) return 0;
    return needsStretch(source, rate) ? STRETCHED_LEAD_SECONDS : REFERENCE_LEAD_SECONDS;
  }

  /** Whether another `sync` is needed to go on sounding; one plain pass needs none. */
  static needsTopUp(
    source: ReferenceSource,
    clock: Pick<ReferenceClock, "loop" | "rate">,
  ): boolean {
    return clock.loop !== null || needsStretch(source, clock.rate);
  }

  sync(source: ReferenceSource | null, clock: ReferenceClock, lookaheadSeconds: number): void {
    this.lookaheadSeconds = lookaheadSeconds;
    const { context } = this;
    const now = context.currentTime;
    this.strands = this.strands.filter((strand) => {
      if (strand.endTime <= now) this.end(strand);
      return !strand.isOver;
    });
    const wanted =
      source === null || (needsStretch(source, clock.rate) && this.renderer.failed)
        ? []
        : wantedStrands(
            source,
            clock,
            now,
            now + lookaheadSeconds,
            ReferenceVoice.needsTopUp(source, clock),
          );
    const lead = ReferenceVoice.leadFor(source, clock.rate) - LEAD_SLACK_SECONDS;
    const earliest = now + lead;
    const kept: Strand[] = [];
    const missing: WantedStrand[] = [];
    for (const want of wanted) {
      const strand = this.strands.find(
        (candidate) =>
          !kept.includes(candidate) &&
          candidate.source === source &&
          candidate.rate === clock.rate &&
          Math.abs(candidate.origin - want.origin) < SAME_TIME_SECONDS &&
          (candidate.startTime <= earliest
            ? want.startTime <= earliest + SAME_TIME_SECONDS
            : Math.abs(candidate.startTime - want.startTime) < SAME_TIME_SECONDS),
      );
      if (!strand) {
        missing.push(want);
        continue;
      }
      kept.push(strand);
      if (Math.abs(strand.endTime - want.endTime) >= SAME_TIME_SECONDS) {
        strand.endTime = want.endTime;
        this.shape(strand);
      }
    }
    // What is replaced goes on until its successor is there.
    const isReplaced = missing.some(({ startTime }) => startTime <= earliest);
    const handOver = isReplaced ? earliest - CROSSFADE_SECONDS : now;
    for (const strand of this.strands) {
      if (!kept.includes(strand)) this.cut(strand, handOver, CROSSFADE_SECONDS);
    }
    if (isReplaced) {
      // A successor that had not begun was itself replaced, so what it was to follow has
      // to last until the next one. Otherwise quick changes would add up to silence.
      for (const strand of [...this.fading]) {
        if (strand.fadesAt > now) this.cut(strand, handOver, CROSSFADE_SECONDS);
      }
    }
    this.strands = kept;
    if (source) {
      for (const want of missing) this.start(source, clock.rate, want, lead);
    }
    for (const strand of this.strands) this.pump(strand);
  }

  /** Fades out what sounds and cancels the rest. */
  stop(fadeSeconds: number): void {
    const now = this.context.currentTime;
    for (const strand of [...this.strands, ...this.fading]) this.cut(strand, now, fadeSeconds);
    this.strands = [];
  }

  private start(source: ReferenceSource, rate: number, want: WantedStrand, lead: number): void {
    const { context } = this;
    // The clock may have moved on while notes were being scheduled, so it is read again,
    // and once more afterwards: a start that came too late is done over.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const startTime = Math.max(want.startTime, context.currentTime + lead);
      if (want.endTime - startTime < MIN_PIECE_SECONDS) return;
      const strand = this.create(source, rate, want, startTime);
      if (strand.stretch || context.currentTime <= startTime - CROSSFADE_SECONDS) {
        this.strands.push(strand);
        return;
      }
      this.end(strand);
    }
  }

  private create(
    source: ReferenceSource,
    rate: number,
    { origin, endTime }: WantedStrand,
    startTime: number,
  ): Strand {
    const { context } = this;
    const { recording, map, attacks } = source;
    const gain = context.createGain();
    gain.connect(this.output);
    const nodes = new Set<AudioBufferSourceNode>();
    const fadeStart = startTime - CROSSFADE_SECONDS;
    let stretch: Stretching | null = null;
    if (needsStretch(source, rate)) {
      const hop = stretchHop(recording.sampleRate);
      stretch = {
        stream: this.renderer.open(recording.sampleRate),
        plan: new StretchPlan(map, attacks, rate, (1.5 * hop) / recording.sampleRate),
        hop,
        // Whole samples, so that one piece follows the other without interpolation.
        firstTime: Math.floor(fadeStart * recording.sampleRate) / recording.sampleRate,
        renderedHops: 0,
        isBusy: false,
      };
    }
    const strand: Strand = {
      source,
      rate,
      origin,
      startTime,
      endTime,
      gain,
      nodes,
      stretch,
      isOver: false,
      fadesAt: Infinity,
    };
    if (!stretch) {
      const node = context.createBufferSource();
      node.buffer = recording;
      node.connect(gain);
      const offset = audioAt(map, fadeStart - origin);
      node.start(fadeStart - Math.min(0, offset), Math.max(0, offset));
      this.track(strand, node);
    }
    this.shape(strand);
    return strand;
  }

  private track(strand: Strand, node: AudioBufferSourceNode): void {
    strand.nodes.add(node);
    node.addEventListener("ended", () => {
      node.disconnect();
      strand.nodes.delete(node);
      if (strand.isOver && strand.nodes.size === 0) this.letGo(strand);
    });
  }

  /** Writes the strand's whole envelope: in before its start, out before its end. */
  private shape(strand: Strand): void {
    const now = this.context.currentTime;
    const { gain } = strand.gain;
    const { startTime, endTime } = strand;
    const fadeStart = startTime - CROSSFADE_SECONDS;
    const current = gain.value;
    gain.cancelScheduledValues(now);
    if (fadeStart > now) {
      gain.setValueAtTime(0, fadeStart);
      gain.linearRampToValueAtTime(1, startTime);
    } else {
      gain.setValueAtTime(current, now);
      gain.linearRampToValueAtTime(1, Math.max(startTime, now + CROSSFADE_SECONDS));
    }
    gain.setValueAtTime(
      1,
      Math.max(startTime, now + CROSSFADE_SECONDS, endTime - CROSSFADE_SECONDS),
    );
    gain.linearRampToValueAtTime(0, Math.max(endTime, now + 2 * CROSSFADE_SECONDS));
    this.stopNodes(strand, endTime);
  }

  private stopNodes(strand: Strand, time: number): void {
    for (const node of strand.nodes) {
      try {
        node.stop(Math.max(time, this.context.currentTime));
      } catch {
        // Already over.
      }
    }
  }

  /** Ends a strand at `time`: silently if it has not begun, otherwise with a fade. */
  private cut(strand: Strand, time: number, fadeSeconds: number): void {
    const now = this.context.currentTime;
    if (strand.startTime - CROSSFADE_SECONDS > now) {
      this.end(strand);
      return;
    }
    const { gain } = strand.gain;
    const from = Math.max(now, Math.min(time, strand.endTime));
    const current = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current, now);
    gain.setValueAtTime(current, from);
    gain.linearRampToValueAtTime(0, from + fadeSeconds);
    if (!strand.isOver) strand.stretch?.stream.close();
    strand.isOver = true;
    strand.fadesAt = from;
    this.stopNodes(strand, from + fadeSeconds);
    if (strand.nodes.size === 0) this.letGo(strand);
    else this.fading.add(strand);
  }

  /** Lets go of a strand that makes no sound (any more). */
  private end(strand: Strand): void {
    if (!strand.isOver) strand.stretch?.stream.close();
    strand.isOver = true;
    for (const node of strand.nodes) {
      try {
        node.stop();
      } catch {
        // Never started, or already over.
      }
      node.disconnect();
    }
    strand.nodes.clear();
    this.letGo(strand);
  }

  private letGo(strand: Strand): void {
    strand.gain.disconnect();
    this.fading.delete(strand);
  }

  /** Has the next piece of a stretched strand rendered, until the lookahead is filled. */
  private pump(strand: Strand): void {
    const { stretch, source } = strand;
    if (!stretch || strand.isOver || stretch.isBusy) return;
    const { recording } = source;
    const { sampleRate } = recording;
    const { hop, plan, renderedHops } = stretch;
    const pieceTime = stretch.firstTime + (renderedHops * hop) / sampleRate;
    const now = this.context.currentTime;
    if (pieceTime >= Math.min(strand.endTime, now + this.lookaheadSeconds)) return;
    if (pieceTime < now - HOPELESS_SECONDS) {
      // `sync` starts another one where the music is by then.
      this.end(strand);
      return;
    }
    const hops = renderedHops === 0 ? FIRST_PIECE_HOPS : PIECE_HOPS;
    const from = renderedHops === 0 ? FIRST_FRAME : renderedHops + FRAMES_AHEAD;
    const to = renderedHops + hops + FRAMES_AHEAD;
    const positions = Float64Array.from({ length: to - from }, (_, index) => {
      const time = stretch.firstTime + ((from + index) * hop) / sampleRate;
      return Math.round(plan.at((time - strand.origin) * strand.rate) * sampleRate);
    });
    const { first, end } = TimeStretcher.reach(positions, hop);
    const channels = Array.from(
      { length: Math.min(2, recording.numberOfChannels) },
      (_, channel) => {
        const samples = new Float32Array(end - first);
        const start = Math.max(0, first);
        if (start < recording.length && end > start) {
          // What lies before or after the recording stays silent.
          const part = new Float32Array(Math.min(end, recording.length) - start);
          recording.copyFromChannel(part, channel, start);
          samples.set(part, start - first);
        }
        return samples;
      },
    );
    stretch.isBusy = true;
    void stretch.stream.render(positions, { first, channels }).then((rendered) => {
      stretch.isBusy = false;
      if (strand.isOver) return;
      stretch.renderedHops += hops;
      this.playPiece(strand, rendered, pieceTime);
      this.pump(strand);
    });
  }

  private playPiece(strand: Strand, channels: readonly Float32Array[], pieceTime: number): void {
    const { context } = this;
    const { sampleRate } = strand.source.recording;
    const { length } = channels[0];
    const buffer = context.createBuffer(channels.length, length, sampleRate);
    channels.forEach((data, channel) =>
      buffer.copyToChannel(data as Float32Array<ArrayBuffer>, channel),
    );
    // A piece that comes too late is joined where the music is by now.
    const soonest = context.currentTime + LEAD_SLACK_SECONDS;
    const skipped = Math.max(0, Math.ceil((soonest - pieceTime) * sampleRate));
    if (skipped >= length) return;
    const time = pieceTime + skipped / sampleRate;
    if (skipped > 0 && time < strand.endTime - 2 * CROSSFADE_SECONDS) {
      const { gain } = strand.gain;
      const entered = time + CROSSFADE_SECONDS;
      gain.cancelScheduledValues(context.currentTime);
      gain.setValueAtTime(0, time);
      gain.linearRampToValueAtTime(1, entered);
      gain.setValueAtTime(1, Math.max(entered, strand.endTime - CROSSFADE_SECONDS));
      gain.linearRampToValueAtTime(0, strand.endTime);
    }
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(strand.gain);
    node.start(time, skipped / sampleRate);
    node.stop(Math.max(time, strand.endTime));
    this.track(strand, node);
  }
}

export function needsStretch(source: ReferenceSource, rate: number): boolean {
  return rate !== 1 || !isUnscaled(source.map);
}

/** The passes that sound between now and `horizon`, cut to what the recording covers. */
function wantedStrands(
  { map, recording }: ReferenceSource,
  { loop, notBefore, pass: firstPass, timeOf }: ReferenceClock,
  now: number,
  horizon: number,
  isToppedUp: boolean,
): WantedStrand[] {
  const from = Math.max(loop?.startSeconds ?? -Infinity, scoreAt(map, 0));
  const to = Math.min(loop?.endSeconds ?? Infinity, scoreAt(map, recording.duration));
  if (to <= from) return [];
  const wanted: WantedStrand[] = [];
  for (let pass = firstPass; ; pass += 1) {
    const startTime = Math.max(notBefore, timeOf(pass, from));
    // A single plain pass is scheduled at once, however far ahead: nothing would come back
    // for it (`needsTopUp`).
    if (startTime >= horizon && isToppedUp) break;
    const endTime = timeOf(pass, to);
    // However little is left of it: a pass that sounds goes on to its very end. Only
    // starting one for so short a rest is not worth it, which `start` decides.
    if (endTime > now) {
      wanted.push({ origin: timeOf(pass, 0), startTime, endTime });
    }
    if (loop === null) break;
  }
  return wanted;
}
