//! Verification families. Each family returns how many generated or directed
//! cases it ran and how many failed. The mutation matrix runs every family
//! against every deliberately defective variant.

use crate::control::engine;
use crate::faults::Faults;
use crate::gen::{default_cfg, gen_scenario, Gen, GenCfg, AUX, GROUP, MASTER, SINK_A, SINK_B};
use crate::latency::{dirty_nodes, pdc_dp, pdc_incremental, pdc_paths};
use crate::model::{sugar, Graph, Kind, NodeId, NodeInit, Op, Port, Target, Txn};
use crate::parallel::ParMode;
use crate::plan::CompileOpts;
use crate::reference::ParamEvent;
use crate::rng::Rng;
use crate::scenario::*;
use crate::spec::{Config, Transition};
use std::collections::BTreeMap;

#[derive(Clone, Debug, Default)]
pub struct FamilyResult {
    pub name: &'static str,
    pub cases: usize,
    pub failures: usize,
    pub first: Option<String>,
}

impl FamilyResult {
    fn new(name: &'static str) -> Self {
        FamilyResult { name, ..Default::default() }
    }
    fn check(&mut self, ok: bool, msg: impl FnOnce() -> String) {
        self.cases += 1;
        if !ok {
            self.failures += 1;
            if self.first.is_none() {
                self.first = Some(msg());
            }
        }
    }
}

fn opts(base: &RunOpts, blocks: Blocks) -> RunOpts {
    RunOpts { blocks, ..base.clone() }
}

fn exec_vs_ref(sc: &Scenario, o: &RunOpts) -> Result<(), String> {
    let r = run_exec(sc, o);
    let acc = accepted_requested(sc, &r);
    match run_ref(sc, &acc) {
        Err(e) => Err(e),
        Ok(rc) => match compare(&r.cols, &rc, 0.0) {
            None => Ok(()),
            Some(m) => Err(format!("{m:?}")),
        },
    }
}

fn exec_vs_exec(a: &Scenario, oa: &RunOpts, b: &Scenario, ob: &RunOpts, cols: Option<&[usize]>) -> Result<(), String> {
    let ra = run_exec(a, oa);
    let rb = run_exec(b, ob);
    let (ca, cb): (Vec<Vec<f32>>, Vec<Vec<f32>>) = match cols {
        None => (ra.cols, rb.cols),
        Some(cs) => (cs.iter().map(|c| ra.cols[*c].clone()).collect(), cs.iter().map(|c| rb.cols[*c].clone()).collect()),
    };
    match compare(&ca, &cb, 0.0) {
        None => Ok(()),
        Some(m) => Err(format!("{m:?}")),
    }
}

fn block_patterns(seed: u64) -> Vec<Blocks> {
    vec![Blocks::Fixed(64), Blocks::Fixed(1), Blocks::Random { seed: seed ^ 77, max: 512 }]
}

// ---------------------------------------------------------------- A: analytic

fn sc(cfg: Config, txns: Vec<Txn>, len: u64) -> Scenario {
    Scenario { cfg, txns, events: Vec::new(), len }
}

fn add(id: NodeId, init: NodeInit) -> Op {
    Op::AddNode { id, init }
}
fn con(id: u32, from: NodeId, to: NodeId) -> Op {
    Op::Connect { id, from, to, port: Port::Main, gain: 1.0 }
}
fn sinks() -> Vec<Op> {
    vec![add(SINK_A, NodeInit::new(Kind::Sink, 2)), add(SINK_B, NodeInit::new(Kind::Sink, 2))]
}

fn near(a: f32, b: f64, tol: f64) -> bool {
    ((a as f64) - b).abs() <= tol * (1.0 + b.abs())
}

