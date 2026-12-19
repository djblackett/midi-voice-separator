//! Timing-constrained branch and bound. The additive relaxation is unchanged.
use super::{flow, Conflict, Cover, Error, Experiment, Link, Pair, Settings, MAX_WORK};
use std::collections::BTreeSet;

pub const MAX_NODES: usize = 64;
const MAX_CUTS: usize = 64;

#[derive(Debug, PartialEq, Eq)]
pub enum Status {
    Optimal,
    Feasible,
    Unresolved,
    Infeasible,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Search {
    pub additive: Cover,
    pub repair: Option<Cover>,
    pub best: Option<Cover>,
    pub status: Status,
    pub lower: Option<i128>,
    /// First contradictory set, including any mandatory edges.
    pub witness: Vec<Pair>,
    pub nodes: usize,
    pub cuts: usize,
    pub scans: usize,
    pub limited: bool,
}

#[derive(Clone)]
struct Node {
    forced: Vec<Option<usize>>,
    banned: BTreeSet<Pair>,
    bound: i128,
}

impl Experiment<'_> {
    // Trace one binding lower bound. A shared attack can change the path
    // along which the explanation travels, even several times in one trace.
    fn witness(&self, cover: &Cover) -> Result<Vec<Pair>, Error> {
        for failure in &cover.timing.paths {
            if let Conflict::Incompatible(i, j) = *failure {
                return Ok(vec![(i, j)]);
            }
        }
        let n = self.timeline.events().len();
        let mut prev = vec![None; n];
        for path in &cover.paths {
            for w in path.windows(2) {
                prev[w[1]] = Some(w[0]);
            }
        }
        let mut ends = vec![0; n];
        let mut reason = vec![None; n];
        for group in self.timeline.onsets() {
            let incoming = |i: usize| prev[i].map(|p| (ends[p], p, i));
            let shared = if cover.timing.shared.is_some() {
                group.events.clone().filter_map(incoming).max()
            } else {
                None
            };
            for i in group.events.clone() {
                let w = self.view.window(i, self.policy).unwrap();
                let cause = shared
                    .or_else(|| prev[i].map(|p| (ends[p], p, i)))
                    .filter(|&(t, _, _)| t > w.onset.0);
                let start = cause.map_or(w.onset.0, |c| c.0);
                let end = start.checked_add(w.min_duration).ok_or(Error::Overflow)?;
                if start > w.onset.1 || end > w.release.1 {
                    let mut trace = vec![];
                    let mut step = cause.map(|(_, p, j)| (p, j));
                    while let Some((p, j)) = step {
                        trace.push((p, j));
                        step = reason[p];
                    }
                    if trace.is_empty() {
                        return Err(Error::InvalidCertificate);
                    }
                    return Ok(trace);
                }
                ends[i] = end.max(w.release.0);
                if end > w.release.0 {
                    reason[i] = cause.map(|(_, p, j)| (p, j));
                }
            }
        }
        Err(Error::InvalidCertificate)
    }

