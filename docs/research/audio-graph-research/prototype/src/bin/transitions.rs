//! Latency-transition experiment: what happens to a compensated path when the
//! compensation amount changes during playback, for each transition policy.
//! Graph: src -> Latent(muted, reports L) -> bus; src -> bus (compensated);
//! bus -> sink. The latent path is muted so the output is exactly the
//! compensated direct path. At t0 the latency changes L0 -> L1.
//! Usage: transitions [out_dir]

use agx::faults::Faults;
use agx::model::{Kind, NodeInit, Op, Port, Txn};
use agx::scenario::*;
use agx::spec::{noise, sine, Config, Transition};
use std::fmt::Write as _;

fn main() {
    let out = std::env::args().nth(1).unwrap_or_else(|| "results".into());
    std::fs::create_dir_all(&out).unwrap();
    let sr = 48_000.0f32;
    let len = 36_000u64;
    let t0 = 24_000u64;
    let mut md = String::from("# Latency-transition experiment\n\nThe compensated direct path of a two-path graph, when the parallel path's reported latency changes from L0 to L1 at sample 24000 (48 kHz). The latent path is muted, so the output is the direct path alone; its ideal steady state after the change is x[n - L1].\n\nColumns: *step ratio* = largest sample-to-sample step in the transition region divided by the largest step anywhere in the input (values above 1 are a click); *HF excess* = energy of the second difference in the 1024 samples after the change relative to the ideal signal, in dB; *level dip* = lowest 64-sample RMS in that region relative to the ideal, in dB; *inexact samples* = samples after the change that differ from the ideal x[n - L1]. Every row was also checked bit-for-bit against the reference interpreter.\n\n| signal | L0 -> L1 | policy | step ratio | HF excess dB | level dip dB | inexact samples | matches reference |\n|---|---|---|---|---|---|---|---|\n");
    let mut csv = String::from("signal,l0,l1,policy,step_ratio,hf_excess_db,level_dip_db,inexact,ref_match\n");
    let signals: Vec<(&str, Kind)> = vec![("sine 440 Hz", Kind::Sine { freq: 440.0 }), ("sine 5 kHz", Kind::Sine { freq: 5000.0 }), ("noise", Kind::Noise { seed: 42 })];
    let policies = [Transition::Jump, Transition::Crossfade(32), Transition::Crossfade(128), Transition::Crossfade(512), Transition::Dip(128), Transition::Dip(512)];
    for (sname, kind) in &signals {
        let x = |n: i64| -> f32 {
            if n < 0 {
                return 0.0;
            }
            match kind {
                Kind::Sine { freq } => sine(*freq, sr, n as u64) * 0.5,
                Kind::Noise { seed } => noise(*seed, n as u64, 0) * 0.5,
                _ => 0.0,
            }
        };
        let max_step = (1..len as i64).map(|n| (x(n) - x(n - 1)).abs()).fold(0.0f32, f32::max);
        for &(l0, l1) in &[(0u32, 256u32), (256, 0), (100, 117)] {
            for pol in policies {
                let cfg = Config { sample_rate: sr, max_block: 512, max_latency: 2048, transition: pol, sink_columns: vec![1000], align_sinks: false, ..Default::default() };
                let ops = vec![
                    Op::AddNode { id: 1000, init: NodeInit::new(Kind::Sink, 1) },
                    Op::AddNode { id: 10, init: NodeInit::new(kind.clone(), 1).params(&[0.5]) },
                    Op::AddNode { id: 11, init: NodeInit::new(Kind::Latent, 1).latency(l0) },
                    Op::AddNode { id: 12, init: NodeInit::new(Kind::Bus, 1) },
                    Op::Connect { id: 1, from: 10, to: 11, port: Port::Main, gain: 1.0 },
                    Op::Connect { id: 2, from: 10, to: 12, port: Port::Main, gain: 1.0 },
                    Op::Connect { id: 3, from: 11, to: 12, port: Port::Main, gain: 1.0 },
                    Op::Connect { id: 4, from: 12, to: 1000, port: Port::Main, gain: 1.0 },
                    Op::SetMute { node: 11, on: true },
                ];
                let s = Scenario { cfg, txns: vec![Txn { time: 0, ops }, Txn { time: t0, ops: vec![Op::SetLatency { node: 11, latency: l1 }] }], events: vec![], len };
                let r = run_exec(&s, &RunOpts { faults: Faults::none(), blocks: Blocks::Fixed(128), ..Default::default() });
                let refc = run_ref(&s, &accepted_requested(&s, &r)).unwrap();
                let ok = compare(&r.cols, &refc, 0.0).is_none();
                let y = &r.cols[0];
                let ideal = |n: i64| x(n - l1 as i64);
                let w0 = t0 as i64 - 1;
                let w1 = t0 as i64 + 1024;
                let step = (w0.max(1)..w1).map(|n| (y[n as usize] - y[n as usize - 1]).abs()).fold(0.0f32, f32::max);
                let d2 = |f: &dyn Fn(i64) -> f32, n: i64| f(n) - 2.0 * f(n - 1) + f(n - 2);
                let yf = |n: i64| y[n as usize];
                let e_y: f64 = (t0 as i64..w1).map(|n| (d2(&yf, n) as f64).powi(2)).sum();
                let e_i: f64 = (t0 as i64..w1).map(|n| (d2(&ideal, n) as f64).powi(2)).sum();
                let mut dip = f64::MAX;
                let mut n = t0 as i64;
                while n + 64 <= w1 {
                    let ry: f64 = (n..n + 64).map(|k| (y[k as usize] as f64).powi(2)).sum::<f64>().sqrt();
                    let ri: f64 = (n..n + 64).map(|k| (ideal(k) as f64).powi(2)).sum::<f64>().sqrt();
                    if ri > 1e-9 {
                        dip = dip.min(20.0 * (ry / ri).log10());
                    }
                    n += 16;
                }
                let inexact = (t0 as i64..len as i64).filter(|&n| y[n as usize] != ideal(n)).count();
                let pname = match pol {
                    Transition::Jump => "jump".to_string(),
                    Transition::Crossfade(n) => format!("crossfade {n}"),
                    Transition::Dip(n) => format!("dip {n}"),
                };
                let hf = 10.0 * (e_y / e_i.max(1e-30)).log10();
                writeln!(md, "| {sname} | {l0} -> {l1} | {pname} | {:.2} | {hf:+.1} | {dip:.1} | {inexact} | {} |", step / max_step, if ok { "yes" } else { "NO" }).unwrap();
                writeln!(csv, "{sname},{l0},{l1},{pname},{:.4},{hf:.2},{dip:.2},{inexact},{ok}", step / max_step).unwrap();
            }
        }
    }
    md.push_str("\nReading the table: a jump is exact from the first sample but produces a step whenever the signal is not already rough (it repeats |L1 - L0| input samples when compensation grows and skips them when it shrinks). For white noise the step metric cannot see a jump, because noise already contains steps of every size. A crossfade of N samples removes the step and is inexact for N samples; during it the output is a blend of two time-shifted copies, i.e. a comb filter, so tonal material loses level by an amount that depends on the phase difference (here up to 7.6 dB). A dip (fade out, jump, fade in) never blends two copies but always passes through silence. No policy is both continuous and exactly equal to an instant switch.\n");
    std::fs::write(format!("{out}/transitions.md"), md).unwrap();
    std::fs::write(format!("{out}/transitions.csv"), csv).unwrap();
}
