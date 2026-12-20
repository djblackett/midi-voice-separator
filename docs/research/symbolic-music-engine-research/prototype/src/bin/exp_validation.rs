//! Experiment E5: round-trip and metamorphic tests across the corpus. Which
//! operations are invertible, and do declared invariants hold everywhere?
use sme_proto::corpus::*;
use sme_proto::engine::{Engine, Options};
use sme_proto::model::*;
use sme_proto::ops::*;
use sme_proto::query::Rng;
use std::collections::BTreeMap;
use std::fmt::Write as _;

fn engine_of(score: Score) -> Engine {
    let mut e = Engine::new(score, Options { use_spelling: true, ..Options::default() });
    e.analyze();
    e
}

fn notes_eq(a: &Score, b: &Score) -> bool {
    a.notes == b.notes
}

#[derive(Default)]
struct Stat {
    runs: usize,
    proposals: usize,
    invariant_failures: usize,
    round_trip_identity: usize,
    undo_identity: usize,
    other: BTreeMap<String, usize>,
}

fn apply_first(e: &Engine, o: Outcome, st: &mut Stat) -> Option<(Score, Proposal)> {
    st.runs += 1;
    match o {
        Outcome::Proposals(ps) => {
            st.proposals += 1;
            let p = ps[0].clone();
            st.invariant_failures += p.validation.iter().filter(|v| v.1.is_err()).count();
            let mut s = e.score.clone();
            s.apply(&p.changes).unwrap();
            Some((s, p))
        }
        Outcome::NeedsInput { .. } => {
            *st.other.entry("needs input".into()).or_default() += 1;
            None
        }
        Outcome::Infeasible { .. } => {
            *st.other.entry("infeasible".into()).or_default() += 1;
            None
        }
    }
}

