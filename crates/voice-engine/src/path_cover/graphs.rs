//! Adapters retain retrieval order and evidence. Scoring creates a parallel
//! weighted edge list. Callers may instead price any explicit forward graph.
use super::{Error, Experiment, Link, MAX_LINKS};
use crate::midi::timeline::{
    observations::{Evidence, Policy},
    successors::Route,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Horizon {
    ExperimentA,
    /// Historical B: strictly after midpoint, later end, moving horizon.
    Soft,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Origin {
    Horizon(Horizon),
    Strict(Route),
    Overlap(Policy),
}

#[derive(Debug, PartialEq, Eq)]
pub struct Candidate {
    pub from: usize,
    pub to: usize,
    pub origin: Origin,
    pub evidence: Evidence,
    pub motion: u8,
    pub gap_ticks: u64,
}

/// Costs in PPQ units per semitone. No implicit penalty conversion.
#[derive(Clone, Copy, Debug)]
pub struct Score {
    pub gap_per_quarter: i64,
    pub flat_overlap: i64,
}

impl Candidate {
    pub fn price(&self, ppq: u16, score: Score) -> Result<Link, Error> {
        let pitch = i64::from(self.motion) * i64::from(ppq);
        let penalty = if self.evidence.gap < 0 {
            score.flat_overlap
        } else {
            0
        };
        let cost = i64::try_from(self.gap_ticks)
            .ok()
            .and_then(|gap| gap.checked_mul(score.gap_per_quarter))
            .and_then(|v| v.checked_add(pitch))
            .and_then(|v| v.checked_add(penalty))
            .ok_or(Error::Overflow)?;
        Ok(Link {
            from: self.from,
            to: self.to,
            cost,
        })
    }
}

impl Experiment<'_> {
    fn candidate(&self, from: usize, to: usize, origin: Origin) -> Candidate {
        let a = &self.timeline.events()[from];
        let b = &self.timeline.events()[to];
        Candidate {
            from,
            to,
            origin,
            evidence: self.view.compatibility(from, to, self.policy).unwrap(),
            motion: b.pitch.abs_diff(a.pitch),
            gap_ticks: b.start.saturating_sub(a.end),
        }
    }

    /// Four onset groups and an eight-quarter gap. Reject rather than
    /// truncate giant groups or reinterpret zero-length historical inputs.
    pub fn horizon(&self, kind: Horizon) -> Result<Vec<Candidate>, Error> {
        let events = self.timeline.events();
        if events.iter().any(|a| a.start == a.end || a.channel == 9) {
            return Err(Error::Input(
                "horizons require positive pitched observations",
            ));
        }
        let mut out = vec![];
        let mut probes = 0;
        for (i, a) in events.iter().enumerate() {
            let start = match kind {
                Horizon::ExperimentA => a.end,
                Horizon::Soft => a.start + (a.end - a.start) / 2 + 1,
            };
            let first = self.timeline.onset_at_or_after(start);
            for group in self.timeline.onsets()[first..].iter().take(4) {
                if group.tick.saturating_sub(a.end) > 8 * u64::from(self.timeline.ppq()) {
                    break;
                }
                for j in group.events.clone() {
                    probes += 1;
                    if probes > MAX_LINKS {
                        return Err(Error::EdgeBudget);
                    }
                    if kind == Horizon::Soft && events[j].end <= a.end {
                        continue;
                    }
                    out.push(self.candidate(i, j, Origin::Horizon(kind)));
                }
            }
        }
        Ok(out)
    }

    /// None keeps the original strict prefix and all T1 additions. Some(k)
    /// explicitly prioritizes additions, then takes strict rows up to k total.
    pub fn successors(&self, degree: usize, cap: Option<usize>) -> Result<Vec<Candidate>, Error> {
        let graph = self
            .view
            .successors(degree, self.policy)
            .map_err(Error::Input)?;
        let mut out = vec![];
        for (i, (row, extra)) in graph.strict.rows.iter().zip(graph.additions).enumerate() {
            let strict = row
                .edges
                .iter()
                .map(|e| self.candidate(i, e.to, Origin::Strict(e.route)));
            let overlaps = extra
                .iter()
                .map(|e| self.candidate(i, e.to, Origin::Overlap(self.policy)));
            if let Some(k) = cap {
                out.extend(overlaps.chain(strict).take(k))
            } else {
                out.extend(strict.chain(overlaps))
            }
        }
        Ok(out)
    }
}
