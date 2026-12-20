//! Real-time side: plan adoption, block splitting and the processing kernels.
//!
//! Everything reachable from `Executor::process` is written to run without
//! allocation, deallocation, locks or system calls (verified for allocation by
//! `rtcheck`). Kernels take raw pointers so the same code serves the serial
//! executor and the experimental parallel one.

use crate::faults::Faults;
use crate::model::{Kind, Port, Target};
use crate::plan::{EdgeRt, KState, NodeRt, Patch, Plan, Step};
use crate::reference::ParamEvent;
use crate::rtcheck::set_rt;
use crate::spec::{noise, sine, Transition};
use crate::spsc::{Consumer, Producer};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;

pub struct Scratch {
    pub main: Vec<f32>,
    pub side: Vec<f32>,
    pub tmp: Vec<f32>,
    pub order: Vec<u32>,
}

impl Scratch {
    pub fn new(mb: usize) -> Self {
        Scratch { main: vec![0.0; 2 * mb], side: vec![0.0; 2 * mb], tmp: vec![0.0; 2 * mb], order: Vec::with_capacity(4096) }
    }
}

/// Raw view of a plan used by kernels. Valid while the plan is not modified
/// structurally (no Vec is resized during a chunk).
#[derive(Clone, Copy)]
pub struct Ptrs {
    pub nodes: *mut NodeRt,
    pub edges: *mut EdgeRt,
    pub bufs: *mut f32,
    pub in_off: *const u32,
    pub in_list: *const u32,
    pub out_buf: *const u32,
    pub has_side: *const bool,
    pub live: *const bool,
    pub sink_col: *const u32,
    pub mb: usize,
    pub hist_mask: usize,
    pub mode: Transition,
    pub sr: f32,
    pub faults: Faults,
    pub host: *mut f32,
    pub host_frames: usize,
}
unsafe impl Send for Ptrs {}
unsafe impl Sync for Ptrs {}

impl Ptrs {
    pub fn of(p: &mut Plan, host: *mut f32, host_frames: usize) -> Ptrs {
        Ptrs {
            nodes: p.nodes.as_mut_ptr(),
            edges: p.edges.as_mut_ptr(),
            bufs: p.bufs.as_mut_ptr(),
            in_off: p.in_off.as_ptr(),
            in_list: p.in_list.as_ptr(),
            out_buf: p.out_buf.as_ptr(),
            has_side: p.has_side.as_ptr(),
            live: p.live.as_ptr(),
            sink_col: p.sink_col.as_ptr(),
            mb: p.mb,
            hist_mask: p.hist_cap - 1,
            mode: p.mode,
            sr: p.sr,
            faults: p.faults,
            host,
            host_frames,
        }
    }
}

#[inline(always)]
unsafe fn ring_get(ring: *const f32, cap: usize, mask: usize, c: usize, t: u64, d: u32) -> f32 {
    if t < d as u64 {
        0.0
    } else {
        *ring.add(c * cap + ((t - d as u64) as usize & mask))
    }
}

