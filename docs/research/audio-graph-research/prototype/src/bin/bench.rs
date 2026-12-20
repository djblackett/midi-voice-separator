//! Benchmarks. All numbers are from whatever machine runs this; in the
//! research archive they come from a cloud VM and are offline or simulated
//! timings, not audio-device measurements.
//! Usage: bench [quick|full] [out_dir]

use agx::control::{engine, Controller, SubmitError};
use agx::exec::Executor;
use agx::faults::Faults;
use agx::model::{Kind, NodeInit, Op, Port, Txn};
use agx::parallel::{ParMode, Pool};
use agx::plan::CompileOpts;
use agx::rng::Rng;
use agx::spec::{Config, Transition};
use agx::workload::session;
use std::fmt::Write as _;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

fn cfg(max_block: usize) -> Config {
    Config { max_block, max_latency: 4096, max_delay: 4096, transition: Transition::Crossfade(128), sink_columns: vec![1000], ..Default::default() }
}

fn build(tracks: usize, b: usize, threads: usize, mode: ParMode) -> (Controller, Executor) {
    let c = cfg(b.max(64));
    let copts = CompileOpts { reuse_buffers: threads == 1, dead_node_elim: false, parallel: threads > 1 };
    let (mut ctl, mut ex) = engine(c.clone(), Faults::none(), copts, 64, 4096);
    if threads > 1 {
        ex.pool = Some(Pool::new(threads, c.max_block, mode));
    }
    let s = session(tracks, 2000);
    ctl.submit(&Txn { time: 0, ops: s.ops }, None).unwrap();
    (ctl, ex)
}

struct Dist {
    mean: f64,
    p50: f64,
    p99: f64,
    p999: f64,
    max: f64,
}

fn dist(v: &mut [f64]) -> Dist {
    v.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let q = |p: f64| v[((v.len() as f64 - 1.0) * p).round() as usize];
    Dist { mean: v.iter().sum::<f64>() / v.len() as f64, p50: q(0.5), p99: q(0.99), p999: q(0.999), max: *v.last().unwrap() }
}

