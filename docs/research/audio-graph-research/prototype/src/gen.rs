//! Random generators for graphs, edit sequences, parameter events and
//! invalid transactions. Every case is reproducible from its seed.

use crate::faults::Faults;
use crate::model::{sugar, Graph, Kind, NodeId, NodeInit, Op, Port, Txn};
use crate::reference::ParamEvent;
use crate::rng::Rng;
use crate::scenario::Scenario;
use crate::spec::{Config, Transition};

pub const SINK_A: NodeId = 1000;
pub const SINK_B: NodeId = 1001;
pub const MASTER: NodeId = 1;
pub const AUX: NodeId = 2;
pub const GROUP: NodeId = 3;

#[derive(Clone, Debug)]
pub struct GenCfg {
    pub max_tracks: usize,
    pub feedback: bool,
    pub latency: bool,
    pub sidechain: bool,
    pub edits: usize,
    pub events: usize,
    pub len: u64,
    pub invalid_rate: f64,
    pub max_lat: u32,
}

impl Default for GenCfg {
    fn default() -> Self {
        GenCfg { max_tracks: 4, feedback: true, latency: true, sidechain: true, edits: 20, events: 20, len: 6000, invalid_rate: 0.1, max_lat: 300 }
    }
}

pub struct Gen {
    pub rng: Rng,
    pub g: Graph,
    pub cfg: Config,
    next_node: NodeId,
    next_edge: u32,
    pub ever_nodes: Vec<NodeId>,
    pub ever_edges: Vec<u32>,
    /// Node ids in this range are never touched by `edit`.
    pub protected: (NodeId, NodeId),
}

impl Gen {
    pub fn new(seed: u64, cfg: Config) -> Self {
        Gen { rng: Rng::new(seed), g: Graph::default(), cfg, next_node: 10, next_edge: 1, ever_nodes: Vec::new(), ever_edges: Vec::new(), protected: (u32::MAX, u32::MAX) }
    }
    pub fn nid(&mut self) -> NodeId {
        let n = self.next_node;
        self.next_node += 1;
        if self.next_node == SINK_A {
            self.next_node = SINK_B + 1;
        }
        self.ever_nodes.push(n);
        n
    }
    pub fn eid(&mut self) -> u32 {
        let e = self.next_edge;
        self.next_edge += 1;
        self.ever_edges.push(e);
        e
    }
    fn conn(&mut self, ops: &mut Vec<Op>, from: NodeId, to: NodeId, port: Port, gain: f32) -> u32 {
        let id = self.eid();
        ops.push(Op::Connect { id, from, to, port, gain });
        id
    }
    fn source_init(&mut self, ch: u8) -> NodeInit {
        let k = match self.rng.usize(0, 5) {
            0 | 1 => Kind::Noise { seed: self.rng.next_u64() },
            2 => Kind::Sine { freq: self.rng.f32(30.0, 3000.0) },
            3 => Kind::Impulse { at: self.rng.range(0, 3000) },
            4 => Kind::Dc,
            _ => Kind::Noise { seed: self.rng.next_u64() },
        };
        let amp = self.rng.f32(0.1, 0.8);
        NodeInit::new(k, ch).params(&[amp])
    }
    pub fn insert_init(&mut self, ch: u8, gc: &GenCfg) -> NodeInit {
        let n = if gc.latency { 5 } else { 4 };
        match self.rng.usize(0, n) {
            0 => NodeInit::new(Kind::Gain, ch).params(&[self.rng.f32(0.2, 1.5)]),
            1 => NodeInit::new(Kind::OnePole, ch).params(&[self.rng.f32(0.01, 0.9)]),
            2 => {
                let max = self.rng.range(1, 600) as u32;
                NodeInit::new(Kind::Delay, ch).delay(self.rng.range(0, max as u64) as u32, max)
            }
            3 => NodeInit::new(Kind::Compressor, ch).params(&[self.rng.f32(0.05, 0.5), self.rng.f32(1.0, 8.0), self.rng.f32(0.05, 0.5), self.rng.f32(0.001, 0.05)]),
            4 => NodeInit::new(Kind::Bus, ch),
            _ => NodeInit::new(Kind::Latent, ch).latency(self.rng.range(0, gc.max_lat as u64) as u32).params(&[self.rng.f32(0.5, 1.2)]),
        }
    }