/// Sum the inputs of node `s` on `port` into `dst` (layout c*mb + k).
/// `order` (if given) is the edge visiting order; otherwise the plan order.
#[allow(clippy::too_many_arguments)]
unsafe fn gather(pt: &Ptrs, s: usize, port: Port, in_ch: usize, t0: u64, len: usize, dst: *mut f32, tmp: *mut f32, order: Option<&[u32]>) {
    let mb = pt.mb;
    for c in 0..in_ch {
        for k in 0..len {
            *dst.add(c * mb + k) = 0.0;
        }
    }
    let tree = pt.faults.has(Faults::TREE_SUM);
    if tree {
        for c in 0..in_ch {
            for k in 0..len {
                *tmp.add(c * mb + k) = 0.0;
            }
        }
    }
    let incr = pt.faults.has(Faults::INCREMENTAL_RAMP);
    let a = *pt.in_off.add(s) as usize;
    let b = *pt.in_off.add(s + 1) as usize;
    let plan_order = std::slice::from_raw_parts(pt.in_list.add(a), b - a);
    let list = order.unwrap_or(plan_order);
    let mut nth = 0usize;
    for &ei in list {
        let e = &mut *pt.edges.add(ei as usize);
        if e.port != port {
            continue;
        }
        let acc = if tree && nth % 2 == 1 { tmp } else { dst };
        nth += 1;
        let src = &*pt.nodes.add(e.src as usize);
        let sbuf = pt.bufs.add(*pt.out_buf.add(e.src as usize) as usize * 2 * mb);
        let ring = src.ring.as_ptr();
        let cap = pt.hist_mask + 1;
        let mask = pt.hist_mask;
        let src_ch = e.src_ch as usize;
        let no_ring = src.ring.is_empty();
        let fast = !e.tap.fading && e.tap.cur == 0 && e.gain.steady();
        if fast {
            let g = e.gain.to;
            for c in 0..in_ch {
                let sc = if src_ch == 1 { 0 } else { c };
                let sp = sbuf.add(sc * mb);
                let dp = acc.add(c * mb);
                for k in 0..len {
                    *dp.add(k) += g * *sp.add(k);
                }
            }
            e.gain.last = g;
            continue;
        }
        for k in 0..len {
            let g = e.gain.next(incr);
            let t = t0 + k as u64;
            let tap = e.tap;
            for c in 0..in_ch {
                let sc = if src_ch == 1 { 0 } else { c };
                let bv = if !tap.fading && tap.cur == 0 {
                    *sbuf.add(sc * mb + k)
                } else if no_ring {
                    0.0
                } else {
                    ring_get(ring, cap, mask, sc, t, tap.cur)
                };
                let v = if !tap.fading {
                    bv
                } else {
                    let av = if no_ring { 0.0 } else { ring_get(ring, cap, mask, sc, t, tap.old) };
                    match pt.mode {
                        Transition::Jump => bv,
                        Transition::Crossfade(n) => {
                            let w = (tap.k + 1) as f32 / n as f32;
                            av * (1.0 - w) + bv * w
                        }
                        Transition::Dip(n) => {
                            let h1 = n / 2;
                            let h2 = n - h1;
                            if tap.k < h1 {
                                av * (1.0 - (tap.k + 1) as f32 / h1 as f32)
                            } else {
                                bv * ((tap.k - h1 + 1) as f32 / h2 as f32)
                            }
                        }
                    }
                };
                *acc.add(c * mb + k) += g * v;
            }
            if e.tap.fading {
                e.tap.k += 1;
                let n = match pt.mode {
                    Transition::Crossfade(n) | Transition::Dip(n) => n,
                    Transition::Jump => 0,
                };
                if e.tap.k >= n {
                    e.tap.fading = false;
                }
            }
        }
    }
    if tree {
        for c in 0..in_ch {
            for k in 0..len {
                *dst.add(c * mb + k) += *tmp.add(c * mb + k);
            }
        }
    }
}

