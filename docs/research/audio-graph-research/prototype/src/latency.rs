//! Plugin delay compensation (PDC).
//!
//! Definitions (see docs/03-semantics.md):
//! * L(n): latency reported by node n (only `Latent` nodes report latency).
//! * An edge is *aligned* when it does not leave an FbDelay and (unless
//!   sidechain compensation is disabled) regardless of its port.
//! * A(n) = max over aligned in-edges e of A(src) + L(src); 0 if none.
//! * comp(e) = A(dst) - (A(src) + L(src)) for aligned edges, 0 otherwise.
//! * With sink alignment, every sink is delayed to the worst sink arrival
//!   `total`: aligned edges into a sink get comp += total - A(sink).
//!
//! Three implementations: `pdc_paths` (reference: explicit enumeration of
//! every path), `pdc_dp` (one pass in topological order, used by the
//! compiler), and `pdc_incremental` (re-evaluates only what an edit can reach).

use crate::faults::Faults;
use crate::model::{Edge, EdgeId, Graph, Kind, NodeId, Port};
use crate::spec::Config;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, PartialEq, Default)]
pub struct Pdc {
    pub arrival: BTreeMap<NodeId, u32>,
    pub comp: BTreeMap<EdgeId, u32>,
    pub total: u32,
}

pub fn aligned(g: &Graph, e: &Edge, cfg: &Config, faults: Faults) -> bool {
    if g.is_fb_edge(e) {
        return false;
    }
    if e.port == Port::Side && (!cfg.sidechain_pdc || faults.has(Faults::SKIP_SIDECHAIN_PDC)) {
        return false;
    }
    true
}

fn lat(g: &Graph, n: NodeId) -> u32 {
    g.nodes[&n].reported_latency()
}

fn finish(g: &Graph, cfg: &Config, faults: Faults, arrival: BTreeMap<NodeId, u32>) -> Pdc {
    let total = g.nodes.iter().filter(|(_, s)| s.kind == Kind::Sink).map(|(k, _)| arrival[k]).max().unwrap_or(0);
    let mut comp = BTreeMap::new();
    for e in g.edges.values() {
        let mut c = 0;
        if cfg.pdc && aligned(g, e, cfg, faults) {
            let have = if faults.has(Faults::PDC_LOCAL_ONLY) { lat(g, e.from) } else { arrival[&e.from] + lat(g, e.from) };
            c = arrival[&e.to].saturating_sub(have);
            if cfg.align_sinks && g.nodes[&e.to].kind == Kind::Sink {
                c += total - arrival[&e.to];
            }
        }
        comp.insert(e.id, c);
    }
    Pdc { arrival, comp, total }
}

/// Single pass over a topological order. Err if the dependency graph has a cycle.
pub fn pdc_dp(g: &Graph, cfg: &Config, faults: Faults) -> Result<Pdc, ()> {
    let order = g.topo_order().map_err(|_| ())?;
    let mut ins: BTreeMap<NodeId, Vec<&Edge>> = BTreeMap::new();
    for e in g.edges.values() {
        ins.entry(e.to).or_default().push(e);
    }
    let mut arrival: BTreeMap<NodeId, u32> = BTreeMap::new();
    for n in order {
        let mut a = 0;
        if let Some(es) = ins.get(&n) {
            for e in es {
                if !aligned(g, e, cfg, faults) {
                    continue;
                }
                let v = if faults.has(Faults::PDC_LOCAL_ONLY) { lat(g, e.from) } else { arrival[&e.from] + lat(g, e.from) };
                a = a.max(v);
            }
        }
        arrival.insert(n, a);
    }
    Ok(finish(g, cfg, faults, arrival))
}