    /// Build a track: source -> inserts -> [pan] -> destination (+ optional send).
    pub fn track_ops(&mut self, gc: &GenCfg, dest: NodeId, ops: &mut Vec<Op>) -> Vec<NodeId> {
        let ch = if self.rng.chance(0.5) { 1 } else { 2 };
        let src = self.nid();
        let si = self.source_init(ch);
        ops.push(Op::AddNode { id: src, init: si });
        let mut chain = vec![src];
        let mut last = src;
        for _ in 0..self.rng.usize(0, 3) {
            let id = self.nid();
            let init = self.insert_init(ch, gc);
            ops.push(Op::AddNode { id, init });
            self.conn(ops, last, id, Port::Main, 1.0);
            chain.push(id);
            last = id;
        }
        if ch == 1 && self.rng.chance(0.6) {
            let id = self.nid();
            ops.push(Op::AddNode { id, init: NodeInit::new(Kind::Pan, 2).params(&[self.rng.f32(0.0, 1.0)]) });
            self.conn(ops, last, id, Port::Main, 1.0);
            chain.push(id);
            last = id;
        }
        let g = self.rng.f32(0.3, 1.0);
        self.conn(ops, last, dest, Port::Main, g);
        if self.rng.chance(0.4) {
            let g = self.rng.f32(0.1, 0.7);
            self.conn(ops, last, AUX, Port::Main, g);
        }
        chain
    }

    pub fn initial(&mut self, gc: &GenCfg) -> Vec<Op> {
        let mut ops = vec![
            Op::AddNode { id: SINK_A, init: NodeInit::new(Kind::Sink, 2) },
            Op::AddNode { id: SINK_B, init: NodeInit::new(Kind::Sink, 2) },
            Op::AddNode { id: MASTER, init: NodeInit::new(Kind::Bus, 2) },
            Op::AddNode { id: AUX, init: NodeInit::new(Kind::Bus, 2) },
            Op::AddNode { id: GROUP, init: NodeInit::new(Kind::Bus, 2) },
        ];
        self.conn(&mut ops, MASTER, SINK_A, Port::Main, 1.0);
        self.conn(&mut ops, AUX, MASTER, Port::Main, 0.8);
        self.conn(&mut ops, AUX, SINK_B, Port::Main, 1.0);
        self.conn(&mut ops, GROUP, MASTER, Port::Main, 1.0);
        if gc.feedback && self.rng.chance(0.7) {
            let fb = self.nid();
            let d = self.rng.range(1, 300) as u32;
            ops.push(Op::AddNode { id: fb, init: NodeInit::new(Kind::FbDelay, 2).delay(d, 400) });
            let gg = self.nid();
            ops.push(Op::AddNode { id: gg, init: NodeInit::new(Kind::Gain, 2).params(&[self.rng.f32(0.2, 0.6)]) });
            self.conn(&mut ops, AUX, fb, Port::Main, 1.0);
            self.conn(&mut ops, fb, gg, Port::Main, 1.0);
            self.conn(&mut ops, gg, AUX, Port::Main, 1.0);
        }
        let nt = self.rng.usize(1, gc.max_tracks);
        let mut chains = Vec::new();
        for _ in 0..nt {
            let dest = if self.rng.chance(0.3) { GROUP } else { MASTER };
            chains.push(self.track_ops(gc, dest, &mut ops));
        }
        if gc.sidechain && nt >= 2 && self.rng.chance(0.6) {
            // Sidechain: a Mul or Compressor on track 0 keyed by track 1's source.
            let key = chains[1][0];
            let tgt = chains[0].clone();
            let id = self.nid();
            let kind = if self.rng.chance(0.5) { Kind::Mul } else { Kind::Compressor };
            // A stereo Mul/Compressor fed by track 0's source (main) and keyed
            // by track 1's source (side); mono sources are duplicated.
            ops.push(Op::AddNode { id, init: NodeInit::new(kind, 2) });
            self.conn(&mut ops, tgt[0], id, Port::Main, 1.0);
            self.conn(&mut ops, key, id, Port::Side, 1.0);
            let dst = if self.rng.chance(0.5) { MASTER } else { AUX };
            let gg = self.rng.f32(0.2, 0.8);
            self.conn(&mut ops, id, dst, Port::Main, gg);
        }
        if self.rng.chance(0.3) {
            // Disconnected stateful node fed by its own source.
            let s = self.nid();
            let si = self.source_init(1);
            ops.push(Op::AddNode { id: s, init: si });
            let id = self.nid();
            ops.push(Op::AddNode { id, init: NodeInit::new(Kind::OnePole, 1).params(&[0.3]) });
            self.conn(&mut ops, s, id, Port::Main, 1.0);
        }
        ops
    }

