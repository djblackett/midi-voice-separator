use super::*;
use crate::midi::timeline::Event;

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
pub enum Motion {
    Passing,
    Neighbour,
    Suspension,
    Chromatic,
    Membership,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Resolution {
    /// Canonical event indices in this analysis document.
    pub before: Option<usize>,
    pub from: usize,
    pub to: usize,
    pub kind: Motion,
    pub motion: i16,
    pub supporting_paths: u8,
    pub contrary_paths: u8,
    pub accented: bool,
    pub long: bool,
    pub competing: bool,
    pub accepted: bool,
}

fn at(path: &ChordPath, tick: u64) -> Option<Chord> {
    let i = path.segments.partition_point(|s| s.end <= tick);
    path.segments.get(i)?.selected.chord
}

fn reading(
    path: &ChordPath,
    i: Option<&Event>,
    j: &Event,
    k: &Event,
    contextual: bool,
) -> Option<Motion> {
    let harmony = at(path, j.end - 1)?;
    let target = at(path, k.start)?;
    if harmony.contains(j.pitch) || !target.contains(k.pitch) {
        return None;
    }
    if !contextual {
        return Some(Motion::Membership);
    }
    let step = i16::from(k.pitch) - i16::from(j.pitch);
    if !matches!(step.abs(), 1 | 2) || !harmony.contains(k.pitch) {
        return None;
    }
    if step < 0 && at(path, j.start).is_some_and(|c| c != harmony && c.contains(j.pitch)) {
        return Some(Motion::Suspension);
    }
    if let Some(i) = i.filter(|i| harmony.contains(i.pitch)) {
        let incoming = i16::from(j.pitch) - i16::from(i.pitch);
        if i.pitch == k.pitch {
            return Some(Motion::Neighbour);
        }
        if matches!(incoming.abs(), 1 | 2) && incoming.signum() == step.signum() {
            return Some(Motion::Passing);
        }
    }
    (step.abs() == 1).then_some(Motion::Chromatic)
}

pub(super) fn infer(
    t: &Timeline,
    paths: &[ChordPath],
    contextual: bool,
    work: &mut Work,
) -> Result<Vec<Resolution>, &'static str> {
    let graph = t.successors(7).unwrap();
    let q = u64::from(t.ppq());
    let events = t.events();
    let mut incoming = vec![vec![]; events.len()];
    for (i, row) in graph.rows.iter().enumerate() {
        for e in &row.edges {
            work.edges += 1;
            if e.gap * 8 <= q && events[i].start < events[i].end && e.motion.abs() <= 2 {
                let group = &mut incoming[e.to];
                if group.len() < 7 {
                    group.push(i);
                } else {
                    work.skipped_predecessors += 1;
                }
            }
        }
    }
    let mut results = vec![];
    for (from, row) in graph.rows.iter().enumerate() {
        let j = &events[from];
        if j.start == j.end {
            continue;
        }
        for e in &row.edges {
            let k = &events[e.to];
            if e.gap * 8 > q || k.start == k.end {
                continue;
            }
            let start = results.len();
            for before in incoming[from].iter().copied().map(Some).chain([None]) {
                if before.is_some() && !contextual {
                    continue;
                }
                work.triples += 1;
                let votes: Vec<_> = paths
                    .iter()
                    .map(|p| reading(p, before.map(|i| &events[i]), j, k, contextual))
                    .collect();
                for (rank, &vote) in votes.iter().enumerate() {
                    let Some(kind) = vote else { continue };
                    if votes[..rank].contains(&vote) {
                        continue;
                    }
                    if before.is_some() && !matches!(kind, Motion::Passing | Motion::Neighbour) {
                        continue;
                    }
                    if kind == Motion::Chromatic && results.len() > start {
                        continue;
                    }
                    let supporting_paths = votes
                        .iter()
                        .enumerate()
                        .fold(0, |mask, (i, &v)| mask | ((v == vote) as u8) << i);
                    let contrary_paths = ((1 << paths.len()) - 1) ^ supporting_paths;
                    let long = (j.end - j.start) * 2 > q;
                    let accented = t.position(j.start).phase.0 == 0;
                    let accepted = supporting_paths & 1 != 0
                        && (!contextual
                            || kind == Motion::Suspension
                            || (!long && (!accented || j.end - j.start <= k.end - k.start)));
                    if results.len() >= 100_000 {
                        return Err("resolution analysis budget exceeded");
                    }
                    results.push(Resolution {
                        before,
                        from,
                        to: e.to,
                        kind,
                        motion: e.motion,
                        supporting_paths,
                        contrary_paths,
                        accented,
                        long,
                        competing: false,
                        accepted,
                    });
                }
            }
        }
    }
    // Withhold contested destinations and forks. Several explanations of
    // the same directed link still count as a single link.
    let mut sources = vec![vec![]; events.len()];
    let mut targets = vec![vec![]; events.len()];
    for r in results.iter().filter(|r| r.accepted) {
        if !targets[r.from].contains(&r.to) {
            targets[r.from].push(r.to);
            sources[r.to].push(r.from);
        }
    }
    for r in &mut results {
        r.competing = targets[r.from].len() > 1 || sources[r.to].len() > 1;
        if contextual && r.competing {
            r.accepted = false;
        }
    }
    Ok(results)
}
