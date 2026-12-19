use super::{evidence::Index, *};
use std::cmp::Reverse;

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
pub enum Mode {
    Major,
    Minor,
}
#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
pub struct Key(pub u8, pub Mode);

impl Key {
    fn weight(self, pc: u8) -> i64 {
        match ((pc + 12 - self.0) % 12, self.1) {
            (0, _) => 3,
            (7, _) => 2,
            (4, Mode::Major) | (3, Mode::Minor) => 1,
            (2 | 5 | 11, _) | (9, Mode::Major) | (8 | 10, Mode::Minor) => 0,
            _ => -6,
        }
    }
    pub(super) fn compatibility(self, chord: Chord) -> i64 {
        let outside = chord.tones().filter(|&p| self.weight(p) < 0).count();
        if outside == 0 {
            12 + i64::from(self.0 == chord.root) * 6
        } else {
            -12
        }
    }
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct KeyFit {
    pub key: Option<Key>,
    pub score: i64,
    pub outside: u16,
    pub tonic_ticks: u64,
    pub bass_ticks: u64,
}
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Centre {
    pub start: u64,
    pub end: u64,
    pub selected: KeyFit,
    pub ambiguous: bool,
    /// Best local profiles, neutral, parallel and relative comparisons.
    pub alternatives: Vec<KeyFit>,
}
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Modulation {
    pub from: Key,
    pub to: Key,
    pub tick: u64,
    pub interval: [u64; 2],
    pub gain: i64,
}

const NULL: usize = 24;
const STATES: usize = 25;
type Fits = [KeyFit; STATES];

fn profiles(o: &Observation) -> Fits {
    let total = o.sounding.iter().sum::<u64>() as i128;
    let sparse = o.sounding.iter().filter(|&&v| v > 0).count() < 5;
    std::array::from_fn(|i| {
        if i == NULL {
            return KeyFit {
                key: None,
                score: 85,
                outside: 0,
                tonic_ticks: 0,
                bass_ticks: 0,
            };
        }
        let root = i % 12;
        let k = Key(root as u8, if i < 12 { Mode::Major } else { Mode::Minor });
        let mut mass = 3 * i128::from(o.lowest[root]);
        let mut outside = 0;
        for (pc, &ticks) in o.sounding.iter().enumerate() {
            let weight = k.weight(pc as u8);
            if weight < 0 && ticks > 0 {
                outside |= 1 << pc;
            }
            mass += i128::from(ticks) * i128::from(weight);
        }
        let score = if sparse || o.sounding[root] == 0 {
            -100
        } else {
            (100 * mass / total) as i64
        };
        KeyFit {
            key: Some(k),
            score,
            outside,
            tonic_ticks: o.sounding[root],
            bass_ticks: o.lowest[root],
        }
    })
}

fn ranked(fits: &Fits, selected: Option<usize>) -> Vec<KeyFit> {
    let mut order = std::array::from_fn::<_, STATES, _>(|i| i);
    order.sort_unstable_by_key(|&i| (Reverse(fits[i].score), i != NULL, i));
    let i = selected.unwrap_or(order[0]);
    let mut result = vec![];
    for (rank, j) in order.into_iter().enumerate() {
        let related = i != NULL
            && (j == (i + 12) % 24
                || j == if i < 12 {
                    12 + (i + 9) % 12
                } else {
                    (i + 3) % 12
                });
        if Some(j) != selected && (rank < 4 || j == NULL || related) {
            result.push(fits[j].clone());
        }
    }
    result
}

pub(super) fn decode(
    index: &Index,
    ticks: &[u64],
    work: &mut Work,
) -> (Vec<KeyFit>, Vec<Centre>, Vec<Modulation>) {
    let end = *ticks.last().unwrap();
    let q = u64::from(index.t.ppq());
    let global = ranked(&profiles(&index.observe(0, end)), None);
    let mut scores = [0i64; STATES];
    let mut back = vec![];
    for w in ticks.windows(2) {
        let (a, b) = (w[0], w[1]);
        let window =
            |radius| profiles(&index.observe(a.saturating_sub(radius), (b + radius).min(end)));
        let near = window(2 * q);
        let far = window(8 * q);
        let silent = index.t.state_at(a).lowest.is_none();
        let duration = ((b - a).min(8 * q) * 256 / q).max(1) as i64;
        let mut row = [0; STATES];
        scores = std::array::from_fn(|i| {
            let mut best = i64::MIN;
            for (j, &previous) in scores.iter().enumerate() {
                work.key_transitions += 1;
                let cost = if i == j {
                    0
                } else if i == NULL || j == NULL {
                    80
                } else if matches!((i + 24 - j) % 12, 5 | 7) {
                    115
                } else {
                    140
                };
                let value = previous - cost * 256;
                if value > best {
                    best = value;
                    row[i] = j as u8;
                }
            }
            if silent && i != NULL {
                return i64::MIN / 2;
            }
            // A remote neighbouring key can dominate a wide window.
            // Limit how much it can erase strong local evidence.
            let emission = near[i].score + ((far[i].score - near[i].score) / 3).clamp(-30, 30);
            best + duration * emission
        });
        back.push(row);
    }
    let mut state = (0..STATES)
        .min_by_key(|&i| (Reverse(scores[i]), i != NULL, i))
        .unwrap();
    let mut states = vec![];
    for row in back.iter().rev() {
        states.push(state);
        state = row[state] as usize;
    }
    states.reverse();
    let mut centres = vec![];
    let mut start = 0;
    while start < states.len() {
        let i = states[start];
        let mut stop = start + 1;
        while stop < states.len() && states[stop] == i {
            stop += 1;
        }
        let (a, b) = (ticks[start], ticks[stop]);
        let fits = profiles(&index.observe(a, b));
        let alternatives = ranked(&fits, Some(i));
        let ambiguous = i != NULL && fits[i].score - alternatives[0].score < 15;
        centres.push(Centre {
            start: a,
            end: b,
            selected: fits[i].clone(),
            ambiguous,
            alternatives,
        });
        start = stop;
    }
    let mut changes = vec![];
    for pair in centres.windows(2) {
        let (a, b) = (&pair[0], &pair[1]);
        let (Some(from), Some(to)) = (a.selected.key, b.selected.key) else {
            continue;
        };
        if a.ambiguous || b.ambiguous || a.end - a.start < 4 * q || b.end - b.start < 4 * q {
            continue;
        }
        let old = profiles(&index.observe(b.start, b.end))
            .into_iter()
            .find(|f| f.key == Some(from))
            .unwrap();
        let gain = b.selected.score - old.score;
        if gain >= 25 {
            let tick = b.start;
            changes.push(Modulation {
                from,
                to,
                tick,
                interval: [tick - q, tick + q],
                gain,
            });
        }
    }
    (global, centres, changes)
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
pub enum Function {
    Tonic,
    Predominant,
    Dominant,
    DeceptiveDominant,
    AppliedDominant { target: u8 },
}

pub(super) fn supported(centres: &[Centre], tick: u64) -> Option<Key> {
    let c = centres.get(centres.partition_point(|c| c.end <= tick))?;
    c.selected.key.filter(|_| !c.ambiguous)
}

pub(super) fn function(chord: Chord, next: Option<Chord>, k: Key) -> Option<Function> {
    use Function::*;
    use Quality::*;
    let degree = (chord.root + 12 - k.0) % 12;
    let home = if k.1 == Mode::Major { Major } else { Minor };
    if degree == 0 && chord.quality == home {
        return Some(Tonic);
    }
    let n = next?;
    let target = (n.root + 12 - k.0) % 12;
    if matches!(chord.quality, Major | Dominant7) {
        if degree == 7 && target == 0 && n.quality == home {
            return Some(Dominant);
        }
        if degree == 7
            && ((k.1 == Mode::Major && target == 9 && n.quality == Minor)
                || (k.1 == Mode::Minor && target == 8 && n.quality == Major))
        {
            return Some(DeceptiveDominant);
        }
        if degree != 7
            && chord.quality == Dominant7
            && (n.root + 7) % 12 == chord.root
            && k.compatibility(n) > 0
            && k.compatibility(chord) < 0
        {
            return Some(AppliedDominant { target: n.root });
        }
    }
    if matches!(degree, 2 | 5)
        && k.compatibility(chord) > 0
        && target == 7
        && matches!(n.quality, Major | Dominant7)
    {
        return Some(Predominant);
    }
    None
}
