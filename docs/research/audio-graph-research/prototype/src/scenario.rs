//! Scenario runner: drive the same timeline of transactions and parameter
//! events through the reference interpreter and the compiled executor.

use crate::control::{engine, SubmitError};
use crate::faults::Faults;
use crate::model::{Op, Txn};
use crate::parallel::{ParMode, Pool};
use crate::plan::CompileOpts;
use crate::reference::{self, ParamEvent};
use crate::rng::Rng;
use crate::rtcheck::rt_counts;
use crate::spec::Config;

#[derive(Clone, Debug)]
pub struct Scenario {
    pub cfg: Config,
    /// Transactions in nondecreasing time order.
    pub txns: Vec<Txn>,
    pub events: Vec<ParamEvent>,
    pub len: u64,
}

#[derive(Clone, Debug)]
pub enum Blocks {
    Fixed(usize),
    Random { seed: u64, max: usize },
}

#[derive(Clone, Debug)]
pub struct RunOpts {
    pub faults: Faults,
    pub threads: usize,
    pub par_mode: ParMode,
    pub blocks: Blocks,
    pub compile: CompileOpts,
}

impl Default for RunOpts {
    fn default() -> Self {
        RunOpts { faults: Faults::none(), threads: 1, par_mode: ParMode::Deps, blocks: Blocks::Fixed(64), compile: CompileOpts { reuse_buffers: true, ..Default::default() } }
    }
}

#[derive(Clone, Debug)]
pub struct RunResult {
    pub cols: Vec<Vec<f32>>,
    /// Accepted transactions with their *realised* activation times.
    pub accepted: Vec<(u64, Vec<Op>)>,
    pub rejected: Vec<(usize, SubmitError)>,
    pub rt_allocs: u64,
    pub rt_deallocs: u64,
    pub late: u64,
    pub retire_failures: u64,
    pub leftover_outstanding: usize,
}

pub fn run_exec(sc: &Scenario, o: &RunOpts) -> RunResult {
    let mut cfg = sc.cfg.clone();
    let max_b = match o.blocks {
        Blocks::Fixed(b) => b,
        Blocks::Random { max, .. } => max,
    };
    cfg.max_block = cfg.max_block.max(max_b);
    let mut copts = o.compile;
    copts.parallel = o.threads > 1;
    if copts.parallel {
        copts.reuse_buffers = false;
    }
    let (mut ctl, mut ex) = engine(cfg.clone(), o.faults, copts, 4096, 1 << 16);
    if o.threads > 1 {
        ex.pool = Some(Pool::new(o.threads, cfg.max_block, o.par_mode));
    }
    let ncols = cfg.columns();
    let mut cols = vec![Vec::with_capacity(sc.len as usize); ncols];
    let mut rng = match o.blocks {
        Blocks::Random { seed, .. } => Rng::new(seed),
        _ => Rng::new(0),
    };
    let mut ti = 0;
    let mut ei = 0;
    let mut versions: Vec<(u64, usize)> = Vec::new(); // (version, txn index)
    let mut rejected = Vec::new();
    let mut buf = vec![0.0f32; ncols * cfg.max_block];
    let (a0, d0) = rt_counts();
    let mut now = 0u64;
    while now < sc.len {
        let b = match o.blocks {
            Blocks::Fixed(b) => b,
            Blocks::Random { max, .. } => rng.usize(1, max),
        }
        .min((sc.len - now) as usize);
        let end = now + b as u64;
        while ti < sc.txns.len() && sc.txns[ti].time < end {
            match ctl.submit(&sc.txns[ti], None) {
                Ok(v) => versions.push((v, ti)),
                Err(e) => rejected.push((ti, e)),
            }
            ti += 1;
        }
        while ei < sc.events.len() && sc.events[ei].time < end {
            ctl.send_event(sc.events[ei].clone()).expect("event queue full");
            ei += 1;
        }
        ex.process(b, &mut buf[..ncols * b]);
        for c in 0..ncols {
            cols[c].extend_from_slice(&buf[c * b..c * b + b]);
        }
        ctl.reclaim();
        now = end;
    }
    let (a1, d1) = rt_counts();
    let log = ex.adopt_log().to_vec();
    let mut accepted = Vec::new();
    for (v, i) in versions {
        let realized = log.iter().find(|r| r.version == v).map(|r| r.realized).unwrap_or(u64::MAX);
        accepted.push((realized, sc.txns[i].ops.clone()));
    }
    let late = ex.stats.late_adoptions;
    let rf = ex.stats.retire_push_failures;
    drop(ex);
    ctl.reclaim();
    RunResult { cols, accepted, rejected, rt_allocs: a1 - a0, rt_deallocs: d1 - d0, late, retire_failures: rf, leftover_outstanding: ctl.outstanding }
}

/// Reference output for the transactions the controller accepted, using the
/// requested activation times (the executor must realise exactly those).
pub fn run_ref(sc: &Scenario, accepted_requested: &[(u64, Vec<Op>)]) -> Result<Vec<Vec<f32>>, String> {
    let txns: Vec<(u64, Vec<Op>)> = accepted_requested.iter().filter(|(t, _)| *t < sc.len).cloned().collect();
    reference::run(&sc.cfg, &txns, &sc.events, sc.len)
}

/// Accepted transactions with *requested* times (from the scenario).
pub fn accepted_requested(sc: &Scenario, r: &RunResult) -> Vec<(u64, Vec<Op>)> {
    let rej: std::collections::BTreeSet<usize> = r.rejected.iter().map(|x| x.0).collect();
    sc.txns.iter().enumerate().filter(|(i, _)| !rej.contains(i)).map(|(_, t)| (t.time, t.ops.clone())).collect()
}

#[derive(Clone, Debug)]
pub struct Mismatch {
    pub col: usize,
    pub idx: usize,
    pub a: f32,
    pub b: f32,
    pub count: usize,
    pub max_abs: f32,
}

/// Bit-exact comparison (NaN-aware via bit patterns; -0.0 == 0.0 treated equal).
pub fn compare(a: &[Vec<f32>], b: &[Vec<f32>], tol: f32) -> Option<Mismatch> {
    let mut first: Option<Mismatch> = None;
    let mut count = 0;
    let mut max_abs = 0.0f32;
    for c in 0..a.len().min(b.len()) {
        for i in 0..a[c].len().min(b[c].len()) {
            let x = a[c][i];
            let y = b[c][i];
            let bad = if tol == 0.0 { x.to_bits() != y.to_bits() && !(x == 0.0 && y == 0.0) } else { !((x - y).abs() <= tol) };
            if bad {
                count += 1;
                let d = (x - y).abs();
                if d > max_abs || d.is_nan() {
                    max_abs = d;
                }
                if first.is_none() {
                    first = Some(Mismatch { col: c, idx: i, a: x, b: y, count: 0, max_abs: 0.0 });
                }
            }
        }
        if a[c].len() != b[c].len() && first.is_none() {
            first = Some(Mismatch { col: c, idx: a[c].len().min(b[c].len()), a: f32::NAN, b: f32::NAN, count: 0, max_abs: f32::NAN });
        }
    }
    first.map(|mut m| {
        m.count = count;
        m.max_abs = max_abs;
        m
    })
}