    /// The root must solve completely. After that a limit leaves a certified
    /// lower bound and, if available, a complete feasible incumbent.
    pub fn joint(&self, edges: &[Link], s: &Settings, node_limit: usize) -> Result<Search, Error> {
        if !(1..=MAX_NODES).contains(&node_limit) {
            return Err(Error::Input("node limit"));
        }
        let p = self.prepare(edges, s)?;
        let budget = s.work_limit.min(MAX_WORK);
        let mut remaining = budget;
        let mut stack = vec![Node {
            forced: p.forced,
            banned: BTreeSet::new(),
            bound: i128::MIN,
        }];
        let mut generated = 1;
        let mut nodes = 0;
        let mut cuts = 0;
        let mut additive = None;
        let mut witness = vec![];
        let mut repair = None;
        let mut best: Option<Cover> = None;
        let mut open = None;
        let mut defer = |b: i128| open = Some(open.map_or(b, |old: i128| old.min(b)));
        let price = |pair: &Pair| {
            p.sorted[p
                .sorted
                .binary_search_by_key(pair, |e| (e.from, e.to))
                .unwrap()]
            .cost
        };
        while let Some(mut node) = stack.pop() {
            if best.as_ref().is_some_and(|c| node.bound >= c.objective) {
                continue;
            }
            let n = node.forced.len();
            let mut taken = vec![false; n];
            for &j in node.forced.iter().flatten() {
                taken[j] = true;
            }
            let free: Vec<_> = p
                .free
                .iter()
                .copied()
                .filter(|e| {
                    node.forced[e.from].is_none()
                        && !taken[e.to]
                        && !node.banned.contains(&(e.from, e.to))
                })
                .collect();
            let before = remaining;
            nodes += 1;
            let mut next = match flow::solve(
                n,
                &free,
                &node.forced,
                s.birth,
                p.min,
                p.max,
                &mut remaining,
            ) {
                Ok(next) => next,
                Err(Error::Infeasible) if nodes > 1 => continue,
                Err(Error::WorkBudget) if nodes > 1 => {
                    defer(node.bound);
                    for other in &stack {
                        defer(other.bound);
                    }
                    break;
                }
                Err(e) => return Err(e),
            };
            let cover = self.finish(&p.sorted, &next, s, before - remaining)?;
            if nodes == 1 {
                additive = Some(cover.clone());
            }
            if best
                .as_ref()
                .is_some_and(|c| cover.objective >= c.objective)
            {
                continue;
            }
            if !cover.timing.relaxed() {
                best = Some(cover);
                continue;
            }
            node.bound = cover.objective;
            let alternatives = |mut trace: Vec<Pair>| {
                trace.retain(|&(i, _)| node.forced[i].is_none());
                trace.sort_unstable_by_key(|&pair| (std::cmp::Reverse(price(&pair)), pair));
                trace
            };
            let trace = self.witness(&cover)?;
            if nodes == 1 {
                witness = trace.clone();
            }
            let choices = alternatives(trace);
            if choices.is_empty() {
                continue;
            } // the contradiction is pinned
            if nodes == 1 {
                // Seed only. Deleting a link costs birth minus its price.
                let mut drop = choices[0];
                for _ in 0..MAX_CUTS.min(p.max - cover.paths.len()) {
                    next[drop.0] = None;
                    cuts += 1;
                    let candidate = self.finish(&p.sorted, &next, s, 0)?;
                    if !candidate.timing.relaxed() {
                        repair = Some(candidate.clone());
                        best = Some(candidate);
                        break;
                    }
                    let options = alternatives(self.witness(&candidate)?);
                    let Some(&edge) = options.first() else { break };
                    drop = edge;
                }
                if best.as_ref().is_some_and(|c| c.objective == node.bound) {
                    continue;
                }
            }
            // Partition by the FIRST omitted optional witness edge. Later
            // children must keep every earlier one. No timing-feasible cover
            // keeps them all, by monotonicity of the propagated lower bounds.
            let start = stack.len();
            for pair in choices {
                if generated == node_limit {
                    defer(node.bound);
                    break;
                }
                let mut child = node.clone();
                child.banned.insert(pair);
                stack.push(child);
                generated += 1;
                node.forced[pair.0] = Some(pair.1);
            }
            stack[start..].reverse();
        }
        let upper = best.as_ref().map(|c| c.objective);
        let lower = upper.into_iter().chain(open).min();
        let status = match (upper, lower) {
            (None, None) => Status::Infeasible,
            (None, _) => Status::Unresolved,
            (Some(a), Some(b)) if a == b => Status::Optimal,
            _ => Status::Feasible,
        };
        Ok(Search {
            additive: additive.ok_or(Error::InvalidCertificate)?,
            repair,
            best,
            status,
            lower,
            witness,
            nodes,
            cuts,
            scans: budget - remaining,
            limited: open.is_some(),
        })
    }
}