/// Closed-form expectations, independent of the reference interpreter.
pub fn family_a(o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("A_analytic");
    let cfg = default_cfg(Transition::Crossfade(64));
    for blocks in block_patterns(1) {
        let o = opts(o, blocks.clone());
        // A1 delay impulse
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Impulse { at: 5 }, 1)), add(11, NodeInit::new(Kind::Delay, 1).delay(37, 100)), con(1, 10, 11), con(2, 11, SINK_A)]);
        let r = run_exec(&sc(cfg.clone(), vec![Txn { time: 0, ops }], 200), &o);
        fr.check((0..200).all(|i| r.cols[0][i] == if i == 42 { 1.0 } else { 0.0 }), || format!("A1 delay impulse {blocks:?}"));
        // A2 one-pole impulse response y[n] = a(1-a)^n
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Impulse { at: 0 }, 1)), add(11, NodeInit::new(Kind::OnePole, 1).params(&[0.25])), con(1, 10, 11), con(2, 11, SINK_A)]);
        let r = run_exec(&sc(cfg.clone(), vec![Txn { time: 0, ops }], 300), &o);
        fr.check((0..300).all(|n| near(r.cols[0][n], 0.25 * 0.75f64.powi(n as i32), 1e-5)), || format!("A2 one-pole {blocks:?}"));
        // A3 gain ramp
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Dc, 1)), add(11, NodeInit::new(Kind::Gain, 1)), con(1, 10, 11), con(2, 11, SINK_A)]);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 1000, ops: vec![Op::SetParam { node: 11, idx: 0, value: 0.0, ramp: 400 }] }];
        let r = run_exec(&sc(cfg.clone(), txns, 2000), &o);
        let ok = (0..2000).all(|n| {
            let want = if n < 1000 { 1.0 } else if n >= 1399 { 0.0 } else { 1.0 - (n - 999) as f64 / 400.0 };
            near(r.cols[0][n], want, 1e-6)
        });
        fr.check(ok, || format!("A3 gain ramp {blocks:?}"));
        // A4 two paths with different latency -> one impulse of height 2
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Impulse { at: 100 }, 2)),
            add(11, NodeInit::new(Kind::Latent, 2).latency(37)),
            add(12, NodeInit::new(Kind::Gain, 2)),
            add(13, NodeInit::new(Kind::Bus, 2)),
            con(1, 10, 11),
            con(2, 10, 12),
            con(3, 11, 13),
            con(4, 12, 13),
            con(5, 13, SINK_A),
        ]);
        let r = run_exec(&sc(cfg.clone(), vec![Txn { time: 0, ops }], 400), &o);
        fr.check((0..400).all(|i| r.cols[0][i] == if i == 137 { 2.0 } else { 0.0 }), || format!("A4 pdc two paths {blocks:?}"));
        // A5 nested bus + send + sidechain alignment -> 3.0 at 150
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Impulse { at: 100 }, 2)),
            add(11, NodeInit::new(Kind::Latent, 2).latency(50)),
            add(12, NodeInit::new(Kind::Bus, 2)),
            add(13, NodeInit::new(Kind::Bus, 2)),
            add(14, NodeInit::new(Kind::Gain, 2)),
            add(15, NodeInit::new(Kind::Latent, 2).latency(20)),
            add(16, NodeInit::new(Kind::Mul, 2)),
            con(1, 10, 11),
            con(2, 11, 12),
            con(3, 12, 13),
            con(4, 10, 14),
            con(5, 14, 13),
            con(6, 10, 15),
            Op::Connect { id: 7, from: 15, to: 16, port: Port::Side, gain: 1.0 },
            con(8, 10, 16),
            con(9, 16, 13),
            con(10, 13, SINK_A),
        ]);
        let r = run_exec(&sc(cfg.clone(), vec![Txn { time: 0, ops }], 400), &o);
        fr.check((0..400).all(|i| r.cols[0][i] == if i == 150 { 3.0 } else { 0.0 }), || format!("A5 nested/sidechain {blocks:?}: {:?}", r.cols[0].iter().enumerate().filter(|x| *x.1 != 0.0).collect::<Vec<_>>()));
        // A6 feedback echoes (large and small delay relative to the block)
        for d in [100u32, 10] {
            let mut ops = sinks();
            ops.extend([
                add(10, NodeInit::new(Kind::Impulse { at: 0 }, 2)),
                add(11, NodeInit::new(Kind::Bus, 2)),
                add(12, NodeInit::new(Kind::FbDelay, 2).delay(d, 200)),
                add(13, NodeInit::new(Kind::Gain, 2).params(&[0.5])),
                con(1, 10, 11),
                con(2, 11, 12),
                con(3, 12, 13),
                con(4, 13, 11),
                con(5, 11, SINK_A),
            ]);
            let len = 20 * d as usize;
            let r = run_exec(&sc(cfg.clone(), vec![Txn { time: 0, ops }], len as u64), &o);
            let ok = (0..len).all(|i| r.cols[0][i] == if i % d as usize == 0 { 0.5f32.powi((i / d as usize) as i32) } else { 0.0 });
            fr.check(ok, || format!("A6 feedback d={d} {blocks:?}"));
        }
        // A7 fade-out removal
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Dc, 1)), add(11, NodeInit::new(Kind::Gain, 1)), add(12, NodeInit::new(Kind::Bus, 2)), con(1, 10, 11), con(2, 11, 12), con(3, 12, SINK_A)]);
        let mut g = Graph::default();
        g.apply_txn(&ops, &cfg, Faults::none()).unwrap();
        let mut txns = vec![Txn { time: 0, ops }];
        txns.extend(sugar::remove_with_tail(&g, 11, 2000, sugar::Tail::FadeOut(256)));
        let r = run_exec(&sc(cfg.clone(), txns, 3000), &o);
        let ok = (0..3000).all(|n| {
            let want = if n < 2000 { 1.0 } else if n >= 2255 { 0.0 } else { 1.0 - (n - 1999) as f64 / 256.0 };
            near(r.cols[0][n], want, 1e-6)
        });
        fr.check(ok, || format!("A7 fade-out removal {blocks:?}"));
        // A8 latency change: plugin jumps, compensation crossfades
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Noise { seed: 9 }, 1).params(&[0.5])),
            add(11, NodeInit::new(Kind::Latent, 1).latency(0)),
            add(12, NodeInit::new(Kind::Bus, 1)),
            con(1, 10, 11),
            con(2, 10, 12),
            con(3, 11, 12),
            con(4, 12, SINK_A),
        ]);
        let t = 3000u64;
        let txns = vec![Txn { time: 0, ops }, Txn { time: t, ops: vec![Op::SetLatency { node: 11, latency: 100 }] }];
        let r = run_exec(&sc(cfg.clone(), txns, 4000), &o);
        let x = |n: i64| if n < 0 { 0.0 } else { crate::spec::noise(9, n as u64, 0) * 0.5 };
        let ok = (0..4000i64).all(|n| {
            let want: f64 = if n < t as i64 {
                2.0 * x(n) as f64
            } else {
                let k = n - t as i64;
                let direct = if k < 64 {
                    let w = (k + 1) as f64 / 64.0;
                    x(n) as f64 * (1.0 - w) + x(n - 100) as f64 * w
                } else {
                    x(n - 100) as f64
                };
                direct + x(n - 100) as f64
            };
            ((r.cols[0][n as usize] as f64) - want).abs() < 1e-5
        });
        fr.check(ok, || format!("A8 latency crossfade {blocks:?}"));
        // A9 bypass freezes state
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Impulse { at: 0 }, 1)), add(11, NodeInit::new(Kind::OnePole, 1).params(&[0.5])), con(1, 10, 11), con(2, 11, SINK_A)]);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 10, ops: vec![Op::SetBypass { node: 11, on: true }] }, Txn { time: 20, ops: vec![Op::SetBypass { node: 11, on: false }] }];
        let r = run_exec(&sc(cfg.clone(), txns, 40), &o);
        let ok = (0..40).all(|n| {
            let want = if n < 10 { 0.5f64.powi(n as i32 + 1) } else if n < 20 { 0.0 } else { 0.5f64.powi((n - 10) as i32 + 1) };
            near(r.cols[0][n], want, 1e-6)
        });
        fr.check(ok, || format!("A9 bypass freeze {blocks:?}: {:?}", &r.cols[0][..30]));
        // A10 replace with transfer = no change; fresh = restart from zero
        for transfer in [true, false] {
            let mut ops = sinks();
            ops.extend([add(10, NodeInit::new(Kind::Impulse { at: 0 }, 1)), add(11, NodeInit::new(Kind::OnePole, 1).params(&[0.5])), con(1, 10, 11), con(2, 11, SINK_A)]);
            let txns = vec![Txn { time: 0, ops }, Txn { time: 10, ops: vec![Op::Replace { node: 11, init: NodeInit::new(Kind::OnePole, 1).params(&[0.5]), transfer }] }];
            let r = run_exec(&sc(cfg.clone(), txns, 30), &o);
            let ok = (0..30).all(|n| {
                let want = if n < 10 || transfer { 0.5f64.powi(n as i32 + 1) } else { 0.0 };
                near(r.cols[0][n], want, 1e-6)
            });
            fr.check(ok, || format!("A10 replace transfer={transfer} {blocks:?}"));
        }
        // A11 moving an insert keeps its buffered signal
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Impulse { at: 0 }, 1)),
            add(11, NodeInit::new(Kind::Delay, 1).delay(500, 600)),
            add(12, NodeInit::new(Kind::Bus, 2)),
            add(13, NodeInit::new(Kind::Bus, 2)),
            add(14, NodeInit::new(Kind::Dc, 1).params(&[0.0])),
            con(1, 10, 11),
            con(2, 11, 12),
            con(3, 12, SINK_A),
            con(4, 13, SINK_B),
        ]);
        let mut g = Graph::default();
        g.apply_txn(&ops, &cfg, Faults::none()).unwrap();
        let mv = sugar::move_insert(&g, 11, (20, 14), (21, 13), None);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 200, ops: mv }];
        let mut c2 = cfg.clone();
        c2.align_sinks = false;
        let r = run_exec(&sc(c2, txns, 800), &o);
        let ok = r.cols[0].iter().all(|x| *x == 0.0) && (0..800).all(|i| r.cols[2][i] == if i == 500 { 1.0 } else { 0.0 });
        fr.check(ok, || format!("A11 move insert {blocks:?}"));
        // A12 ring-out removal: buffered impulse still emerges
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Impulse { at: 0 }, 1)), add(11, NodeInit::new(Kind::Delay, 1).delay(300, 400)), con(1, 10, 11), con(2, 11, SINK_A)]);
        let mut g = Graph::default();
        g.apply_txn(&ops, &cfg, Faults::none()).unwrap();
        let mut txns = vec![Txn { time: 0, ops }];
        txns.extend(sugar::remove_with_tail(&g, 11, 100, sugar::Tail::RingOut(250)));
        let r = run_exec(&sc(cfg.clone(), txns, 600), &o);
        fr.check((0..600).all(|i| r.cols[0][i] == if i == 300 { 1.0 } else { 0.0 }), || format!("A12 ring-out {blocks:?}"));
    }
    fr
}

