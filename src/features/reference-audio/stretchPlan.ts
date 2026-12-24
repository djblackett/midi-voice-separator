import { audioAt, scoreAt, type ReferenceMap } from "../../domain/audio/referenceAlignment";

/** How long after an attack the plan takes to be back on the mapping, in pin widths. */
const RECOVERY = 5;
/** The part of the distance between two attacks that each may pin on its side. */
const PIN_SHARE = 0.35;

/**
 * Where each moment of stretched playback is taken from in the recording.
 *
 * Stretching a frame smears what is struck inside it. Around every attack the recording
 * therefore goes by at its own speed for a few hundredths of a second, with the attack
 * itself exactly where the mapping puts it, and the time gained or lost is made up before
 * the next one. In between the place is off by at most `pinSeconds` times the change of
 * speed; at the attacks, which are what one hears as timing, it is exact.
 *
 * The plan is a function of the score position alone. Every pass of a loop, and a start
 * from anywhere, gives the same result.
 */
export class StretchPlan {
  constructor(
    private readonly map: ReferenceMap,
    private readonly attacks: Float64Array,
    private readonly rate: number,
    private readonly pinSeconds: number,
  ) {}

  /** Recording seconds sounding at a place in the score. */
  at(scoreSeconds: number): number {
    const { map, attacks, rate } = this;
    const plain = audioAt(map, scoreSeconds);
    if (attacks.length === 0) return plain;
    // The nearest attacks at or before, and after.
    let [low, high] = [0, attacks.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (attacks[middle] <= plain) low = middle + 1;
      else high = middle;
    }
    const after = low;
    const before = low - 1;
    const played = scoreSeconds / rate;
    const playedAt = (index: number) => scoreAt(map, attacks[index]) / rate;
    const gapPlayed =
      before >= 0 && after < attacks.length ? playedAt(after) - playedAt(before) : Infinity;
    const gapAudio =
      before >= 0 && after < attacks.length ? attacks[after] - attacks[before] : Infinity;
    const pin = Math.min(this.pinSeconds, PIN_SHARE * Math.min(gapPlayed, gapAudio));
    const reach = Math.min(RECOVERY * pin, gapPlayed / 2);
    const deviation = (index: number, side: 1 | -1): number => {
      const distance = (played - playedAt(index)) * side;
      if (distance >= reach) return 0;
      const near = Math.min(distance, pin);
      const off =
        attacks[index] + side * near - audioAt(map, (playedAt(index) + side * near) * rate);
      return distance <= pin ? off : (off * (reach - distance)) / (reach - pin);
    };
    return (
      plain +
      (before >= 0 ? deviation(before, 1) : 0) +
      (after < attacks.length ? deviation(after, -1) : 0)
    );
  }
}
