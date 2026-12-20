//! Write example wire-format documents (claims, proposals, requests) to ../results/schemas.
use sme_proto::api::*;
use sme_proto::corpus::*;
use sme_proto::engine::{Engine, Options};
use sme_proto::model::*;
fn main() {
    let out = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../results/schemas");
    std::fs::create_dir_all(&out).unwrap();
    let r = realise(&base_passages()[0]);
    let mut e = Engine::new(r.score.clone(), Options { use_spelling: true, ..Options::default() });
    e.analyze();
    let mut claims: Vec<_> = vec![];
    for p in ["key", "harmony", "numeral", "degree", "skeleton", "phrase"] {
        if let Some(c) = e.store.of(p).next() {
            claims.push(c.clone());
        }
    }
    std::fs::write(out.join("claims.example.json"), serde_json::to_string_pretty(&claims).unwrap()).unwrap();
    let mel: Vec<NoteId> = r.score.sorted_filtered(|n| n.part == r.melody).iter().take(5).map(|n| n.id).collect();
    let req = Request { base_revision: 0, transform: TransformRequest::DiatonicTranspose { notes: mel.clone(), steps: 1, key: None, chromatic: sme_proto::ops::Chromatic::Ask }, require: vec![RequiredInvariant::IntervalsPreserved(mel.clone())] };
    std::fs::write(out.join("request.example.json"), serde_json::to_string_pretty(&req).unwrap()).unwrap();
    let back: Request = serde_json::from_str(&serde_json::to_string(&req).unwrap()).unwrap();
    let p = Prototype { engine: e };
    let o1 = p.propose(&back);
    let o2 = p.propose(&Request { require: vec![], ..back.clone() });
    std::fs::write(out.join("outcome.infeasible.example.json"), serde_json::to_string_pretty(&o1).unwrap()).unwrap();
    std::fs::write(out.join("outcome.proposal.example.json"), serde_json::to_string_pretty(&o2).unwrap()).unwrap();
    let q = QueryRequest { revision: 0, selection: mel, predicate: Predicate::And(vec![Predicate::Melodic { view: MelodicView::Chromatic, part: None }, Predicate::Not { inner: Box::new(Predicate::Harmony { view: HarmonicView::RomanNumerals }), robust: true }]) };
    std::fs::write(out.join("query.example.json"), serde_json::to_string_pretty(&q).unwrap()).unwrap();
    println!("wrote {}", out.display());
}