// ------------------------------------------------- B/C: differential vs reference

pub fn family_b(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("B_static_vs_ref");
    for seed in 0..n as u64 {
        let gc = GenCfg { edits: 0, events: 0, len: 3000, ..Default::default() };
        let s = gen_scenario(1_000 + seed, &gc, default_cfg(Transition::Crossfade(64)));
        for b in block_patterns(seed) {
            let r = exec_vs_ref(&s, &opts(o, b.clone()));
            fr.check(r.is_ok(), || format!("seed {} {b:?}: {:?}", 1_000 + seed, r.err()));
        }
    }
    fr
}

pub fn family_c(n: usize, o: &RunOpts, burst: bool) -> FamilyResult {
    let mut fr = FamilyResult::new(if burst { "C_burst_vs_ref" } else { "C_edits_vs_ref" });
    for seed in 0..n as u64 {
        let tr = match seed % 3 {
            0 => Transition::Crossfade(64),
            1 => Transition::Jump,
            _ => Transition::Dip(96),
        };
        let gc = if burst { GenCfg { edits: 120, events: 60, len: 2500, ..Default::default() } } else { GenCfg { edits: 20, events: 20, len: 6000, ..Default::default() } };
        let s = gen_scenario(2_000 + seed, &gc, default_cfg(tr));
        for b in block_patterns(seed) {
            let r = exec_vs_ref(&s, &opts(o, b.clone()));
            fr.check(r.is_ok(), || format!("seed {} {b:?}: {:?}", 2_000 + seed, r.err()));
        }
    }
    fr
}

// ------------------------------------------------------------- D: metamorphic

