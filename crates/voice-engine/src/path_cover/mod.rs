//! M5B offline experiment. All indices refer to a single canonical M2 timeline.
//! A graph is an input, never a side effect of solving.
mod flow;
mod graphs;
mod joint;
mod timing;
pub use graphs::{Candidate, Horizon, Origin, Score};
pub use joint::{Search, Status, MAX_NODES};
pub use timing::{Conflict, Timing};

use crate::midi::{
    model::TempoChangeDto,
    timeline::{
        observations::{Policy, View},
        Timeline,
    },
};
use std::collections::BTreeSet;

pub const MAX_NOTES: usize = 8192;
pub const MAX_LINKS: usize = 131_072;
pub const MAX_WORK: usize = 12_000_000;
pub type Pair = (usize, usize);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Link {
    pub from: usize,
    pub to: usize,
    pub cost: i64,
}

#[derive(Clone, Debug)]
pub struct Settings {
    pub birth: i64,
    pub chains: Option<(usize, usize)>,
    pub required: Vec<Pair>,
    pub forbidden: Vec<Pair>,
    pub work_limit: usize,
    /// Require equal observed attacks to take the same physical onset.
    /// Diagnostic for solve, mandatory for joint and tiny_joint.
    pub synchronize: bool,
}

impl Settings {
    pub fn new(birth: i64) -> Self {
        Self {
            birth,
            chains: None,
            required: vec![],
            forbidden: vec![],
            work_limit: MAX_WORK,
            synchronize: false,
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Error {
    NoteBudget,
    EdgeBudget,
    WorkBudget,
    TinyBudget,
    Overflow,
    InvalidCertificate,
    InvalidBounds,
    InvalidLink(Pair),
    Duplicate(Pair),
    MissingRequired(Pair),
    Infeasible,
    Input(&'static str),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Cover {
    pub paths: Vec<Vec<usize>>,
    pub objective: i128,
    pub timing: Timing,
    /// Residual arcs scanned, or prefixes visited for exhaustive search.
    pub work: usize,
}

pub struct Experiment<'a> {
    timeline: &'a Timeline,
    view: View<'a>,
    policy: Policy,
}

struct Prepared {
    sorted: Vec<Link>,
    free: Vec<Link>,
    forced: Vec<Option<usize>>,
    min: usize,
    max: usize,
}

impl<'a> Experiment<'a> {
    pub fn new(
        timeline: &'a Timeline,
        tempo: &[TempoChangeDto],
        policy: Policy,
    ) -> Result<Self, Error> {
        if timeline.events().len() > MAX_NOTES {
            return Err(Error::NoteBudget);
        }
        let view = View::new(timeline, tempo).map_err(Error::Input)?;
        Ok(Self {
            timeline,
            view,
            policy,
        })
    }

    fn prepare(&self, edges: &[Link], s: &Settings) -> Result<Prepared, Error> {
        let events = self.timeline.events();
        let n = events.len();
        let (min, max) = s.chains.unwrap_or((0, n));
        if min > max || max > n {
            return Err(Error::InvalidBounds);
        }
        if edges.len() > MAX_LINKS || s.required.len() > MAX_LINKS || s.forbidden.len() > MAX_LINKS
        {
            return Err(Error::EdgeBudget);
        }
        let check = |(i, j): Pair| {
            if i >= j
                || j >= n
                || events[i].start >= events[j].start
                || events[i].channel == 9
                || events[j].channel == 9
            {
                Err(Error::InvalidLink((i, j)))
            } else {
                Ok(())
            }
        };
        let mut sorted = edges.to_vec();
        sorted.sort_unstable_by_key(|e| (e.from, e.to));
        let mut last = None;
        for e in &sorted {
            let pair = (e.from, e.to);
            check(pair)?;
            if last == Some(pair) {
                return Err(Error::Duplicate(pair));
            }
            last = Some(pair);
        }
        for &pair in s.required.iter().chain(&s.forbidden) {
            check(pair)?
        }
        let banned: BTreeSet<_> = s.forbidden.iter().copied().collect();
        let mut forced = vec![None; n];
        let mut taken = vec![false; n];
        for (i, j) in s.required.iter().copied().collect::<BTreeSet<_>>() {
            if sorted
                .binary_search_by_key(&(i, j), |e| (e.from, e.to))
                .is_err()
            {
                return Err(Error::MissingRequired((i, j)));
            }
            if banned.contains(&(i, j)) || forced[i].is_some() || taken[j] {
                return Err(Error::Infeasible);
            }
            forced[i] = Some(j);
            taken[j] = true;
        }
        let free = sorted
            .iter()
            .copied()
            .filter(|e| {
                forced[e.from].is_none() && !taken[e.to] && !banned.contains(&(e.from, e.to))
            })
            .collect();
        Ok(Prepared {
            sorted,
            free,
            forced,
            min,
            max,
        })
    }

    /// Exact for the supplied additive problem, including links that may
    /// fail the separate timing audit. Never returns a partial matching.
    pub fn solve(&self, edges: &[Link], s: &Settings) -> Result<Cover, Error> {
        let p = self.prepare(edges, s)?;
        let budget = s.work_limit.min(MAX_WORK);
        let mut remaining = budget;
        let next = flow::solve(
            p.forced.len(),
            &p.free,
            &p.forced,
            s.birth,
            p.min,
            p.max,
            &mut remaining,
        )?;
        self.finish(&p.sorted, &next, s, budget - remaining)
    }

    fn finish(
        &self,
        sorted: &[Link],
        next: &[Option<usize>],
        s: &Settings,
        work: usize,
    ) -> Result<Cover, Error> {
        let mut previous = vec![None; next.len()];
        let mut objective = 0i128;
        for (i, &target) in next.iter().enumerate() {
            let cost = if let Some(j) = target {
                previous[j] = Some(i);
                let k = sorted
                    .binary_search_by_key(&(i, j), |e| (e.from, e.to))
                    .map_err(|_| Error::InvalidLink((i, j)))?;
                sorted[k].cost
            } else {
                s.birth
            };
            objective = objective
                .checked_add(i128::from(cost))
                .ok_or(Error::Overflow)?;
        }
        let paths = (0..next.len())
            .filter(|&i| previous[i].is_none())
            .map(|i| std::iter::successors(Some(i), |&j| next[j]).collect())
            .collect::<Vec<_>>();
        let timing = self.validate(&paths, &previous, s.synchronize)?;
        Ok(Cover {
            paths,
            objective,
            timing,
            work,
        })
    }

    /// Separate exact comparator over the subset passing the timing audit.
    /// Enumerate canonical set partitions by extending a chain or starting one.
    pub fn tiny_joint(&self, edges: &[Link], s: &Settings) -> Result<Cover, Error> {
        let n = self.timeline.events().len();
        if n > 8 {
            return Err(Error::TinyBudget);
        }
        let p = self.prepare(edges, s)?;
        let mut best: Option<Cover> = None;
        let mut work = 0;
        let mut stack = vec![(0, vec![None; n], 0)];
        while let Some((j, next, count)) = stack.pop() {
            work += 1;
            if work > s.work_limit.min(MAX_WORK) {
                return Err(Error::WorkBudget);
            }
            if j == n {
                if count >= p.min && count <= p.max {
                    let candidate = self.finish(&p.sorted, &next, s, work)?;
                    if !candidate.timing.relaxed()
                        && best
                            .as_ref()
                            .is_none_or(|b| candidate.objective < b.objective)
                    {
                        best = Some(candidate)
                    }
                }
                continue;
            }
            if let Some(i) = p.forced.iter().position(|&v| v == Some(j)) {
                let mut branch = next;
                branch[i] = Some(j);
                stack.push((j + 1, branch, count));
            } else {
                for e in &p.free {
                    if e.to == j && next[e.from].is_none() {
                        let mut branch = next.clone();
                        branch[e.from] = Some(j);
                        stack.push((j + 1, branch, count));
                    }
                }
                stack.push((j + 1, next, count + 1));
            }
        }
        let mut cover = best.ok_or(Error::Infeasible)?;
        cover.work = work;
        Ok(cover)
    }
}
