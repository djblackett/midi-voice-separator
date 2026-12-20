//! Reference interpreter.
//!
//! Deliberately simple and independent of the compiler and executor:
//! * evaluates one sample at a time (so its meaning cannot depend on block size);
//! * orders work by demand-driven recursion with memoisation, not by a
//!   precomputed schedule;
//! * keeps full (trimmed) per-node output histories as plain vectors;
//! * computes latency compensation by explicit path enumeration;
//! * implements every processor formula and the parameter/tap transition
//!   rules itself (see docs/03-semantics.md for the normative formulas).
//! It shares with the executor only the graph document (`model`), the
//! validation rules, and the pure source functions in `spec`.

use crate::faults::Faults;
use crate::latency::pdc_paths;
use crate::model::{Effect, Graph, Kind, NodeId, Op, Port, Target};
use crate::spec::{noise, sine, Config, Transition};
use std::collections::BTreeMap;

#[derive(Clone, Debug, PartialEq)]
pub struct ParamEvent {
    pub time: u64,
    pub target: Target,
    pub value: f32,
    pub ramp: u32,
}

#[derive(Clone, Debug)]
struct Hist {
    born: u64,
    offset: u64,
    data: Vec<f32>,
}

impl Hist {
    fn new(born: u64) -> Self {
        Hist { born, offset: born, data: Vec::new() }
    }
    /// Value at absolute sample m (0 before birth or for negative m).
    fn get(&self, m: i64) -> f32 {
        if m < self.born as i64 {
            return 0.0;
        }
        let i = (m as u64 - self.offset) as usize;
        self.data[i]
    }
    fn push(&mut self, v: f32) {
        self.data.push(v);
    }
    fn trim(&mut self, keep: usize) {
        if self.data.len() > 4 * keep + 4096 {
            let drop = self.data.len() - keep;
            self.data.drain(..drop);
            self.offset += drop as u64;
        }
    }
}

#[derive(Clone, Debug)]
struct RParam {
    from: f32,
    to: f32,
    start: u64,
    len: u32,
    last: f32,
}

impl RParam {
    fn new(v: f32) -> Self {
        RParam { from: v, to: v, start: 0, len: 0, last: v }
    }
    fn set(&mut self, to: f32, len: u32, n: u64) {
        self.from = self.last;
        self.to = to;
        self.start = n;
        self.len = len;
    }
    /// Value used at sample n (called exactly once per sample).
    fn at(&mut self, n: u64) -> f32 {
        let v = if self.len == 0 || n - self.start + 1 >= self.len as u64 {
            self.to
        } else {
            let frac = (n - self.start + 1) as f32 / self.len as f32;
            self.from + (self.to - self.from) * frac
        };
        self.last = v;
        v
    }
}

#[derive(Clone, Debug)]
struct RTap {
    cur: u32,
    old: u32,
    k: u32,
    fading: bool,
    changed_at: Option<u64>,
}

impl RTap {
    fn new(c: u32) -> Self {
        RTap { cur: c, old: c, k: 0, fading: false, changed_at: None }
    }
    fn retarget(&mut self, c: u32, n: u64, mode: Transition) {
        if self.changed_at == Some(n) {
            self.cur = c;
            self.k = 0;
            self.fading = mode != Transition::Jump && self.cur != self.old;
        } else if c != self.cur {
            self.old = self.cur;
            self.cur = c;
            self.k = 0;
            self.fading = mode != Transition::Jump;
            self.changed_at = Some(n);
        }
    }
    /// Tap output for sample n, for each channel of `h`. Advances the fade once.
    fn read(&mut self, h: &[Hist], n: u64, mode: Transition, out: &mut [f32; 2]) {
        let nn = n as i64;
        for (c, o) in out.iter_mut().enumerate().take(h.len()) {
            let b = h[c].get(nn - self.cur as i64);
            *o = if !self.fading {
                b
            } else {
                let a = h[c].get(nn - self.old as i64);
                match mode {
                    Transition::Jump => b,
                    Transition::Crossfade(len) => {
                        let w = (self.k + 1) as f32 / len as f32;
                        a * (1.0 - w) + b * w
                    }
                    Transition::Dip(len) => {
                        let h1 = len / 2;
                        let h2 = len - h1;
                        if self.k < h1 {
                            a * (1.0 - (self.k + 1) as f32 / h1 as f32)
                        } else {
                            b * ((self.k - h1 + 1) as f32 / h2 as f32)
                        }
                    }
                }
            };
        }
        if self.fading {
            self.k += 1;
            let len = match mode {
                Transition::Crossfade(l) | Transition::Dip(l) => l,
                Transition::Jump => 0,
            };
            if self.k >= len {
                self.fading = false;
            }
        }
    }
}

