//! Unit tests of the building blocks, plus small versions of every
//! verification family (the full campaigns run in `src/bin/verify.rs`).
use agx::control::{engine, SubmitError};
use agx::faults::Faults;
use agx::harness::*;
use agx::model::{Kind, NodeInit, Op, Txn};
use agx::plan::{CompileOpts, ParamState};
use agx::spec::Config;
use agx::spsc::channel;

#[test]
fn spsc_fifo_and_capacity() {
    let (mut p, mut c) = channel::<u32>(3);
    assert!(p.push(1).is_ok() && p.push(2).is_ok() && p.push(3).is_ok());
    assert_eq!(p.push(4), Err(4));
    assert_eq!(c.peek(), Some(&1));
    assert_eq!(c.pop(), Some(1));
    assert!(p.push(4).is_ok());
    assert_eq!((c.pop(), c.pop(), c.pop(), c.pop()), (Some(2), Some(3), Some(4), None));
}

#[test]
fn param_ramp_formula() {
    let mut p = ParamState::new(1.0);
    p.set(0.0, 4);
    let v: Vec<f32> = (0..6).map(|_| p.next(false)).collect();
    assert_eq!(v, vec![0.75, 0.5, 0.25, 0.0, 0.0, 0.0]);
    // a new target during a ramp starts from the last value used
    let mut p = ParamState::new(0.0);
    p.set(1.0, 2);
    assert_eq!(p.next(false), 0.5);
    p.set(0.0, 0);
    assert_eq!(p.next(false), 0.0);
}

#[test]
fn controller_backpressure_and_time_order() {
    let cfg = Config::default();
    let (mut ctl, _ex) = engine(cfg, Faults::none(), CompileOpts::default(), 2, 4);
    let t = |time: u64, id: u32| Txn { time, ops: vec![Op::AddNode { id, init: NodeInit::new(Kind::Bus, 2) }] };
    assert!(ctl.submit(&t(0, 1), None).is_ok());
    assert!(ctl.submit(&t(5, 2), None).is_ok());
    // two plans outstanding and the audio thread has not run: refuse, never block
    assert_eq!(ctl.submit(&t(6, 3), None), Err(SubmitError::Busy));
    let mut ctl2 = engine(Config::default(), Faults::none(), CompileOpts::default(), 8, 4).0;
    ctl2.submit(&t(10, 1), None).unwrap();
    assert_eq!(ctl2.submit(&t(9, 2), None), Err(SubmitError::TimeOrder));
}

#[test]
fn families_small() {
    let o = base_opts();
    for f in all_families(3, &o).into_iter().chain([family_l(3), family_x(1, 1)]) {
        assert_eq!(f.failures, 0, "{}: {:?}", f.name, f.first);
    }
}

#[test]
fn every_mutant_is_detected_small() {
    let base = base_opts();
    for (label, f, _) in Faults::TABLE {
        let o = agx::scenario::RunOpts { faults: *f, ..base.clone() };
        let detected = all_families(4, &o).iter().any(|r| r.failures > 0);
        assert!(detected, "{label} not detected");
    }
}