/// Execute one step for the chunk [t0, t0+len). `off` is the chunk's offset
/// in the host block.
pub unsafe fn run_step(pt: &Ptrs, step: Step, t0: u64, off: usize, len: usize, sc: &mut Scratch, order: Option<&[u32]>) {
    let mb = pt.mb;
    let incr = pt.faults.has(Faults::INCREMENTAL_RAMP);
    match step {
        Step::FbRead(s) => {
            let s = s as usize;
            let node = &mut *pt.nodes.add(s);
            let out = pt.bufs.add(*pt.out_buf.add(s) as usize * 2 * mb);
            let ch = node.ch as usize;
            if let KState::Fb { buf, cap } = &node.st {
                let mask = cap - 1;
                for c in 0..ch {
                    for k in 0..len {
                        let v = ring_get(buf.as_ptr(), *cap, mask, c, t0 + k as u64, node.delay);
                        *out.add(c * mb + k) = if node.mute { 0.0 } else { v };
                    }
                }
            } else {
                for c in 0..ch {
                    for k in 0..len {
                        *out.add(c * mb + k) = 0.0;
                    }
                }
            }
            write_ring(pt, node, out, t0, len);
        }
        Step::FbWrite(s) => {
            let s = s as usize;
            let ch = (*pt.nodes.add(s)).ch as usize;
            gather(pt, s, Port::Main, ch, t0, len, sc.main.as_mut_ptr(), sc.tmp.as_mut_ptr(), order);
            let node = &mut *pt.nodes.add(s);
            if let KState::Fb { buf, cap } = &mut node.st {
                let mask = *cap - 1;
                for c in 0..ch {
                    for k in 0..len {
                        buf[c * *cap + ((t0 + k as u64) as usize & mask)] = sc.main[c * mb + k];
                    }
                }
            }
        }
        Step::Proc(s) => {
            let s = s as usize;
            if !*pt.live.add(s) {
                return;
            }
            let (ch, in_ch, side_port) = {
                let n = &*pt.nodes.add(s);
                let in_ch = if n.kind == Kind::Pan { 1 } else { n.ch as usize };
                (n.ch as usize, in_ch, n.kind == Kind::Compressor || n.kind == Kind::Mul)
            };
            let is_source = (*pt.nodes.add(s)).kind.is_source();
            if !is_source {
                gather(pt, s, Port::Main, in_ch, t0, len, sc.main.as_mut_ptr(), sc.tmp.as_mut_ptr(), order);
                if side_port {
                    gather(pt, s, Port::Side, ch, t0, len, sc.side.as_mut_ptr(), sc.tmp.as_mut_ptr(), order);
                }
            }
            let has_side = *pt.has_side.add(s);
            let node = &mut *pt.nodes.add(s);
            let out = pt.bufs.add(*pt.out_buf.add(s) as usize * 2 * mb);
            let x = sc.main.as_ptr();
            let sd = sc.side.as_ptr();
            let np = node.kind.nparams();
            let bypass = node.bypass;
            let freeze = bypass && !pt.faults.has(Faults::BYPASS_RUNS_STATE);
            macro_rules! X {
                ($c:expr, $k:expr) => {
                    *x.add($c * mb + $k)
                };
            }
            macro_rules! Y {
                ($c:expr, $k:expr) => {
                    *out.add($c * mb + $k)
                };
            }
            match (&node.kind, &mut node.st) {
                (Kind::Noise { seed }, _) => {
                    let seed = *seed;
                    for k in 0..len {
                        let a = node.params[0].next(incr);
                        for c in 0..ch {
                            Y!(c, k) = noise(seed, t0 + k as u64, c) * a;
                        }
                    }
                }
                (Kind::Sine { freq }, _) => {
                    let f = *freq;
                    for k in 0..len {
                        let a = node.params[0].next(incr);
                        let v = sine(f, pt.sr, t0 + k as u64);
                        for c in 0..ch {
                            Y!(c, k) = v * a;
                        }
                    }
                }
                (Kind::Impulse { at }, _) => {
                    let at = *at;
                    for k in 0..len {
                        let a = node.params[0].next(incr);
                        let v = if t0 + k as u64 == at { 1.0 } else { 0.0 };
                        for c in 0..ch {
                            Y!(c, k) = v * a;
                        }
                    }
                }
                (Kind::Dc, _) => {
                    for k in 0..len {
                        let a = node.params[0].next(incr);
                        for c in 0..ch {
                            Y!(c, k) = a;
                        }
                    }
                }
                (Kind::Gain, _) => {
                    if node.params[0].steady() && !bypass {
                        let g = node.params[0].to;
                        node.params[0].last = g;
                        for c in 0..ch {
                            for k in 0..len {
                                Y!(c, k) = X!(c, k) * g;
                            }
                        }
                    } else {
                        for k in 0..len {
                            let g = node.params[0].next(incr);
                            for c in 0..ch {
                                Y!(c, k) = if bypass { X!(c, k) } else { X!(c, k) * g };
                            }
                        }
                    }
                }
                (Kind::Pan, _) => {
                    for k in 0..len {
                        let p = node.params[0].next(incr);
                        let v = X!(0, k);
                        if bypass {
                            Y!(0, k) = v;
                            Y!(1, k) = v;
                        } else {
                            Y!(0, k) = v * (1.0 - p);
                            Y!(1, k) = v * p;
                        }
                    }
                }
                (Kind::OnePole, KState::OnePole(st)) => {
                    for k in 0..len {
                        let a = node.params[0].next(incr);
                        for c in 0..ch {
                            if freeze {
                                Y!(c, k) = X!(c, k);
                            } else {
                                let v = st[c] + a * (X!(c, k) - st[c]);
                                st[c] = v;
                                Y!(c, k) = if bypass { X!(c, k) } else { v };
                            }
                        }
                    }
                }
                (Kind::Delay, KState::Delay { buf, w, cap }) => {
                    let mask = *cap - 1;
                    let d = node.delay as usize;
                    for k in 0..len {
                        if freeze {
                            for c in 0..ch {
                                Y!(c, k) = X!(c, k);
                            }
                            continue;
                        }
                        for c in 0..ch {
                            buf[c * *cap + (*w & mask)] = X!(c, k);
                            let v = buf[c * *cap + (w.wrapping_sub(d) & mask)];
                            Y!(c, k) = if bypass { X!(c, k) } else { v };
                        }
                        *w = w.wrapping_add(1);
                    }
                }
                (Kind::Latent, KState::Latent { buf, cap }) => {
                    let mask = *cap - 1;
                    let l = node.latency;
                    for k in 0..len {
                        let dr = node.params[0].next(incr);
                        let t = t0 + k as u64;
                        for c in 0..ch {
                            buf[c * *cap + (t as usize & mask)] = X!(c, k);
                            let v = ring_get(buf.as_ptr(), *cap, mask, c, t, l);
                            Y!(c, k) = if bypass { v } else { dr * v };
                        }
                    }
                }
                (Kind::Compressor, KState::Comp(e)) => {
                    let key = if has_side { sd } else { x };
                    for k in 0..len {
                        let thr = node.params[0].next(incr);
                        let ratio = node.params[1].next(incr);
                        let atk = node.params[2].next(incr);
                        let rel = node.params[3].next(incr);
                        if freeze {
                            for c in 0..ch {
                                Y!(c, k) = X!(c, k);
                            }
                            continue;
                        }
                        let mut kk = (*key.add(k)).abs();
                        if ch == 2 {
                            let k1 = (*key.add(mb + k)).abs();
                            if k1 > kk {
                                kk = k1;
                            }
                        }
                        let coef = if kk > *e { atk } else { rel };
                        *e += coef * (kk - *e);
                        let over = *e - thr;
                        let g = if over > 0.0 { 1.0 / (1.0 + ratio * over) } else { 1.0 };
                        for c in 0..ch {
                            Y!(c, k) = if bypass { X!(c, k) } else { X!(c, k) * g };
                        }
                    }
                }
                (Kind::Mul, _) => {
                    for c in 0..ch {
                        for k in 0..len {
                            Y!(c, k) = if bypass { X!(c, k) } else { X!(c, k) * *sd.add(c * mb + k) };
                        }
                    }
                }
                (Kind::Bus, _) | (Kind::Sink, _) => {
                    for c in 0..ch {
                        for k in 0..len {
                            Y!(c, k) = X!(c, k);
                        }
                    }
                }
                _ => {
                    // State does not match kind (only reachable under faults).
                    for c in 0..ch {
                        for k in 0..len {
                            Y!(c, k) = 0.0;
                        }
                    }
                    for i in 0..np {
                        for _ in 0..len {
                            node.params[i].next(incr);
                        }
                    }
                }
            }
            if node.mute {
                for c in 0..ch {
                    for k in 0..len {
                        Y!(c, k) = 0.0;
                    }
                }
            }
            write_ring(pt, node, out, t0, len);
            let col = *pt.sink_col.add(s);
            if col != u32::MAX {
                for c in 0..2 {
                    let sc_ = c.min(ch - 1);
                    let h = pt.host.add((2 * col as usize + c) * pt.host_frames + off);
                    for k in 0..len {
                        *h.add(k) = Y!(sc_, k);
                    }
                }
            }
        }
    }
}