#[derive(Clone, Debug)]
enum RState {
    None,
    OnePole([f32; 2]),
    /// Own-clock input history (advances only when not bypassed).
    Delay(Vec<Vec<f32>>),
    /// Absolute-time input history.
    Latent(Vec<Hist>),
    Fb(Vec<Hist>),
    Comp(f32),
}

fn fresh_state(kind: &Kind, ch: usize, n: u64) -> RState {
    match kind {
        Kind::OnePole => RState::OnePole([0.0; 2]),
        Kind::Delay => RState::Delay(vec![Vec::new(); ch]),
        Kind::Latent => RState::Latent((0..ch).map(|_| Hist::new(n)).collect()),
        Kind::FbDelay => RState::Fb((0..ch).map(|_| Hist::new(n)).collect()),
        Kind::Compressor => RState::Comp(0.0),
        _ => RState::None,
    }
}

#[derive(Clone, Debug)]
struct RNode {
    inc: u64,
    out: Vec<Hist>,
    params: Vec<RParam>,
    st: RState,
}

#[derive(Clone, Debug)]
struct REdge {
    inc: u64,
    gain: RParam,
    tap: RTap,
}

pub struct Reference {
    pub cfg: Config,
    pub g: Graph,
    nodes: BTreeMap<NodeId, RNode>,
    edges: BTreeMap<u32, REdge>,
    keep: usize,
}

impl Reference {
    pub fn new(cfg: Config) -> Self {
        let keep = (cfg.max_latency.max(cfg.max_delay) as usize) + 8;
        Reference { cfg, g: Graph::default(), nodes: BTreeMap::new(), edges: BTreeMap::new(), keep }
    }

