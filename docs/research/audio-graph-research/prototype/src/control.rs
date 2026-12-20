//! Control plane: receives transactions, validates them on a copy of the
//! document, compiles a replacement plan and publishes it to the real-time
//! thread through a bounded SPSC queue. Retired plans come back through a
//! second queue and are destroyed here.
//!
//! Bounded-memory argument: a plan is *outstanding* from publication until it
//! is returned. At most `max_outstanding` plans are outstanding (the
//! controller refuses with `Busy` otherwise), so the publish queue
//! (capacity = max_outstanding) and the return queue (capacity =
//! max_outstanding + 1) can never be full when pushed to.
//!
//! Concurrency control: optimistic. A submitter names the version it based its
//! edit on. If newer commits exist, the transaction is rebased only when its
//! footprint (node and edge ids it reads or writes) is disjoint from theirs;
//! the rebased transaction is then fully re-validated on the head graph, which
//! also catches "write skew" (two disjoint edits that together form a cycle).

use crate::exec::{Executor, Shared};
use crate::faults::Faults;
use crate::model::{EdgeId, Graph, Invalid, NodeId, Op, Txn};
use crate::plan::{compile, CompileOpts, Layout, Plan};
use crate::reference::ParamEvent;
use crate::spec::Config;
use crate::spsc::{channel, Consumer, Producer};
use std::collections::BTreeSet;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Instant;

#[derive(Clone, Debug, PartialEq)]
pub enum SubmitError {
    Invalid(Invalid),
    Conflict { with_version: u64 },
    Busy,
    TimeOrder,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Footprint {
    pub nodes: BTreeSet<NodeId>,
    pub edges: BTreeSet<EdgeId>,
}

impl Footprint {
    pub fn of(g: &Graph, ops: &[Op]) -> Footprint {
        let mut f = Footprint::default();
        for op in ops {
            match op {
                Op::AddNode { id, .. } => {
                    f.nodes.insert(*id);
                }
                Op::RemoveNode { id } => {
                    f.nodes.insert(*id);
                    for e in g.edges.values().filter(|e| e.from == *id || e.to == *id) {
                        f.edges.insert(e.id);
                    }
                }
                Op::Connect { id, from, to, .. } => {
                    f.edges.insert(*id);
                    f.nodes.insert(*from);
                    f.nodes.insert(*to);
                }
                Op::Disconnect { id } => {
                    f.edges.insert(*id);
                    if let Some(e) = g.edges.get(id) {
                        f.nodes.insert(e.from);
                        f.nodes.insert(e.to);
                    }
                }
                Op::SetEdgeGain { edge, .. } => {
                    f.edges.insert(*edge);
                }
                Op::SetParam { node, .. }
                | Op::SetDelay { node, .. }
                | Op::SetLatency { node, .. }
                | Op::SetBypass { node, .. }
                | Op::SetMute { node, .. }
                | Op::Replace { node, .. } => {
                    f.nodes.insert(*node);
                }
                Op::ResetState { node } => match node {
                    Some(n) => {
                        f.nodes.insert(*n);
                    }
                    None => {
                        f.nodes.extend(g.nodes.keys());
                    }
                },
            }
        }
        f
    }
    pub fn intersects(&self, o: &Footprint) -> bool {
        !self.nodes.is_disjoint(&o.nodes) || !self.edges.is_disjoint(&o.edges)
    }
}

#[derive(Clone, Debug)]
pub struct Commit {
    pub version: u64,
    pub time: u64,
    pub ops: Vec<Op>,
    pub footprint: Footprint,
}

#[derive(Clone, Debug, Default)]
pub struct ControlStats {
    pub commits: u64,
    pub rejected: u64,
    pub conflicts: u64,
    pub busy: u64,
    pub reclaimed: u64,
    /// (number of nodes, validate+compile nanoseconds) per commit.
    pub compile_ns: Vec<(usize, u64)>,
}

pub struct Controller {
    pub cfg: Config,
    pub faults: Faults,
    pub opts: CompileOpts,
    pub graph: Graph,
    pub version: u64,
    layout: Option<Layout>,
    plan_tx: Producer<Box<Plan>>,
    ret_rx: Consumer<Box<Plan>>,
    ev_tx: Producer<ParamEvent>,
    pub outstanding: usize,
    pub max_outstanding: usize,
    pub commits: Vec<Commit>,
    last_time: u64,
    pub shared: Arc<Shared>,
    pub stats: ControlStats,
}

/// Create a connected controller / executor pair.
pub fn engine(cfg: Config, faults: Faults, opts: CompileOpts, max_outstanding: usize, ev_cap: usize) -> (Controller, Executor) {
    let (plan_tx, plan_rx) = channel::<Box<Plan>>(max_outstanding);
    let (ret_tx, ret_rx) = channel::<Box<Plan>>(max_outstanding + 1);
    let (ev_tx, ev_rx) = channel::<ParamEvent>(ev_cap);
    let shared = Arc::new(Shared { rt_time: AtomicU64::new(0) });
    let exec = Executor::new(plan_rx, ret_tx, ev_rx, cfg.max_block, cfg.columns(), faults, shared.clone(), 1 << 16);
    let ctl = Controller {
        cfg,
        faults,
        opts,
        graph: Graph::default(),
        version: 0,
        layout: None,
        plan_tx,
        ret_rx,
        ev_tx,
        outstanding: 0,
        max_outstanding,
        commits: Vec::new(),
        last_time: 0,
        shared,
        stats: ControlStats::default(),
    };
    (ctl, exec)
}

impl Controller {
    pub fn reclaim(&mut self) -> usize {
        let mut n = 0;
        while let Some(p) = self.ret_rx.pop() {
            drop(p);
            n += 1;
        }
        self.outstanding -= n;
        self.stats.reclaimed += n as u64;
        n
    }

