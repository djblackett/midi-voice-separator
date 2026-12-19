use chiptune_voice_engine::{
    midi::timeline::{
        observations::{Policy, View},
        Event, Timeline,
    },
    path_cover::{
        Conflict, Error, Experiment, Horizon, Link, Score, Settings, Status, MAX_LINKS, MAX_NODES,
        MAX_NOTES,
    },
};

fn timeline(notes: &[(u64, u64, u8)]) -> Timeline {
    let events = notes
        .iter()
        .enumerate()
        .rev()
        .map(|(i, &(start, end, pitch))| Event {
            id: i.to_string(),
            start,
            end,
            pitch,
            velocity: 88,
            channel: 0,
            track: 0,
        })
        .collect();
    Timeline::new("test", 500, events, vec![]).unwrap()
}

fn link(from: usize, to: usize, cost: i64) -> Link {
    Link { from, to, cost }
}

// Independent exhaustive reference: enumerate ALL set partitions as restricted
// growth strings, then score adjacent members directly. No matching, graph
// preparation, candidate filtering, pruning or shared objective code.
fn reference(n: usize, edges: &[Link], s: &Settings) -> Option<i128> {
    assert!(n <= 8);
    let mut stack = vec![(Vec::<usize>::new(), 0)];
    let mut best = None;
    while let Some((labels, k)) = stack.pop() {
        if labels.len() < n {
            for l in 0..=k {
                let mut child = labels.clone();
                child.push(l);
                stack.push((child, k.max(l + 1)));
            }
            continue;
        }
        if s.chains.is_some_and(|(lo, hi)| k < lo || k > hi) {
            continue;
        }
        let pairs: Vec<_> = (0..n)
            .filter_map(|j| {
                (0..j)
                    .rev()
                    .find(|&i| labels[i] == labels[j])
                    .map(|i| (i, j))
            })
            .collect();
        if s.required.iter().any(|p| !pairs.contains(p))
            || s.forbidden.iter().any(|p| pairs.contains(p))
        {
            continue;
        }
        let sum = pairs
            .iter()
            .try_fold(k as i128 * i128::from(s.birth), |total, &(i, j)| {
                let edge = edges.iter().find(|e| e.from == i && e.to == j)?;
                Some(total + i128::from(edge.cost))
            });
        if let Some(cost) = sum {
            best = Some(best.map_or(cost, |b: i128| b.min(cost)))
        }
    }
    best
}

#[test]
fn enumeration_signed_and_bounded() {
    let mut seed = 53u64;
    let mut draw = || {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        (seed >> 32) as usize
    };
    for n in 0..=8 {
        let t = timeline(
            &(0..n as u64)
                .map(|i| (i * 100, i * 100 + 100, 60))
                .collect::<Vec<_>>(),
        );
        let lab = Experiment::new(&t, &[], Policy::Strict).unwrap();
        for trial in 0..100 {
            let mut edges = vec![];
            let mut s = Settings::new((draw() % 9) as i64 - 4);
            if trial % 3 != 0 {
                let (a, b) = (draw() % (n + 1), draw() % (n + 1));
                s.chains = Some((a.min(b), a.max(b)));
            }
            for i in 0..n {
                for j in i + 1..n {
                    if draw() % 4 == 0 {
                        continue;
                    }
                    edges.push(link(i, j, (draw() % 13) as i64 - 6));
                    match draw() % 16 {
                        0 => s.required.push((i, j)),
                        1 => s.forbidden.push((i, j)),
                        _ => (),
                    }
                }
            }
            let expected = reference(n, &edges, &s);
            let result = lab.solve(&edges, &s);
            edges.reverse();
            assert_eq!(lab.solve(&edges, &s), result);
            match result {
                Ok(c) => {
                    assert_eq!(Some(c.objective), expected);
                    let mut all: Vec<_> = c.paths.iter().flatten().copied().collect();
                    all.sort();
                    assert_eq!(all, (0..n).collect::<Vec<_>>());
                    assert!(!c.timing.relaxed());
                    let pairs: Vec<_> = c
                        .paths
                        .iter()
                        .flat_map(|p| p.windows(2).map(|w| (w[0], w[1])))
                        .collect();
                    assert!(s.required.iter().all(|p| pairs.contains(p)));
                    assert!(!s.forbidden.iter().any(|p| pairs.contains(p)));
                    assert!(s
                        .chains
                        .is_none_or(|(a, b)| (a..=b).contains(&c.paths.len())));
                }
                Err(Error::Infeasible) => assert_eq!(expected, None),
                Err(other) => panic!("{other:?}"),
            }
        }
    }
}

