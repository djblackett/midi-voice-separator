//! Assignment-free figure hypotheses on an immutable timeline. All note references
//! are canonical indices in that timeline. Support is ordinal, never a probability.
mod cycles;
mod recurrence;

use super::timeline::{successors::Graph, Event, Timeline};
use serde::Serialize;
use std::{cmp::Reverse, collections::BTreeMap};

pub const VERSION: u8 = 1;
pub const DEGREE: usize = 7;
const LENGTH: usize = 12;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
pub enum Kind {
    Arpeggio,
    Ostinato,
    Melody,
    Rhythm,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
pub enum Rejection {
    TooShort,
    TimingMismatch,
    CommonPulse,
    WeakShape,
    AlternatingSources,
    WideAlternation,
    Tremolo,
    InconsistentCycle,
    StrongerOverlap,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum Reading {
    IndependentStreams,
    CommonSubdivision,
    SharedRhythm,
    RepeatedMotif,
    BrokenChord,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Occurrence {
    pub notes: Vec<usize>,
    pub start: u64,
    pub end: u64,
    /// Signature, zero-based beat and reduced fractional phase.
    pub meter: (u8, u8, u8, (u64, u64)),
    pub offset: u64,
    pub transposition: Option<i16>,
    /// Ordered (reference, copy) pairs. Unpaired attacks remain in notes.
    pub pairs: Vec<(usize, usize)>,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Figure {
    pub kind: Kind,
    pub occurrences: Vec<Occurrence>,
    pub support: u16,
    pub rival: Reading,
    /// Highest ranked discarded proposal sharing an attack, when available.
    pub overlap: Option<Alternative>,
    pub evidence: Evidence,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Alternative {
    pub kind: Kind,
    pub support: u16,
    pub occurrences: Vec<Occurrence>,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub enum Evidence {
    Cycle {
        period: usize,
        classes: Vec<u8>,
        /// Successive cycles, including a final incomplete cycle.
        pairs: Vec<(usize, usize)>,
        pulse: u64,
        max_deviation: u64,
        /// A competing two-stream reading. No voice identity is inferred.
        alternating_registers: bool,
        switches: usize,
        simultaneous_attacks: usize,
        continuity_support: u16,
    },
    Recurrence {
        intervals: Vec<i16>,
        onset_deltas: Vec<u64>,
        rests: Vec<u64>,
        duration_matches: usize,
        max_deviation: u64,
        edits: usize,
        same_phase: bool,
        stable_lag: Option<u64>,
    },
}

#[derive(Debug, Default, PartialEq, Eq, Serialize)]
pub struct Diagnostics {
    pub extensions: usize,
    pub path_prunes: usize,
    pub bucket_hits: usize,
    pub bucket_evictions: usize,
    pub comparisons: usize,
    pub candidate_windows: usize,
    pub local_prunes: usize,
    pub proposed: usize,
    pub rejected: BTreeMap<Rejection, usize>,
    /// One example per reason, with a local witness or two competing anchors.
    pub examples: BTreeMap<Rejection, Vec<usize>>,
}

impl Diagnostics {
    fn reject(&mut self, why: Rejection, notes: &[usize]) {
        *self.rejected.entry(why).or_default() += 1;
        self.examples.entry(why).or_insert_with(|| notes.to_vec());
    }
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Analysis {
    pub version: u8,
    pub document: String,
    pub figures: Vec<Figure>,
    pub diagnostics: Diagnostics,
}

struct Search<'a> {
    timeline: &'a Timeline,
    events: &'a [Event],
    ppq: u64,
    graph: Graph,
    stats: Diagnostics,
    proposals: Vec<Figure>,
    visit: &'a mut dyn FnMut(Kind, &[usize]),
}

impl Search<'_> {
    fn candidate(&mut self, kind: Kind, notes: &[usize]) {
        self.stats.candidate_windows += 1;
        (self.visit)(kind, notes);
    }

    fn retain(&mut self, best: &mut Option<Figure>, candidate: Figure) {
        self.stats.local_prunes += usize::from(best.is_some());
        if best.as_ref().is_none_or(|b| b.support < candidate.support) {
            *best = Some(candidate);
        }
    }

    fn occurrence(
        &self,
        notes: &[usize],
        offset: u64,
        transposition: Option<i16>,
        pairs: Vec<(usize, usize)>,
    ) -> Occurrence {
        let start = self.events[notes[0]].start;
        let m = self.timeline.position(start);
        Occurrence {
            notes: notes.to_vec(),
            start,
            end: self.events[*notes.last().unwrap()].end,
            meter: (m.numerator, m.denominator, m.beat_in_bar, m.phase),
            offset,
            transposition,
            pairs,
        }
    }

    fn switches(&self, notes: &[usize]) -> usize {
        notes
            .windows(2)
            .filter(|w| {
                let (a, b) = (&self.events[w[0]], &self.events[w[1]]);
                (a.track, a.channel) != (b.track, b.channel)
            })
            .count()
    }

    // A stable, wide odd/even register split is contrary evidence even on one channel.
    fn alternating(&self, notes: &[usize]) -> bool {
        let mut low = [127; 2];
        let mut high = [0; 2];
        for (i, &n) in notes.iter().enumerate() {
            let p = self.events[n].pitch;
            low[i % 2] = low[i % 2].min(p);
            high[i % 2] = high[i % 2].max(p);
        }
        low[0] >= high[1] + 12 || low[1] >= high[0] + 12
    }

    fn finish(mut self) -> Analysis {
        self.stats.proposed = self.proposals.len();
        self.proposals
            .sort_by_key(|f| (Reverse(f.support), f.kind, f.occurrences[0].notes[0]));
        let mut figures: Vec<Figure> = vec![];
        let mut used: Vec<Option<usize>> = vec![None; self.events.len()];
        for f in self.proposals {
            // Suppress rotations and nested prefixes. Disjoint simultaneous paths survive.
            if let Some(winner) = f
                .occurrences
                .iter()
                .flat_map(|o| &o.notes)
                .find_map(|&i| used[i])
            {
                let winner = &mut figures[winner];
                self.stats.reject(
                    Rejection::StrongerOverlap,
                    &[f.occurrences[0].notes[0], winner.occurrences[0].notes[0]],
                );
                if winner.overlap.is_none() {
                    winner.overlap = Some(Alternative {
                        kind: f.kind,
                        support: f.support,
                        occurrences: f.occurrences,
                    });
                }
                continue;
            }
            for &i in f.occurrences.iter().flat_map(|o| &o.notes) {
                used[i] = Some(figures.len());
            }
            figures.push(f);
        }
        figures.sort_by_key(|f| f.occurrences[0].notes[0]);
        Analysis {
            version: VERSION,
            document: self.timeline.document().into(),
            figures,
            diagnostics: self.stats,
        }
    }
}

/// Explicit, read-only analysis. The existing import and assignment paths do not call this.
pub fn recognize(timeline: &Timeline) -> Analysis {
    inspect(timeline, |_, _| {})
}

/// Observe candidate occurrence windows before support filtering, without storing
/// the whole search. The callback receives no assignments and cannot alter ranking.
pub fn inspect(timeline: &Timeline, mut visit: impl FnMut(Kind, &[usize])) -> Analysis {
    let mut search = Search {
        timeline,
        events: timeline.events(),
        ppq: timeline.ppq().into(),
        graph: timeline
            .successors(DEGREE)
            .expect("fixed degree within timeline budget"),
        stats: Diagnostics::default(),
        proposals: vec![],
        visit: &mut visit,
    };
    search.cycles();
    search.recurrences();
    search.finish()
}