/// Reference: enumerate every path explicitly (exponential; small graphs only).
pub fn pdc_paths(g: &Graph, cfg: &Config) -> Pdc {
    let faults = Faults::none();
    let mut out_edges: BTreeMap<NodeId, Vec<&Edge>> = BTreeMap::new();
    let mut has_in: BTreeSet<NodeId> = BTreeSet::new();
    for e in g.edges.values() {
        if aligned(g, e, cfg, faults) {
            out_edges.entry(e.from).or_default().push(e);
            has_in.insert(e.to);
        }
    }
    let mut arrival: BTreeMap<NodeId, u32> = g.nodes.keys().map(|k| (*k, 0)).collect();
    let mut budget: u64 = 50_000_000;
    // Depth-first walk from every node; `sum` is the latency accumulated
    // along the current path before reaching `n`.
    fn walk(g: &Graph, out: &BTreeMap<NodeId, Vec<&Edge>>, n: NodeId, sum: u32, arr: &mut BTreeMap<NodeId, u32>, budget: &mut u64, depth: usize) {
        *budget = budget.saturating_sub(1);
        assert!(*budget > 0, "path enumeration budget exceeded");
        assert!(depth <= g.nodes.len(), "cycle in aligned dependency graph");
        let a = arr.get_mut(&n).unwrap();
        if sum > *a {
            *a = sum;
        }
        if let Some(es) = out.get(&n) {
            for e in es {
                walk(g, out, e.to, sum + g.nodes[&n].reported_latency(), arr, budget, depth + 1);
            }
        }
    }
    for n in g.nodes.keys() {
        walk(g, &out_edges, *n, 0, &mut arrival, &mut budget, 0);
    }
    finish(g, cfg, faults, arrival)
}

/// Incremental update: `dirty` are nodes whose latency or in-edges changed
/// (including newly added nodes). Starting from them, arrivals are re-derived
/// in topological order and propagation stops where values do not change.
pub fn pdc_incremental(g: &Graph, cfg: &Config, prev: &Pdc, dirty: &BTreeSet<NodeId>) -> Pdc {
    let faults = Faults::none();
    let order = g.topo_order().expect("acyclic");
    let pos: BTreeMap<NodeId, usize> = order.iter().enumerate().map(|(i, n)| (*n, i)).collect();
    let mut ins: BTreeMap<NodeId, Vec<&Edge>> = BTreeMap::new();
    let mut outs: BTreeMap<NodeId, Vec<&Edge>> = BTreeMap::new();
    for e in g.edges.values() {
        if aligned(g, e, cfg, faults) {
            ins.entry(e.to).or_default().push(e);
            outs.entry(e.from).or_default().push(e);
        }
    }
    let mut arrival: BTreeMap<NodeId, u32> = BTreeMap::new();
    for n in g.nodes.keys() {
        arrival.insert(*n, *prev.arrival.get(n).unwrap_or(&0));
    }
    // Work list ordered by topological position.
    let mut work: BTreeSet<(usize, NodeId)> = BTreeSet::new();
    for d in dirty {
        if let Some(p) = pos.get(d) {
            work.insert((*p, *d));
            // A dirty node's latency affects its successors directly.
            if let Some(es) = outs.get(d) {
                for e in es {
                    work.insert((pos[&e.to], e.to));
                }
            }
        }
    }
    let mut visited = 0usize;
    while let Some(&(p, n)) = work.iter().next() {
        work.remove(&(p, n));
        visited += 1;
        let mut a = 0;
        if let Some(es) = ins.get(&n) {
            for e in es {
                a = a.max(arrival[&e.from] + lat(g, e.from));
            }
        }
        let changed = arrival[&n] != a || !prev.arrival.contains_key(&n);
        arrival.insert(n, a);
        if changed {
            if let Some(es) = outs.get(&n) {
                for e in es {
                    work.insert((pos[&e.to], e.to));
                }
            }
        }
    }
    let _ = visited;
    finish(g, cfg, faults, arrival)
}

/// Nodes whose latency or set of in-edges differ between two graphs.
pub fn dirty_nodes(old: &Graph, new: &Graph) -> BTreeSet<NodeId> {
    let mut d = BTreeSet::new();
    for (id, s) in &new.nodes {
        match old.nodes.get(id) {
            None => {
                d.insert(*id);
            }
            Some(o) => {
                if o.reported_latency() != s.reported_latency() || o.kind.tag() != s.kind.tag() {
                    d.insert(*id);
                }
            }
        }
    }
    for (id, e) in &new.edges {
        if old.edges.get(id).map(|o| o.from != e.from || o.to != e.to || o.port != e.port).unwrap_or(true) {
            d.insert(e.to);
        }
    }
    for (id, e) in &old.edges {
        if !new.edges.contains_key(id) && new.nodes.contains_key(&e.to) {
            d.insert(e.to);
        }
    }
    d
}