#[test]
fn simultaneous_unisons_crossings_and_reentry() {
    let t = timeline(&[
        (0, 10, 52),
        (0, 10, 72),
        (10, 20, 60),
        (10, 20, 60),
        (9999, 10000, 52),
        (9999, 10000, 72),
    ]);
    let lab = Experiment::new(&t, &[], Policy::Strict).unwrap();
    let mut s = Settings::new(10);
    let mut e = vec![
        link(0, 2, 0),
        link(0, 3, 0),
        link(1, 2, 0),
        link(1, 3, 0),
        link(2, 5, 3),
        link(3, 4, 3),
    ];
    s.required = vec![(0, 2), (0, 2)];
    assert_eq!(
        lab.solve(&e, &s).unwrap().paths,
        vec![vec![0, 2, 5], vec![1, 3, 4]]
    );
    s.required.clear();
    let c = lab.solve(&e, &s).unwrap();
    assert_eq!(Some(c.objective), reference(6, &e, &s));
    e.reverse();
    assert_eq!(lab.solve(&e, &s).unwrap(), c);
    assert_eq!(
        lab.solve(&[link(0, 1, -1)], &s),
        Err(Error::InvalidLink((0, 1)))
    );
    assert_eq!(lab.solve(&[e[0], e[0]], &s), Err(Error::Duplicate((3, 4))));
    s.required = vec![(0, 2), (0, 3)];
    assert_eq!(lab.solve(&e, &s), Err(Error::Infeasible));
    s.required = vec![(0, 2), (1, 2)];
    assert_eq!(lab.solve(&e, &s), Err(Error::Infeasible));
    s.required = vec![(0, 2)];
    s.forbidden = s.required.clone();
    assert_eq!(lab.solve(&e, &s), Err(Error::Infeasible));
    s.required = vec![(0, 4)];
    assert_eq!(lab.solve(&e, &s), Err(Error::MissingRequired((0, 4))));
    s.required.clear();
    s.chains = Some((2, 1));
    assert_eq!(lab.solve(&e, &s), Err(Error::InvalidBounds));
    s.chains = Some((0, 1));
    assert_eq!(lab.solve(&e, &s), Err(Error::Infeasible));
}