pub fn family_d(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("D_metamorphic");
    let cfg = default_cfg(Transition::Crossfade(64));
    for seed in 0..n as u64 {
        let gc = GenCfg { edits: 15, events: 10, len: 5000, invalid_rate: 0.0, ..Default::default() };
        let base = gen_scenario(3_000 + seed, &gc, cfg.clone());
        let mut rng = Rng::new(seed);
        let ob = opts(o, Blocks::Random { seed, max: 300 });
        // D1: adding a disconnected stateful subgraph does not change the output.
        let mut s1 = base.clone();
        let t = rng.range(1, 4000);
        let src = 900 + (seed as u32 % 50);
        let flt = 960 + (seed as u32 % 30);
        s1.txns.push(Txn {
            time: t,
            ops: vec![add(src, NodeInit::new(Kind::Noise { seed }, 2)), add(flt, NodeInit::new(Kind::Delay, 2).delay(7, 20)), Op::Connect { id: 50_000, from: src, to: flt, port: Port::Main, gain: 1.0 }],
        });
        s1.txns.sort_by_key(|x| x.time);
        let r = exec_vs_exec(&base, &ob, &s1, &ob, None);
        fr.check(r.is_ok(), || format!("D1 seed {seed}: {:?}", r.err()));
        // D2: no-op transactions do not change the output.
        let mut s2 = base.clone();
        for k in 0..5 {
            let t = rng.range(1, 4900);
            let ops = match k % 4 {
                0 => vec![],
                1 => vec![Op::SetMute { node: MASTER, on: false }],
                2 => vec![add(990, NodeInit::new(Kind::Gain, 2)), Op::RemoveNode { id: 990 }],
                _ => vec![Op::SetBypass { node: MASTER, on: false }],
            };
            s2.txns.push(Txn { time: t, ops });
        }
        s2.txns.sort_by_key(|x| x.time);
        let r = exec_vs_exec(&base, &ob, &s2, &ob, None);
        fr.check(r.is_ok(), || format!("D2 seed {seed}: {:?}", r.err()));
        // D3: invalid transactions leave the graph and output intact.
        let mut s3 = base.clone();
        let mut gen = Gen::new(seed, cfg.clone());
        let mut inserted = 0;
        for _ in 0..5 {
            let t = rng.range(1, 4900);
            s3.txns.push(Txn { time: t, ops: gen.invalid_ops() });
            inserted += 1;
        }
        s3.txns.sort_by_key(|x| x.time);
        let ra = run_exec(&base, &ob);
        let rb = run_exec(&s3, &ob);
        let ok = compare(&ra.cols, &rb.cols, 0.0).is_none() && rb.rejected.len() == ra.rejected.len() + inserted;
        fr.check(ok, || format!("D3 seed {seed}: rejected {} vs {} + {inserted}", rb.rejected.len(), ra.rejected.len()));
        // D4: independent transactions at the same time commute.
        let mut s4a = base.clone();
        let mut s4b = base.clone();
        let t = rng.range(1, 4900);
        let ta = Txn { time: t, ops: vec![Op::SetEdgeGain { edge: 1, value: 0.37, ramp: 300 }] };
        let tb = Txn { time: t, ops: vec![add(995, NodeInit::new(Kind::OnePole, 2)), Op::Connect { id: 50_001, from: 995, to: MASTER, port: Port::Main, gain: 0.0 }] };
        s4a.txns.push(ta.clone());
        s4a.txns.push(tb.clone());
        s4b.txns.push(tb);
        s4b.txns.push(ta);
        s4a.txns.sort_by_key(|x| x.time);
        s4b.txns.sort_by_key(|x| x.time);
        let r = exec_vs_exec(&s4a, &ob, &s4b, &ob, None);
        fr.check(r.is_ok(), || format!("D4 seed {seed}: {:?}", r.err()));
        // D5: an unaffected stateful subgraph continues exactly (own sink).
        let mut c5 = cfg.clone();
        c5.align_sinks = false;
        c5.sink_columns = vec![SINK_A, SINK_B, 1002];
        let mut gen = Gen::new(4_000 + seed, c5.clone());
        gen.protected = (900, 999);
        let mut init = gen.initial(&gc);
        init.extend([
            add(1002, NodeInit::new(Kind::Sink, 2)),
            add(901, NodeInit::new(Kind::Noise { seed: seed + 1 }, 2)),
            add(902, NodeInit::new(Kind::OnePole, 2).params(&[0.05])),
            add(903, NodeInit::new(Kind::Delay, 2).delay(123, 300)),
            add(904, NodeInit::new(Kind::Compressor, 2)),
            add(905, NodeInit::new(Kind::FbDelay, 2).delay(77, 100)),
            add(906, NodeInit::new(Kind::Gain, 2).params(&[0.5])),
            Op::Connect { id: 60_001, from: 901, to: 902, port: Port::Main, gain: 1.0 },
            Op::Connect { id: 60_002, from: 902, to: 903, port: Port::Main, gain: 1.0 },
            Op::Connect { id: 60_003, from: 903, to: 904, port: Port::Main, gain: 1.0 },
            Op::Connect { id: 60_004, from: 904, to: 1002, port: Port::Main, gain: 1.0 },
            Op::Connect { id: 60_005, from: 904, to: 905, port: Port::Main, gain: 1.0 },
            Op::Connect { id: 60_006, from: 905, to: 906, port: Port::Main, gain: 1.0 },
            Op::Connect { id: 60_007, from: 906, to: 904, port: Port::Main, gain: 1.0 },
        ]);
        assert!(gen.apply(&init));
        let mut txns = vec![Txn { time: 0, ops: init.clone() }];
        let mut ts: Vec<u64> = (0..25).map(|_| gen.rng.range(1, 4900)).collect();
        ts.sort_unstable();
        for t in ts {
            let ops = gen.edit(&gc);
            if ops.iter().any(|o| matches!(o, Op::ResetState { node: None })) {
                continue;
            }
            gen.apply(&ops);
            txns.push(Txn { time: t, ops });
        }
        let edited = Scenario { cfg: c5.clone(), txns, events: Vec::new(), len: 5000 };
        let plain = Scenario { cfg: c5.clone(), txns: vec![Txn { time: 0, ops: init }], events: Vec::new(), len: 5000 };
        let r = exec_vs_exec(&edited, &ob, &plain, &ob, Some(&[4, 5]));
        fr.check(r.is_ok(), || format!("D5 seed {seed}: {:?}", r.err()));
    }
    fr
}

// ------------------------------------------------- E: invalid topologies