/// Process `nblocks` blocks as fast as possible, timing each one (µs).
fn run_blocks(ex: &mut Executor, b: usize, nblocks: usize, timed: bool) -> (Vec<f64>, f64) {
    let mut out = vec![0.0f32; ex.ncols * b];
    for _ in 0..20 {
        ex.process(b, &mut out);
    }
    let mut ts = Vec::with_capacity(nblocks);
    let t0 = Instant::now();
    for _ in 0..nblocks {
        if timed {
            let t = Instant::now();
            ex.process(b, &mut out);
            ts.push(t.elapsed().as_nanos() as f64 / 1000.0);
        } else {
            ex.process(b, &mut out);
        }
    }
    (ts, t0.elapsed().as_secs_f64())
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let full = args.get(1).map(|s| s == "full").unwrap_or(false);
    if args.get(1).map(|s| s == "dispatch").unwrap_or(false) {
        let out = args.get(2).cloned().unwrap_or_else(|| "results".into());
        let mut md = String::from("# Static vs dynamic dispatch micro-benchmark\n\n1000 processors (alternating one-pole and gain), one 64-sample block each, best of 5 runs of 3000 passes. The buffer is refilled before every pass.\n\n| dispatch | ns per processor per block |\n|---|---|\n");
        let mut s_ = f64::MAX;
        let mut d_ = f64::MAX;
        for _ in 0..5 {
            let (a, b) = dispatch_bench();
            s_ = s_.min(a);
            d_ = d_.min(b);
        }
        md.push_str(&format!("| enum match | {s_:.1} |\n| Box<dyn Trait> | {d_:.1} |\n"));
        std::fs::write(format!("{out}/dispatch.md"), md).unwrap();
        println!("enum {s_:.1} dyn {d_:.1}");
        return;
    }
    let out = args.get(2).cloned().unwrap_or_else(|| "results".into());
    std::fs::create_dir_all(&out).unwrap();
    let mut md = String::new();
    let mut csv = String::from("experiment,tracks,nodes,block,threads,mode,mean_us,p50_us,p99_us,p999_us,max_us,deadline_us_48k,miss_44k,miss_48k,miss_96k,blocks\n");
    let secs = if full { 10.0 } else { 3.0 };
    writeln!(md, "# Benchmark results\n").unwrap();
    writeln!(md, "Machine: {} logical CPUs reported by the OS. Build: release, opt-level 3. These are offline or simulated timings in a virtual machine; they say nothing about hard real-time guarantees.\n", std::thread::available_parallelism().map(|n| n.get()).unwrap_or(0)).unwrap();

    // 1. Offline per-block cost, single thread.
    writeln!(md, "## 1. Offline per-block processing time, serial executor\n\nEach row processes {secs} s of 48 kHz audio as fast as possible. A *simulated miss* is a block whose processing time exceeds its period (B / sample rate). Sample rate changes only the deadline, because no processor depends on it.\n").unwrap();
    writeln!(md, "| tracks | nodes | block | mean µs | p50 | p99 | p99.9 | max | deadline @48k µs | p99/deadline | sim. misses 44.1k / 48k / 96k |\n|---|---|---|---|---|---|---|---|---|---|---|").unwrap();
    let track_set: Vec<usize> = if full { vec![4, 16, 64, 256] } else { vec![4, 16, 64, 256] };
    let blocks: Vec<usize> = vec![32, 64, 128, 256, 512, 1024];
    for &t in &track_set {
        for &b in &blocks {
            let (_ctl, mut ex) = build(t, b, 1, ParMode::Deps);
            let n = ((48_000.0 * secs) / b as f64) as usize;
            let (mut ts, _) = run_blocks(&mut ex, b, n, true);
            let nodes = ex.plan.as_ref().unwrap().nodes.len();
            let miss = |sr: f64| ts.iter().filter(|x| **x > b as f64 / sr * 1e6).count();
            let (m44, m48, m96) = (miss(44_100.0), miss(48_000.0), miss(96_000.0));
            let d = dist(&mut ts);
            let dl = b as f64 / 48_000.0 * 1e6;
            writeln!(md, "| {t} | {nodes} | {b} | {:.1} | {:.1} | {:.1} | {:.1} | {:.1} | {:.0} | {:.3} | {m44} / {m48} / {m96} of {n} |", d.mean, d.p50, d.p99, d.p999, d.max, dl, d.p99 / dl).unwrap();
            writeln!(csv, "serial,{t},{nodes},{b},1,-,{:.3},{:.3},{:.3},{:.3},{:.3},{:.1},{m44},{m48},{m96},{n}", d.mean, d.p50, d.p99, d.p999, d.max, dl).unwrap();
            println!("serial t={t} b={b} mean={:.1}us p99={:.1}us", d.mean, d.p99);
        }
    }

    // 1b. Does the callback ever block? Voluntary context switches of the
    // processing thread while it runs blocks back to back (no sleeping).
    writeln!(md, "\nVoluntary context switches of the processing thread during back-to-back processing (a blocking call such as a lock wait or sleep would show up here; preemption counts as involuntary):\n\n| tracks | block | blocks | voluntary | involuntary |\n|---|---|---|---|---|").unwrap();
    for &(t, b) in &[(16usize, 64usize), (64, 128), (256, 256)] {
        let (_c, mut ex) = build(t, b, 1, ParMode::Deps);
        let n = ((48_000.0 * secs) / b as f64) as usize;
        let c0 = agx::rtcheck::ctx_switches();
        let _ = run_blocks(&mut ex, b, n, false);
        let c1 = agx::rtcheck::ctx_switches();
        if let (Some(a), Some(z)) = (c0, c1) {
            writeln!(md, "| {t} | {b} | {n} | {} | {} |", z.0 - a.0, z.1 - a.1).unwrap();
        }
    }

    // 2. Instrumentation overhead.
    writeln!(md, "\n## 2. Cost of the timing instrumentation itself\n\nSame workload run with and without an `Instant::now()` pair around every block.\n\n| tracks | block | untimed µs/block | timed µs/block | overhead |\n|---|---|---|---|---|").unwrap();
    for &(t, b) in &[(4usize, 32usize), (16, 64), (64, 128)] {
        let n = ((48_000.0 * secs) / b as f64) as usize;
        let (_c1, mut e1) = build(t, b, 1, ParMode::Deps);
        let (_, untimed) = run_blocks(&mut e1, b, n, false);
        let (_c2, mut e2) = build(t, b, 1, ParMode::Deps);
        let (_, timed) = run_blocks(&mut e2, b, n, true);
        let (u, tt) = (untimed / n as f64 * 1e6, timed / n as f64 * 1e6);
        writeln!(md, "| {t} | {b} | {u:.2} | {tt:.2} | {:+.1}% |", (tt / u - 1.0) * 100.0).unwrap();
    }

    // 3. Parallel scaling.
    writeln!(md, "\n## 3. Parallel executor: mean and p99 block time (µs) by thread count\n\nWorkers spin between chunks. 'deps' uses activation counters and a shared ready queue; 'levels' runs one barrier-separated batch per dependency level. Speed-up is mean(1 thread) / mean(n threads).\n\n| tracks | nodes | block | mode | 1 | 2 | 3 | 4 | best speed-up | critical path (levels) / tasks |\n|---|---|---|---|---|---|---|---|---|---|").unwrap();
    let par_tracks: Vec<usize> = vec![4, 16, 64, 256];
    for &t in &par_tracks {
        for &b in &[64usize, 256] {
            for mode in [ParMode::Deps, ParMode::Levels] {
                let mut means = Vec::new();
                let mut p99s = Vec::new();
                let mut nodes = 0;
                let mut cp = (0, 0);
                for th in 1..=4usize {
                    let (_c, mut ex) = build(t, b, th, mode);
                    let n = ((48_000.0 * secs * 0.5) / b as f64) as usize;
                    let (mut ts, _) = run_blocks(&mut ex, b, n, true);
                    nodes = ex.plan.as_ref().unwrap().nodes.len();
                    cp = ex.plan.as_ref().unwrap().parallelism();
                    let d = dist(&mut ts);
                    means.push(d.mean);
                    p99s.push(d.p99);
                    writeln!(csv, "parallel,{t},{nodes},{b},{th},{mode:?},{:.3},{:.3},{:.3},{:.3},{:.3},{:.1},,,,{n}", d.mean, d.p50, d.p99, d.p999, d.max, b as f64 / 48_000.0 * 1e6).unwrap();
                }
                let best = means.iter().cloned().fold(f64::MAX, f64::min);
                let cells: Vec<String> = means.iter().zip(&p99s).map(|(m, p)| format!("{m:.1} ({p:.0})")).collect();
                writeln!(md, "| {t} | {nodes} | {b} | {mode:?} | {} | {:.2}x | {} / {} |", cells.join(" | "), means[0] / best, cp.0, cp.1).unwrap();
                println!("parallel t={t} b={b} {mode:?} {:?}", means);
            }
        }
    }

    // 4. Compile time and adoption cost vs graph size.
    writeln!(md, "\n## 4. Control-plane compile time and real-time adoption cost\n\nCompile = validate a copy of the document + compile a new plan (control thread). Adoption = what the audio thread does at the swap: move live state into the new plan, apply patches, enqueue the old plan for reclamation. The edit is a parameter change on one track.\n\n| tracks | nodes | compile median µs | compile max µs | adoption median µs | adoption max µs | plan memory MiB |\n|---|---|---|---|---|---|---|").unwrap();
    for &t in &[4usize, 16, 64, 256, 1024] {
        let b = 256;
        let (mut ctl, mut ex) = build(t, b, 1, ParMode::Deps);
        ex.time_adoption = true;
        let mut out = vec![0.0f32; ex.ncols * b];
        ex.process(b, &mut out);
        let s = session(t, 2000);
        let mut comp = Vec::new();
        let mut rng = Rng::new(1);
        for i in 0..40 {
            let g = s.track_gains[i % s.track_gains.len()];
            let now = ex.now;
            let tt = Instant::now();
            ctl.submit(&Txn { time: now, ops: vec![Op::SetParam { node: g, idx: 0, value: rng.f32(0.1, 1.0), ramp: 64 }] }, None).unwrap();
            comp.push(tt.elapsed().as_nanos() as f64 / 1000.0);
            ex.process(b, &mut out);
            ctl.reclaim();
        }
        let adopt: Vec<f64> = ex.adopt_log().iter().skip(1).map(|r| r.nanos as f64 / 1000.0).collect();
        let mut a2 = adopt.clone();
        let da = dist(&mut a2);
        let dc = dist(&mut comp);
        let p = ex.plan.as_ref().unwrap();
        let mem: usize = p.nodes.iter().map(|n| n.ring.len() * 4 + match &n.st { agx::plan::KState::Delay { buf, .. } | agx::plan::KState::Latent { buf, .. } | agx::plan::KState::Fb { buf, .. } => buf.len() * 4, _ => 0 }).sum::<usize>() + p.bufs.len() * 4;
        writeln!(md, "| {t} | {} | {:.0} | {:.0} | {:.1} | {:.1} | {:.1} |", p.nodes.len(), dc.p50, dc.max, da.p50, da.max, mem as f64 / (1 << 20) as f64).unwrap();
        println!("compile t={t} med={:.0}us adopt med={:.1}us", dc.p50, da.p50);
    }

    // 5. Buffer reuse.
    writeln!(md, "\n## 5. Buffer reuse by liveness\n\n| tracks | nodes | buffers without reuse | buffers with reuse |\n|---|---|---|---|").unwrap();
    for &t in &[4usize, 16, 64, 256] {
        let (_c, mut ex) = build(t, 256, 1, ParMode::Deps);
        let mut o = vec![0.0f32; ex.ncols * 256];
        ex.process(256, &mut o);
        let p = ex.plan.as_ref().unwrap();
        writeln!(md, "| {t} | {} | {} | {} |", p.nodes.len(), p.nodes.len(), p.nbufs).unwrap();
    }

    // 6. Paced real-time simulation and edit bursts on OS threads.
    writeln!(md, "\n## 6. Paced callback simulation on OS threads (not an audio device)\n\nA thread wakes once per block period (sleep until 200 µs before the deadline, then spin), processes one block, and records wake-up lateness and processing time. A *miss* is a block whose processing finished after its deadline. Rows without 'fifo' use normal scheduling; 'fifo' rows raise only the processing thread to SCHED_FIFO priority 70 (allowed in this VM). The 'load' rows add 3 busy-looping threads. 'edits' rows run a control thread that submits one edit transaction roughly every 2 ms (add/remove a track, change a latency, change a parameter).\n\n| tracks | block | condition | blocks | wake lateness p99 µs | max µs | process p99 µs | max µs | misses | adopted edits | RT allocs | voluntary ctx switches beyond pacing sleeps |\n|---|---|---|---|---|---|---|---|---|---|---|---|").unwrap();
    let dur = if full { 8.0 } else { 3.0 };
    for &(t, b) in &[(64usize, 128usize), (64, 64), (16, 32)] {
        for cond in ["idle", "edits", "load", "load+edits", "fifo idle", "fifo load+edits"] {
            let fifo = cond.starts_with("fifo");
            let (ok, line) = paced(t, b, dur, cond.contains("load"), cond.contains("edits"), fifo);
            let cond = if fifo && !ok { format!("{cond} (FIFO refused)") } else { cond.to_string() };
            writeln!(md, "| {t} | {b} | {cond} | {line}").unwrap();
            println!("paced t={t} b={b} {cond}: {line}");
        }
    }

    // 7. Static vs dynamic dispatch micro-benchmark.
    writeln!(md, "\n## 7. Static (enum match) vs dynamic (trait object) dispatch\n\n1000 one-pole/gain processors, 64-sample blocks, processed per block.\n").unwrap();
    let mut s = f64::MAX;
    let mut d = f64::MAX;
    for _ in 0..5 {
        let (a, b) = dispatch_bench();
        s = s.min(a);
        d = d.min(b);
    }
    writeln!(md, "| dispatch | ns per processor per block |\n|---|---|\n| enum match | {s:.1} |\n| Box<dyn Trait> | {d:.1} |").unwrap();

    std::fs::write(format!("{out}/bench.md"), md).unwrap();
    std::fs::write(format!("{out}/bench.csv"), csv).unwrap();
}

