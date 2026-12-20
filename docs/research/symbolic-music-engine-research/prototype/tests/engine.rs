use sme_proto::corpus::*;
use sme_proto::engine::{Engine, Options};
use sme_proto::incremental::Analyzer;
use sme_proto::model::*;
use sme_proto::ops::*;

fn engine(i: usize) -> Engine {
    let r = realise(&base_passages()[i]);
    let mut e = Engine::new(r.score, Options { use_spelling: true, ..Options::default() });
    e.analyze();
    e
}

#[test]
fn every_corpus_transformation_realises_whole_bars() {
    for (i, b) in base_passages().iter().enumerate() {
        for t in TRANSFORMS {
            let v = apply(b, t, i);
            let total: Tick = v.melody.iter().map(|m| m.ticks).sum();
            let prog: Tick = v.prog.iter().map(|c| c.ticks).sum();
            assert_eq!(total, prog, "{} {:?}", b.name, t);
            assert!(!realise(&v).score.notes.is_empty());
        }
    }
}

#[test]
fn diatonic_transposition_round_trips_and_undo_is_exact() {
    for i in 0..8 {
        let e = engine(i);
        let mel = e.score.part_by_role(Role::Melody).unwrap();
        let sel: Vec<NoteId> = e.score.sorted_filtered(|n| n.part == mel).iter().map(|n| n.id).collect();
        let key = e.key_at(0).unwrap().1;
        let Outcome::Proposals(ps) = diatonic_transpose(&e, &sel, 2, KeyChoice::This(key), Chromatic::KeepAlteration, &[]) else { panic!() };
        assert!(ps[0].validation.iter().all(|v| v.1.is_ok()));
        let mut s = e.score.clone();
        s.apply(&ps[0].changes).unwrap();
        let mut e2 = Engine::new(s.clone(), e.options);
        e2.analyze();
        let Outcome::Proposals(back) = diatonic_transpose(&e2, &sel, -2, KeyChoice::This(key), Chromatic::KeepAlteration, &[]) else { panic!() };
        let mut s2 = s.clone();
        s2.apply(&back[0].changes).unwrap();
        assert!(sel.iter().all(|id| s2.notes[id].pitch == e.score.notes[id].pitch), "passage {i}");
        let mut s3 = s.clone();
        s3.apply(&ps[0].changes.inverse()).unwrap();
        assert_eq!(s3.notes, e.score.notes);
    }
}

#[test]
fn stale_change_sets_are_refused() {
    let e = engine(0);
    let mel = e.score.part_by_role(Role::Melody).unwrap();
    let sel: Vec<NoteId> = e.score.sorted_filtered(|n| n.part == mel).iter().take(3).map(|n| n.id).collect();
    let Outcome::Proposals(a) = diatonic_transpose(&e, &sel, 1, KeyChoice::Preferred, Chromatic::Snap, &[]) else { panic!() };
    let Outcome::Proposals(b) = diatonic_transpose(&e, &sel, -1, KeyChoice::Preferred, Chromatic::Snap, &[]) else { panic!() };
    let mut s = Session::new(engine(0));
    s.accept(&b[0]).unwrap();
    assert!(s.accept(&a[0]).is_err());
}

#[test]
fn incremental_matches_full_on_a_short_edit_sequence() {
    let an = Analyzer::new(2, 0.6);
    let mut s = realise(&base_passages()[0]).score;
    let mut r = an.full(&s);
    let ids: Vec<NoteId> = s.notes.keys().cloned().take(10).collect();
    for id in ids {
        let before = s.notes[&id].clone();
        let mut after = before.clone();
        after.pitch += 1;
        let cs = ChangeSet { edits: vec![Edit::Modify { before, after }], meter: None };
        s.apply(&cs).unwrap();
        an.update(&mut r, &s, &cs);
        let f = an.full(&s);
        assert_eq!((r.bar_chords.clone(), r.path.clone(), r.numerals.clone(), r.degrees.clone()), (f.bar_chords, f.path, f.numerals, f.degrees));
    }
}