    pub fn is_protected(&self, n: NodeId) -> bool {
        n >= self.protected.0 && n <= self.protected.1
    }
    fn nodes_where<F: Fn(&Kind) -> bool>(&self, f: F) -> Vec<NodeId> {
        self.g.nodes.iter().filter(|(k, s)| f(&s.kind) && !self.is_protected(**k)).map(|(k, _)| *k).collect()
    }
    /// Use explicit node ids from here on (to build protected subgraphs).
    pub fn set_next_node(&mut self, n: NodeId) -> NodeId {
        std::mem::replace(&mut self.next_node, n)
    }

    /// One random edit transaction (may be invalid on purpose).
    pub fn edit(&mut self, gc: &GenCfg) -> Vec<Op> {
        let mut ops = Vec::new();
        if self.rng.chance(gc.invalid_rate) {
            return self.invalid_ops();
        }
        let choice = self.rng.usize(0, 14);
        let procs = self.nodes_where(|k| !k.is_source() && !matches!(k, Kind::Sink | Kind::FbDelay) && k != &Kind::Bus);
        let edges: Vec<u32> = self.g.edges.values().filter(|e| !self.is_protected(e.from) && !self.is_protected(e.to)).map(|e| e.id).collect();
        match choice {
            0 | 1 => {
                let ps = self.nodes_where(|k| k.nparams() > 0);
                if !ps.is_empty() {
                    let n = *self.rng.pick(&ps);
                    let np = self.g.nodes[&n].kind.nparams();
                    let idx = self.rng.usize(0, np - 1) as u8;
                    let v = self.rng.f32(0.05, 1.0);
                    let ramp = if self.rng.chance(0.5) { 0 } else { self.rng.range(1, 2000) as u32 };
                    ops.push(Op::SetParam { node: n, idx, value: v, ramp });
                }
            }
            2 => {
                if !edges.is_empty() {
                    let e = *self.rng.pick(&edges);
                    let ramp = if self.rng.chance(0.3) { 0 } else { self.rng.range(1, 1500) as u32 };
                    ops.push(Op::SetEdgeGain { edge: e, value: self.rng.f32(0.0, 1.0), ramp });
                }
            }
            3 => {
                let ls = self.nodes_where(|k| *k == Kind::Latent);
                if !ls.is_empty() {
                    let n = *self.rng.pick(&ls);
                    ops.push(Op::SetLatency { node: n, latency: self.rng.range(0, gc.max_lat as u64) as u32 });
                }
            }
            4 => {
                let ds = self.nodes_where(|k| matches!(k, Kind::Delay | Kind::FbDelay));
                if !ds.is_empty() {
                    let n = *self.rng.pick(&ds);
                    let s = &self.g.nodes[&n];
                    let lo = if s.kind == Kind::FbDelay { 1 } else { 0 };
                    let d = self.rng.range(lo, s.max_delay as u64) as u32;
                    ops.push(Op::SetDelay { node: n, delay: d });
                }
            }
            5 => {
                if !procs.is_empty() {
                    let n = *self.rng.pick(&procs);
                    let on = self.rng.chance(0.5);
                    if self.rng.chance(0.5) {
                        ops.push(Op::SetBypass { node: n, on });
                    } else {
                        ops.push(Op::SetMute { node: n, on });
                    }
                }
            }
            6 => {
                if !procs.is_empty() {
                    let n = *self.rng.pick(&procs);
                    let s = self.g.nodes[&n].clone();
                    if s.kind != Kind::Pan {
                        let init = if self.rng.chance(0.5) {
                            // same kind, new settings: transfer is possible
                            let mut i = self.insert_init(s.ch, gc);
                            i.kind = s.kind.clone();
                            i.max_delay = s.max_delay;
                            i.delay = s.delay.min(s.max_delay);
                            i.latency = s.latency;
                            i.params = Some(s.params);
                            i
                        } else {
                            self.insert_init(s.ch, gc)
                        };
                        ops.push(Op::Replace { node: n, init, transfer: self.rng.chance(0.6) });
                    }
                }
            }
            7 => {
                let dest = *self.rng.pick(&[MASTER, GROUP, AUX]);
                self.track_ops(gc, dest, &mut ops);
            }
            8 => {
                let rm = self.nodes_where(|k| !matches!(k, Kind::Sink | Kind::Bus));
                if !rm.is_empty() {
                    let n = *self.rng.pick(&rm);
                    ops.push(Op::RemoveNode { id: n });
                }
            }
            9 => {
                // Re-route an edge to another bus (move a track output).
                let es: Vec<(u32, NodeId)> = self.g.edges.values().filter(|e| matches!(e.to, MASTER | GROUP | AUX) && e.port == Port::Main && !self.is_protected(e.from)).map(|e| (e.id, e.from)).collect();
                if !es.is_empty() {
                    let (e, from) = *self.rng.pick(&es);
                    let dest = *self.rng.pick(&[MASTER, GROUP, AUX]);
                    ops.push(Op::Disconnect { id: e });
                    let id = self.eid();
                    ops.push(Op::Connect { id, from, to: dest, port: Port::Main, gain: self.rng.f32(0.2, 1.0) });
                }
            }
            10 => {
                if self.rng.chance(0.3) {
                    ops.push(Op::ResetState { node: None });
                } else if !procs.is_empty() {
                    ops.push(Op::ResetState { node: Some(*self.rng.pick(&procs)) });
                }
            }
            11 => {
                // Add a bus between a track's last node and its destination.
                let es: Vec<(u32, NodeId, NodeId)> = self.g.edges.values().filter(|e| matches!(e.to, MASTER | GROUP) && e.port == Port::Main && !self.is_protected(e.from)).map(|e| (e.id, e.from, e.to)).collect();
                if !es.is_empty() {
                    let (e, from, to) = *self.rng.pick(&es);
                    let b = self.nid();
                    ops.push(Op::AddNode { id: b, init: NodeInit::new(Kind::Bus, 2) });
                    ops.push(Op::Disconnect { id: e });
                    let e1 = self.eid();
                    ops.push(Op::Connect { id: e1, from, to: b, port: Port::Main, gain: 1.0 });
                    let e2 = self.eid();
                    ops.push(Op::Connect { id: e2, from: b, to, port: Port::Main, gain: 1.0 });
                    if gc.latency && self.rng.chance(0.5) {
                        let l = self.nid();
                        ops.push(Op::AddNode { id: l, init: NodeInit::new(Kind::Latent, 2).latency(self.rng.range(0, gc.max_lat as u64) as u32) });
                        let e3 = self.eid();
                        ops.push(Op::Connect { id: e3, from: b, to: l, port: Port::Main, gain: 1.0 });
                        let e4 = self.eid();
                        ops.push(Op::Connect { id: e4, from: l, to, port: Port::Main, gain: 0.5 });
                    }
                }
            }
            13 => {
                // Channel-layout change of a source (often rejected when a
                // downstream insert has the other layout).
                let srcs = self.nodes_where(|k| k.is_source());
                if !srcs.is_empty() {
                    let n = *self.rng.pick(&srcs);
                    let s = self.g.nodes[&n].clone();
                    let mut init = NodeInit::new(s.kind.clone(), 3 - s.ch).params(&s.params[..1]);
                    init.params = Some(s.params);
                    ops.push(Op::Replace { node: n, init, transfer: false });
                }
            }
            _ => {
                // Move an insert to another track (disconnect + reconnect, identity kept).
                let ins: Vec<NodeId> = procs.iter().copied().filter(|n| {
                    let i = self.g.in_edges(*n).filter(|e| e.port == Port::Main).count();
                    let o = self.g.edges.values().filter(|e| e.from == *n).count();
                    i == 1 && o == 1
                }).collect();
                let srcs = self.nodes_where(|k| k.is_source());
                if !ins.is_empty() && !srcs.is_empty() {
                    let n = *self.rng.pick(&ins);
                    let s = *self.rng.pick(&srcs);
                    let b = self.eid();
                    let i1 = self.eid();
                    let o1 = self.eid();
                    let dest = *self.rng.pick(&[MASTER, GROUP, AUX]);
                    ops = sugar::move_insert(&self.g, n, (i1, s), (o1, dest), Some(b));
                }
            }
        }
        if ops.is_empty() {
            ops.push(Op::SetMute { node: MASTER, on: false });
        }
        ops
    }

