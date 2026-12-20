//! Native counterpart of wasm-probe's analyze_piece, for a like-for-like timing.
use sme_proto::corpus::*;
use sme_proto::engine::{Engine, Options};
use sme_proto::query::assemble;
use std::time::Instant;
fn main() {
    let bases = base_passages();
    let four: Vec<usize> = (0..bases.len()).filter(|&i| bases[i].num == 4).collect();
    for n in [10usize, 40] {
        let t = Instant::now();
        let list: Vec<(Passage, usize, Transform)> = (0..n).map(|k| { let b = four[k % four.len()]; let tr = TRANSFORMS[k % TRANSFORMS.len()]; (apply(&bases[b], tr, b), b, tr) }).collect();
        let p = assemble(&list);
        let mut e = Engine::new(p.score, Options { passage_key: false, ..Options::default() });
        e.analyze();
        println!("{{\"segments\":{n},\"claims\":{},\"ms\":{:.1}}}", e.store.claims.len(), t.elapsed().as_secs_f64() * 1e3);
    }
}