pub fn family_e(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("E_invalid_rejected");
    let cfg = default_cfg(Transition::Crossfade(64));
    for seed in 0..n as u64 {
        let gc = GenCfg { edits: 0, events: 0, len: 2000, ..Default::default() };
        let s = gen_scenario(5_000 + seed, &gc, cfg.clone());
        let (mut ctl, _ex) = engine(cfg.clone(), o.faults, o.compile, 64, 16);
        ctl.submit(&s.txns[0], None).unwrap();
        let mut gen = Gen::new(seed, cfg.clone());
        for _ in 0..8 {
            let before = ctl.graph.clone();
            let ops = gen.invalid_ops();
            let res = ctl.submit(&Txn { time: 10, ops: ops.clone() }, None);
            fr.check(res.is_err() && ctl.graph == before, || format!("seed {seed}: accepted invalid {ops:?}"));
        }
        // Write skew: two edits with disjoint footprints, each valid alone,
        // together a delay-free cycle. The second is rebased and must fail
        // re-validation on the head graph.
        let pre = ctl.submit(&Txn { time: 20, ops: vec![add(970, NodeInit::new(Kind::Bus, 2)), add(971, NodeInit::new(Kind::Bus, 2)), con(70_000, 970, 971)] }, None);
        let base = ctl.version;
        let t1 = ctl.submit(&Txn { time: 20, ops: vec![con(70_001, MASTER, 970)] }, Some(base));
        let t2 = ctl.submit(&Txn { time: 20, ops: vec![con(70_002, 971, GROUP)] }, Some(base));
        let skew_caught = matches!(t2, Err(crate::control::SubmitError::Invalid(crate::model::Invalid::DelayFreeCycle(_))));
        fr.check(pre.is_ok() && t1.is_ok() && skew_caught, || format!("seed {seed}: write skew {pre:?} {t1:?} {t2:?}"));
        // A real conflict: same edge touched by two edits based on the same version.
        let base = ctl.version;
        let c1 = ctl.submit(&Txn { time: 30, ops: vec![Op::SetEdgeGain { edge: 70_001, value: 0.5, ramp: 0 }] }, Some(base));
        let c2 = ctl.submit(&Txn { time: 30, ops: vec![Op::Disconnect { id: 70_001 }] }, Some(base));
        fr.check(c1.is_ok() && matches!(c2, Err(crate::control::SubmitError::Conflict { .. })), || format!("seed {seed}: conflict {c1:?} {c2:?}"));
        let _ = AUX;
    }
    fr
}

// ------------------------------------------------- F: impulse alignment oracle

/// Random DAGs of Latent/Gain/Bus/Mul nodes fed by one impulse. After
/// compensation every path is aligned, so the sink must contain exactly one
/// nonzero sample at (impulse time + total latency) whose value is the
/// time-free evaluation of the graph.
pub fn family_f(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("F_impulse_alignment");
    for seed in 0..n as u64 {
        let mut rng = Rng::new(6_000 + seed);
        let mut cfg = default_cfg(Transition::Crossfade(32));
        cfg.align_sinks = false;
        let mut ops = sinks();
        ops.push(add(10, NodeInit::new(Kind::Impulse { at: 50 }, 2)));
        let mut ids = vec![10u32];
        let mut lat: BTreeMap<u32, u32> = BTreeMap::new();
        let mut edges: Vec<(u32, u32, Port, f32)> = Vec::new();
        let mut kinds: BTreeMap<u32, Kind> = BTreeMap::new();
        kinds.insert(10, Kind::Impulse { at: 50 });
        let nn = rng.usize(3, 14);
        let mut eid = 1;
        for i in 0..nn {
            let id = 11 + i as u32;
            let r = rng.usize(0, 9);
            let (kind, init) = match r {
                0..=3 => {
                    let l = rng.range(0, 100) as u32;
                    lat.insert(id, l);
                    (Kind::Latent, NodeInit::new(Kind::Latent, 2).latency(l))
                }
                4 | 5 => (Kind::Gain, NodeInit::new(Kind::Gain, 2).params(&[0.5])),
                6 if ids.len() >= 2 => (Kind::Mul, NodeInit::new(Kind::Mul, 2)),
                _ => (Kind::Bus, NodeInit::new(Kind::Bus, 2)),
            };
            ops.push(add(id, init));
            kinds.insert(id, kind.clone());
            let k = rng.usize(1, 2.min(ids.len()));
            let mut chosen = Vec::new();
            for _ in 0..k {
                let s = *rng.pick(&ids);
                if !chosen.contains(&s) {
                    chosen.push(s);
                }
            }
            for (j, s) in chosen.iter().enumerate() {
                let port = if kind == Kind::Mul && j == 1 { Port::Side } else { Port::Main };
                ops.push(Op::Connect { id: eid, from: *s, to: id, port, gain: 1.0 });
                edges.push((*s, id, port, 1.0));
                eid += 1;
            }
            if kind == Kind::Mul && chosen.len() == 1 {
                let s = chosen[0];
                ops.push(Op::Connect { id: eid, from: s, to: id, port: Port::Side, gain: 1.0 });
                edges.push((s, id, Port::Side, 1.0));
                eid += 1;
            }
            ids.push(id);
        }
        // Everything without a consumer goes to the sink.
        let mut has_out: Vec<u32> = edges.iter().map(|e| e.0).collect();
        has_out.sort_unstable();
        for id in ids.iter().skip(1) {
            if has_out.binary_search(id).is_err() {
                ops.push(con(eid, *id, SINK_A));
                edges.push((*id, SINK_A, Port::Main, 1.0));
                eid += 1;
            }
        }
        if ids.len() == 1 {
            ops.push(con(eid, 10, SINK_A));
            edges.push((10, SINK_A, Port::Main, 1.0));
        }
        // Time-free value of each node (impulse = 1), evaluated in id order (a topological order here).
        let mut val: BTreeMap<u32, f64> = BTreeMap::new();
        val.insert(10, 1.0);
        let mut order: Vec<u32> = ids[1..].to_vec();
        order.push(SINK_A);
        for id in &order {
            let main: f64 = edges.iter().filter(|e| e.1 == *id && e.2 == Port::Main).map(|e| val[&e.0] * e.3 as f64).sum();
            let side: f64 = edges.iter().filter(|e| e.1 == *id && e.2 == Port::Side).map(|e| val[&e.0] * e.3 as f64).sum();
            let v = match kinds.get(id) {
                Some(Kind::Gain) => main * 0.5,
                Some(Kind::Mul) => main * side,
                _ => main,
            };
            val.insert(*id, v);
        }
        // Expected alignment from an independent longest-path computation.
        let mut arr: BTreeMap<u32, u64> = BTreeMap::new();
        arr.insert(10, 0);
        for id in &order {
            let a = edges.iter().filter(|e| e.1 == *id).map(|e| arr[&e.0] + *lat.get(&e.0).unwrap_or(&0) as u64).max().unwrap_or(0);
            arr.insert(*id, a);
        }
        let at = 50 + arr[&SINK_A] as usize;
        let s = sc(cfg, vec![Txn { time: 0, ops }], 1600);
        for b in block_patterns(seed) {
            let r = run_exec(&s, &opts(o, b.clone()));
            let want = val[&SINK_A];
            let ok = (0..1600).all(|i| if i == at { near(r.cols[0][i], want, 1e-6) } else { r.cols[0][i] == 0.0 });
            fr.check(ok, || format!("seed {} {b:?}: expected {want} at {at}, got nonzero {:?}", 6_000 + seed, r.cols[0].iter().enumerate().filter(|x| *x.1 != 0.0).take(5).collect::<Vec<_>>()));
        }
    }
    fr
}