#[inline]
unsafe fn write_ring(pt: &Ptrs, node: &mut NodeRt, out: *const f32, t0: u64, len: usize) {
    if node.ring.is_empty() {
        return;
    }
    let cap = pt.hist_mask + 1;
    let mask = pt.hist_mask;
    let ch = node.ch as usize;
    let r = node.ring.as_mut_ptr();
    for c in 0..ch {
        for k in 0..len {
            *r.add(c * cap + ((t0 + k as u64) as usize & mask)) = *out.add(c * pt.mb + k);
        }
    }
}

#[derive(Clone, Copy, Debug, Default)]
pub struct AdoptRecord {
    pub version: u64,
    pub requested: u64,
    pub realized: u64,
    pub nanos: u64,
}

#[derive(Debug, Default, Clone)]
pub struct ExecStats {
    pub adoptions: u64,
    pub late_adoptions: u64,
    pub retire_push_failures: u64,
    pub events: u64,
    pub chunks: u64,
    pub blocks: u64,
}

pub struct Shared {
    pub rt_time: AtomicU64,
}

pub struct Executor {
    pub plan: Option<Box<Plan>>,
    plans: Consumer<Box<Plan>>,
    retired: Producer<Box<Plan>>,
    events: Consumer<ParamEvent>,
    pub now: u64,
    scratch: Scratch,
    pub stats: ExecStats,
    pub faults: Faults,
    pub ncols: usize,
    pub log: Vec<AdoptRecord>,
    log_len: usize,
    pub shared: Arc<Shared>,
    pub pool: Option<crate::parallel::Pool>,
    pub time_adoption: bool,
}

