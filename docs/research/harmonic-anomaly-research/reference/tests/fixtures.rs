//! Behaviour on the illustrative passages in ../fixtures. Run with `cargo test --release`.
use note_context::{review::*, *};
struct Row { id: String, note: Note, part: String }
fn load(name: &str) -> Vec<Row> {
    let p = format!("{}/../fixtures/{name}.tsv", env!("CARGO_MANIFEST_DIR"));
    std::fs::read_to_string(p).unwrap().lines().filter(|l| !l.starts_with('#')).map(|l| {
        let w: Vec<&str> = l.split_whitespace().collect();
        Row { id: w[0].into(), note: Note { onset: w[1].parse().unwrap(), dur: w[2].parse().unwrap(), pitch: w[3].parse().unwrap() }, part: w[4].into() }
    }).collect()
}
fn go(rows: &[Row], declared: &[Region]) -> (Vec<Note>, Vec<Finding>) {
    let n: Vec<Note> = rows.iter().map(|r| r.note).collect();
    let f = review(&n, &Options { declared, ..Default::default() });
    (n, f)
}
fn e_phrygian() -> Vec<Region> { vec![Region { start: 0.0, collection: Collection::named(4, "phrygian").unwrap() }] }
fn best(f: &[Finding]) -> &Finding { f.iter().max_by(|a, b| a.points.total_cmp(&b.points)).unwrap() }

#[test]
fn clean_passage_gives_an_empty_list_when_declared() {
    let r = load("p01-phrygian-clean");
    assert!(go(&r, &e_phrygian()).1.iter().all(|f| f.points < NORMAL));
}
#[test]
fn one_wrong_statement_of_six_ranks_first_and_moves_down() {
    let r = load("p02-phrygian-one-wrong");
    let (n, f) = go(&r, &e_phrygian());
    let b = best(&f);
    assert_eq!((n[b.note].pitch, n[b.note].onset), (73, 37.0));
    assert!(b.points >= STRICT && b.outside);
    assert_eq!(b.alternatives[0].0, 0, "keeping the note is always offered first");
    assert_eq!(b.alternatives[1].0, -1);
}
#[test]
fn twins_get_identical_answers() {
    // Same notes, opposite truth: the tool must not pretend to know the difference.
    for (a, b) in [("p02-phrygian-one-wrong", "p03-phrygian-one-varied"), ("p04-phrygian-every-c-wrong", "p05-phrygian-raised-sixth-lead")] {
        let (x, y) = (go(&load(a), &e_phrygian()).1, go(&load(b), &e_phrygian()).1);
        assert!(x.iter().zip(&y).all(|(p, q)| p.points == q.points));
    }
}
#[test]
fn passing_note_scores_well_below_the_held_wrong_note() {
    let held = go(&load("p02-phrygian-one-wrong"), &e_phrygian()).1.iter().map(|f| f.points).fold(f64::MIN, f64::max);
    let r = load("p06-phrygian-passing");
    let (n, f) = go(&r, &e_phrygian());
    let p = f.iter().find(|f| n[f.note].pitch == 73).unwrap();
    assert!(p.evidence.iter().any(|e| e.rule == "passing-or-neighbour"));
    assert!(p.points < STRICT && p.points + 2.0 < held);
}
#[test]
fn systematic_error_is_found_by_the_declared_collection_as_one_group() {
    let r = load("p04-phrygian-every-c-wrong");
    let (n, f) = go(&r, &e_phrygian());
    let lead: Vec<bool> = r.iter().map(|x| x.part == "lead").collect();
    let g = outside_groups(&n, &f, &lead);
    assert_eq!((g.len(), g[0].0, g[0].1.len()), (1, 1, 9));
    assert!(f.iter().filter(|x| x.points >= NORMAL).count() < 9, "context points alone miss most of them");
}
#[test]
fn second_declared_region_clears_the_modulation() {
    let r = load("m01-modulation");
    let one = go(&r, &e_phrygian()).1.iter().filter(|f| f.outside).count();
    let mut d = e_phrygian();
    d.push(Region { start: 32.0, collection: Collection::minor(11) });
    let two = go(&r, &d).1.iter().filter(|f| f.outside).count();
    assert!(one > 10 && two == 0, "{one} {two}");
}
#[test]
fn diatonic_sequence_and_doublings_stay_below_strict() {
    // Known weakness: one correct F4 in the sequence reaches 3.1 points, just over NORMAL.
    let c = [Region { start: 0.0, collection: Collection::major(0) }];
    let f = go(&load("r02-diatonic-sequence"), &c).1;
    assert!(f.iter().all(|f| f.points < STRICT) && f.iter().filter(|f| f.points >= NORMAL).count() <= 1);
    assert!(go(&load("x05-doublings"), &e_phrygian()).1.iter().all(|f| f.points < NORMAL));
}
#[test]
fn octave_error_is_not_claimed() {
    let r = load("x01-octave-error");
    assert!(go(&r, &e_phrygian()).1.iter().all(|f| f.points < NORMAL));
}
#[test]
fn input_order_and_determinism() {
    let r = load("o02-free-atonal");
    let (a, b) = (go(&r, &[]).1, go(&r, &[]).1);
    assert!(a.iter().zip(&b).all(|(x, y)| x.points.to_bits() == y.points.to_bits() && x.note == y.note));
    assert_eq!(r.len(), a.len());
    assert!(r[0].id.starts_with('n'));
    assert!(review(&[], &Options::default()).is_empty());
}
#[test]
fn every_finding_can_be_explained() {
    for name in ["p02-phrygian-one-wrong", "j02-blues", "o02-free-atonal", "r01-ostinato-one-wrong"] {
        let (n, f) = go(&load(name), &[]);
        for x in f.iter().filter(|x| x.points >= NORMAL) {
            let t = explain(&n, x, None);
            assert!(!t.contains("nothing here speaks against") && !t.contains('%'), "{name}: {t}");
        }
    }
}