// ------------------------------------- G/H: shared-algorithm baselines (no reference)

pub fn family_g(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("G_exec_vs_exec_blocksizes");
    for seed in 0..n as u64 {
        let gc = GenCfg { edits: 20, events: 20, len: 6000, ..Default::default() };
        let s = gen_scenario(2_000 + seed, &gc, default_cfg(Transition::Crossfade(64)));
        let r = exec_vs_exec(&s, &opts(o, Blocks::Fixed(64)), &s, &opts(o, Blocks::Random { seed, max: 512 }), None);
        fr.check(r.is_ok(), || format!("seed {seed}: {:?}", r.err()));
    }
    fr
}

pub fn family_h(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("H_parallel_vs_serial");
    for seed in 0..n as u64 {
        let gc = GenCfg { edits: 20, events: 20, len: 6000, max_tracks: 6, ..Default::default() };
        let s = gen_scenario(2_000 + seed, &gc, default_cfg(Transition::Crossfade(64)));
        let serial = RunOpts { threads: 1, ..opts(o, Blocks::Fixed(64)) };
        for (threads, mode) in [(2, ParMode::Deps), (3, ParMode::Deps), (3, ParMode::Levels)] {
            let par = RunOpts { threads, par_mode: mode, ..opts(o, Blocks::Fixed(64)) };
            let r = exec_vs_exec(&s, &serial, &s, &par, None);
            fr.check(r.is_ok(), || format!("seed {seed} threads {threads} {mode:?}: {:?}", r.err()));
        }
    }
    fr
}

pub fn family_p(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("P_parallel_vs_ref");
    for seed in 0..n as u64 {
        let gc = GenCfg { edits: 20, events: 20, len: 5000, max_tracks: 6, ..Default::default() };
        let s = gen_scenario(7_000 + seed, &gc, default_cfg(Transition::Crossfade(64)));
        for (threads, mode) in [(2, ParMode::Deps), (4, ParMode::Deps), (3, ParMode::Levels)] {
            let par = RunOpts { threads, par_mode: mode, ..opts(o, Blocks::Random { seed, max: 256 }) };
            let r = exec_vs_ref(&s, &par);
            fr.check(r.is_ok(), || format!("seed {seed} threads {threads} {mode:?}: {:?}", r.err()));
        }
    }
    fr
}

// ------------------------------------------------- R: real-time safety

pub fn family_r(n: usize, o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("R_rt_safety");
    for seed in 0..n as u64 {
        let gc = GenCfg { edits: 60, events: 40, len: 8000, ..Default::default() };
        let s = gen_scenario(8_000 + seed, &gc, default_cfg(Transition::Crossfade(64)));
        for threads in [1, 3] {
            let ro = RunOpts { threads, ..opts(o, Blocks::Random { seed, max: 256 }) };
            let r = run_exec(&s, &ro);
            let ok = r.rt_allocs == 0 && r.rt_deallocs == 0 && r.retire_failures == 0 && r.leftover_outstanding <= 1;
            fr.check(ok, || format!("seed {seed} threads {threads}: allocs {} deallocs {} retire_fail {} outstanding {}", r.rt_allocs, r.rt_deallocs, r.retire_failures, r.leftover_outstanding));
        }
    }
    fr
}

// ------------------------------------------------- T: directed scenarios vs reference

