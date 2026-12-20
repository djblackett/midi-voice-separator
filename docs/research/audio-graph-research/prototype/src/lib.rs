//! agx: a research prototype for transactional, verifiable real-time audio
//! graph execution. See the archive README and docs/ for the semantics and
//! the experiments. Standard library only.

pub mod control;
pub mod exec;
pub mod faults;
pub mod gen;
pub mod harness;
pub mod latency;
pub mod model;
pub mod parallel;
pub mod plan;
pub mod reference;
pub mod rng;
pub mod rtcheck;
pub mod scenario;
pub mod spec;
pub mod spsc;
pub mod workload;

#[global_allocator]
static GLOBAL: rtcheck::CountingAlloc = rtcheck::CountingAlloc;