fn main() {
    let out = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../results/validation");
    std::fs::create_dir_all(&out).unwrap();
    let mut stats: BTreeMap<String, Stat> = BTreeMap::new();
    let bases = base_passages();
    for (pi, b) in bases.iter().enumerate() {
        for t in [Transform::Identity, Transform::ModalMutation, Transform::Transpose, Transform::Texture] {
            let p = apply(b, t, pi);
            let r = realise(&p);
            let e = engine_of(r.score.clone());
            let mel: Vec<NoteId> = r.score.sorted_filtered(|n| n.part == r.melody).iter().map(|n| n.id).collect();
            let bar = r.score.bar_ticks_at(0);
            let bars = (r.score.end_tick() + bar - 1) / bar;
            for bi in 0..bars {
                let sel: Vec<NoteId> = mel.iter().filter(|i| { let n = &r.score.notes[i]; n.onset >= bi * bar && n.onset < (bi + 1) * bar }).cloned().collect();
                if sel.len() < 2 {
                    continue;
                }
                // diatonic +k then -k
                for k in 1..=3 {
                    for pol in [Chromatic::KeepAlteration, Chromatic::Snap] {
                        let name = format!("diatonic transpose ±{k} ({pol:?})");
                        let st = stats.entry(name).or_default();
                        if let Some((s1, fwd)) = apply_first(&e, diatonic_transpose(&e, &sel, k, KeyChoice::Preferred, pol, &[]), st) {
                            let mut su = s1.clone();
                            su.apply(&fwd.changes.inverse()).unwrap();
                            st.undo_identity += notes_eq(&su, &e.score) as usize;
                            let e1 = engine_of(s1);
                            // undo the forward step under the key the forward step used
                            let key = e.key_at(0).unwrap().1;
                            if let Outcome::Proposals(ps) = diatonic_transpose(&e1, &sel, -k, KeyChoice::This(key), pol, &[]) {
                                let mut s2 = e1.score.clone();
                                s2.apply(&ps[0].changes).unwrap();
                                let same = sel.iter().all(|i| s2.notes[i].pitch == e.score.notes[i].pitch);
                                st.round_trip_identity += same as usize;
                                if !same {
                                    *st.other.entry("not invertible".into()).or_default() += 1;
                                }
                            }
                        }
                    }
                }
                // rhythm augmentation ×2 then ×1/2 (shift policy) and undo
                let st = stats.entry("augment ×2 then diminish ×1/2 (shift later material)".into()).or_default();
                if let Some((s1, p)) = apply_first(&e, scale_rhythm(&e, &sel, 2, 1, Collision::ShiftLater, &[]), st) {
                    let e1 = engine_of(s1.clone());
                    if let Some((s2, _)) = apply_first(&e1, scale_rhythm(&e1, &sel, 1, 2, Collision::ShiftLater, &[]), &mut Stat::default()) {
                        st.round_trip_identity += notes_eq(&s2, &e.score) as usize;
                    }
                    let mut s3 = s1.clone();
                    s3.apply(&p.changes.inverse()).unwrap();
                    st.undo_identity += notes_eq(&s3, &e.score) as usize;
                }
            }
            // revoice whole passage
            let st = stats.entry("revoice (whole passage)".into()).or_default();
            let spec = RevoiceSpec { start: 0, end: r.score.end_tick(), lo: 48, hi: 76, pinned: vec![], forbid_parallels: true };
            if let Some((s1, p)) = apply_first(&e, revoice(&e, &spec, &[]), st) {
                let e1 = engine_of(s1.clone());
                // revoicing the result does not return the original: many-to-one
                if let Some((s2, _)) = apply_first(&e1, revoice(&e1, &spec, &[]), &mut Stat::default()) {
                    st.round_trip_identity += notes_eq(&s2, &e.score) as usize;
                }
                let mut s3 = s1.clone();
                s3.apply(&p.changes.inverse()).unwrap();
                st.undo_identity += notes_eq(&s3, &e.score) as usize;
                // harmony of the accompaniment unchanged after revoicing?
                let before: Vec<_> = e.chord_segs("accompaniment").iter().map(|x| (x.1.start, x.1.label)).collect();
                let after: Vec<_> = e1.chord_segs("accompaniment").iter().map(|x| (x.1.start, x.1.label)).collect();
                *st.other.entry("accompaniment harmony re-analysed identically".into()).or_default() += (before == after) as usize;
            }
            // clarification with random expressive deviations
            for seed in 0..3u64 {
                let mut rng = Rng(0xABCDEF ^ (pi as u64 * 31 + seed + 7));
                let mut hs = r.score.clone();
                for id in &mel {
                    let n = hs.notes.get_mut(id).unwrap();
                    let d = (rng.below(61) as i64) - 30;
                    n.onset = (n.onset + d).max(0);
                }
                let he = engine_of(hs.clone());
                let st = stats.entry("rhythmic clarification (±30 tick deviations)".into()).or_default();
                if let Some((s1, p)) = apply_first(&he, clarify_rhythm(&he, &mel, None, &[]), st) {
                    let same_perf = s1.to_midi(true) == hs.to_midi(true);
                    *st.other.entry("performed MIDI byte-identical".into()).or_default() += same_perf as usize;
                    let restored = mel.iter().all(|i| s1.notes[i].onset == r.score.notes[i].onset);
                    *st.other.entry("score onsets equal the composed rhythm".into()).or_default() += restored as usize;
                    let mut s3 = s1.clone();
                    s3.apply(&p.changes.inverse()).unwrap();
                    st.undo_identity += notes_eq(&s3, &hs) as usize;
                    st.round_trip_identity += notes_eq(&s3, &hs) as usize;
                }
            }
        }
    }
    let mut md = String::new();
    writeln!(md, "# E5 · Round-trip, undo and metamorphic validation\n\nGenerated by `cargo run --release --bin exp_validation` over 8 passages × 4 versions (original, modal mutation, transposition, texture change), bar by bar.\n").unwrap();
    writeln!(md, "| operation | runs | proposals | invariant failures | round trip returns the original | undo returns the original | other |").unwrap();
    writeln!(md, "|---|---|---|---|---|---|---|").unwrap();
    let mut js = vec![];
    for (k, s) in &stats {
        let other = s.other.iter().map(|(a, b)| format!("{a}: {b}")).collect::<Vec<_>>().join("; ");
        writeln!(md, "| {k} | {} | {} | {} | {} | {} | {} |", s.runs, s.proposals, s.invariant_failures, s.round_trip_identity, s.undo_identity, other).unwrap();
        js.push(serde_json::json!({"op": k, "runs": s.runs, "proposals": s.proposals, "invariant_failures": s.invariant_failures, "round_trip": s.round_trip_identity, "undo": s.undo_identity, "other": s.other}));
    }
    std::fs::write(out.join("validation.md"), md).unwrap();
    std::fs::write(out.join("validation.json"), serde_json::to_string_pretty(&js).unwrap()).unwrap();
    println!("wrote {}", out.display());
}