/// Hand-built scenarios aimed at specific rules (sidechain latency, tiny
/// feedback delays, revived dead stateful nodes, same-sample events and
/// transactions, bypass toggling), compared against the reference.
pub fn family_t(o: &RunOpts) -> FamilyResult {
    let mut fr = FamilyResult::new("T_directed_vs_ref");
    let cfg = default_cfg(Transition::Crossfade(64));
    let mut cases: Vec<(&str, Scenario)> = Vec::new();
    // T1 sidechain path with latency
    {
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Noise { seed: 1 }, 2)),
            add(11, NodeInit::new(Kind::Noise { seed: 2 }, 2)),
            add(12, NodeInit::new(Kind::Latent, 2).latency(40)),
            add(13, NodeInit::new(Kind::Compressor, 2).params(&[0.1, 6.0, 0.3, 0.01])),
            add(14, NodeInit::new(Kind::Mul, 2)),
            con(1, 10, 13),
            con(2, 11, 12),
            Op::Connect { id: 3, from: 12, to: 13, port: Port::Side, gain: 1.0 },
            con(4, 10, 14),
            Op::Connect { id: 5, from: 12, to: 14, port: Port::Side, gain: 1.0 },
            con(6, 13, SINK_A),
            con(7, 14, SINK_B),
        ]);
        cases.push(("T1 sidechain latency", sc(cfg.clone(), vec![Txn { time: 0, ops }], 3000)));
    }
    // T2 feedback delay shorter than the block, changed mid-stream
    {
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Noise { seed: 3 }, 2)),
            add(11, NodeInit::new(Kind::Bus, 2)),
            add(12, NodeInit::new(Kind::FbDelay, 2).delay(5, 50)),
            add(13, NodeInit::new(Kind::Gain, 2).params(&[0.6])),
            con(1, 10, 11),
            con(2, 11, 12),
            con(3, 12, 13),
            con(4, 13, 11),
            con(5, 11, SINK_A),
        ]);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 1500, ops: vec![Op::SetDelay { node: 12, delay: 2 }] }, Txn { time: 2100, ops: vec![Op::SetDelay { node: 12, delay: 31 }] }];
        cases.push(("T2 short feedback", sc(cfg.clone(), txns, 3000)));
    }
    // T3 dead stateful node later connected
    {
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Noise { seed: 4 }, 1)), add(11, NodeInit::new(Kind::OnePole, 1).params(&[0.02])), add(12, NodeInit::new(Kind::Delay, 1).delay(100, 200)), con(1, 10, 11), con(2, 11, 12)]);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 1000, ops: vec![con(3, 12, SINK_A)] }];
        cases.push(("T3 revive dead stateful", sc(cfg.clone(), txns, 2500)));
    }
    // T3b dead stateless node later connected through a compensated edge
    {
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Noise { seed: 5 }, 2)),
            add(11, NodeInit::new(Kind::Gain, 2).params(&[0.7])),
            add(12, NodeInit::new(Kind::Latent, 2).latency(200)),
            add(13, NodeInit::new(Kind::Bus, 2)),
            con(1, 10, 11),
            con(2, 10, 12),
            con(3, 12, 13),
            con(4, 13, SINK_A),
        ]);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 1000, ops: vec![con(5, 11, 13)] }];
        cases.push(("T3b revive dead stateless (compensated)", sc(cfg.clone(), txns, 2000)));
    }
    // T4 transaction and parameter event at the same sample
    {
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Dc, 1)), add(11, NodeInit::new(Kind::Gain, 1)), con(1, 10, 11), con(2, 11, SINK_A)]);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 777, ops: vec![Op::SetParam { node: 11, idx: 0, value: 0.25, ramp: 0 }] }];
        let mut s = sc(cfg.clone(), txns, 1500);
        s.events = vec![ParamEvent { time: 777, target: Target::Node(11, 0), value: 0.75, ramp: 100 }];
        cases.push(("T4 event and txn same sample", s));
    }
    // T5 bypass toggles on stateful processors
    {
        let mut ops = sinks();
        ops.extend([
            add(10, NodeInit::new(Kind::Noise { seed: 6 }, 2)),
            add(11, NodeInit::new(Kind::OnePole, 2).params(&[0.1])),
            add(12, NodeInit::new(Kind::Delay, 2).delay(50, 100)),
            add(13, NodeInit::new(Kind::Compressor, 2)),
            con(1, 10, 11),
            con(2, 11, 12),
            con(3, 12, 13),
            con(4, 13, SINK_A),
        ]);
        let mut txns = vec![Txn { time: 0, ops }];
        for (i, n) in [11u32, 12, 13].iter().enumerate() {
            txns.push(Txn { time: 300 + 400 * i as u64, ops: vec![Op::SetBypass { node: *n, on: true }] });
            txns.push(Txn { time: 500 + 400 * i as u64, ops: vec![Op::SetBypass { node: *n, on: false }] });
        }
        txns.sort_by_key(|t| t.time);
        cases.push(("T5 bypass toggles", sc(cfg.clone(), txns, 2500)));
    }
    // T6 two transactions at the same sample changing the same compensation
    {
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Noise { seed: 7 }, 2)), add(11, NodeInit::new(Kind::Latent, 2).latency(0)), add(12, NodeInit::new(Kind::Bus, 2)), con(1, 10, 11), con(2, 10, 12), con(3, 11, 12), con(4, 12, SINK_A)]);
        let txns = vec![
            Txn { time: 0, ops },
            Txn { time: 1000, ops: vec![Op::SetLatency { node: 11, latency: 300 }] },
            Txn { time: 1000, ops: vec![Op::SetLatency { node: 11, latency: 120 }] },
            Txn { time: 1030, ops: vec![Op::SetLatency { node: 11, latency: 0 }] },
            Txn { time: 2000, ops: vec![Op::SetLatency { node: 11, latency: 50 }] },
            Txn { time: 2000, ops: vec![Op::SetLatency { node: 11, latency: 0 }] },
        ];
        cases.push(("T6 same-sample latency changes", sc(cfg.clone(), txns, 3000)));
    }
    // T7 global reset during a crossfade
    {
        let mut ops = sinks();
        ops.extend([add(10, NodeInit::new(Kind::Noise { seed: 8 }, 2)), add(11, NodeInit::new(Kind::Latent, 2).latency(10)), add(12, NodeInit::new(Kind::Bus, 2)), con(1, 10, 11), con(2, 10, 12), con(3, 11, 12), con(4, 12, SINK_A)]);
        let txns = vec![Txn { time: 0, ops }, Txn { time: 900, ops: vec![Op::SetLatency { node: 11, latency: 400 }] }, Txn { time: 920, ops: vec![Op::ResetState { node: None }] }];
        cases.push(("T7 reset during crossfade", sc(cfg.clone(), txns, 2000)));
    }
    for (name, s) in cases {
        for b in block_patterns(3) {
            let r = exec_vs_ref(&s, &opts(o, b.clone()));
            fr.check(r.is_ok(), || format!("{name} {b:?}: {:?}", r.err()));
        }
    }
    fr
}

// ------------------------------------------------- L: latency implementations

pub fn family_l(n: usize) -> FamilyResult {
    let mut fr = FamilyResult::new("L_latency_impls");
    for seed in 0..n as u64 {
        let cfg = default_cfg(Transition::Jump);
        let gc = GenCfg { max_tracks: 6, invalid_rate: 0.0, ..Default::default() };
        let mut gen = Gen::new(9_000 + seed, cfg.clone());
        let init = gen.initial(&gc);
        gen.apply(&init);
        let mut prev_g = gen.g.clone();
        let mut prev = pdc_dp(&prev_g, &cfg, Faults::none()).unwrap();
        for step in 0..30 {
            let ops = gen.edit(&gc);
            if !gen.apply(&ops) {
                continue;
            }
            let g = gen.g.clone();
            let p_ref = pdc_paths(&g, &cfg);
            let p_dp = pdc_dp(&g, &cfg, Faults::none()).unwrap();
            let p_inc = pdc_incremental(&g, &cfg, &prev, &dirty_nodes(&prev_g, &g));
            fr.check(p_ref == p_dp && p_dp == p_inc, || format!("seed {seed} step {step}: paths/dp/incremental differ"));
            prev = p_dp;
            prev_g = g;
        }
    }
    fr
}