    /// Apply one committed transaction at sample n. Panics if the reference's
    /// own application of the ops disagrees with the controller (it must not).
    pub fn apply_txn(&mut self, ops: &[Op], n: u64) -> bool {
        let mut g2 = self.g.clone();
        let fx = match g2.apply_txn(ops, &self.cfg, Faults::none()) {
            Ok(fx) => fx,
            Err(_) => return false,
        };
        // Nodes: keep same incarnation, honour transfers, create the rest fresh.
        let mut old_nodes = std::mem::take(&mut self.nodes);
        for (id, s) in &g2.nodes {
            let carried = old_nodes.get(id).map(|r| r.inc == s.inc).unwrap_or(false);
            if carried {
                self.nodes.insert(*id, old_nodes.remove(id).unwrap());
                continue;
            }
            let ch = s.ch as usize;
            let mut rn = RNode {
                inc: s.inc,
                out: (0..ch).map(|_| Hist::new(n)).collect(),
                params: (0..4).map(|i| RParam::new(s.params[i])).collect(),
                st: fresh_state(&s.kind, ch, n),
            };
            for f in &fx {
                if let Effect::Transfer { node, from_inc, to_inc } = f {
                    if node == id && *to_inc == s.inc {
                        if let Some(old) = old_nodes.get(id) {
                            if old.inc == *from_inc {
                                let old = old_nodes.remove(id).unwrap();
                                rn.st = old.st;
                                rn.out = old.out;
                            }
                        }
                    }
                }
            }
            self.nodes.insert(*id, rn);
        }
        // Edges.
        let pdc = pdc_paths(&g2, &self.cfg);
        let mut old_edges = std::mem::take(&mut self.edges);
        for (id, e) in &g2.edges {
            let c = pdc.comp[id];
            match old_edges.remove(id) {
                Some(mut re) if re.inc == e.inc => {
                    re.tap.retarget(c, n, self.cfg.transition);
                    self.edges.insert(*id, re);
                }
                _ => {
                    self.edges.insert(*id, REdge { inc: e.inc, gain: RParam::new(e.gain), tap: RTap::new(c) });
                }
            }
        }
        // Effects in operation order.
        for f in &fx {
            match f {
                Effect::Param { target: Target::Node(id, idx), inc, value, ramp } => {
                    if let Some(rn) = self.nodes.get_mut(id) {
                        if rn.inc == *inc {
                            rn.params[*idx as usize].set(*value, *ramp, n);
                        }
                    }
                }
                Effect::Param { target: Target::Edge(id), inc, value, ramp } => {
                    if let Some(re) = self.edges.get_mut(id) {
                        if re.inc == *inc {
                            re.gain.set(*value, *ramp, n);
                        }
                    }
                }
                Effect::Reset { node: Some(id), inc } => {
                    if let Some(rn) = self.nodes.get_mut(id) {
                        if rn.inc == *inc {
                            let s = &g2.nodes[id];
                            rn.st = fresh_state(&s.kind, s.ch as usize, n);
                        }
                    }
                }
                Effect::Reset { node: None, .. } => {
                    for (id, rn) in self.nodes.iter_mut() {
                        let s = &g2.nodes[id];
                        rn.st = fresh_state(&s.kind, s.ch as usize, n);
                        rn.out = (0..s.ch as usize).map(|_| Hist::new(n)).collect();
                    }
                    for re in self.edges.values_mut() {
                        re.tap.fading = false;
                        re.tap.old = re.tap.cur;
                        re.tap.changed_at = None;
                    }
                }
                Effect::Transfer { .. } => {}
            }
        }
        self.g = g2;
        true
    }

    pub fn apply_event(&mut self, ev: &ParamEvent, n: u64) {
        match ev.target {
            Target::Node(id, idx) => {
                if let (Some(rn), Some(s)) = (self.nodes.get_mut(&id), self.g.nodes.get(&id)) {
                    if (idx as usize) < s.kind.nparams() {
                        rn.params[idx as usize].set(ev.value, ev.ramp, n);
                    }
                }
            }
            Target::Edge(id) => {
                if let Some(re) = self.edges.get_mut(&id) {
                    re.gain.set(ev.value, ev.ramp, n);
                }
            }
        }
    }

