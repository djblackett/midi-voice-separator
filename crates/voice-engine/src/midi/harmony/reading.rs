//! Chord reading for the reconstruction workspace.
//!
//! A forward/backward pass over quarter-beat frames and a small chord vocabulary,
//! adapted from the prototype of the harmonic anomaly research. It lives beside the M4
//! decoder and shares its timeline, chord types and witnesses. What it adds is
//! graded support for rival chords and the use of a declared tonality as
//! *evidence*: a declaration makes some chords more expected, and never makes a
//! chord impossible. All constants are hand set; none was learned from a corpus.
//!
//! Support is a share between the chords of this vocabulary under this model. It
//! is not a probability that the reading is musically right.
use super::{Chord, Mode, Quality};
use crate::midi::timeline::Timeline;
use serde::Serialize;

/// A tonality the musician declared, from `start` until the next guide.
/// An empty mask means that nothing is declared from there on.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Guide {
    pub start: u64,
    /// Bit 0 is C.
    pub mask: u16,
    pub tonic: Option<u8>,
}

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Verdict {
    /// Nothing pitched is sounding.
    Silent,
    /// Fewer than two pitch classes: no chord can be told from the notes.
    Sparse,
    /// Several roots explain the notes about equally well.
    Unclear,
    Chord,
}

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ChordReading {
    pub chord: Chord,
    /// Share of support in percent, rounded down.
    pub support: u8,
    /// Chord tones that sound, chord tones that do not, sounding classes outside the chord.
    pub sounding: u16,
    pub missing: u16,
    pub other: u16,
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ReadingSpan {
    pub start: u64,
    pub end: u64,
    pub verdict: Verdict,
    /// Best first, distinct roots or qualities. Empty for silence and sparse spans.
    pub readings: Vec<ChordReading>,
    /// Share of support of all chords on the best reading's root, in percent.
    pub root_support: u8,
    /// Pitch class that is lowest for the longest part of the span.
    pub bass: Option<u8>,
}

/// The major or minor key the notes suggest. Declarations have no part in it, so that
/// it can be compared with them.
#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TonalSpan {
    pub start: u64,
    pub end: u64,
    pub tonic: u8,
    pub mode: Mode,
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Reading {
    pub frame_ticks: u64,
    pub spans: Vec<ReadingSpan>,
    pub tonality: Vec<TonalSpan>,
}

const VOCABULARY: [(Quality, f64); 12] = [
    (Quality::Major, 1.0),
    (Quality::Minor, 1.0),
    (Quality::Diminished, 0.35),
    (Quality::Augmented, 0.1),
    (Quality::Dominant7, 0.45),
    (Quality::Minor7, 0.35),
    (Quality::Major7, 0.25),
    (Quality::HalfDiminished7, 0.25),
    (Quality::Diminished7, 0.2),
    (Quality::Sus4, 0.048),
    (Quality::Sus2, 0.032),
    (Quality::Fifth, 0.048),
];
const NQ: usize = VOCABULARY.len();
const NC: usize = NQ * 12;
const ALL: u16 = 0xFFF;
const MAX_FRAMES: u64 = 32_768;
const MAX_EVENTS: usize = 50_000;

/// Frames are a quarter of a beat (a sixteenth note in 4/4).
const FRAMES_PER_BEAT: u64 = 4;
/// The evidence constants below are per half beat; one frame carries this part of them.
const FRAME_WEIGHT: f64 = 2.0 / FRAMES_PER_BEAT as f64;
/// Probability of keeping the chord from one half beat to the next.
const STAY: f64 = 0.65;
/// Extra tonal evidence for a declared collection.
const GUIDE: f64 = 1.0;
/// Below this share for the best root the reading is reported as unclear.
const CLEAR: f64 = 0.45;
/// How sounding time is shared between chord tones, other tones of the collection, and the rest.
const P_CHORD: f64 = 0.80;
const P_IN: f64 = 0.165;
const P_OUT: f64 = 0.035;
/// A chord with a tone outside the collection is less expected, never excluded.
const PRIOR_OUTSIDE: f64 = 0.06;
const PRIOR_ANCHOR: f64 = 3.0;
const EVIDENCE: f64 = 1.5;
const MASS_CAP: f64 = 1.5;
const BASS_WEIGHT: f64 = 0.4;
const BASS_SHARES: [f64; 4] = [0.62, 0.17, 0.10, 0.06];
const BASS_OTHER: f64 = 0.02;
const KEY_CHANGE: f64 = 14.0;

fn has(mask: u16, pc: usize) -> bool {
    mask >> (pc % 12) & 1 == 1
}
fn mask_of(tonic: u8, steps: &[u8]) -> u16 {
    steps.iter().fold(0, |m, s| m | 1 << ((tonic + s) % 12))
}
const MAJOR: [u8; 7] = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR: [u8; 7] = [0, 2, 3, 5, 7, 8, 10];
/// Minor-key harmony uses both forms of the sixth and seventh degrees.
const MINOR_HARMONY: [u8; 9] = [0, 2, 3, 5, 7, 8, 9, 10, 11];

fn chord(c: usize) -> Chord {
    Chord {
        root: (c / NQ) as u8,
        quality: VOCABULARY[c % NQ].0,
    }
}
fn chord_mask(c: usize) -> u16 {
    chord(c).tones().fold(0, |m, p| m | 1 << p)
}

/// The key of one of the first 24 tonal states.
fn key(state: usize) -> (u8, Mode) {
    let mode = if state < 12 { Mode::Major } else { Mode::Minor };
    ((state % 12) as u8, mode)
}

/// One tonal state: an inferred key, or a collection the musician declared.
struct Tonality {
    /// Log weight of each pitch class for the tonal layer.
    profile: [f64; 12],
    /// Log weight of each pitch class for each chord, and the chords' prior shares.
    emit: Vec<[f64; 12]>,
    prior: Vec<f64>,
}
impl Tonality {
    fn new(mask: u16, tonic: Option<u8>, mode: Option<Mode>) -> Self {
        // A declared major or natural minor means the familiar key, with its harmony.
        let mode = mode.or_else(|| {
            tonic.and_then(|t| {
                (mask == mask_of(t, &MAJOR))
                    .then_some(Mode::Major)
                    .or((mask == mask_of(t, &NATURAL_MINOR)).then_some(Mode::Minor))
            })
        });
        let harmony = match (mode, tonic) {
            (Some(Mode::Minor), Some(t)) => mask_of(t, &MINOR_HARMONY),
            _ => mask,
        };
        let mut profile: [f64; 12] =
            std::array::from_fn(|p| if has(mask, p) { 0.115 } else { 0.012 });
        if let Some(t) = tonic {
            let t = usize::from(t);
            if mode == Some(Mode::Minor) {
                profile[(t + 9) % 12] = 0.05;
                profile[(t + 11) % 12] = 0.05;
            }
            profile[t] = 0.2;
            if has(mask, t + 7) {
                profile[(t + 7) % 12] = 0.19;
            }
        }
        let total: f64 = profile.iter().sum();
        let mut emit = Vec::with_capacity(NC);
        let mut prior = Vec::with_capacity(NC);
        for c in 0..NC {
            let tones = chord_mask(c);
            let (inside, outside) = (harmony & !tones, ALL & !harmony & !tones);
            let (p_in, p_out) = match (inside, outside) {
                (0, _) => (0.0, P_IN + P_OUT),
                (_, 0) => (P_IN + P_OUT, 0.0),
                _ => (P_IN, P_OUT),
            };
            emit.push(std::array::from_fn(|p| {
                let share = |mass: f64, set: u16| (mass / f64::from(set.count_ones())).ln();
                if has(tones, p) {
                    share(P_CHORD, tones)
                } else if has(inside, p) {
                    share(p_in, inside)
                } else {
                    share(p_out, outside)
                }
            }));
            let anchored = mode.is_some()
                && tonic.is_some_and(|t| matches!((chord(c).root + 12 - t) % 12, 0 | 7));
            prior.push(
                VOCABULARY[c % NQ].1
                    * if tones & !harmony == 0 {
                        1.0
                    } else {
                        PRIOR_OUTSIDE
                    }
                    * if anchored { PRIOR_ANCHOR } else { 1.0 },
            );
        }
        let sum: f64 = prior.iter().sum();
        prior.iter_mut().for_each(|p| *p /= sum);
        Self {
            profile: profile.map(|v| (v / total).ln()),
            emit,
            prior,
        }
    }
}

#[derive(Clone, Copy, Default)]
struct Frame {
    /// Sounding time of each class in frames; doublings add up.
    mass: [f64; 12],
    /// Lowest class for the longest part of the frame, if anything sounds.
    low: Option<u8>,
}

fn frames(
    t: &Timeline,
    size: u64,
    count: usize,
    cancelled: &dyn Fn() -> bool,
) -> Option<Vec<Frame>> {
    let mut out = vec![Frame::default(); count];
    let pitched = t
        .events()
        .iter()
        .filter(|e| e.channel != 9 && e.start < e.end);
    for (i, e) in pitched.enumerate() {
        if i % 256 == 0 && cancelled() {
            return None;
        }
        for f in e.start / size..=(e.end - 1) / size {
            let ticks = e.end.min((f + 1) * size) - e.start.max(f * size);
            out[f as usize].mass[usize::from(e.pitch % 12)] += ticks as f64 / size as f64;
        }
    }
    let mut low = vec![[0u64; 12]; count];
    for (i, c) in t.changes().iter().enumerate() {
        let Some(p) = c.lowest else { continue };
        let end = t.changes().get(i + 1).map_or(c.tick, |n| n.tick);
        if end <= c.tick {
            continue;
        }
        for f in c.tick / size..=(end - 1) / size {
            if let Some(row) = low.get_mut(f as usize) {
                row[usize::from(p % 12)] += end.min((f + 1) * size) - c.tick.max(f * size);
            }
        }
    }
    for (frame, row) in out.iter_mut().zip(low) {
        frame.low = (0..12)
            .filter(|&p| row[p] > 0)
            .max_by_key(|&p| (row[p], std::cmp::Reverse(p)))
            .map(|p| p as u8);
    }
    Some(out)
}

fn best(row: &[f64]) -> usize {
    (1..row.len()).fold(0, |j, i| if row[i] > row[j] { i } else { j })
}

/// Index of the guide in force at each frame.
fn guide_at(guides: &[Guide], tick: u64) -> Option<usize> {
    guides
        .partition_point(|g| g.start <= tick)
        .checked_sub(1)
        .filter(|&i| guides[i].mask != 0)
}

/// The tonal state of every frame: the most coherent path over the 24 major and
/// minor keys and the declared collections, which only compete where declared.
fn tonal_path(
    frames: &[Frame],
    active: &[Option<usize>],
    states: &[Tonality],
    cancelled: &dyn Fn() -> bool,
) -> Option<Vec<usize>> {
    let n = states.len();
    let mut score = vec![0.0; n];
    let mut back = vec![0u8; n * frames.len()];
    for (t, frame) in frames.iter().enumerate() {
        if t % 256 == 0 && cancelled() {
            return None;
        }
        let declared = active[t];
        // Leaving or entering a declared region costs nothing: the musician put it there.
        let cost = if t > 0 && declared != active[t - 1] {
            0.0
        } else {
            KEY_CHANGE
        };
        let j = best(&score);
        let floor = score[j] - cost;
        for (k, value) in score.iter_mut().enumerate() {
            let moves = t > 0 && *value < floor;
            back[t * n + k] = if moves { j } else { k } as u8;
            if moves {
                *value = floor;
            }
        }
        for (k, state) in states.iter().enumerate() {
            if k >= 24 && declared != Some(k - 24) {
                score[k] = f64::NEG_INFINITY;
                continue;
            }
            score[k] += (0..12)
                .map(|p| frame.mass[p].min(MASS_CAP) * state.profile[p])
                .sum::<f64>()
                * FRAME_WEIGHT;
            if k >= 24 {
                score[k] += GUIDE * FRAME_WEIGHT;
            }
        }
    }
    let mut path = vec![0; frames.len()];
    let mut k = best(&score);
    for t in (0..frames.len()).rev() {
        path[t] = k;
        k = usize::from(back[t * n + k]);
    }
    Some(path)
}

/// Support of every chord in every frame, normalised per frame.
fn support(
    frames: &[Frame],
    path: &[usize],
    states: &[Tonality],
    cancelled: &dyn Fn() -> bool,
) -> Option<Vec<f64>> {
    let stay = STAY.powf(FRAME_WEIGHT);
    let bass: Vec<[f64; 12]> = (0..NC)
        .map(|c| {
            let mut row = [BASS_OTHER.ln(); 12];
            for (i, p) in chord(c).tones().enumerate() {
                row[usize::from(p)] = BASS_SHARES[i].ln();
            }
            row
        })
        .collect();
    let mut likelihood = vec![0.0; NC * frames.len()];
    for (t, frame) in frames.iter().enumerate() {
        if t % 256 == 0 && cancelled() {
            return None;
        }
        let row = &mut likelihood[t * NC..][..NC];
        let state = &states[path[t]];
        for (c, value) in row.iter_mut().enumerate() {
            for p in 0..12 {
                if frame.mass[p] > 0.0 {
                    *value +=
                        frame.mass[p].min(MASS_CAP) * EVIDENCE * FRAME_WEIGHT * state.emit[c][p];
                }
            }
            if let Some(low) = frame.low {
                *value += BASS_WEIGHT * FRAME_WEIGHT * bass[c][usize::from(low)];
            }
        }
        let top = row[best(row)];
        row.iter_mut().for_each(|v| *v = (*v - top).exp());
    }
    let mut out = vec![0.0; NC * frames.len()];
    let mut previous: Vec<f64> = vec![];
    for t in 0..frames.len() {
        if t % 256 == 0 && cancelled() {
            return None;
        }
        let prior = &states[path[t]].prior;
        let mut row: Vec<f64> = (0..NC)
            .map(|c| {
                let arrive = previous
                    .get(c)
                    .map_or(prior[c], |a| stay * a + (1.0 - stay) * prior[c]);
                arrive * likelihood[t * NC + c]
            })
            .collect();
        let sum: f64 = row.iter().sum();
        row.iter_mut().for_each(|v| *v /= sum);
        out[t * NC..][..NC].copy_from_slice(&row);
        previous = row;
    }
    let mut after = vec![1.0; NC];
    for t in (0..frames.len()).rev() {
        if t % 256 == 0 && cancelled() {
            return None;
        }
        let row = &mut out[t * NC..][..NC];
        row.iter_mut().zip(&after).for_each(|(v, b)| *v *= b);
        let sum: f64 = row.iter().sum();
        row.iter_mut().for_each(|v| *v /= sum);
        let prior = &states[path[t]].prior;
        let here = &likelihood[t * NC..][..NC];
        let jump = (1.0 - stay) * (0..NC).map(|c| prior[c] * here[c] * after[c]).sum::<f64>();
        for c in 0..NC {
            after[c] = stay * here[c] * after[c] + jump;
        }
        let top = after[best(&after)];
        after.iter_mut().for_each(|v| *v /= top);
    }
    Some(out)
}

/// Reads the chords of one timeline. `guides` must be in strictly increasing order.
pub fn read(
    t: &Timeline,
    guides: &[Guide],
    cancelled: &dyn Fn() -> bool,
) -> Result<Reading, &'static str> {
    if guides.windows(2).any(|w| w[0].start >= w[1].start)
        || guides.len() > 200
        || guides
            .iter()
            .any(|g| g.mask > ALL || g.tonic.is_some_and(|t| t > 11))
    {
        return Err("invalid declared tonality");
    }
    let size = (u64::from(t.ppq()) / FRAMES_PER_BEAT).max(1);
    let end = t
        .events()
        .iter()
        .filter(|e| e.channel != 9 && e.start < e.end)
        .map(|e| e.end)
        .max()
        .unwrap_or(0);
    if t.events().len() > MAX_EVENTS || end.div_ceil(size) > MAX_FRAMES {
        return Err("chord reading budget exceeded");
    }
    let count = end.div_ceil(size) as usize;
    let frames = frames(t, size, count, cancelled).ok_or("cancelled")?;
    let mut states: Vec<Tonality> = (0..24)
        .map(|k| {
            let (tonic, mode) = key(k);
            let steps = if k < 12 { MAJOR } else { NATURAL_MINOR };
            Tonality::new(mask_of(tonic, &steps), Some(tonic), Some(mode))
        })
        .collect();
    // Only the first of several equal declarations needs a state.
    let same = |g: &Guide| {
        guides
            .iter()
            .position(|h| (h.mask, h.tonic) == (g.mask, g.tonic))
            .unwrap()
    };
    for g in guides {
        states.push(Tonality::new(g.mask, g.tonic, None));
    }
    let active: Vec<Option<usize>> = (0..count as u64)
        .map(|f| guide_at(guides, f * size).map(|i| same(&guides[i])))
        .collect();
    let path = tonal_path(&frames, &active, &states, cancelled).ok_or("cancelled")?;
    // What the notes suggest by themselves: the 24 keys, with nothing declared.
    let unguided = if active.iter().all(Option::is_none) {
        path.clone()
    } else {
        tonal_path(&frames, &vec![None; count], &states[..24], cancelled).ok_or("cancelled")?
    };
    let support = support(&frames, &path, &states, cancelled).ok_or("cancelled")?;
    let mut spans: Vec<ReadingSpan> = vec![];
    let label = |f: usize| frames[f].low.map(|_| best(&support[f * NC..][..NC]));
    let mut f = 0;
    while f < count {
        let current = label(f);
        let mut g = f + 1;
        while g < count && label(g) == current {
            g += 1;
        }
        spans.push(describe(&frames[f..g], &support[f * NC..g * NC], current));
        let span = spans.last_mut().unwrap();
        span.start = f as u64 * size;
        span.end = (g as u64 * size).min(end);
        f = g;
    }
    for i in 1..spans.len() {
        let at = snapped(t, spans[i].start, size);
        if at > spans[i - 1].start && at < spans[i].end {
            spans[i].start = at;
            spans[i - 1].end = at;
        }
    }
    let mut tonality: Vec<TonalSpan> = vec![];
    for (f, &k) in unguided.iter().enumerate() {
        let end = ((f as u64 + 1) * size).min(end);
        let (tonic, mode) = key(k);
        match tonality
            .last_mut()
            .filter(|s| (s.tonic, s.mode) == (tonic, mode))
        {
            Some(last) => last.end = end,
            None => tonality.push(TonalSpan {
                start: f as u64 * size,
                end,
                tonic,
                mode,
            }),
        }
    }
    Ok(Reading {
        frame_ticks: size,
        spans,
        tonality,
    })
}

