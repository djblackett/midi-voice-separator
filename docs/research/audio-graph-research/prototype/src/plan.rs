//! Execution plans and the compiler that produces them.
//!
//! A `Plan` is an immutable schedule plus pre-allocated slots for processor
//! state. It is built entirely on the control thread. Nodes that already
//! exist in the running plan are represented by cheap placeholders; on
//! adoption the real-time thread *moves* their live state across
//! (`mig_nodes`), so no allocation, copying of large buffers, or destruction
//! happens in the callback. The retired plan, now holding the placeholders and
//! any removed processors, is sent back to the control thread to be dropped.

use crate::faults::Faults;
use crate::latency::pdc_dp;
use crate::model::{Effect, Graph, Kind, NodeId, Port, Target};
use crate::spec::{Config, Transition};
use std::collections::HashMap;
use std::sync::atomic::AtomicU32;

#[derive(Clone, Copy, Debug)]
pub struct ParamState {
    pub from: f32,
    pub to: f32,
    pub len: u32,
    pub k: u32,
    pub last: f32,
    pub step: f32,
}

impl ParamState {
    pub fn new(v: f32) -> Self {
        ParamState { from: v, to: v, len: 0, k: 0, last: v, step: 0.0 }
    }
    pub fn set(&mut self, to: f32, ramp: u32) {
        self.from = self.last;
        self.to = to;
        self.len = ramp;
        self.k = 0;
        self.step = if ramp > 0 { (to - self.from) / ramp as f32 } else { 0.0 };
    }
    #[inline(always)]
    pub fn next(&mut self, incremental: bool) -> f32 {
        if self.k >= self.len {
            self.last = self.to;
            return self.to;
        }
        self.k += 1;
        let v = if self.k == self.len {
            self.to
        } else if incremental {
            self.last + self.step
        } else {
            self.from + (self.to - self.from) * (self.k as f32 / self.len as f32)
        };
        self.last = v;
        v
    }
    #[inline(always)]
    pub fn steady(&self) -> bool {
        self.k >= self.len
    }
}

/// Compensation tap of one edge (delay read from the source's output history).
#[derive(Clone, Copy, Debug)]
pub struct Tap {
    pub cur: u32,
    pub old: u32,
    pub k: u32,
    pub fading: bool,
    pub changed_at: u64,
}

impl Tap {
    pub fn new(c: u32) -> Self {
        Tap { cur: c, old: c, k: 0, fading: false, changed_at: u64::MAX }
    }
    pub fn retarget(&mut self, c: u32, t: u64, mode: Transition, as_jump: bool) {
        let jump = as_jump || mode == Transition::Jump;
        if self.changed_at == t {
            self.cur = c;
            self.k = 0;
            self.fading = !jump && self.cur != self.old;
        } else if c != self.cur {
            self.old = self.cur;
            self.cur = c;
            self.k = 0;
            self.fading = !jump;
            self.changed_at = t;
        }
    }
}

pub enum KState {
    None,
    OnePole([f32; 2]),
    /// Own-clock delay line: write index advances only when not bypassed.
    Delay { buf: Vec<f32>, w: usize, cap: usize },
    /// Absolute-time input history.
    Latent { buf: Vec<f32>, cap: usize },
    Fb { buf: Vec<f32>, cap: usize },
    Comp(f32),
    /// Stand-in for live state that the real-time thread moves in on adoption.
    Placeholder,
}

impl KState {
    pub fn fresh(kind: &Kind, ch: usize, max_delay: u32, cfg: &Config) -> KState {
        match kind {
            Kind::OnePole => KState::OnePole([0.0; 2]),
            Kind::Delay => {
                let cap = cfg.delay_cap(max_delay);
                KState::Delay { buf: vec![0.0; cap * ch], w: 0, cap }
            }
            Kind::FbDelay => {
                let cap = cfg.delay_cap(max_delay);
                KState::Fb { buf: vec![0.0; cap * ch], cap }
            }
            Kind::Latent => {
                let cap = cfg.history_cap();
                KState::Latent { buf: vec![0.0; cap * ch], cap }
            }
            Kind::Compressor => KState::Comp(0.0),
            _ => KState::None,
        }
    }
    /// Bounded-time reset (memset of preallocated storage).
    pub fn reset_in_place(&mut self) {
        match self {
            KState::OnePole(y) => *y = [0.0; 2],
            KState::Delay { buf, w, .. } => {
                buf.iter_mut().for_each(|x| *x = 0.0);
                *w = 0;
            }
            KState::Latent { buf, .. } | KState::Fb { buf, .. } => buf.iter_mut().for_each(|x| *x = 0.0),
            KState::Comp(e) => *e = 0.0,
            _ => {}
        }
    }
}