    /// Compute sample n for every node and return the sink columns.
    pub fn step(&mut self, n: u64, cols: &mut [f32]) {
        let sr = self.cfg.sample_rate;
        let mode = self.cfg.transition;
        // FbDelay outputs depend only on the past: compute them first.
        let ids: Vec<NodeId> = self.g.nodes.keys().copied().collect();
        let mut done: BTreeMap<NodeId, bool> = ids.iter().map(|i| (*i, false)).collect();
        for id in &ids {
            let s = &self.g.nodes[id];
            if s.kind == Kind::FbDelay {
                let rn = self.nodes.get_mut(id).unwrap();
                if let RState::Fb(h) = &rn.st {
                    let vals: Vec<f32> = h.iter().map(|hc| hc.get(n as i64 - s.delay as i64)).collect();
                    for (c, v) in vals.into_iter().enumerate() {
                        rn.out[c].push(if s.mute { 0.0 } else { v });
                    }
                }
                done.insert(*id, true);
            }
        }
        // Advance FbDelay param-less inputs later; evaluate everything by demand.
        let mut fb_pending: Vec<NodeId> = Vec::new();
        for id in &ids {
            self.eval(*id, n, sr, mode, &mut done, &mut fb_pending);
        }
        // FbDelay nodes consume their inputs at the end of the sample.
        for id in &ids {
            if self.g.nodes[id].kind == Kind::FbDelay {
                let (main, _side, _hs) = self.gather(*id, n, mode);
                let rn = self.nodes.get_mut(id).unwrap();
                if let RState::Fb(h) = &mut rn.st {
                    for (c, hc) in h.iter_mut().enumerate() {
                        hc.push(main[c]);
                    }
                }
            }
        }
        for (i, sid) in self.cfg.sink_columns.iter().enumerate() {
            for c in 0..2 {
                cols[2 * i + c] = match (self.g.nodes.get(sid), self.nodes.get(sid)) {
                    (Some(s), Some(rn)) if s.kind == Kind::Sink => rn.out[c.min(s.ch as usize - 1)].get(n as i64),
                    _ => 0.0,
                };
            }
        }
        if n % 1024 == 0 {
            for rn in self.nodes.values_mut() {
                for h in rn.out.iter_mut() {
                    h.trim(self.keep);
                }
                match &mut rn.st {
                    RState::Latent(h) | RState::Fb(h) => h.iter_mut().for_each(|x| x.trim(self.keep)),
                    RState::Delay(b) => {
                        for v in b.iter_mut() {
                            if v.len() > 4 * self.keep + 4096 {
                                let d = v.len() - self.keep;
                                v.drain(..d);
                            }
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    /// Sum the inputs of `id` at sample n per port. Requires sources evaluated.
    /// Returns (main, side, has_side_edges).
    fn gather(&mut self, id: NodeId, n: u64, mode: Transition) -> ([f32; 2], [f32; 2], bool) {
        let mut main = [0.0f32; 2];
        let mut side = [0.0f32; 2];
        let mut has_side = false;
        let in_ch_main = self.g.nodes[&id].in_ch(Port::Main) as usize;
        let in_ch_side = self.g.nodes[&id].in_ch(Port::Side) as usize;
        let es: Vec<(u32, NodeId, Port)> = self.g.edges.values().filter(|e| e.to == id).map(|e| (e.id, e.from, e.port)).collect();
        for (eid, from, port) in es {
            let src_ch = self.g.nodes[&from].ch as usize;
            let mut v = [0.0f32; 2];
            {
                let src = &self.nodes[&from];
                let re = self.edges.get_mut(&eid).unwrap();
                re.tap.read(&src.out, n, mode, &mut v);
            }
            let re = self.edges.get_mut(&eid).unwrap();
            let g = re.gain.at(n);
            let (acc, nch) = match port {
                Port::Main => (&mut main, in_ch_main),
                Port::Side => {
                    has_side = true;
                    (&mut side, in_ch_side)
                }
            };
            for c in 0..nch {
                let x = if src_ch == 1 { v[0] } else { v[c] };
                acc[c] += g * x;
            }
        }
        (main, side, has_side)
    }

    fn eval(&mut self, id: NodeId, n: u64, sr: f32, mode: Transition, done: &mut BTreeMap<NodeId, bool>, fb: &mut Vec<NodeId>) {
        if done[&id] {
            return;
        }
        done.insert(id, true);
        let srcs: Vec<NodeId> = self.g.edges.values().filter(|e| e.to == id).map(|e| e.from).collect();
        for s in srcs {
            self.eval(s, n, sr, mode, done, fb);
        }
        let s = self.g.nodes[&id].clone();
        let ch = s.ch as usize;
        let (x, side, has_side) = self.gather(id, n, mode);
        let rn = self.nodes.get_mut(&id).unwrap();
        let mut p = [0.0f32; 4];
        for i in 0..s.kind.nparams() {
            p[i] = rn.params[i].at(n);
        }
        let mut y = [0.0f32; 2];
        match (&s.kind, &mut rn.st) {
            (Kind::Noise { seed }, _) => {
                for c in 0..ch {
                    y[c] = noise(*seed, n, c) * p[0];
                }
            }
            (Kind::Sine { freq }, _) => {
                for c in 0..ch {
                    y[c] = sine(*freq, sr, n) * p[0];
                }
            }
            (Kind::Impulse { at }, _) => {
                for c in 0..ch {
                    y[c] = if n == *at { 1.0 } else { 0.0 } * p[0];
                }
            }
            (Kind::Dc, _) => {
                for c in 0..ch {
                    y[c] = p[0];
                }
            }
            (Kind::Gain, _) => {
                for c in 0..ch {
                    y[c] = if s.bypass { x[c] } else { x[c] * p[0] };
                }
            }
            (Kind::Pan, _) => {
                if s.bypass {
                    y = [x[0], x[0]];
                } else {
                    y[0] = x[0] * (1.0 - p[0]);
                    y[1] = x[0] * p[0];
                }
            }
            (Kind::OnePole, RState::OnePole(st)) => {
                for c in 0..ch {
                    if s.bypass {
                        y[c] = x[c];
                    } else {
                        let v = st[c] + p[0] * (x[c] - st[c]);
                        st[c] = v;
                        y[c] = v;
                    }
                }
            }
            (Kind::Delay, RState::Delay(buf)) => {
                for c in 0..ch {
                    if s.bypass {
                        y[c] = x[c];
                    } else {
                        buf[c].push(x[c]);
                        let len = buf[c].len();
                        y[c] = if (s.delay as usize) < len { buf[c][len - 1 - s.delay as usize] } else { 0.0 };
                    }
                }
            }
            (Kind::Latent, RState::Latent(h)) => {
                for c in 0..ch {
                    h[c].push(x[c]);
                    let v = h[c].get(n as i64 - s.latency as i64);
                    y[c] = if s.bypass { v } else { p[0] * v };
                }
            }
            (Kind::Compressor, RState::Comp(e)) => {
                if s.bypass {
                    y = x;
                } else {
                    let key = if has_side { side } else { x };
                    let mut k = key[0].abs();
                    if ch == 2 && key[1].abs() > k {
                        k = key[1].abs();
                    }
                    let coef = if k > *e { p[2] } else { p[3] };
                    *e += coef * (k - *e);
                    let over = *e - p[0];
                    let g = if over > 0.0 { 1.0 / (1.0 + p[1] * over) } else { 1.0 };
                    for c in 0..ch {
                        y[c] = x[c] * g;
                    }
                }
            }
            (Kind::Mul, _) => {
                for c in 0..ch {
                    y[c] = if s.bypass { x[c] } else { x[c] * side[c] };
                }
            }
            (Kind::Bus, _) | (Kind::Sink, _) => {
                y = x;
            }
            (Kind::FbDelay, _) => {
                fb.push(id);
                return;
            }
            (k, st) => panic!("state mismatch {k:?} {st:?}"),
        }
        let _ = has_side;
        for c in 0..ch {
            rn.out[c].push(if s.mute { 0.0 } else { y[c] });
        }
    }
}

/// Run a whole scenario through the reference: transactions (already
/// accepted, with realised activation times) and parameter events.
pub fn run(cfg: &Config, txns: &[(u64, Vec<Op>)], events: &[ParamEvent], len: u64) -> Result<Vec<Vec<f32>>, String> {
    let mut r = Reference::new(cfg.clone());
    let ncol = cfg.columns();
    let mut out = vec![Vec::with_capacity(len as usize); ncol];
    let mut ti = 0;
    let mut ei = 0;
    let mut col = vec![0.0f32; ncol];
    for n in 0..len {
        while ti < txns.len() && txns[ti].0 <= n {
            if !r.apply_txn(&txns[ti].1, n) {
                return Err(format!("reference rejected accepted transaction #{ti} at sample {n}"));
            }
            ti += 1;
        }
        while ei < events.len() && events[ei].time <= n {
            r.apply_event(&events[ei], n);
            ei += 1;
        }
        r.step(n, &mut col);
        for c in 0..ncol {
            out[c].push(col[c]);
        }
    }
    Ok(out)
}