#[test]
fn timing_is_a_separate_constraint() {
    let t = timeline(&[(0, 200, 60), (105, 305, 61), (210, 410, 62)]);
    let lab = Experiment::new(&t, &[], Policy::Bounded).unwrap();
    let mut s = Settings::new(10);
    let e = [link(0, 1, 1), link(1, 2, 2)];
    let c = lab.solve(&e, &s).unwrap();
    assert_eq!(c.objective, 13);
    assert_eq!(
        c.timing.paths,
        [Conflict::Prefix {
            root: 0,
            from: 1,
            to: 2
        }]
    );
    assert_eq!(lab.tiny_joint(&e, &s).unwrap().objective, 21);
    let search = lab.joint(&e, &s, 1).unwrap();
    assert_eq!(search.status, Status::Feasible);
    assert_eq!(search.lower, Some(13));
    assert_eq!(search.best.unwrap().objective, 21);
    assert_eq!(search.witness, [(1, 2), (0, 1)]);
    assert_eq!(lab.joint(&e, &s, 0), Err(Error::Input("node limit")));
    let mut capped = s.clone();
    capped.work_limit = c.work;
    let result = lab.joint(&e, &capped, MAX_NODES).unwrap();
    assert_eq!(result.scans, c.work);
    assert_eq!(result.status, Status::Feasible);
    capped.work_limit -= 1;
    assert_eq!(lab.joint(&e, &capped, 1), Err(Error::WorkBudget));
    let mut one = s.clone();
    one.chains = Some((1, 1));
    assert_eq!(lab.joint(&e, &one, 1).unwrap().status, Status::Unresolved);
    assert_eq!(
        lab.joint(&e, &one, MAX_NODES).unwrap().status,
        Status::Infeasible
    );
    let exact = lab.joint(&e, &s, MAX_NODES).unwrap();
    assert_eq!(exact.status, Status::Optimal);
    assert_eq!(exact.lower, Some(21));
    s.required = vec![(0, 1), (1, 2)];
    assert_eq!(lab.tiny_joint(&e, &s), Err(Error::Infeasible));
    let pinned = lab.joint(&e, &s, 1).unwrap();
    assert_eq!(pinned.status, Status::Infeasible);
    assert!(pinned.best.is_none() && pinned.lower.is_none());
    let strict = Experiment::new(&t, &[], Policy::Strict).unwrap();
    assert_eq!(
        strict.solve(&e, &s).unwrap().timing.paths,
        [Conflict::Incompatible(0, 1)]
    );

    let t = timeline(&[(0, 200, 60), (105, 305, 61), (105, 305, 62), (210, 410, 63)]);
    let lab = Experiment::new(&t, &[], Policy::Bounded).unwrap();
    let e = [link(0, 1, 1), link(2, 3, 2)];
    let mut s = Settings::new(10);
    assert!(!lab.solve(&e, &s).unwrap().timing.relaxed());
    s.synchronize = true;
    let c = lab.solve(&e, &s).unwrap();
    assert!(c.timing.paths.is_empty());
    assert_eq!(
        c.timing.shared,
        Some(Conflict::Synchronized {
            driver: 1,
            delayed: 2,
            note: 3
        })
    );
    assert_eq!(lab.tiny_joint(&e, &s).unwrap().objective, 31);
    let search = lab.joint(&e, &s, MAX_NODES).unwrap();
    assert_eq!(search.witness, [(2, 3), (0, 1)]);
    assert_eq!(search.status, Status::Optimal);
    assert_eq!(search.best.unwrap().objective, 31);
}

#[test]
fn repeated_shared_delays_and_suboptimal_repair() {
    let t = timeline(&[
        (0, 200, 60),
        (112, 312, 61),
        (112, 312, 62),
        (224, 424, 63),
        (224, 424, 64),
        (336, 536, 65),
        (600, 700, 66),
    ]);
    let lab = Experiment::new(&t, &[], Policy::Bounded).unwrap();
    let e = [link(0, 1, 1), link(2, 3, 2), link(4, 5, 3), link(0, 6, 2)];
    let mut s = Settings::new(10);
    s.synchronize = true;
    let r = lab.joint(&e, &s, MAX_NODES).unwrap();
    assert_eq!(r.witness, [(4, 5), (2, 3), (0, 1)]);
    assert_eq!(r.status, Status::Optimal);
    let optimum = lab.tiny_joint(&e, &s).unwrap().objective;
    assert_eq!(r.lower, Some(optimum));
    assert!(r.repair.unwrap().objective > optimum);
    let limited = lab.joint(&e, &s, 2).unwrap();
    assert_eq!(limited.status, Status::Feasible);
    assert!(limited.lower.unwrap() < optimum);
    assert!(limited.best.unwrap().objective > optimum);
    assert!(limited.limited);
}