impl Executor {
    pub fn new(
        plans: Consumer<Box<Plan>>,
        retired: Producer<Box<Plan>>,
        events: Consumer<ParamEvent>,
        max_block: usize,
        ncols: usize,
        faults: Faults,
        shared: Arc<Shared>,
        log_cap: usize,
    ) -> Self {
        Executor {
            plan: None,
            plans,
            retired,
            events,
            now: 0,
            scratch: Scratch::new(max_block),
            stats: ExecStats::default(),
            faults,
            ncols,
            log: vec![AdoptRecord::default(); log_cap],
            log_len: 0,
            shared,
            pool: None,
            time_adoption: false,
        }
    }

    pub fn adopt_log(&self) -> &[AdoptRecord] {
        &self.log[..self.log_len]
    }

    fn adopt(&mut self, mut newp: Box<Plan>, t: u64) {
        let t_start = if self.time_adoption { Some(std::time::Instant::now()) } else { None };
        if let Some(mut old) = self.plan.take() {
            for &(o, n) in newp.mig_nodes.iter() {
                if (o as usize) < old.nodes.len() {
                    let (on, nn) = (&old.nodes[o as usize], &newp.nodes[n as usize]);
                    // Only reachable with MIGRATE_BY_POSITION: never move state
                    // into a node of a different shape (keeps the fault memory-safe).
                    if on.kind.tag() != nn.kind.tag() || on.ch != nn.ch || matches!(on.st, KState::Placeholder) {
                        continue;
                    }
                    std::mem::swap(&mut old.nodes[o as usize], &mut newp.nodes[n as usize]);
                }
            }
            for &(o, n) in newp.mig_edges.iter() {
                let oe = old.edges[o as usize];
                let ne = &mut newp.edges[n as usize];
                ne.gain = oe.gain;
                ne.tap = oe.tap;
            }
            for &(n, o) in newp.transfers.iter() {
                let on = &mut old.nodes[o as usize];
                let nn = &mut newp.nodes[n as usize];
                std::mem::swap(&mut on.st, &mut nn.st);
                std::mem::swap(&mut on.ring, &mut nn.ring);
            }
            if self.faults.has(Faults::RESET_RINGS_ON_SWAP) {
                for nd in newp.nodes.iter_mut() {
                    nd.ring.iter_mut().for_each(|x| *x = 0.0);
                }
            }
            if self.faults.has(Faults::DROP_PLAN_IN_RT) {
                drop(old);
            } else if let Err(old) = self.retired.push(old) {
                // Never free in the callback: leak and count instead.
                self.stats.retire_push_failures += 1;
                std::mem::forget(old);
            }
        }
        let mode = newp.mode;
        let as_jump = self.faults.has(Faults::CROSSFADE_AS_JUMP);
        for i in 0..newp.patches.len() {
            let p = newp.patches[i];
            match p {
                Patch::Param { slot, idx, value, ramp } => newp.nodes[slot as usize].params[idx as usize].set(value, ramp),
                Patch::EdgeGain { slot, value, ramp } => newp.edges[slot as usize].gain.set(value, ramp),
                Patch::Delay { slot, d } => newp.nodes[slot as usize].delay = d,
                Patch::Latency { slot, l } => newp.nodes[slot as usize].latency = l,
                Patch::Flags { slot, bypass, mute } => {
                    newp.nodes[slot as usize].bypass = bypass;
                    newp.nodes[slot as usize].mute = mute;
                }
                Patch::Tap { slot, comp } => newp.edges[slot as usize].tap.retarget(comp, t, mode, as_jump),
                Patch::Reset { slot } => newp.nodes[slot as usize].st.reset_in_place(),
                Patch::ResetAll => {
                    for nd in newp.nodes.iter_mut() {
                        nd.st.reset_in_place();
                        nd.ring.iter_mut().for_each(|x| *x = 0.0);
                    }
                    for e in newp.edges.iter_mut() {
                        e.tap.fading = false;
                        e.tap.old = e.tap.cur;
                        e.tap.changed_at = u64::MAX;
                    }
                }
            }
        }
        let rec = AdoptRecord {
            version: newp.version,
            requested: newp.act_time,
            realized: t,
            nanos: t_start.map(|s| s.elapsed().as_nanos() as u64).unwrap_or(0),
        };
        if self.log_len < self.log.len() {
            self.log[self.log_len] = rec;
            self.log_len += 1;
        }
        if newp.act_time < t {
            self.stats.late_adoptions += 1;
        }
        self.stats.adoptions += 1;
        self.plan = Some(newp);
    }

