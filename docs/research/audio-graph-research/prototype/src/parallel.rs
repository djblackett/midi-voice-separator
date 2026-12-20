//! Experimental parallel executor: a persistent worker pool executing one
//! chunk's task graph either by dependency counting (a shared ready queue,
//! PipeWire/Ardour-style activation counters) or level by level with a
//! barrier between levels.
//!
//! Determinism: each node is processed by exactly one thread with the same
//! arithmetic, and each node sums its own inputs in plan order, so output is
//! bit-identical to the serial executor regardless of scheduling. (The fault
//! `PAR_ARRIVAL_ORDER` breaks this on purpose.)
//!
//! Safety argument (informal): a task writes only its own node, its own
//! in-edges and its own output buffer (no buffer reuse in parallel plans);
//! it reads predecessors' outputs and rings only after their completion is
//! published by an AcqRel decrement of its pending counter. The real-time
//! thread mutates the plan (adoption, events) only between chunks, when all
//! workers are idle (`idle == nworkers`).

use crate::exec::{run_step, Ptrs, Scratch};
use crate::faults::Faults;
use crate::plan::{Plan, Step};
use std::cell::UnsafeCell;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::Arc;
use std::thread::JoinHandle;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ParMode {
    Deps,
    Levels,
}

#[derive(Clone, Copy)]
struct Job {
    pt: Ptrs,
    plan: *const Plan,
    t0: u64,
    off: usize,
    len: usize,
    total: u32,
    flat: *const u32,
}

impl Job {
    fn empty() -> Job {
        Job {
            pt: Ptrs {
                nodes: std::ptr::null_mut(),
                edges: std::ptr::null_mut(),
                bufs: std::ptr::null_mut(),
                in_off: std::ptr::null(),
                in_list: std::ptr::null(),
                out_buf: std::ptr::null(),
                has_side: std::ptr::null(),
                live: std::ptr::null(),
                sink_col: std::ptr::null(),
                mb: 0,
                hist_mask: 0,
                mode: crate::spec::Transition::Jump,
                sr: 0.0,
                faults: Faults::none(),
                host: std::ptr::null_mut(),
                host_frames: 0,
            },
            plan: std::ptr::null(),
            t0: 0,
            off: 0,
            len: 0,
            total: 0,
            flat: std::ptr::null(),
        }
    }
}

struct PoolShared {
    epoch: AtomicU64,
    quit: AtomicBool,
    job: UnsafeCell<Job>,
    head: AtomicU32,
    tail: AtomicU32,
    done: AtomicU32,
    idle: AtomicU32,
    busy_ns: Vec<AtomicU64>,
}
unsafe impl Sync for PoolShared {}
unsafe impl Send for PoolShared {}

pub struct Pool {
    shared: Arc<PoolShared>,
    workers: Vec<JoinHandle<()>>,
    pub mode: ParMode,
    nworkers: u32,
}

fn spin_wait<F: FnMut() -> bool>(mut f: F) {
    let mut n = 0u32;
    while !f() {
        std::hint::spin_loop();
        n += 1;
        if n > (1 << 16) {
            std::thread::yield_now();
            n = 0;
        }
    }
}

unsafe fn work(sh: &PoolShared, job: &Job, sc: &mut Scratch) {
    let plan = &*job.plan;
    let flat = !job.flat.is_null();
    let arrival = job.pt.faults.has(Faults::PAR_ARRIVAL_ORDER);
    loop {
        let i = sh.head.fetch_add(1, Ordering::AcqRel);
        if i >= job.total {
            break;
        }
        let task = if flat {
            *job.flat.add(i as usize)
        } else {
            let mut v = u32::MAX;
            spin_wait(|| {
                v = plan.ready[i as usize].load(Ordering::Acquire);
                v != u32::MAX
            });
            v
        };
        let step = plan.steps[task as usize];
        if arrival && !flat {
            // Build the edge visiting order from the order predecessors finished.
            sc.order.clear();
            let s = match step {
                Step::Proc(s) | Step::FbWrite(s) | Step::FbRead(s) => s as usize,
            };
            let a = plan.arrive_off[task as usize] as usize;
            let n = plan.arrive_n[task as usize].load(Ordering::Acquire) as usize;
            let lo = plan.in_off[s] as usize;
            let hi = plan.in_off[s + 1] as usize;
            for j in 0..n {
                let p = plan.arrive[a + j].load(Ordering::Acquire);
                let ps = match plan.steps[p as usize] {
                    Step::Proc(x) | Step::FbRead(x) | Step::FbWrite(x) => x,
                };
                for &e in &plan.in_list[lo..hi] {
                    if plan.edges[e as usize].src == ps && sc.order.len() < sc.order.capacity() {
                        sc.order.push(e);
                    }
                }
            }
            let ord: &[u32] = std::slice::from_raw_parts(sc.order.as_ptr(), sc.order.len());
            let use_ord = ord.len() == hi - lo;
            run_step(&job.pt, step, job.t0, job.off, job.len, sc, if use_ord { Some(ord) } else { None });
        } else {
            run_step(&job.pt, step, job.t0, job.off, job.len, sc, None);
        }
        if !flat {
            let a = plan.succ_off[task as usize] as usize;
            let b = plan.succ_off[task as usize + 1] as usize;
            for &s in &plan.succ[a..b] {
                if arrival {
                    let k = plan.arrive_n[s as usize].fetch_add(1, Ordering::AcqRel);
                    plan.arrive[plan.arrive_off[s as usize] as usize + k as usize].store(task, Ordering::Release);
                }
                if plan.pending[s as usize].fetch_sub(1, Ordering::AcqRel) == 1 {
                    let pos = sh.tail.fetch_add(1, Ordering::AcqRel);
                    plan.ready[pos as usize].store(s, Ordering::Release);
                }
            }
        }
        sh.done.fetch_add(1, Ordering::AcqRel);
    }
}

