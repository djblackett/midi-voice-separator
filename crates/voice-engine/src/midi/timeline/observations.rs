//! Experimental timing hypotheses over M2. No assignment, editing or playback state.
//! Physical times are exact microseconds multiplied by PPQ (divide by PPQ to display).
use super::{
    super::model::TempoChangeDto,
    successors::{Graph, MAX_DEGREE},
    Timeline, MAX_EVENTS, SAFE,
};

pub type Time = i128;
pub const EXTRA: usize = 4;
pub const LOOKBACK: usize = 32;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Policy {
    Strict,
    Absolute,
    Beat,
    HalfDuration,
    Bounded,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Class {
    Strict,
    Plausible,
    Ambiguous,
    Incompatible,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Evidence {
    pub class: Class,
    /// Negative when the previous key is still down.
    pub gap: Time,
    pub onset_delta: Time,
    pub allowance: Time,
    pub close_attacks: bool,
    pub ends_later: bool,
    pub melodic: bool,
    /// Dimensionless retrieval heuristic, never a probability.
    pub penalty: Option<u32>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rhythm {
    Free,
    Grid {
        per_quarter: u8,
        cell: u64,
        /// Observed minus proposed position, in ticks times per_quarter.
        residual: i64,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Boundary {
    pub physical: Time,
    pub quarters: (u64, u64),
    pub alternatives: [Rhythm; 5],
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Window {
    pub onset: (Time, Time),
    pub release: (Time, Time),
    pub min_duration: Time,
    pub allowance: Time,
}

#[derive(Debug)]
pub struct Observation {
    pub attack: Boundary,
    pub release: Boundary,
    beat_limit: Time,
}

#[derive(Debug)]
pub struct View<'a> {
    timeline: &'a Timeline,
    notes: Vec<Observation>,
    ms: Time,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Candidate {
    pub to: usize,
    pub evidence: Evidence,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Candidates {
    /// The original ordered graph, including routes and pruning counters.
    pub strict: Graph,
    pub additions: Vec<Vec<Candidate>>,
}

impl Candidates {
    pub fn targets(&self, from: usize) -> impl Iterator<Item = usize> + '_ {
        self.strict.rows[from]
            .edges
            .iter()
            .map(|e| e.to)
            .chain(self.additions[from].iter().map(|e| e.to))
    }
}

impl<'a> View<'a> {
    pub fn new(timeline: &'a Timeline, tempo: &[TempoChangeDto]) -> Result<Self, &'static str> {
        if tempo.len() > MAX_EVENTS {
            return Err("tempo budget exceeded");
        }
        let mut map = tempo.to_vec();
        map.sort_by_key(|m| m.tick);
        map.dedup();
        let mut segments = vec![(0, 0, 500_000)];
        for m in map {
            if m.tick > SAFE || m.microseconds_per_quarter == 0 {
                return Err("invalid tempo");
            }
            let (tick, time, rate) = *segments.last().unwrap();
            if tick == m.tick && (tick != 0 || segments.len() > 1) {
                return Err("conflicting tempo");
            }
            // Keep the implicit default only before the first explicit change.
            segments.push((
                m.tick,
                time + Time::from(m.tick - tick) * rate,
                Time::from(m.microseconds_per_quarter),
            ));
        }
        let elapsed = |tick: u64| {
            let i = segments.partition_point(|s| s.0 <= tick);
            let (start, time, rate) = segments[i - 1];
            time + Time::from(tick - start) * rate
        };
        let ppq = u64::from(timeline.ppq());
        let boundary = |tick: u64| {
            let grid = |per_quarter: u8| {
                let scaled = tick * u64::from(per_quarter);
                let cell = (scaled + ppq / 2) / ppq;
                Rhythm::Grid {
                    per_quarter,
                    cell,
                    residual: scaled as i64 - (cell * ppq) as i64,
                }
            };
            Boundary {
                physical: elapsed(tick),
                quarters: timeline.quarters(tick),
                alternatives: [Rhythm::Free, grid(2), grid(3), grid(4), grid(6)],
            }
        };
        let notes = timeline
            .events()
            .iter()
            .map(|n| {
                let release = boundary(n.end);
                // Last quarter of a quarter note, rounded down to whole ticks.
                let beat_limit = release.physical - elapsed(n.end.saturating_sub(ppq / 4));
                Observation {
                    attack: boundary(n.start),
                    release,
                    beat_limit,
                }
            })
            .collect();
        Ok(Self {
            timeline,
            notes,
            ms: Time::from(ppq) * 1000,
        })
    }

    pub fn observations(&self) -> &[Observation] {
        &self.notes
    }

    pub fn window(&self, index: usize, policy: Policy) -> Option<Window> {
        let note = self.notes.get(index)?;
        let (s, e) = (note.attack.physical, note.release.physical);
        let duration = e - s;
        let absolute = self.ms * 150;
        let half = duration / 2;
        let allowance = match policy {
            Policy::Strict => 0,
            Policy::Absolute => absolute,
            Policy::Beat => note.beat_limit,
            Policy::HalfDuration => half,
            Policy::Bounded => absolute.min(note.beat_limit).min(half),
        };
        // Only the combined hypothesis shares the overlap budget with attack error.
        let jitter = if policy == Policy::Bounded {
            self.ms * 20
        } else {
            0
        };
        let shorten = allowance - jitter.min(allowance / 5);
        let min_duration = (duration - shorten).max(Time::from(duration > 0));
        Some(Window {
            onset: ((s - jitter).max(0), s + jitter),
            release: ((e - shorten).max(0), e + jitter),
            min_duration,
            allowance,
        })
    }

    /// Earliest feasible schedule under the continuous interval hypothesis.
    /// A later boundary can never help the remaining suffix. Does not require
    /// any grid interpretation, or assert that a selected grid path is feasible.
    fn schedule(&self, path: &[usize], policy: Policy) -> bool {
        let mut end = 0;
        for &i in path {
            let Some(w) = self.window(i, policy) else {
                return false;
            };
            let start = w.onset.0.max(end);
            end = w.release.0.max(start + w.min_duration);
            if start > w.onset.1 || end > w.release.1 {
                return false;
            }
        }
        true
    }

    pub fn consistent(&self, path: &[usize], policy: Policy) -> bool {
        path.iter().all(|&i| {
            self.timeline
                .events()
                .get(i)
                .is_some_and(|n| n.channel != 9)
        }) && path.windows(2).all(|w| {
            self.compatibility(w[0], w[1], policy)
                .is_some_and(|e| e.class != Class::Incompatible)
        }) && self.schedule(path, policy)
    }

    pub fn compatibility(&self, from: usize, to: usize, policy: Policy) -> Option<Evidence> {
        let a = self.notes.get(from)?;
        let b = self.notes.get(to)?;
        let gap = b.attack.physical - a.release.physical;
        let onset_delta = b.attack.physical - a.attack.physical;
        let ends_later = b.release.physical > a.release.physical;
        let close_attacks = onset_delta.abs() <= 40 * self.ms;
        let events = self.timeline.events();
        let melodic = events[from].channel != 9 && events[to].channel != 9;
        let w = self.window(from, policy)?;
        let allowance = w.allowance;
        let class = if !melodic || onset_delta <= 0 {
            Class::Incompatible
        } else if gap >= 0 {
            Class::Strict
        } else if !ends_later || -gap > allowance || !self.schedule(&[from, to], policy) {
            Class::Incompatible
        } else if close_attacks
            || b.attack.physical < w.release.0
            || -3 * gap > a.release.physical - a.attack.physical
        {
            Class::Ambiguous
        } else {
            Class::Plausible
        };
        let penalty = match class {
            Class::Incompatible => None,
            Class::Strict => Some(0),
            _ => Some(
                1 + ((-gap * 1000) / allowance) as u32
                    + if class == Class::Ambiguous { 500 } else { 0 },
            ),
        };
        Some(Evidence {
            class,
            gap,
            onset_delta,
            allowance,
            close_attacks,
            ends_later,
            melodic,
            penalty,
        })
    }

    /// Add at most four overlap hypotheses without displacing strict re-entries.
    pub fn successors(&self, degree: usize, policy: Policy) -> Result<Candidates, &'static str> {
        if degree > MAX_DEGREE {
            return Err("successor budget exceeded");
        }
        let strict = self.timeline.successors(degree)?;
        let events = self.timeline.events();
        let mut additions = Vec::with_capacity(events.len());
        for (i, a) in events.iter().enumerate() {
            let mut extra = vec![];
            if policy != Policy::Strict && a.channel != 9 && a.start < a.end {
                let stop = events.partition_point(|b| b.start < a.end);
                for j in ((i + 1)..stop).rev().take(LOOKBACK) {
                    let evidence = self.compatibility(i, j, policy).unwrap();
                    if evidence.gap < -evidence.allowance || evidence.onset_delta <= 0 {
                        break;
                    }
                    if evidence.penalty.is_some() {
                        extra.push(Candidate { to: j, evidence });
                    }
                }
                extra.sort_unstable_by_key(|c| {
                    (
                        c.evidence.penalty.unwrap()
                            + 100 * u32::from(a.pitch.abs_diff(events[c.to].pitch)),
                        c.to,
                    )
                });
                extra.truncate(EXTRA);
                extra.shrink_to_fit();
            }
            additions.push(extra);
        }
        Ok(Candidates { strict, additions })
    }
}