    /// Current real-time position as last published by the audio thread.
    pub fn rt_time(&self) -> u64 {
        self.shared.rt_time.load(Ordering::Acquire)
    }

    pub fn submit(&mut self, txn: &Txn, base: Option<u64>) -> Result<u64, SubmitError> {
        self.reclaim();
        if self.outstanding >= self.max_outstanding {
            self.stats.busy += 1;
            return Err(SubmitError::Busy);
        }
        if txn.time < self.last_time {
            self.stats.rejected += 1;
            return Err(SubmitError::TimeOrder);
        }
        let fp = Footprint::of(&self.graph, &txn.ops);
        if let Some(b) = base {
            for c in self.commits.iter().rev() {
                if c.version <= b {
                    break;
                }
                if c.footprint.intersects(&fp) {
                    self.stats.conflicts += 1;
                    return Err(SubmitError::Conflict { with_version: c.version });
                }
            }
        }
        let t = Instant::now();
        let fx = match self.graph.apply_txn(&txn.ops, &self.cfg, self.faults) {
            Ok(fx) => fx,
            Err(e) => {
                self.stats.rejected += 1;
                return Err(SubmitError::Invalid(e));
            }
        };
        self.version += 1;
        let (plan, layout) = compile(&self.graph, &self.cfg, self.layout.as_ref(), &fx, txn.time, self.version, self.faults, self.opts);
        self.stats.compile_ns.push((self.graph.nodes.len(), t.elapsed().as_nanos() as u64));
        if self.plan_tx.push(plan).is_err() {
            unreachable!("publish queue full despite outstanding bound");
        }
        self.outstanding += 1;
        self.layout = Some(layout);
        self.last_time = txn.time;
        self.commits.push(Commit { version: self.version, time: txn.time, ops: txn.ops.clone(), footprint: fp });
        self.stats.commits += 1;
        Ok(self.version)
    }

    pub fn send_event(&mut self, ev: ParamEvent) -> Result<(), ParamEvent> {
        self.ev_tx.push(ev)
    }
}