    pub fn invalid_ops(&mut self) -> Vec<Op> {
        match self.rng.usize(0, 6) {
            0 => {
                // delay-free cycle: master -> group (group already feeds master)
                let id = self.eid();
                vec![Op::Connect { id, from: MASTER, to: GROUP, port: Port::Main, gain: 1.0 }]
            }
            1 => {
                // stereo into a pan (mono input)
                let pans = self.nodes_where(|k| *k == Kind::Pan);
                let id = self.eid();
                match pans.first() {
                    Some(p) => vec![Op::Connect { id, from: MASTER, to: *p, port: Port::Main, gain: 1.0 }],
                    None => vec![Op::Connect { id, from: SINK_A, to: MASTER, port: Port::Main, gain: 1.0 }],
                }
            }
            2 => {
                let id = self.eid();
                vec![Op::Connect { id, from: MASTER, to: MASTER, port: Port::Main, gain: 1.0 }]
            }
            3 => vec![Op::AddNode { id: MASTER, init: NodeInit::new(Kind::Bus, 2) }],
            4 => {
                let id = self.eid();
                vec![Op::Connect { id, from: GROUP, to: AUX, port: Port::Side, gain: 1.0 }]
            }
            5 => {
                // valid first op, invalid second op: whole txn must be rejected
                let n = self.nid();
                vec![Op::AddNode { id: n, init: NodeInit::new(Kind::Gain, 2) }, Op::SetLatency { node: n, latency: 5 }]
            }
            _ => {
                let n = self.nid();
                vec![Op::AddNode { id: n, init: NodeInit::new(Kind::Latent, 2).latency(1_000_000) }]
            }
        }
    }

