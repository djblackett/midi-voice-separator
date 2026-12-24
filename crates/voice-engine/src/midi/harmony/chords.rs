use super::{evidence::Index, *};
use std::cmp::Reverse;

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq, PartialOrd, Ord)]
pub enum Quality {
    Major,
    Minor,
    Diminished,
    Augmented,
    Sus4,
    Sus2,
    Dominant7,
    Major7,
    Minor7,
    HalfDiminished7,
    Diminished7,
    Sixth,
    Fifth,
}
use Quality::*;
const DICTIONARY: [Quality; 13] = [
    Major,
    Minor,
    Diminished,
    Augmented,
    Sus4,
    Sus2,
    Dominant7,
    Major7,
    Minor7,
    HalfDiminished7,
    Diminished7,
    Sixth,
    Fifth,
];
impl Quality {
    pub(super) fn intervals(self) -> &'static [u8] {
        match self {
            Major => &[0, 4, 7],
            Minor => &[0, 3, 7],
            Diminished => &[0, 3, 6],
            Augmented => &[0, 4, 8],
            Sus4 => &[0, 5, 7],
            Sus2 => &[0, 2, 7],
            Dominant7 => &[0, 4, 7, 10],
            Major7 => &[0, 4, 7, 11],
            Minor7 => &[0, 3, 7, 10],
            HalfDiminished7 => &[0, 3, 6, 10],
            Diminished7 => &[0, 3, 6, 9],
            Sixth => &[0, 4, 7, 9],
            Fifth => &[0, 7],
        }
    }
}
#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq, PartialOrd, Ord)]
pub struct Chord {
    pub root: u8,
    pub quality: Quality,
}
impl Chord {
    pub(super) fn tones(self) -> impl Iterator<Item = u8> {
        self.quality
            .intervals()
            .iter()
            .map(move |p| (self.root % 12 + *p) % 12)
    }
    pub fn contains(self, pitch: u8) -> bool {
        self.tones().any(|p| p == pitch % 12)
    }
}

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
pub enum Bass {
    Inversion(u8),
    Pedal,
    Unknown,
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct Candidate {
    /// None means silence when occupancy is empty, otherwise unexplained texture.
    pub chord: Option<Chord>,
    pub support: u16,
    pub contrary: u16,
    pub missing: u16,
    pub bass: Bass,
    pub lowest_reading: Bass,
    pub fit: i64,
    pub bass_delta: i64,
    pub key_delta: i64,
}
impl Candidate {
    fn value(&self) -> i64 {
        self.fit + self.bass_delta + self.key_delta
    }
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Segment {
    pub start: u64,
    pub end: u64,
    pub observed: Observation,
    pub selected: Candidate,
    pub ambiguous: bool,
    pub alternatives: Vec<Candidate>,
    pub function: Option<Function>,
    pub delta: i64,
}

impl Segment {
    /// Inspect a class mask (e.g. a candidate's support or contrary field)
    /// against the original timeline revision. Return canonical event indices
    /// and sounding ticks, including doublings. Query on demand so a long
    /// sustain need not be copied into each of thousands of candidate spans.
    pub fn witnesses(&self, t: &Timeline, mask: u16) -> Vec<(usize, u64)> {
        witnesses_in(t, self.start, self.end, mask)
    }
}

/// The witnesses of a pitch-class mask over any half-open tick span of one
/// timeline: canonical event indices with their overlap in ticks. This is what
/// [`Segment::witnesses`] calls; a host that holds only a span and a mask (for
/// example one it received over a transport) can ask the same question.
pub fn witnesses_in(t: &Timeline, start: u64, end: u64, mask: u16) -> Vec<(usize, u64)> {
    let events = t.events();
    let after = events.partition_point(|e| e.start <= start);
    let stop = events.partition_point(|e| e.start < end);
    t.active(start)
        .into_iter()
        .chain(after..stop)
        .filter_map(|i| {
            let e = &events[i];
            if e.channel == 9 || e.start == e.end || mask & (1 << (e.pitch % 12)) == 0 {
                return None;
            }
            Some((i, e.end.min(end) - e.start.max(start)))
        })
        .collect()
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct ChordPath {
    pub score: i64,
    pub segments: Vec<Segment>,
}

const WIDTH: usize = 8;
const LENGTHS: usize = 8;
const NEUTRAL: i64 = 700;
struct Decoder<'a> {
    options: Options<'a>,
    centres: &'a [Centre],
    dictionary: Vec<(Chord, u16)>,
}

impl Decoder<'_> {
    fn rank(&self, a: u64, b: u64, o: &Observation, work: &mut Work) -> Vec<Candidate> {
        let mut mask = 0u16;
        let mut mass = [0i64; 12];
        for (i, &ticks) in o.sounding.iter().enumerate() {
            if ticks != 0 {
                mask |= 1 << i;
                // Cap both class occupancy and the contribution of repeated attacks.
                mass[i] = (1000 * u128::from(ticks) / u128::from(b - a)) as i64
                    + i64::from(o.accents[i].min(4)) * 18;
            }
        }
        let neutral = Candidate {
            chord: None,
            support: 0,
            contrary: mask,
            missing: 0,
            bass: Bass::Unknown,
            lowest_reading: Bass::Unknown,
            fit: NEUTRAL,
            bass_delta: 0,
            key_delta: 0,
        };
        if mask.count_ones() < 2 {
            return vec![neutral];
        }
        let key = tonal::supported(self.centres, a + (b - a) / 2)
            .filter(|_| self.options.condition_on_key);
        let low = (0..12).min_by_key(|&i| (Reverse(o.lowest[i]), i)).unwrap();
        let distinct = o.lowest.iter().filter(|&&v| v == o.lowest[low]).count() == 1;
        let pedal = self.options.interpret_bass && o.pedal.is_some();
        let total = mass.iter().sum::<i64>().max(1);
        let mut ranked = Vec::with_capacity(self.dictionary.len() + 1);
        work.templates += self.dictionary.len();
        for &(chord, tones) in &self.dictionary {
            let support = mask & tones;
            if support.count_ones() < 2 {
                continue;
            }
            let missing = tones & !mask;
            let contrary = mask & !tones;
            let mut covered = 0;
            let mut omission = 0;
            let mut inversion = Bass::Unknown;
            for (position, p) in chord.tones().enumerate() {
                covered += mass[p as usize];
                if missing & (1 << p) != 0 {
                    omission += if p == (chord.root + 7) % 12 {
                        155
                    } else if position == 0 {
                        320
                    } else {
                        265
                    };
                }
                if low == p as usize && distinct {
                    inversion = Bass::Inversion(position as u8);
                }
            }
            let complexity = match chord.quality {
                Major | Minor => 0,
                Diminished | Augmented => 12,
                Sus2 | Sus4 => 28,
                Fifth => 95,
                _ => 55,
            };
            let fit = 1000 - 1800 * (total - covered) / total - omission - complexity;
            let bass = if pedal { Bass::Pedal } else { inversion };
            // A bass change under a sustained vertical sonority can warrant
            // a new inversion span even with an unchanged chord. Do not
            // reward splitting monophonic arpeggios into individual attacks.
            let vertical = o.sounding.iter().sum::<u64>() >= 3 * (b - a);
            let bass_delta = if !self.options.interpret_bass {
                0
            } else if vertical && o.lowest[low] < b - a {
                -15
            } else if pedal && contrary & (1 << low) != 0 {
                // Rebate only the mass actually accounted for by a held bass.
                1800 * mass[low] / total - 35
            } else if !pedal && inversion == Bass::Inversion(0) {
                35
            } else {
                0
            };
            ranked.push(Candidate {
                chord: Some(chord),
                support,
                contrary,
                missing,
                bass,
                lowest_reading: inversion,
                fit,
                bass_delta,
                key_delta: key.map_or(0, |k| k.compatibility(chord)),
            });
        }
        ranked.sort_unstable_by_key(|c| (Reverse(c.value()), c.chord));
        work.pruned_templates += ranked.len().saturating_sub(WIDTH);
        ranked.truncate(WIDTH);
        ranked.push(neutral);
        ranked.sort_by_key(|c| Reverse(c.value()));
        ranked
    }
}

#[derive(Clone, Copy)]
struct Node {
    start: usize,
    previous: usize,
    chord: Option<Chord>,
    score: i64,
    delta: i64,
}

pub(super) fn decode(
    index: &Index,
    grid: &[u64],
    variable: bool,
    options: Options<'_>,
    centres: &[Centre],
    work: &mut Work,
) -> Vec<ChordPath> {
    let dictionary = (0..12)
        .flat_map(|root| {
            DICTIONARY.map(|quality| {
                let c = Chord { root, quality };
                (c, c.tones().fold(0, |m, p| m | 1 << p))
            })
        })
        .collect();
    let decoder = Decoder {
        options,
        centres,
        dictionary,
    };
    let q = u64::from(index.t.ppq());
    let mut rows = vec![vec![Node {
        start: 0,
        previous: 0,
        chord: None,
        score: 0,
        delta: 0,
    }]];
    for end in 1..grid.len() {
        let b = grid[end];
        let mut pool = vec![];
        let silent = index.t.state_at(grid[end - 1]).lowest.is_none();
        let first = end.saturating_sub(if variable { LENGTHS } else { 1 });
        if variable && first > 0 {
            work.truncated_starts += 1;
        }
        for start in (first..end).rev() {
            let a = grid[start];
            if variable && index.t.state_at(a).lowest.is_none() != silent {
                break;
            }
            let obs = index.observe(a, b);
            work.spans += 1;
            let duration = ((b - a).min(16 * q) * 256 / q).max(1) as i64;
            let accent = index.t.position(a).phase.0 == 0;
            let free = !variable
                || start == 0
                || silent
                || index.t.state_at(grid[start - 1]).lowest.is_none();
            for c in decoder.rank(a, b, &obs, work) {
                let emission = (c.value() - NEUTRAL) * duration;
                for (previous, p) in rows[start].iter().enumerate() {
                    work.transitions += 1;
                    let cost = if free {
                        0
                    } else if c.chord == p.chord {
                        4
                    } else if accent {
                        88
                    } else {
                        100
                    };
                    let delta = emission - 256 * cost;
                    pool.push(Node {
                        start,
                        previous,
                        chord: c.chord,
                        score: p.score + delta,
                        delta,
                    });
                }
            }
        }
        pool.sort_unstable_by_key(|p| (Reverse(p.score), p.start, p.chord, p.previous));
        // Allow competing prefix histories, but reserve breadth and a neutral state.
        let mut row: Vec<Node> = vec![];
        let neutral = *pool.iter().find(|p| p.chord.is_none()).unwrap();
        for p in pool {
            if row.iter().filter(|n| n.chord == p.chord).count() < 2 {
                row.push(p);
                if row.len() == WIDTH {
                    break;
                }
            }
        }
        if row.iter().all(|p| p.chord.is_some()) {
            row.push(neutral);
        }
        work.peak_states = work.peak_states.max(row.len());
        rows.push(row);
    }
    let mut paths = vec![];
    for (mut pos, tail) in rows.last().unwrap().iter().enumerate() {
        if paths.len() == 3 {
            break;
        }
        let mut end = grid.len() - 1;
        let mut segments = vec![];
        while end > 0 {
            let node = rows[end][pos];
            let (a, b) = (grid[node.start], grid[end]);
            let observed = index.observe(a, b);
            let mut candidates = decoder.rank(a, b, &observed, work);
            let selected = candidates.remove(
                candidates
                    .iter()
                    .position(|c| c.chord == node.chord)
                    .unwrap(),
            );
            let ambiguous = selected.chord.is_some()
                && candidates
                    .first()
                    .is_some_and(|c| selected.value() - c.value() <= 40);
            // Keep neutral even when it falls outside the three nearest rivals.
            let neutral = candidates.iter().find(|c| c.chord.is_none()).cloned();
            candidates.truncate(3);
            if let Some(c) = neutral.filter(|_| candidates.iter().all(|c| c.chord.is_some())) {
                candidates.push(c);
            }
            segments.push(Segment {
                start: a,
                end: b,
                observed,
                selected,
                ambiguous,
                alternatives: candidates,
                function: None,
                delta: node.delta,
            });
            pos = node.previous;
            end = node.start;
        }
        segments.reverse();
        for i in 0..segments.len() {
            let s = &segments[i];
            if let (Some(chord), Some(key)) = (
                s.selected.chord.filter(|_| !s.ambiguous),
                tonal::supported(centres, s.start),
            ) {
                let next = segments
                    .get(i + 1)
                    .filter(|n| !n.ambiguous && tonal::supported(centres, n.start) == Some(key))
                    .and_then(|n| n.selected.chord);
                segments[i].function = tonal::function(chord, next, key);
            }
        }
        paths.push(ChordPath {
            score: tail.score,
            segments,
        });
    }
    paths
}