fn paced(tracks: usize, b: usize, dur: f64, load: bool, edits: bool, fifo: bool) -> (bool, String) {
    let (mut ctl, mut ex) = build(tracks, b, 1, ParMode::Deps);
    let stop = Arc::new(AtomicBool::new(false));
    let mut loaders = Vec::new();
    if load {
        for _ in 0..3 {
            let s = stop.clone();
            loaders.push(std::thread::spawn(move || {
                let mut x = 1u64;
                while !s.load(Ordering::Relaxed) {
                    x = x.wrapping_mul(6364136223846793005).wrapping_add(1);
                    std::hint::black_box(x);
                }
            }));
        }
    }
    let n = (dur * 48_000.0 / b as f64) as usize;
    let s2 = stop.clone();
    let rt = std::thread::spawn(move || {
        let mut fifo_ok = false;
        if fifo {
            // Raise only this thread to SCHED_FIFO 70 via chrt on its TID.
            if let Ok(l) = std::fs::read_link("/proc/thread-self") {
                if let Some(tid) = l.to_string_lossy().rsplit('/').next() {
                    fifo_ok = std::process::Command::new("chrt").args(["-f", "-p", "70", tid]).status().map(|s| s.success()).unwrap_or(false);
                }
            }
        }
        let period = Duration::from_secs_f64(b as f64 / 48_000.0);
        let mut out = vec![0.0f32; ex.ncols * b];
        let mut late = Vec::with_capacity(n);
        let mut proc_ = Vec::with_capacity(n);
        let mut misses = 0;
        let mut sleeps = 0u64;
        let (a0, _) = agx::rtcheck::rt_counts();
        let cs0 = agx::rtcheck::ctx_switches();
        let start = Instant::now() + Duration::from_millis(5);
        for i in 0..n {
            let wake = start + period * i as u32;
            let deadline = wake + period;
            let now = Instant::now();
            if wake > now + Duration::from_micros(200) {
                std::thread::sleep(wake - now - Duration::from_micros(200));
                sleeps += 1;
            }
            while Instant::now() < wake {
                std::hint::spin_loop();
            }
            let w = Instant::now();
            late.push((w - wake).as_nanos() as f64 / 1000.0);
            ex.process(b, &mut out);
            let e = Instant::now();
            proc_.push((e - w).as_nanos() as f64 / 1000.0);
            if e > deadline {
                misses += 1;
            }
        }
        let cs1 = agx::rtcheck::ctx_switches();
        let (a1, _) = agx::rtcheck::rt_counts();
        s2.store(true, Ordering::Relaxed);
        (late, proc_, misses, a1 - a0, cs0.zip(cs1).map(|(a, b)| (b.0 - a.0) as i64 - sleeps as i64), ex.stats.adoptions, fifo_ok)
    });
    let mut rng = Rng::new(7);
    let s = session(tracks, 2000);
    let mut next_id = s.next_id + 10;
    let mut next_edge = s.next_edge + 10;
    let mut added: Vec<(u32, u32)> = Vec::new();
    if edits {
        while !stop.load(Ordering::Relaxed) {
            let now = ctl.rt_time() + 2 * b as u64;
            let ops = match rng.usize(0, 3) {
                0 => {
                    let src = next_id;
                    let g = next_id + 1;
                    next_id += 2;
                    let e1 = next_edge;
                    next_edge += 2;
                    added.push((src, g));
                    vec![
                        Op::AddNode { id: src, init: NodeInit::new(Kind::Noise { seed: src as u64 }, 2).params(&[0.1]) },
                        Op::AddNode { id: g, init: NodeInit::new(Kind::OnePole, 2) },
                        Op::Connect { id: e1, from: src, to: g, port: Port::Main, gain: 1.0 },
                        Op::Connect { id: e1 + 1, from: g, to: 1, port: Port::Main, gain: 0.5 },
                    ]
                }
                1 if !added.is_empty() => {
                    let (a, b2) = added.remove(0);
                    vec![Op::RemoveNode { id: a }, Op::RemoveNode { id: b2 }]
                }
                2 if !s.latents.is_empty() => vec![Op::SetLatency { node: s.latents[rng.usize(0, s.latents.len() - 1)], latency: rng.range(0, 1024) as u32 }],
                _ => vec![Op::SetParam { node: s.track_gains[rng.usize(0, s.track_gains.len() - 1)], idx: 0, value: rng.f32(0.1, 1.0), ramp: 256 }],
            };
            match ctl.submit(&Txn { time: now, ops }, None) {
                Ok(_) | Err(SubmitError::Invalid(_)) | Err(SubmitError::TimeOrder) => {}
                Err(_) => {}
            }
            std::thread::sleep(Duration::from_millis(2));
            ctl.reclaim();
        }
    }
    let (mut late, mut pr, misses, allocs, cs, adoptions, fifo_ok) = rt.join().unwrap();
    stop.store(true, Ordering::Relaxed);
    for l in loaders {
        l.join().unwrap();
    }
    ctl.reclaim();
    let nb = late.len();
    let dl = dist(&mut late);
    let dp = dist(&mut pr);
    (fifo_ok, format!("{nb} | {:.0} | {:.0} | {:.0} | {:.0} | {misses} | {} | {allocs} | {} |", dl.p99, dl.max, dp.p99, dp.max, adoptions.saturating_sub(1), cs.map(|c| c.to_string()).unwrap_or("n/a".into())))
}