pub fn all_families(scale: usize, o: &RunOpts) -> Vec<FamilyResult> {
    vec![
        family_a(o),
        family_b(scale, o),
        family_c(scale, o, false),
        family_c(scale / 2 + 1, o, true),
        family_d(scale / 2 + 1, o),
        family_e(scale / 2 + 1, o),
        family_f(scale, o),
        family_t(o),
        family_g(scale / 2 + 1, o),
        family_h(scale / 2 + 1, o),
        family_p(scale / 2 + 1, o),
        family_r(scale / 4 + 1, o),
    ]
}

pub fn base_opts() -> RunOpts {
    RunOpts { compile: CompileOpts { reuse_buffers: true, ..Default::default() }, ..Default::default() }
}

pub fn _unused(_: &Graph) {
    let _ = (SINK_B, GROUP, Kind::Bus);
}

// ------------------------------------------------- X: real threads, ASAP edits

/// Controller and executor on separate OS threads. The control thread submits
/// edit bursts "as soon as possible" (activation = current audio time + a
/// small margin) without knowing exactly when the audio thread will adopt
/// them. Afterwards the reference is run with the *realised* adoption times
/// from the executor's log; output must match bit for bit and the callback
/// must not allocate or free.
pub fn family_x(n: usize, threads: usize) -> FamilyResult {
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;
    let mut fr = FamilyResult::new(if threads > 1 { "X_concurrent_asap_edits_parallel" } else { "X_concurrent_asap_edits" });
    for seed in 0..n as u64 {
        let cfg = default_cfg(Transition::Crossfade(64));
        let gc = GenCfg { edits: 0, events: 0, len: 40_000, invalid_rate: 0.05, ..Default::default() };
        let mut gen = Gen::new(10_000 + seed, cfg.clone());
        let init = gen.initial(&gc);
        gen.apply(&init);
        let copts = CompileOpts { reuse_buffers: threads == 1, dead_node_elim: false, parallel: threads > 1 };
        let (mut ctl, mut ex) = engine(cfg.clone(), Faults::none(), copts, 8, 1024);
        if threads > 1 {
            ex.pool = Some(crate::parallel::Pool::new(threads, cfg.max_block, ParMode::Deps));
        }
        ctl.submit(&Txn { time: 0, ops: init.clone() }, None).unwrap();
        let len = gc.len;
        let ncols = cfg.columns();
        let done = Arc::new(AtomicBool::new(false));
        let d2 = done.clone();
        let rt = std::thread::spawn(move || {
            let mut rng = Rng::new(seed);
            let mut buf = vec![0.0f32; ncols * 512];
            let mut cols = vec![Vec::with_capacity(len as usize); ncols];
            let (a0, d0) = crate::rtcheck::rt_counts();
            let mut now = 0u64;
            let start = std::time::Instant::now();
            while now < len {
                // Pace at 4x real time so the control thread can keep up.
                let due = std::time::Duration::from_secs_f64(now as f64 / 48_000.0 / 4.0);
                while start.elapsed() < due {
                    std::hint::spin_loop();
                }
                let b = rng.usize(16, 512).min((len - now) as usize);
                ex.process(b, &mut buf[..ncols * b]);
                for c in 0..ncols {
                    cols[c].extend_from_slice(&buf[c * b..c * b + b]);
                }
                now += b as u64;
            }
            d2.store(true, Ordering::Release);
            let (a1, d1) = crate::rtcheck::rt_counts();
            (cols, ex.adopt_log().to_vec(), a1 - a0, d1 - d0, ex.stats.clone())
        });
        // Control thread: bursts of edits at "now + margin".
        let mut submitted: Vec<(u64, Vec<Op>)> = Vec::new();
        let mut busy = 0u64;
        while !done.load(Ordering::Acquire) {
            let burst = gen.rng.usize(1, 12);
            for _ in 0..burst {
                let ops = gen.edit(&gc);
                let t = ctl.rt_time() + gen.rng.range(0, 256);
                loop {
                    match ctl.submit(&Txn { time: t.max(submitted.last().map(|x| x.0).unwrap_or(0)), ops: ops.clone() }, None) {
                        Ok(v) => {
                            gen.apply(&ops);
                            submitted.push((v, ops.clone()));
                            break;
                        }
                        Err(crate::control::SubmitError::Busy) => {
                            busy += 1;
                            if done.load(Ordering::Acquire) {
                                break;
                            }
                            std::thread::yield_now();
                        }
                        Err(_) => break,
                    }
                }
            }
            std::thread::sleep(std::time::Duration::from_micros(gen.rng.range(0, 400)));
        }
        let (cols, log, allocs, deallocs, stats) = rt.join().unwrap();
        ctl.reclaim();
        // Transactions adopted before the end, at their realised times.
        let mut txns: Vec<(u64, Vec<Op>)> = vec![(0, init.clone())];
        for (v, ops) in &submitted {
            if let Some(r) = log.iter().find(|r| r.version == *v) {
                txns.push((r.realized, ops.clone()));
            }
        }
        let rc = crate::reference::run(&cfg, &txns, &[], len);
        let ok = match &rc {
            Ok(rc) => compare(&cols, rc, 0.0).is_none(),
            Err(_) => false,
        };
        if std::env::var("AGX_VERBOSE").is_ok() {
            eprintln!("X seed {seed} threads {threads}: adopted {} late {} busy {busy} chunks {} blocks {}", txns.len(), stats.late_adoptions, stats.chunks, stats.blocks);
        }
        fr.check(ok && allocs == 0 && deallocs == 0 && stats.retire_push_failures == 0, || {
            format!("seed {seed}: ok={ok} allocs={allocs} deallocs={deallocs} adopted={} late={} busy={busy} {:?}", txns.len(), stats.late_adoptions, rc.err())
        });
    }
    fr
}