pub struct NodeRt {
    pub id: NodeId,
    pub inc: u64,
    pub kind: Kind,
    pub ch: u8,
    pub params: [ParamState; 4],
    pub delay: u32,
    pub latency: u32,
    pub bypass: bool,
    pub mute: bool,
    pub st: KState,
    /// Output history, `ch * hist_cap` samples indexed by absolute time.
    pub ring: Vec<f32>,
}

impl NodeRt {
    pub fn placeholder() -> Self {
        NodeRt {
            id: 0,
            inc: 0,
            kind: Kind::Bus,
            ch: 0,
            params: [ParamState::new(0.0); 4],
            delay: 0,
            latency: 0,
            bypass: false,
            mute: false,
            st: KState::Placeholder,
            ring: Vec::new(),
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct EdgeRt {
    pub id: u32,
    pub src: u32,
    pub port: Port,
    pub src_ch: u8,
    pub gain: ParamState,
    pub tap: Tap,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Step {
    Proc(u32),
    FbRead(u32),
    FbWrite(u32),
}

#[derive(Clone, Copy, Debug)]
pub enum Patch {
    Param { slot: u32, idx: u8, value: f32, ramp: u32 },
    EdgeGain { slot: u32, value: f32, ramp: u32 },
    Delay { slot: u32, d: u32 },
    Latency { slot: u32, l: u32 },
    Flags { slot: u32, bypass: bool, mute: bool },
    Tap { slot: u32, comp: u32 },
    Reset { slot: u32 },
    ResetAll,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct CompileOpts {
    pub reuse_buffers: bool,
    /// Skip stateless nodes that cannot reach a sink or a stateful node.
    pub dead_node_elim: bool,
    pub parallel: bool,
}

pub struct Plan {
    pub version: u64,
    pub act_time: u64,
    pub nodes: Vec<NodeRt>,
    pub edges: Vec<EdgeRt>,
    pub in_off: Vec<u32>,
    pub in_list: Vec<u32>,
    pub has_side: Vec<bool>,
    pub live: Vec<bool>,
    pub steps: Vec<Step>,
    pub out_buf: Vec<u32>,
    pub bufs: Vec<f32>,
    pub mb: usize,
    pub hist_cap: usize,
    pub sink_col: Vec<u32>,
    pub max_chunk: usize,
    pub mig_nodes: Vec<(u32, u32)>,
    pub mig_edges: Vec<(u32, u32)>,
    pub transfers: Vec<(u32, u32)>,
    pub patches: Vec<Patch>,
    pub node_by_id: Vec<u32>,
    pub edge_by_id: Vec<u32>,
    pub mode: Transition,
    pub sr: f32,
    pub faults: Faults,
    pub nbufs: usize,
    // Task graph for the parallel executor (steps are tasks).
    pub succ_off: Vec<u32>,
    pub succ: Vec<u32>,
    pub indeg: Vec<u32>,
    pub pending: Vec<AtomicU32>,
    pub ready: Vec<AtomicU32>,
    pub arrive: Vec<AtomicU32>,
    pub arrive_off: Vec<u32>,
    pub arrive_n: Vec<AtomicU32>,
    pub task_of_slot: Vec<u32>,
    pub level_off: Vec<u32>,
    pub level_tasks: Vec<u32>,
}

/// What the control thread remembers about the last published plan.
#[derive(Clone, Debug, Default)]
pub struct Layout {
    pub nslots: usize,
    pub node: HashMap<u64, (u32, u32, u32, bool, bool)>, // inc -> (slot, delay, latency, bypass, mute)
    pub edge: HashMap<u64, (u32, u32)>,                  // edge inc -> (slot, comp)
}

pub struct CompileStats {
    pub nbufs: usize,
    pub nbufs_naive: usize,
}

pub fn compile(
    g: &Graph,
    cfg: &Config,
    prev: Option<&Layout>,
    fx: &[Effect],
    act_time: u64,
    version: u64,
    faults: Faults,
    opts: CompileOpts,
) -> (Box<Plan>, Layout) {
    // Order: topological (FbDelay out-edges cut). With the cycle-check fault a
    // cyclic graph may get here; append the leftovers in id order.
    let order: Vec<NodeId> = match g.topo_order() {
        Ok(o) => o,
        Err(left) => {
            let mut o: Vec<NodeId> = Vec::new();
            let leftset: std::collections::BTreeSet<_> = left.iter().copied().collect();
            // nodes not in cycles first, in id order (a valid prefix is not needed for the fault)
            for id in g.nodes.keys() {
                if !leftset.contains(id) {
                    o.push(*id);
                }
            }
            o.extend(left);
            o
        }
    };
    let n = order.len();
    let slot_of: HashMap<NodeId, u32> = order.iter().enumerate().map(|(i, id)| (*id, i as u32)).collect();
    let pdc = pdc_dp(g, cfg, faults).unwrap_or_default();
    let hist_cap = cfg.history_cap();
    let reset_all = faults.has(Faults::RESET_STATE_ON_SWAP);

    // Transfer chains within this compile: to_inc -> from_inc.
    let mut transfer_from: HashMap<u64, u64> = HashMap::new();
    for f in fx {
        if let Effect::Transfer { from_inc, to_inc, .. } = f {
            transfer_from.insert(*to_inc, *from_inc);
        }
    }

    let mut nodes = Vec::with_capacity(n);
    let mut mig_nodes = Vec::new();
    let mut transfers = Vec::new();
    let mut patches = Vec::new();
    for (slot, id) in order.iter().enumerate() {
        let s = &g.nodes[id];
        let carried = if reset_all { None } else { prev.and_then(|p| p.node.get(&s.inc)) };
        if let Some(&(old_slot, d, l, b, m)) = carried {
            let mut ph = NodeRt::placeholder();
            ph.id = *id;
            ph.inc = s.inc;
            ph.kind = s.kind.clone();
            ph.ch = s.ch;
            let src_slot = if faults.has(Faults::MIGRATE_BY_POSITION) && slot < prev.unwrap().nslots { slot as u32 } else { old_slot };
            mig_nodes.push((src_slot, slot as u32));
            nodes.push(ph);
            if d != s.delay {
                patches.push(Patch::Delay { slot: slot as u32, d: s.delay });
            }
            if l != s.latency {
                patches.push(Patch::Latency { slot: slot as u32, l: s.latency });
            }
            if b != s.bypass || m != s.mute {
                patches.push(Patch::Flags { slot: slot as u32, bypass: s.bypass, mute: s.mute });
            }
            continue;
        }
        let mut params = [ParamState::new(0.0); 4];
        for i in 0..4 {
            params[i] = ParamState::new(s.params[i]);
        }
        // Follow the transfer chain back to an incarnation in the running plan.
        let mut src_old = None;
        if !reset_all {
            let mut inc = s.inc;
            while let Some(&f) = transfer_from.get(&inc) {
                if let Some(&(os, ..)) = prev.and_then(|p| p.node.get(&f)) {
                    src_old = Some(os);
                    break;
                }
                inc = f;
            }
        }
        let (st, ring) = if src_old.is_some() {
            (KState::Placeholder, Vec::new())
        } else {
            let ring = if s.kind == Kind::Sink { Vec::new() } else { vec![0.0; hist_cap * s.ch as usize] };
            (KState::fresh(&s.kind, s.ch as usize, s.max_delay, cfg), ring)
        };
        if let Some(os) = src_old {
            transfers.push((slot as u32, os));
        }
        nodes.push(NodeRt {
            id: *id,
            inc: s.inc,
            kind: s.kind.clone(),
            ch: s.ch,
            params,
            delay: s.delay,
            latency: s.latency,
            bypass: s.bypass,
            mute: s.mute,
            st,
            ring,
        });
    }

    // Edges in id order (this is the normative summation order).
    let mut edges = Vec::with_capacity(g.edges.len());
    let mut mig_edges = Vec::new();
    let mut eslot_of: HashMap<u32, u32> = HashMap::new();
    for (eid, e) in &g.edges {
        let slot = edges.len() as u32;
        eslot_of.insert(*eid, slot);
        let c = pdc.comp.get(eid).copied().unwrap_or(0);
        let mut er = EdgeRt { id: *eid, src: slot_of[&e.from], port: e.port, src_ch: g.nodes[&e.from].ch, gain: ParamState::new(e.gain), tap: Tap::new(c) };
        if let Some(&(os, oc)) = if reset_all { None } else { prev.and_then(|p| p.edge.get(&e.inc)) } {
            mig_edges.push((os, slot));
            if oc != c {
                patches.push(Patch::Tap { slot, comp: c });
            }
            er.tap = Tap::new(oc);
        }
        edges.push(er);
    }
    // Effects (in operation order).
    for f in fx {
        match f {
            Effect::Param { target: Target::Node(id, idx), inc, value, ramp } => {
                if let (Some(s), Some(sl)) = (g.nodes.get(id), slot_of.get(id)) {
                    if s.inc == *inc {
                        patches.push(Patch::Param { slot: *sl, idx: *idx, value: *value, ramp: *ramp });
                    }
                }
            }
            Effect::Param { target: Target::Edge(id), inc, value, ramp } => {
                if let (Some(e), Some(sl)) = (g.edges.get(id), eslot_of.get(id)) {
                    if e.inc == *inc {
                        patches.push(Patch::EdgeGain { slot: *sl, value: *value, ramp: *ramp });
                    }
                }
            }
            Effect::Reset { node: Some(id), inc } => {
                if let (Some(s), Some(sl)) = (g.nodes.get(id), slot_of.get(id)) {
                    if s.inc == *inc {
                        patches.push(Patch::Reset { slot: *sl });
                    }
                }
            }
            Effect::Reset { node: None, .. } => patches.push(Patch::ResetAll),
            Effect::Transfer { .. } => {}
        }
    }

    // Input lists per node slot, ascending edge id (or descending for the fault).
    let mut in_lists: Vec<Vec<u32>> = vec![Vec::new(); n];
    for (eid, e) in &g.edges {
        in_lists[slot_of[&e.to] as usize].push(eslot_of[eid]);
    }
    if faults.has(Faults::REVERSE_SUM) {
        for l in in_lists.iter_mut() {
            l.reverse();
        }
    }
    let mut in_off = Vec::with_capacity(n + 1);
    let mut in_list = Vec::new();
    for l in &in_lists {
        in_off.push(in_list.len() as u32);
        in_list.extend_from_slice(l);
    }
    in_off.push(in_list.len() as u32);
    let has_side: Vec<bool> = (0..n).map(|s| in_lists[s].iter().any(|&e| edges[e as usize].port == Port::Side)).collect();

    // Steps: all FbDelay reads first, then the topological order.
    let mut steps = Vec::with_capacity(n + 4);
    for (slot, id) in order.iter().enumerate() {
        if g.nodes[id].kind == Kind::FbDelay {
            steps.push(Step::FbRead(slot as u32));
        }
    }
    for (slot, id) in order.iter().enumerate() {
        steps.push(if g.nodes[id].kind == Kind::FbDelay { Step::FbWrite(slot as u32) } else { Step::Proc(slot as u32) });
    }

    // Liveness for dead-node elimination.
    let mut live = vec![true; n];
    if opts.dead_node_elim || faults.has(Faults::DNE_STATEFUL) {
        let mut need = vec![false; n];
        for (slot, id) in order.iter().enumerate().rev() {
            let s = &g.nodes[id];
            let mut nd = s.kind == Kind::Sink || (!faults.has(Faults::DNE_STATEFUL) && s.kind.is_stateful());
            for e in g.edges.values().filter(|e| e.from == *id) {
                if need[slot_of[&e.to] as usize] {
                    nd = true;
                }
            }
            need[slot] = nd;
        }
        // FbDelay feedback: an FbDelay's sources matter if the FbDelay is needed;
        // iterate to a fixed point because FbDelay edges point backwards.
        loop {
            let mut changed = false;
            for e in g.edges.values() {
                let f = slot_of[&e.from] as usize;
                let t = slot_of[&e.to] as usize;
                if need[t] && !need[f] {
                    need[f] = true;
                    changed = true;
                }
            }
            if !changed {
                break;
            }
        }
        live = need;
    }

    // Buffer assignment. Position of each step that produces / consumes.
    let mb = cfg.max_block;
    let stride = 2 * mb;
    let mut def_step = vec![0usize; n];
    let mut consumer_steps: Vec<Vec<usize>> = vec![Vec::new(); n];
    for (si, st) in steps.iter().enumerate() {
        match st {
            Step::Proc(s) | Step::FbRead(s) => def_step[*s as usize] = si,
            Step::FbWrite(_) => {}
        }
    }
    for (si, st) in steps.iter().enumerate() {
        let s = match st {
            Step::Proc(s) | Step::FbWrite(s) => *s as usize,
            Step::FbRead(_) => continue,
        };
        for &e in &in_lists[s] {
            consumer_steps[edges[e as usize].src as usize].push(si);
        }
    }
    let mut out_buf = vec![0u32; n];
    let nbufs;
    if opts.reuse_buffers && !opts.parallel {
        // Greedy interval allocation over the step sequence.
        let mut last_use = vec![0usize; n];
        for s in 0..n {
            let mut c = consumer_steps[s].clone();
            c.sort_unstable();
            let lu = if faults.has(Faults::FREE_BUFFER_EARLY) && c.len() >= 2 { c[c.len() - 2] } else { c.last().copied().unwrap_or(def_step[s]) };
            last_use[s] = lu.max(def_step[s]);
        }
        let mut free: Vec<u32> = Vec::new();
        let mut count = 0u32;
        let mut release_at: Vec<Vec<u32>> = vec![Vec::new(); steps.len()];
        for (si, st) in steps.iter().enumerate() {
            if let Step::Proc(s) | Step::FbRead(s) = st {
                let b = free.pop().unwrap_or_else(|| {
                    count += 1;
                    count - 1
                });
                out_buf[*s as usize] = b;
                release_at[last_use[*s as usize]].push(b);
            }
            for b in std::mem::take(&mut release_at[si]) {
                free.push(b);
            }
        }
        nbufs = count as usize;
    } else {
        for s in 0..n {
            out_buf[s] = s as u32;
        }
        nbufs = n;
    }
    let bufs = vec![0.0f32; nbufs.max(1) * stride];

    let mut sink_col = vec![u32::MAX; n];
    for (i, sid) in cfg.sink_columns.iter().enumerate() {
        if let Some(sl) = slot_of.get(sid) {
            if g.nodes[sid].kind == Kind::Sink {
                sink_col[*sl as usize] = i as u32;
            }
        }
    }
    let mut max_chunk = usize::MAX;
    if !faults.has(Faults::IGNORE_FB_CHUNKING) {
        for s in g.nodes.values() {
            if s.kind == Kind::FbDelay {
                max_chunk = max_chunk.min(s.delay.max(1) as usize);
            }
        }
    }
    let max_id = g.nodes.keys().copied().max().unwrap_or(0) as usize;
    let mut node_by_id = vec![u32::MAX; max_id + 1];
    for (id, sl) in &slot_of {
        node_by_id[*id as usize] = *sl;
    }
    let max_eid = g.edges.keys().copied().max().unwrap_or(0) as usize;
    let mut edge_by_id = vec![u32::MAX; max_eid + 1];
    for (id, sl) in &eslot_of {
        edge_by_id[*id as usize] = *sl;
    }

    // Task graph: task index = step index.
    let nt = steps.len();
    let mut task_of_slot = vec![u32::MAX; n];
    let mut fbread_of_slot = vec![u32::MAX; n];
    for (ti, st) in steps.iter().enumerate() {
        match st {
            Step::Proc(s) | Step::FbWrite(s) => task_of_slot[*s as usize] = ti as u32,
            Step::FbRead(s) => fbread_of_slot[*s as usize] = ti as u32,
        }
    }
    // producer task of a node's output: FbRead for FbDelay, else its Proc.
    let producer = |s: usize| if fbread_of_slot[s] != u32::MAX { fbread_of_slot[s] } else { task_of_slot[s] };
    let mut preds: Vec<Vec<u32>> = vec![Vec::new(); nt];
    for (ti, st) in steps.iter().enumerate() {
        match st {
            Step::Proc(s) | Step::FbWrite(s) => {
                for &e in &in_lists[*s as usize] {
                    let p = producer(edges[e as usize].src as usize);
                    // Steps are a topological order for valid graphs; dropping
                    // backward dependencies only matters for the cycle-check
                    // fault, where it prevents a deadlock in the worker pool.
                    if (p as usize) < ti && !preds[ti].contains(&p) {
                        preds[ti].push(p);
                    }
                }
                if let Step::FbWrite(_) = st {
                    let r = fbread_of_slot[*s as usize];
                    if !preds[ti].contains(&r) {
                        preds[ti].push(r);
                    }
                }
            }
            Step::FbRead(_) => {}
        }
    }
    let mut succs: Vec<Vec<u32>> = vec![Vec::new(); nt];
    for (ti, ps) in preds.iter().enumerate() {
        for &p in ps {
            succs[p as usize].push(ti as u32);
        }
    }
    let mut succ_off = Vec::with_capacity(nt + 1);
    let mut succ = Vec::new();
    for s in &succs {
        succ_off.push(succ.len() as u32);
        succ.extend_from_slice(s);
    }
    succ_off.push(succ.len() as u32);
    let indeg: Vec<u32> = preds.iter().map(|p| p.len() as u32).collect();
    let mut arrive_off = Vec::with_capacity(nt + 1);
    let mut acc = 0u32;
    for p in &preds {
        arrive_off.push(acc);
        acc += p.len() as u32;
    }
    arrive_off.push(acc);
    // Levels (longest distance from a task with no predecessors).
    let mut level = vec![0u32; nt];
    for ti in 0..nt {
        // steps are already a topological order of the task graph
        for &p in &preds[ti] {
            level[ti] = level[ti].max(level[p as usize] + 1);
        }
    }
    let nlev = level.iter().copied().max().map(|x| x + 1).unwrap_or(0) as usize;
    let mut by_level: Vec<Vec<u32>> = vec![Vec::new(); nlev];
    for (ti, l) in level.iter().enumerate() {
        by_level[*l as usize].push(ti as u32);
    }
    let mut level_off = Vec::new();
    let mut level_tasks = Vec::new();
    for l in &by_level {
        level_off.push(level_tasks.len() as u32);
        level_tasks.extend_from_slice(l);
    }
    level_off.push(level_tasks.len() as u32);

    let mut layout = Layout { nslots: n, ..Default::default() };
    for (slot, id) in order.iter().enumerate() {
        let s = &g.nodes[id];
        layout.node.insert(s.inc, (slot as u32, s.delay, s.latency, s.bypass, s.mute));
    }
    for (eid, e) in &g.edges {
        layout.edge.insert(e.inc, (eslot_of[eid], pdc.comp.get(eid).copied().unwrap_or(0)));
    }

    let plan = Box::new(Plan {
        version,
        act_time,
        nodes,
        edges,
        in_off,
        in_list,
        has_side,
        live,
        steps,
        out_buf,
        bufs,
        mb,
        hist_cap,
        sink_col,
        max_chunk,
        mig_nodes,
        mig_edges,
        transfers,
        patches,
        node_by_id,
        edge_by_id,
        mode: cfg.transition,
        sr: cfg.sample_rate,
        faults,
        nbufs,
        succ_off,
        succ,
        indeg,
        pending: (0..nt).map(|_| AtomicU32::new(0)).collect(),
        ready: (0..nt).map(|_| AtomicU32::new(u32::MAX)).collect(),
        arrive: (0..acc).map(|_| AtomicU32::new(0)).collect(),
        arrive_off,
        arrive_n: (0..nt).map(|_| AtomicU32::new(0)).collect(),
        task_of_slot,
        level_off,
        level_tasks,
    });
    (plan, layout)
}

impl Plan {
    /// Length of the critical path (in tasks) and number of tasks.
    pub fn parallelism(&self) -> (usize, usize) {
        (self.level_off.len().saturating_sub(1), self.steps.len())
    }
}