trait Proc {
    fn process(&mut self, x: &mut [f32]);
}
struct OnePole {
    y: f32,
    a: f32,
}
struct Gain {
    g: f32,
}
impl Proc for OnePole {
    fn process(&mut self, x: &mut [f32]) {
        for v in x.iter_mut() {
            self.y += self.a * (*v - self.y);
            *v = self.y;
        }
    }
}
impl Proc for Gain {
    fn process(&mut self, x: &mut [f32]) {
        for v in x.iter_mut() {
            *v *= self.g;
        }
    }
}
enum P {
    O(OnePole),
    G(Gain),
}

fn dispatch_bench() -> (f64, f64) {
    let n = 1000;
    let iters = 3000;
    let mut buf = vec![0.5f32; 64];
    let mut es: Vec<P> = (0..n).map(|i| if i % 2 == 0 { P::O(OnePole { y: 0.0, a: 0.1 }) } else { P::G(Gain { g: 0.99 }) }).collect();
    let mut ds: Vec<Box<dyn Proc>> = (0..n).map(|i| if i % 2 == 0 { Box::new(OnePole { y: 0.0, a: 0.1 }) as Box<dyn Proc> } else { Box::new(Gain { g: 0.99 }) }).collect();
    let t = Instant::now();
    for _ in 0..iters {
        buf.iter_mut().for_each(|x| *x = 0.5);
        for p in es.iter_mut() {
            match p {
                P::O(o) => o.process(&mut buf),
                P::G(g) => g.process(&mut buf),
            }
        }
    }
    let s = t.elapsed().as_nanos() as f64 / (iters * n) as f64;
    std::hint::black_box(&buf);
    let t = Instant::now();
    for _ in 0..iters {
        buf.iter_mut().for_each(|x| *x = 0.5);
        for p in ds.iter_mut() {
            p.process(&mut buf);
        }
    }
    let d = t.elapsed().as_nanos() as f64 / (iters * n) as f64;
    std::hint::black_box(&buf);
    (s, d)
}