    fn due(&self, p: &Plan) -> u64 {
        if self.faults.has(Faults::EDIT_ONE_LATE) {
            p.act_time + 1
        } else {
            p.act_time
        }
    }

    fn adopt_due(&mut self, t: u64, block_end: u64) {
        loop {
            let due = match self.plans.peek() {
                Some(p) => {
                    let a = self.due(p);
                    if self.faults.has(Faults::EDIT_AT_BLOCK_START) {
                        a < block_end
                    } else {
                        a <= t
                    }
                }
                None => false,
            };
            if !due {
                break;
            }
            let p = self.plans.pop().unwrap();
            self.adopt(p, t);
        }
    }

    fn apply_events(&mut self, t: u64) {
        loop {
            match self.events.peek() {
                Some(e) if e.time <= t => {}
                _ => break,
            }
            let e = self.events.pop().unwrap();
            self.stats.events += 1;
            if let Some(p) = self.plan.as_mut() {
                match e.target {
                    Target::Node(id, idx) => {
                        if let Some(&sl) = p.node_by_id.get(id as usize) {
                            if sl != u32::MAX && (idx as usize) < p.nodes[sl as usize].kind.nparams() {
                                p.nodes[sl as usize].params[idx as usize].set(e.value, e.ramp);
                            }
                        }
                    }
                    Target::Edge(id) => {
                        if let Some(&sl) = p.edge_by_id.get(id as usize) {
                            if sl != u32::MAX {
                                p.edges[sl as usize].gain.set(e.value, e.ramp);
                            }
                        }
                    }
                }
            }
        }
    }

    /// Process one host block. `out` holds `ncols` columns of `frames` samples.
    pub fn process(&mut self, frames: usize, out: &mut [f32]) {
        set_rt(true);
        debug_assert!(out.len() >= self.ncols * frames);
        for x in out.iter_mut() {
            *x = 0.0;
        }
        let block_end = self.now + frames as u64;
        let mut pos = 0usize;
        while pos < frames {
            let t = self.now + pos as u64;
            if self.faults.has(Faults::EVENTS_BEFORE_TXN) {
                self.apply_events(t);
                self.adopt_due(t, block_end);
            } else {
                self.adopt_due(t, block_end);
                self.apply_events(t);
            }
            let mut end = frames;
            if let Some(p) = self.plans.peek() {
                let a = self.due(p);
                if a > t && a < block_end {
                    end = end.min((a - self.now) as usize);
                }
            }
            if let Some(e) = self.events.peek() {
                if e.time > t && e.time < block_end {
                    end = end.min((e.time - self.now) as usize);
                }
            }
            if let Some(p) = self.plan.as_ref() {
                end = end.min(pos.saturating_add(p.max_chunk));
            }
            let len = end - pos;
            if let Some(p) = self.plan.as_mut() {
                let pt = Ptrs::of(p, out.as_mut_ptr(), frames);
                match self.pool.as_mut() {
                    Some(pool) => pool.run_chunk(p, &pt, t, pos, len, &mut self.scratch),
                    None => {
                        for i in 0..p.steps.len() {
                            let st = p.steps[i];
                            unsafe { run_step(&pt, st, t, pos, len, &mut self.scratch, None) };
                        }
                    }
                }
            }
            self.stats.chunks += 1;
            pos = end;
        }
        self.now = block_end;
        self.stats.blocks += 1;
        self.shared.rt_time.store(self.now, Ordering::Release);
        set_rt(false);
    }
}
