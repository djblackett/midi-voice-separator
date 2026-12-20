//! The graph *document*: the authoritative, non-real-time description of the
//! audio graph, the edit operations, and validation. A transaction is applied
//! to a copy and committed only if every operation succeeds and the final
//! graph is valid (all-or-nothing). Intermediate states inside a transaction
//! may be invalid (e.g. while rerouting); only the post-state is checked.

use crate::faults::Faults;
use crate::spec::Config;
use std::collections::{BTreeMap, BTreeSet};

pub type NodeId = u32;
pub type EdgeId = u32;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Port {
    Main,
    Side,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Kind {
    /// Deterministic noise, a pure function of (seed, sample index, channel).
    Noise { seed: u64 },
    Sine { freq: f32 },
    /// 1.0 at sample `at`, else 0.
    Impulse { at: u64 },
    /// Constant 1.0 (times amplitude).
    Dc,
    Gain,
    /// Mono in, stereo out: L = x(1-p), R = x p.
    Pan,
    /// y = y1 + a (x - y1), per channel.
    OnePole,
    /// Intentional delay of `delay` samples (not reported as latency).
    Delay,
    /// Delay that may close a feedback cycle; requires delay >= 1.
    FbDelay,
    /// Models a look-ahead plugin: y = drive * x[n - latency]; reports `latency`.
    Latent,
    /// Envelope-follower compressor with optional sidechain key.
    Compressor,
    /// Ring modulator: y = main * side.
    Mul,
    Bus,
    /// Output probe; its input is the recorded output.
    Sink,
}

impl Kind {
    pub fn tag(&self) -> u8 {
        match self {
            Kind::Noise { .. } => 0,
            Kind::Sine { .. } => 1,
            Kind::Impulse { .. } => 2,
            Kind::Dc => 3,
            Kind::Gain => 4,
            Kind::Pan => 5,
            Kind::OnePole => 6,
            Kind::Delay => 7,
            Kind::FbDelay => 8,
            Kind::Latent => 9,
            Kind::Compressor => 10,
            Kind::Mul => 11,
            Kind::Bus => 12,
            Kind::Sink => 13,
        }
    }
    pub fn is_source(&self) -> bool {
        matches!(self, Kind::Noise { .. } | Kind::Sine { .. } | Kind::Impulse { .. } | Kind::Dc)
    }
    /// Processors whose output depends on past input (bypass freezes them).
    pub fn is_stateful(&self) -> bool {
        matches!(self, Kind::OnePole | Kind::Delay | Kind::FbDelay | Kind::Latent | Kind::Compressor)
    }
    pub fn has_side(&self) -> bool {
        matches!(self, Kind::Compressor | Kind::Mul)
    }
    pub fn nparams(&self) -> usize {
        match self {
            Kind::Noise { .. } | Kind::Sine { .. } | Kind::Impulse { .. } | Kind::Dc => 1,
            Kind::Gain | Kind::Pan | Kind::OnePole | Kind::Latent => 1,
            Kind::Compressor => 4,
            _ => 0,
        }
    }
    pub fn default_params(&self) -> [f32; 4] {
        match self {
            Kind::Noise { .. } => [0.5, 0.0, 0.0, 0.0],
            Kind::Pan => [0.5, 0.0, 0.0, 0.0],
            Kind::OnePole => [0.2, 0.0, 0.0, 0.0],
            Kind::Compressor => [0.3, 4.0, 0.2, 0.01],
            k if k.nparams() == 1 => [1.0, 0.0, 0.0, 0.0],
            _ => [0.0; 4],
        }
    }
}

/// What the caller supplies when creating or replacing a node.
#[derive(Clone, Debug, PartialEq)]
pub struct NodeInit {
    pub kind: Kind,
    pub ch: u8,
    pub params: Option<[f32; 4]>,
    pub delay: u32,
    pub max_delay: u32,
    pub latency: u32,
}

impl NodeInit {
    pub fn new(kind: Kind, ch: u8) -> Self {
        NodeInit { kind, ch, params: None, delay: 0, max_delay: 0, latency: 0 }
    }
    pub fn params(mut self, p: &[f32]) -> Self {
        let mut a = self.kind.default_params();
        a[..p.len()].copy_from_slice(p);
        self.params = Some(a);
        self
    }
    pub fn delay(mut self, d: u32, max: u32) -> Self {
        self.delay = d;
        self.max_delay = max;
        self
    }
    pub fn latency(mut self, l: u32) -> Self {
        self.latency = l;
        self
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct NodeSpec {
    pub kind: Kind,
    pub ch: u8,
    /// Current *target* values of the parameters.
    pub params: [f32; 4],
    pub delay: u32,
    pub max_delay: u32,
    pub latency: u32,
    pub bypass: bool,
    pub mute: bool,
    /// Identity of the processor instance. A new incarnation means new state.
    pub inc: u64,
}

impl NodeSpec {
    /// Channels expected on an input port.
    pub fn in_ch(&self, port: Port) -> u8 {
        match (port, &self.kind) {
            (Port::Main, Kind::Pan) => 1,
            _ => self.ch,
        }
    }
    pub fn out_ch(&self) -> u8 {
        self.ch
    }
    pub fn reported_latency(&self) -> u32 {
        if self.kind == Kind::Latent {
            self.latency
        } else {
            0
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Edge {
    pub id: EdgeId,
    pub from: NodeId,
    pub to: NodeId,
    pub port: Port,
    /// Target gain (send level).
    pub gain: f32,
    pub inc: u64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Target {
    Node(NodeId, u8),
    Edge(EdgeId),
}

#[derive(Clone, Debug, PartialEq)]
pub enum Op {
    AddNode { id: NodeId, init: NodeInit },
    RemoveNode { id: NodeId },
    Connect { id: EdgeId, from: NodeId, to: NodeId, port: Port, gain: f32 },
    Disconnect { id: EdgeId },
    SetParam { node: NodeId, idx: u8, value: f32, ramp: u32 },
    SetEdgeGain { edge: EdgeId, value: f32, ramp: u32 },
    SetDelay { node: NodeId, delay: u32 },
    SetLatency { node: NodeId, latency: u32 },
    SetBypass { node: NodeId, on: bool },
    SetMute { node: NodeId, on: bool },
    /// Same identity (id), new processor. With `transfer`, compatible state
    /// (same kind and channel count) is carried over; otherwise state is fresh.
    Replace { node: NodeId, init: NodeInit, transfer: bool },
    /// Reset one processor's internal state, or (None) everything: processor
    /// state, output histories and compensation transitions.
    ResetState { node: Option<NodeId> },
}

#[derive(Clone, Debug, PartialEq)]
pub struct Txn {
    pub time: u64,
    pub ops: Vec<Op>,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Effect {
    Param { target: Target, inc: u64, value: f32, ramp: u32 },
    Reset { node: Option<NodeId>, inc: u64 },
    /// State of incarnation `from_inc` moves to `to_inc` (same node id).
    Transfer { node: NodeId, from_inc: u64, to_inc: u64 },
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Invalid {
    DuplicateNode(NodeId),
    DuplicateEdge(EdgeId),
    UnknownNode(NodeId),
    UnknownEdge(EdgeId),
    BadChannels(String),
    BadPort(EdgeId),
    SelfLoop(EdgeId),
    EdgeIntoSource(EdgeId),
    EdgeFromSink(EdgeId),
    BadParam(String),
    DelayOutOfRange(NodeId),
    LatencyOutOfRange(NodeId),
    CompensationOutOfRange(u32),
    DelayFreeCycle(Vec<NodeId>),
    BadBypass(NodeId),
    WrongKind(NodeId),
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Graph {
    pub nodes: BTreeMap<NodeId, NodeSpec>,
    pub edges: BTreeMap<EdgeId, Edge>,
    pub next_inc: u64,
}

fn check_init(init: &NodeInit, id: NodeId, cfg: &Config) -> Result<(), Invalid> {
    if init.ch != 1 && init.ch != 2 {
        return Err(Invalid::BadChannels(format!("node {id}: ch {}", init.ch)));
    }
    if init.kind == Kind::Pan && init.ch != 2 {
        return Err(Invalid::BadChannels(format!("pan {id} must be stereo")));
    }
    if let Some(p) = init.params {
        if p.iter().any(|x| !x.is_finite()) {
            return Err(Invalid::BadParam(format!("node {id}")));
        }
    }
    match init.kind {
        Kind::Delay | Kind::FbDelay => {
            if init.max_delay > cfg.max_delay || init.delay > init.max_delay {
                return Err(Invalid::DelayOutOfRange(id));
            }
            if init.kind == Kind::FbDelay && init.delay < 1 {
                return Err(Invalid::DelayOutOfRange(id));
            }
        }
        Kind::Latent => {
            if init.latency > cfg.max_latency {
                return Err(Invalid::LatencyOutOfRange(id));
            }
        }
        _ => {}
    }
    Ok(())
}

impl Graph {
    pub fn spec_from(&mut self, init: &NodeInit) -> NodeSpec {
        let inc = self.next_inc;
        self.next_inc += 1;
        NodeSpec {
            kind: init.kind.clone(),
            ch: init.ch,
            params: init.params.unwrap_or_else(|| init.kind.default_params()),
            delay: init.delay,
            max_delay: init.max_delay,
            latency: init.latency,
            bypass: false,
            mute: false,
            inc,
        }
    }

    fn node(&self, id: NodeId) -> Result<&NodeSpec, Invalid> {
        self.nodes.get(&id).ok_or(Invalid::UnknownNode(id))
    }

    pub fn apply_op(&mut self, op: &Op, cfg: &Config, fx: &mut Vec<Effect>) -> Result<(), Invalid> {
        match op {
            Op::AddNode { id, init } => {
                if self.nodes.contains_key(id) {
                    return Err(Invalid::DuplicateNode(*id));
                }
                check_init(init, *id, cfg)?;
                let s = self.spec_from(init);
                self.nodes.insert(*id, s);
            }
            Op::RemoveNode { id } => {
                self.node(*id)?;
                self.nodes.remove(id);
                self.edges.retain(|_, e| e.from != *id && e.to != *id);
            }
            Op::Connect { id, from, to, port, gain } => {
                if self.edges.contains_key(id) {
                    return Err(Invalid::DuplicateEdge(*id));
                }
                self.node(*from)?;
                self.node(*to)?;
                if !gain.is_finite() {
                    return Err(Invalid::BadParam(format!("edge {id}")));
                }
                let inc = self.next_inc;
                self.next_inc += 1;
                self.edges.insert(*id, Edge { id: *id, from: *from, to: *to, port: *port, gain: *gain, inc });
            }
            Op::Disconnect { id } => {
                if self.edges.remove(id).is_none() {
                    return Err(Invalid::UnknownEdge(*id));
                }
            }
            Op::SetParam { node, idx, value, ramp } => {
                let n = self.nodes.get_mut(node).ok_or(Invalid::UnknownNode(*node))?;
                if (*idx as usize) >= n.kind.nparams() || !value.is_finite() {
                    return Err(Invalid::BadParam(format!("node {node} idx {idx}")));
                }
                n.params[*idx as usize] = *value;
                fx.push(Effect::Param { target: Target::Node(*node, *idx), inc: n.inc, value: *value, ramp: *ramp });
            }
            Op::SetEdgeGain { edge, value, ramp } => {
                let e = self.edges.get_mut(edge).ok_or(Invalid::UnknownEdge(*edge))?;
                if !value.is_finite() {
                    return Err(Invalid::BadParam(format!("edge {edge}")));
                }
                e.gain = *value;
                fx.push(Effect::Param { target: Target::Edge(*edge), inc: e.inc, value: *value, ramp: *ramp });
            }
            Op::SetDelay { node, delay } => {
                let n = self.nodes.get_mut(node).ok_or(Invalid::UnknownNode(*node))?;
                if !matches!(n.kind, Kind::Delay | Kind::FbDelay) {
                    return Err(Invalid::WrongKind(*node));
                }
                if *delay > n.max_delay || (n.kind == Kind::FbDelay && *delay < 1) {
                    return Err(Invalid::DelayOutOfRange(*node));
                }
                n.delay = *delay;
            }
            Op::SetLatency { node, latency } => {
                let n = self.nodes.get_mut(node).ok_or(Invalid::UnknownNode(*node))?;
                if n.kind != Kind::Latent {
                    return Err(Invalid::WrongKind(*node));
                }
                if *latency > cfg.max_latency {
                    return Err(Invalid::LatencyOutOfRange(*node));
                }
                n.latency = *latency;
            }
            Op::SetBypass { node, on } => {
                let n = self.nodes.get_mut(node).ok_or(Invalid::UnknownNode(*node))?;
                if n.kind.is_source() || n.kind == Kind::FbDelay {
                    return Err(Invalid::BadBypass(*node));
                }
                n.bypass = *on;
            }
            Op::SetMute { node, on } => {
                let n = self.nodes.get_mut(node).ok_or(Invalid::UnknownNode(*node))?;
                n.mute = *on;
            }
            Op::Replace { node, init, transfer } => {
                let old = self.node(*node)?.clone();
                check_init(init, *node, cfg)?;
                let mut s = self.spec_from(init);
                s.bypass = old.bypass && !(s.kind.is_source() || s.kind == Kind::FbDelay);
                s.mute = old.mute;
                if *transfer && compatible(&old, &s) {
                    fx.push(Effect::Transfer { node: *node, from_inc: old.inc, to_inc: s.inc });
                }
                self.nodes.insert(*node, s);
            }
            Op::ResetState { node } => {
                let inc = match node {
                    Some(id) => self.node(*id)?.inc,
                    None => 0,
                };
                fx.push(Effect::Reset { node: *node, inc });
            }
        }
        Ok(())
    }

    /// Apply a transaction atomically. On error `self` is unchanged.
    pub fn apply_txn(&mut self, ops: &[Op], cfg: &Config, faults: Faults) -> Result<Vec<Effect>, Invalid> {
        let mut g = self.clone();
        let mut fx = Vec::new();
        for op in ops {
            g.apply_op(op, cfg, &mut fx)?;
        }
        g.validate(cfg, faults)?;
        *self = g;
        Ok(fx)
    }

    /// An edge whose source is an FbDelay does not create a same-sample
    /// dependency (the FbDelay output at n depends only on inputs <= n - d).
    pub fn is_fb_edge(&self, e: &Edge) -> bool {
        self.nodes.get(&e.from).map(|n| n.kind == Kind::FbDelay).unwrap_or(false)
    }

    pub fn in_edges(&self, id: NodeId) -> impl Iterator<Item = &Edge> {
        self.edges.values().filter(move |e| e.to == id)
    }

    /// Topological order of the dependency graph (FbDelay out-edges cut).
    /// Ties are broken by node id. Err contains nodes left in cycles.
    pub fn topo_order(&self) -> Result<Vec<NodeId>, Vec<NodeId>> {
        let mut indeg: BTreeMap<NodeId, usize> = self.nodes.keys().map(|k| (*k, 0)).collect();
        let mut succ: BTreeMap<NodeId, Vec<NodeId>> = BTreeMap::new();
        for e in self.edges.values() {
            if self.is_fb_edge(e) {
                continue;
            }
            *indeg.get_mut(&e.to).unwrap() += 1;
            succ.entry(e.from).or_default().push(e.to);
        }
        let mut ready: BTreeSet<NodeId> = indeg.iter().filter(|(_, d)| **d == 0).map(|(k, _)| *k).collect();
        let mut out = Vec::with_capacity(self.nodes.len());
        while let Some(&n) = ready.iter().next() {
            ready.remove(&n);
            out.push(n);
            if let Some(ss) = succ.get(&n) {
                for s in ss {
                    let d = indeg.get_mut(s).unwrap();
                    *d -= 1;
                    if *d == 0 {
                        ready.insert(*s);
                    }
                }
            }
        }
        if out.len() == self.nodes.len() {
            Ok(out)
        } else {
            let done: BTreeSet<_> = out.iter().copied().collect();
            Err(self.nodes.keys().filter(|k| !done.contains(k)).copied().collect())
        }
    }

    pub fn validate(&self, cfg: &Config, faults: Faults) -> Result<(), Invalid> {
        for e in self.edges.values() {
            let from = self.node(e.from)?;
            let to = self.node(e.to)?;
            if e.from == e.to {
                return Err(Invalid::SelfLoop(e.id));
            }
            if from.kind == Kind::Sink {
                return Err(Invalid::EdgeFromSink(e.id));
            }
            if to.kind.is_source() {
                return Err(Invalid::EdgeIntoSource(e.id));
            }
            if e.port == Port::Side && !to.kind.has_side() {
                return Err(Invalid::BadPort(e.id));
            }
            let want = to.in_ch(e.port);
            if from.out_ch() != want && from.out_ch() != 1 {
                return Err(Invalid::BadChannels(format!("edge {}: {} -> {}", e.id, from.out_ch(), want)));
            }
        }
        if !faults.has(Faults::SKIP_CYCLE_CHECK) {
            if let Err(cyc) = self.topo_order() {
                return Err(Invalid::DelayFreeCycle(cyc));
            }
        }
        if cfg.pdc {
            if let Ok(p) = crate::latency::pdc_dp(self, cfg, Faults::none()) {
                let worst = p.comp.values().copied().max().unwrap_or(0).max(p.total);
                if worst > cfg.max_latency {
                    return Err(Invalid::CompensationOutOfRange(worst));
                }
            }
        }
        Ok(())
    }
}

/// State can be carried from `a` to `b` when the processor kind and channel
/// layout match (and, for delay lines, the capacity matches).
pub fn compatible(a: &NodeSpec, b: &NodeSpec) -> bool {
    a.kind.tag() == b.kind.tag() && a.ch == b.ch && a.max_delay == b.max_delay
}

/// Convenience constructors for "sugar" edits that expand to primitive ops.
pub mod sugar {
    use super::*;

    /// Move an insert `node` (currently between `a -> node -> b`) to sit
    /// between `c -> node -> d`. Identity, and therefore state, is kept.
    pub fn move_insert(g: &Graph, node: NodeId, new_in: (EdgeId, NodeId), new_out: (EdgeId, NodeId), bridge: Option<EdgeId>) -> Vec<Op> {
        let mut ops = Vec::new();
        let ins: Vec<Edge> = g.edges.values().filter(|e| e.to == node && e.port == Port::Main).cloned().collect();
        let outs: Vec<Edge> = g.edges.values().filter(|e| e.from == node).cloned().collect();
        for e in ins.iter().chain(outs.iter()) {
            ops.push(Op::Disconnect { id: e.id });
        }
        if let (Some(b), Some(i), Some(o)) = (bridge, ins.first(), outs.first()) {
            ops.push(Op::Connect { id: b, from: i.from, to: o.to, port: o.port, gain: 1.0 });
        }
        ops.push(Op::Connect { id: new_in.0, from: new_in.1, to: node, port: Port::Main, gain: 1.0 });
        ops.push(Op::Connect { id: new_out.0, from: node, to: new_out.1, port: Port::Main, gain: 1.0 });
        ops
    }

    /// Tail policies for removal. Returns the transactions to commit, in order.
    #[derive(Clone, Copy, Debug)]
    pub enum Tail {
        Cut,
        /// Ramp all outgoing edge gains to 0 over n samples, then remove.
        FadeOut(u32),
        /// Disconnect inputs now, let the processor ring out for n samples, then remove.
        RingOut(u32),
    }

    pub fn remove_with_tail(g: &Graph, node: NodeId, t: u64, tail: Tail) -> Vec<Txn> {
        match tail {
            Tail::Cut => vec![Txn { time: t, ops: vec![Op::RemoveNode { id: node }] }],
            Tail::FadeOut(n) => {
                let ops = g.edges.values().filter(|e| e.from == node).map(|e| Op::SetEdgeGain { edge: e.id, value: 0.0, ramp: n }).collect();
                vec![Txn { time: t, ops }, Txn { time: t + n as u64, ops: vec![Op::RemoveNode { id: node }] }]
            }
            Tail::RingOut(n) => {
                let ops = g.edges.values().filter(|e| e.to == node).map(|e| Op::Disconnect { id: e.id }).collect();
                vec![Txn { time: t, ops }, Txn { time: t + n as u64, ops: vec![Op::RemoveNode { id: node }] }]
            }
        }
    }
}