#[test]
fn incompatible_edges_can_be_excluded_or_prove_infeasibility() {
    let t = timeline(&[(0, 200, 60), (50, 150, 61), (200, 300, 62)]);
    let lab = Experiment::new(&t, &[], Policy::Bounded).unwrap();
    let edges = [link(0, 1, -5), link(1, 2, 1), link(0, 2, 0)];
    let mut s = Settings::new(8);
    let r = lab.joint(&edges, &s, MAX_NODES).unwrap();
    assert_eq!(r.witness, [(0, 1)]);
    assert_eq!(r.status, Status::Optimal);
    assert_eq!(r.lower, Some(lab.tiny_joint(&edges, &s).unwrap().objective));
    s.required = vec![(0, 1)];
    let r = lab.joint(&edges, &s, MAX_NODES).unwrap();
    assert_eq!(r.witness, [(0, 1)]);
    assert_eq!(r.status, Status::Infeasible);
    assert!(r.best.is_none());
    assert_eq!(r.nodes, 1);
}

#[test]
fn joint_matches_exhaustive_partitions_with_pins_and_bounds() {
    let mut seed = 127u64;
    let mut draw = |k| {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        (seed >> 32) as usize % k
    };
    let mut conflicts = 0;
    for n in 0usize..=8 {
        for trial in 0..100 {
            let notes: Vec<_> = (0..n)
                .map(|i| {
                    let start = if trial % 2 == 0 { i } else { i.div_ceil(2) } as u64 * 105;
                    (start, start + 200, 60 + i as u8)
                })
                .collect();
            let t = timeline(&notes);
            let lab = Experiment::new(&t, &[], Policy::Bounded).unwrap();
            let mut s = Settings::new(draw(10) as i64 - 1);
            s.synchronize = trial % 3 != 0;
            if trial % 4 == 0 {
                let (x, y) = (draw(n + 1), draw(n + 1));
                s.chains = Some((x.min(y), x.max(y)));
            }
            let mut edges = vec![];
            for i in 0..n {
                for j in i + 1..n {
                    if notes[i].0 == notes[j].0 || draw(4) == 0 {
                        continue;
                    }
                    edges.push(link(i, j, draw(11) as i64 - 5));
                    match draw(24) {
                        0 => s.required.push((i, j)),
                        1 => s.forbidden.push((i, j)),
                        _ => (),
                    }
                }
            }
            let expected = lab.tiny_joint(&edges, &s);
            let result = lab.joint(&edges, &s, MAX_NODES);
            edges.reverse();
            assert_eq!(result, lab.joint(&edges, &s, MAX_NODES));
            match (result, expected) {
                (Err(Error::Infeasible), Err(Error::Infeasible)) => (),
                (Ok(r), Err(Error::Infeasible)) => assert_eq!(r.status, Status::Infeasible),
                (Ok(r), Ok(oracle)) => {
                    conflicts += usize::from(r.additive.timing.relaxed());
                    assert_eq!(r.status, Status::Optimal);
                    assert_eq!(r.lower, Some(oracle.objective));
                    let c = r.best.unwrap();
                    assert!(!c.timing.relaxed());
                    assert_eq!(c.objective, oracle.objective);
                    let limited = lab.joint(&edges, &s, 1).unwrap();
                    assert!(limited.lower.unwrap() <= oracle.objective);
                    assert!(limited.best.is_none_or(|b| b.objective >= oracle.objective));
                }
                other => panic!("{other:?}"),
            }
        }
    }
    assert!(conflicts > 10);
}

