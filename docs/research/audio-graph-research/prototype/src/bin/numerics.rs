//! Numerical-equivalence experiment: how large are the differences produced
//! by summation-order and ramp mutants, and is parallel output reproducible?
//! Usage: numerics [out_dir]

use agx::faults::Faults;
use agx::gen::{default_cfg, gen_scenario, GenCfg};
use agx::parallel::ParMode;
use agx::scenario::*;
use agx::spec::Transition;
use std::fmt::Write as _;

fn stats(a: &[Vec<f32>], b: &[Vec<f32>]) -> (usize, usize, f64, f64) {
    let mut differ = 0;
    let mut total = 0;
    let mut max_abs = 0.0f64;
    let mut max_rel = 0.0f64;
    for c in 0..a.len() {
        let peak = a[c].iter().map(|x| x.abs() as f64).fold(0.0, f64::max).max(1e-12);
        for i in 0..a[c].len() {
            total += 1;
            let d = (a[c][i] as f64 - b[c][i] as f64).abs();
            if a[c][i].to_bits() != b[c][i].to_bits() && !(a[c][i] == 0.0 && b[c][i] == 0.0) {
                differ += 1;
            }
            max_abs = max_abs.max(d);
            max_rel = max_rel.max(d / peak);
        }
    }
    (differ, total, max_abs, max_rel)
}

fn main() {
    let out = std::env::args().nth(1).unwrap_or_else(|| "results".into());
    let mut md = String::from("# Numerical equivalence\n\n30 generated scenarios with edits (6000 samples each). *Differing* counts samples whose bit pattern differs from the reference interpreter; *max rel* is the largest absolute difference divided by the peak of that output column.\n\n| variant | differing samples | max abs diff | max rel diff | passes a 1e-5 relative tolerance? |\n|---|---|---|---|---|\n");
    let gc = GenCfg { edits: 20, events: 20, len: 6000, max_tracks: 6, ..Default::default() };
    let variants: Vec<(&str, RunOpts)> = vec![
        ("correct, serial", RunOpts::default()),
        ("correct, 3 threads (deps)", RunOpts { threads: 3, ..Default::default() }),
        ("M05 reverse summation order", RunOpts { faults: Faults::REVERSE_SUM, ..Default::default() }),
        ("M17 pairwise summation", RunOpts { faults: Faults::TREE_SUM, ..Default::default() }),
        ("M06 incremental ramps", RunOpts { faults: Faults::INCREMENTAL_RAMP, ..Default::default() }),
        ("M18 arrival-order summation, 3 threads", RunOpts { threads: 3, faults: Faults::PAR_ARRIVAL_ORDER, ..Default::default() }),
    ];
    for (name, o) in &variants {
        let mut d = 0;
        let mut t = 0;
        let mut ma = 0.0f64;
        let mut mr = 0.0f64;
        for seed in 0..30u64 {
            let s = gen_scenario(20_000 + seed, &gc, default_cfg(Transition::Crossfade(64)));
            let r = run_exec(&s, o);
            let rc = run_ref(&s, &accepted_requested(&s, &r)).unwrap();
            let (a, b, c, e) = stats(&rc, &r.cols);
            d += a;
            t += b;
            ma = ma.max(c);
            mr = mr.max(e);
        }
        writeln!(md, "| {name} | {d} of {t} | {ma:.2e} | {mr:.2e} | {} |", if mr <= 1e-5 { "yes" } else { "no" }).unwrap();
        println!("{name}: {d}/{t} max_abs {ma:.2e} max_rel {mr:.2e}");
    }
    // Reproducibility of parallel runs.
    writeln!(md, "\n## Reproducibility across repeated parallel runs\n\nThe same scenario run 10 times; *distinct outputs* counts different bit patterns among the 10 runs.\n\n| variant | scenarios | scenarios with more than one distinct output |\n|---|---|---|").unwrap();
    for (name, o) in [("correct, 3 threads", RunOpts { threads: 3, par_mode: ParMode::Deps, ..Default::default() }), ("M18 arrival-order summation, 3 threads", RunOpts { threads: 3, faults: Faults::PAR_ARRIVAL_ORDER, ..Default::default() })] {
        let mut nondet = 0;
        let n = 10;
        for seed in 0..n {
            let s = gen_scenario(21_000 + seed, &gc, default_cfg(Transition::Crossfade(64)));
            let mut outs: Vec<Vec<u32>> = Vec::new();
            for _ in 0..10 {
                let r = run_exec(&s, &o);
                let bits: Vec<u32> = r.cols.iter().flat_map(|c| c.iter().map(|x| if *x == 0.0 { 0 } else { x.to_bits() })).collect();
                if !outs.contains(&bits) {
                    outs.push(bits);
                }
            }
            if outs.len() > 1 {
                nondet += 1;
            }
        }
        writeln!(md, "| {name} | {n} | {nondet} |").unwrap();
        println!("{name}: nondeterministic in {nondet}/{n}");
    }
    std::fs::write(format!("{out}/numerics.md"), md).unwrap();
}