impl Pool {
    pub fn new(threads: usize, max_block: usize, mode: ParMode) -> Pool {
        let nworkers = threads.saturating_sub(1) as u32;
        let shared = Arc::new(PoolShared {
            epoch: AtomicU64::new(0),
            quit: AtomicBool::new(false),
            job: UnsafeCell::new(Job::empty()),
            head: AtomicU32::new(0),
            tail: AtomicU32::new(0),
            done: AtomicU32::new(0),
            idle: AtomicU32::new(0),
            busy_ns: (0..threads.max(1)).map(|_| AtomicU64::new(0)).collect(),
        });
        let mut workers = Vec::new();
        for w in 0..nworkers {
            let sh = shared.clone();
            workers.push(std::thread::spawn(move || {
                let mut sc = Scratch::new(max_block);
                let mut seen = 0u64;
                loop {
                    spin_wait(|| sh.epoch.load(Ordering::Acquire) != seen);
                    if sh.quit.load(Ordering::Acquire) {
                        break;
                    }
                    seen = sh.epoch.load(Ordering::Acquire);
                    let job = unsafe { *sh.job.get() };
                    crate::rtcheck::set_rt(true);
                    let t = std::time::Instant::now();
                    unsafe { work(&sh, &job, &mut sc) };
                    sh.busy_ns[w as usize + 1].fetch_add(t.elapsed().as_nanos() as u64, Ordering::Relaxed);
                    crate::rtcheck::set_rt(false);
                    sh.idle.fetch_add(1, Ordering::AcqRel);
                }
            }));
        }
        Pool { shared, workers, mode, nworkers }
    }

    /// Per-thread busy time (ns) since creation; index 0 is the caller thread.
    pub fn busy_ns(&self) -> Vec<u64> {
        self.shared.busy_ns.iter().map(|a| a.load(Ordering::Relaxed)).collect()
    }

    fn dispatch(&mut self, job: Job, sc: &mut Scratch) {
        let sh = &*self.shared;
        sh.head.store(0, Ordering::Relaxed);
        sh.done.store(0, Ordering::Relaxed);
        sh.idle.store(0, Ordering::Relaxed);
        unsafe { *sh.job.get() = job };
        if self.nworkers > 0 {
            sh.epoch.fetch_add(1, Ordering::AcqRel);
        }
        let t = std::time::Instant::now();
        unsafe { work(sh, &job, sc) };
        sh.busy_ns[0].fetch_add(t.elapsed().as_nanos() as u64, Ordering::Relaxed);
        let total = job.total;
        let nw = self.nworkers;
        spin_wait(|| sh.done.load(Ordering::Acquire) >= total && sh.idle.load(Ordering::Acquire) >= nw);
    }

    pub fn run_chunk(&mut self, plan: &Plan, pt: &Ptrs, t0: u64, off: usize, len: usize, sc: &mut Scratch) {
        let nt = plan.steps.len() as u32;
        if nt == 0 {
            return;
        }
        match self.mode {
            ParMode::Deps => {
                let off_by_one = pt.faults.has(Faults::PAR_DEP_OFF_BY_ONE);
                let sh = &*self.shared;
                let mut tail = 0u32;
                for i in 0..nt as usize {
                    let d = plan.indeg[i];
                    let d = if off_by_one && d > 1 { d - 1 } else { d };
                    plan.pending[i].store(d, Ordering::Relaxed);
                    plan.ready[i].store(u32::MAX, Ordering::Relaxed);
                    plan.arrive_n[i].store(0, Ordering::Relaxed);
                }
                for i in 0..nt as usize {
                    if plan.indeg[i] == 0 {
                        plan.ready[tail as usize].store(i as u32, Ordering::Relaxed);
                        tail += 1;
                    }
                }
                sh.tail.store(tail, Ordering::Relaxed);
                let job = Job { pt: *pt, plan, t0, off, len, total: nt, flat: std::ptr::null() };
                self.dispatch(job, sc);
            }
            ParMode::Levels => {
                let nl = plan.level_off.len() - 1;
                for l in 0..nl {
                    let a = plan.level_off[l] as usize;
                    let b = plan.level_off[l + 1] as usize;
                    let job = Job { pt: *pt, plan, t0, off, len, total: (b - a) as u32, flat: plan.level_tasks[a..].as_ptr() };
                    if b - a == 1 || self.nworkers == 0 {
                        for &tk in &plan.level_tasks[a..b] {
                            unsafe { run_step(pt, plan.steps[tk as usize], t0, off, len, sc, None) };
                        }
                    } else {
                        self.dispatch(job, sc);
                    }
                }
            }
        }
    }
}

impl Drop for Pool {
    fn drop(&mut self) {
        self.shared.quit.store(true, Ordering::Release);
        self.shared.epoch.fetch_add(1, Ordering::AcqRel);
        for w in self.workers.drain(..) {
            let _ = w.join();
        }
    }
}