#[test]
fn adapters_and_strict_parity() {
    let t = timeline(&[
        (0, 200, 60),
        (100, 300, 64),
        (101, 301, 65),
        (200, 400, 66),
        (300, 500, 66),
    ]);
    let view = View::new(&t, &[]).unwrap();
    for policy in [
        Policy::Strict,
        Policy::Bounded,
        Policy::HalfDuration,
        Policy::Absolute,
        Policy::Beat,
    ] {
        let lab = Experiment::new(&t, &[], policy).unwrap();
        for k in 0..=12 {
            let edges = lab.successors(k, None).unwrap();
            let g = view.successors(k, policy).unwrap();
            assert_eq!(g.strict, t.successors(k).unwrap());
            for i in 0..5 {
                assert!(edges
                    .iter()
                    .filter(|e| e.from == i)
                    .map(|e| e.to)
                    .eq(g.targets(i)));
            }
            for e in edges {
                assert_eq!(
                    e.evidence,
                    view.compatibility(e.from, e.to, policy).unwrap()
                )
            }
        }
    }
    let lab = Experiment::new(&t, &[], Policy::HalfDuration).unwrap();
    let soft = lab.horizon(Horizon::Soft).unwrap();
    assert_eq!(soft[0].to, 2);
    assert_eq!(lab.horizon(Horizon::ExperimentA).unwrap()[0].to, 3);
    assert!(lab
        .successors(12, None)
        .unwrap()
        .iter()
        .any(|e| e.from == 0 && e.to == 1));
}

#[test]
fn stable_ids_and_input_limits() {
    let t = timeline(&[(0, 100, 60), (0, 100, 60), (100, 200, 60), (100, 200, 60)]);
    let mut reordered = t.events().to_vec();
    reordered.rotate_left(1);
    let shuffled = Timeline::new("shuffled", 500, reordered, vec![]).unwrap();
    let run = |index: &Timeline| {
        let lab = Experiment::new(index, &[], Policy::Strict).unwrap();
        let edges = lab
            .successors(12, None)
            .unwrap()
            .iter()
            .map(|c| link(c.from, c.to, 0))
            .collect::<Vec<_>>();
        let cover = lab.solve(&edges, &Settings::new(1)).unwrap();
        cover
            .paths
            .iter()
            .map(|path| {
                path.iter()
                    .map(|&i| index.events()[i].id.clone())
                    .collect::<Vec<_>>()
            })
            .collect::<Vec<_>>()
    };
    assert_eq!(run(&t), run(&shuffled));
    let lab = Experiment::new(&t, &[], Policy::Strict).unwrap();
    for pair in [(3, 0), (0, 0), (1, 4), (usize::MAX, 0)] {
        assert_eq!(
            lab.solve(&[link(pair.0, pair.1, 0)], &Settings::new(1)),
            Err(Error::InvalidLink(pair))
        );
    }
    let mut notes = vec![(0, 100, 60); 400];
    notes.extend(vec![(100, 200, 61); 400]);
    let t = timeline(&notes);
    let lab = Experiment::new(&t, &[], Policy::Strict).unwrap();
    assert_eq!(lab.horizon(Horizon::ExperimentA), Err(Error::EdgeBudget));
    assert_eq!(
        lab.tiny_joint(&[], &Settings::new(1)),
        Err(Error::TinyBudget)
    );
}

#[test]
fn resources_and_extremes() {
    let t = timeline(&[(0, 1, 60), (9, 10, 65)]);
    let lab = Experiment::new(&t, &[], Policy::Strict).unwrap();
    let mut s = Settings::new(i64::MAX);
    assert_eq!(
        lab.solve(&[link(0, 1, i64::MIN)], &s).unwrap().objective,
        -1
    );
    assert_eq!(
        lab.solve(&[], &s).unwrap().objective,
        2 * i128::from(i64::MAX)
    );
    assert_eq!(
        lab.successors(1, None).unwrap()[0].price(
            500,
            Score {
                gap_per_quarter: i64::MAX,
                flat_overlap: 0
            }
        ),
        Err(Error::Overflow)
    );
    assert_eq!(
        lab.solve(&vec![link(0, 1, 0); MAX_LINKS + 1], &s),
        Err(Error::EdgeBudget)
    );
    s.work_limit = 1;
    assert_eq!(lab.solve(&[], &s), Err(Error::WorkBudget));
    for n in [MAX_NOTES + 1, 10_000, 50_000] {
        let t = timeline(&vec![(0, 100, 60); n]);
        assert!(matches!(
            Experiment::new(&t, &[], Policy::Strict),
            Err(Error::NoteBudget)
        ));
    }
}