    pub fn apply(&mut self, ops: &[Op]) -> bool {
        self.g.apply_txn(ops, &self.cfg, Faults::none()).is_ok()
    }
}

pub fn gen_scenario(seed: u64, gc: &GenCfg, cfg: Config) -> Scenario {
    let mut gen = Gen::new(seed, cfg.clone());
    let init = gen.initial(gc);
    assert!(gen.apply(&init), "initial graph invalid (seed {seed})");
    let mut txns = vec![Txn { time: 0, ops: init }];
    let mut times: Vec<u64> = (0..gc.edits)
        .map(|i| {
            let r = gen.rng.usize(0, 9);
            if r == 0 && i > 0 {
                u64::MAX // same time as previous
            } else if r == 1 {
                (gen.rng.range(1, gc.len.saturating_sub(1).max(1)) / 64) * 64
            } else {
                gen.rng.range(1, gc.len.saturating_sub(1).max(1))
            }
        })
        .collect();
    // resolve "same as previous" after sorting the others
    let mut real: Vec<u64> = times.iter().copied().filter(|t| *t != u64::MAX).collect();
    real.sort_unstable();
    let dup = times.iter().filter(|t| **t == u64::MAX).count();
    for _ in 0..dup {
        if let Some(&t) = real.get(gen.rng.usize(0, real.len().max(1) - 1)) {
            real.push(t);
        }
    }
    real.sort_unstable();
    times = real;
    for t in times {
        let ops = gen.edit(gc);
        gen.apply(&ops);
        txns.push(Txn { time: t, ops });
        // Tail-policy removals expand into two transactions.
        if gen.rng.chance(0.08) {
            let rm: Vec<NodeId> = gen.g.nodes.iter().filter(|(_, s)| !matches!(s.kind, Kind::Sink | Kind::Bus)).map(|(k, _)| *k).collect();
            if !rm.is_empty() {
                let n = *gen.rng.pick(&rm);
                let tail = if gen.rng.chance(0.5) { sugar::Tail::FadeOut(gen.rng.range(1, 500) as u32) } else { sugar::Tail::RingOut(gen.rng.range(1, 500) as u32) };
                let ts = sugar::remove_with_tail(&gen.g, n, t, tail);
                let first = ts[0].clone();
                gen.apply(&first.ops);
                txns.push(first);
                // the second part is appended later in time order
                let second = ts[1].clone();
                if second.time < gc.len {
                    // keep sorted: insert at its position after generation
                    txns.push(Txn { time: second.time, ops: second.ops });
                }
            }
        }
    }
    txns.sort_by_key(|t| t.time); // stable: preserves commit order at equal times
    let mut events = Vec::new();
    for _ in 0..gc.events {
        let t = gen.rng.range(1, gc.len.saturating_sub(1).max(1));
        let ev = if gen.rng.chance(0.7) && !gen.ever_nodes.is_empty() {
            let n = *gen.rng.pick(&gen.ever_nodes.clone());
            ParamEvent { time: t, target: crate::model::Target::Node(n, gen.rng.usize(0, 3) as u8), value: gen.rng.f32(0.05, 1.0), ramp: if gen.rng.chance(0.5) { 0 } else { gen.rng.range(1, 800) as u32 } }
        } else {
            let e = *gen.rng.pick(&gen.ever_edges.clone());
            ParamEvent { time: t, target: crate::model::Target::Edge(e), value: gen.rng.f32(0.0, 1.0), ramp: gen.rng.range(0, 500) as u32 }
        };
        events.push(ev);
    }
    events.sort_by_key(|e| e.time);
    Scenario { cfg, txns, events, len: gc.len }
}

pub fn default_cfg(transition: Transition) -> Config {
    Config { transition, max_latency: 2048, max_delay: 1024, max_block: 512, ..Default::default() }
}