/// Chords change where notes start: move a frame boundary to the nearest attack
/// less than half a frame away, the earlier one on a tie.
fn snapped(t: &Timeline, tick: u64, size: u64) -> u64 {
    let (before, after) = (tick.saturating_sub((size - 1) / 2), tick + (size - 1) / 2);
    let first = t.onset_at_or_after(before);
    t.onsets()[first..]
        .iter()
        .take_while(|o| o.tick <= after)
        .filter(|o| o.events.clone().any(|i| t.events()[i].channel != 9))
        .map(|o| o.tick)
        .min_by_key(|&o| (o.abs_diff(tick), o))
        .unwrap_or(tick)
}

fn describe(frames: &[Frame], support: &[f64], label: Option<usize>) -> ReadingSpan {
    let mut span = ReadingSpan {
        start: 0,
        end: 0,
        verdict: Verdict::Silent,
        readings: vec![],
        root_support: 0,
        bass: None,
    };
    let Some(label) = label else { return span };
    let mut mass = [0.0; 12];
    let mut lows = [0usize; 12];
    let mut share = vec![0.0; NC];
    for (i, frame) in frames.iter().enumerate() {
        (0..12).for_each(|p| mass[p] += frame.mass[p]);
        if let Some(low) = frame.low {
            lows[usize::from(low)] += 1;
        }
        (0..NC).for_each(|c| share[c] += support[i * NC + c] / frames.len() as f64);
    }
    let sounding = (0..12)
        .filter(|&p| mass[p] > 0.0)
        .fold(0u16, |m, p| m | 1 << p);
    span.bass = (0..12).rev().max_by_key(|&p| lows[p]).map(|p| p as u8);
    if sounding.count_ones() < 2 {
        span.verdict = Verdict::Sparse;
        return span;
    }
    let percent = |v: f64| (v * 100.0 + 1e-9).clamp(0.0, 100.0) as u8;
    let root = label / NQ;
    let on_root: f64 = share[root * NQ..][..NQ].iter().sum();
    span.root_support = percent(on_root);
    span.verdict = if on_root < CLEAR {
        Verdict::Unclear
    } else {
        Verdict::Chord
    };
    // Chords of exactly the same notes (a diminished seventh has four names) stay
    // listed however small their share: only context, not the notes, separates them.
    let mut order: Vec<usize> = (0..NC)
        .filter(|&c| c != label && (share[c] >= 0.05 || chord_mask(c) == chord_mask(label)))
        .collect();
    order.sort_by(|&a, &b| share[b].total_cmp(&share[a]).then(a.cmp(&b)));
    order.truncate(3);
    span.readings = std::iter::once(label)
        .chain(order)
        .map(|c| {
            let tones = chord_mask(c);
            ChordReading {
                chord: chord(c),
                support: percent(share[c]),
                sounding: tones & sounding,
                missing: tones & !sounding,
                other: sounding & !tones,
            }
        })
        .collect();
    span
}
