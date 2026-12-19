//! Successor retrieval v1. Ranking is for coverage only, never an assignment.
//! A row can be replayed on demand without storing discarded links in the graph.
use super::Timeline;

pub const MAX_DEGREE: usize = 12;
pub const LOCAL_GROUPS: usize = 4;
pub const PER_GROUP: usize = 8;
pub const REST_QUARTERS: u64 = 4;
pub const MAX_PROBES: usize = LOCAL_GROUPS * PER_GROUP + 5 + 2 + 2 + 2 + 1;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Route {
    Immediate,
    Local,
    Pitch,
    Channel,
    Phase,
    Reentry,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Edge {
    pub to: usize,
    pub gap: u64,
    pub onset_delta: u64,
    pub motion: i16,
    pub same_channel: bool,
    pub same_phase: bool,
    pub route: Route,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Row {
    /// Pitched events can always begin or end a chain independently.
    pub endpoints_allowed: bool,
    pub edges: Vec<Edge>,
    pub probes: usize,
    pub omitted_in_groups: usize,
    pub later_groups: usize,
    pub pruned: usize,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Graph {
    pub degree: usize,
    pub rows: Vec<Row>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Decision {
    Percussion,
    NotLater,
    Overlap,
    GroupLimit,
    BeyondWindow,
    Pruned { rank: usize, route: Route },
    Retained { rank: usize, route: Route },
}

impl Timeline {
    pub fn successors(&self, degree: usize) -> Result<Graph, &'static str> {
        if degree > MAX_DEGREE {
            return Err("successor budget exceeded");
        }
        let rows = (0..self.events.len())
            .map(|i| {
                let mut row = self.retrieve(i);
                row.pruned = row.edges.len().saturating_sub(degree);
                row.edges.truncate(degree);
                row.edges.shrink_to_fit();
                row
            })
            .collect();
        Ok(Graph { degree, rows })
    }

    /// Ranked union before degree pruning. Only strict later, non-overlapping
    /// melodic attacks qualify. The graph stores a prefix of this list.
    pub fn candidates(&self, from: usize) -> Option<Vec<Edge>> {
        self.events.get(from)?;
        Some(self.retrieve(from).edges)
    }

    /// Explain a pair without enumerating the complement of the sparse graph.
    /// Ranks are one-based. Invalid indices or budgets return None.
    pub fn decision(&self, from: usize, to: usize, degree: usize) -> Option<Decision> {
        if degree > MAX_DEGREE {
            return None;
        }
        let a = self.events.get(from)?;
        let b = self.events.get(to)?;
        Some(if a.channel == 9 || b.channel == 9 {
            Decision::Percussion
        } else if b.start <= a.start {
            Decision::NotLater
        } else if b.start < a.end {
            Decision::Overlap
        } else if let Some((i, edge)) = self
            .retrieve(from)
            .edges
            .into_iter()
            .enumerate()
            .find(|(_, e)| e.to == to)
        {
            let rank = i + 1;
            let route = edge.route;
            if rank <= degree {
                Decision::Retained { rank, route }
            } else {
                Decision::Pruned { rank, route }
            }
        } else if self.onset_at_or_after(b.start) - self.onset_at_or_after(a.end.max(a.start + 1))
            >= LOCAL_GROUPS
        {
            Decision::BeyondWindow
        } else {
            Decision::GroupLimit
        })
    }

    fn retrieve(&self, from: usize) -> Row {
        let a = &self.events[from];
        let mut row = Row {
            endpoints_allowed: a.channel != 9,
            edges: vec![],
            probes: 0,
            omitted_in_groups: 0,
            later_groups: 0,
            pruned: 0,
        };
        if !row.endpoints_allowed {
            return row;
        }
        let first = a.end.max(a.start + 1);
        let rest = a.end + REST_QUARTERS * u64::from(self.ppq);
        let future = &self.onsets[self.onset_at_or_after(first)..];
        row.later_groups = future.len().saturating_sub(LOCAL_GROUPS);
        let mut hits = Vec::with_capacity(MAX_PROBES);
        for (offset, g) in future.iter().take(LOCAL_GROUPS).enumerate() {
            let group = &self.events[g.events.clone()];
            // Split around the source pitch so even a giant tie costs two
            // binary searches at most and a constant number of probes.
            let pivot = group.partition_point(|e| e.pitch < a.pitch);
            let start = pivot
                .saturating_sub(PER_GROUP / 2)
                .min(group.len().saturating_sub(PER_GROUP));
            row.omitted_in_groups += group.len().saturating_sub(PER_GROUP);
            for i in g.events.clone().skip(start).take(PER_GROUP) {
                hits.push((
                    i,
                    if offset == 0 {
                        Route::Immediate
                    } else {
                        Route::Local
                    },
                ));
            }
        }
        let mut probe = |bucket: &[usize], tick: u64, limit, route| {
            let pos = bucket.partition_point(|&i| self.events[i].start < tick);
            hits.extend(bucket[pos..].iter().take(limit).map(|&i| (i, route)));
        };
        for p in a.pitch.saturating_sub(2)..=a.pitch.saturating_add(2).min(127) {
            probe(self.pitch_events(p), first, 1, Route::Pitch);
        }
        let channel = &self.channels[a.channel as usize];
        probe(channel, first, 2, Route::Channel);
        probe(self.same_phase(a.start), first, 2, Route::Phase);
        probe(channel, rest, 2, Route::Reentry);
        probe(self.pitch_events(a.pitch), rest, 1, Route::Reentry);
        row.probes = hits.len();
        debug_assert!(row.probes <= MAX_PROBES);
        hits.retain(|&(i, _)| self.events[i].channel != 9);
        // Keep the first discovery route on duplicates.
        hits.sort_by_key(|h| h.0);
        hits.dedup_by_key(|h| h.0);
        let mut edges: Vec<_> = hits
            .into_iter()
            .map(|(to, route)| {
                let b = &self.events[to];
                let onset_delta = b.start - a.start;
                Edge {
                    to,
                    gap: b.start - a.end,
                    onset_delta,
                    motion: i16::from(b.pitch) - i16::from(a.pitch),
                    same_channel: b.channel == a.channel,
                    same_phase: onset_delta.is_multiple_of(u64::from(self.ppq)),
                    route,
                }
            })
            .collect();
        // One quarter of silence costs six semitones. Reserve slots for
        // alternatives before filling by proximity. Ties use canonical IDs via index.
        let key = |e: &Edge| {
            (
                u128::from(e.motion.unsigned_abs()) * u128::from(self.ppq) + 6 * u128::from(e.gap),
                e.gap,
                e.to,
            )
        };
        edges.sort_unstable_by_key(key);
        let mut ranked = vec![];
        let mut reserve = |accept: &dyn Fn(&Edge) -> bool| {
            if let Some(i) = edges.iter().position(accept) {
                ranked.push(edges.remove(i));
            }
        };
        reserve(&|e| e.route == Route::Immediate);
        reserve(&|_| true);
        reserve(&|e| e.route == Route::Immediate);
        reserve(&|e| e.same_channel);
        reserve(&|e| e.same_phase);
        reserve(&|e| e.gap >= rest - a.end);
        reserve(&|e| e.motion < 0);
        reserve(&|e| e.motion > 0);
        ranked.extend(edges);
        row.edges = ranked;
        row
    }
}
