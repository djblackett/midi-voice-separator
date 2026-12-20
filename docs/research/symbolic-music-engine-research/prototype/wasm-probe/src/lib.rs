//! Host-independence probe: the same engine compiled to wasm32, called from Node.
use sme_proto::corpus::*;
use sme_proto::engine::{Engine, Options};
use sme_proto::query::assemble;

/// Analyse a piece made of `segments` corpus passages; returns the claim count.
#[no_mangle]
pub extern "C" fn analyze_piece(segments: u32) -> u32 {
    let bases = base_passages();
    let four: Vec<usize> = (0..bases.len()).filter(|&i| bases[i].num == 4).collect();
    let list: Vec<(Passage, usize, Transform)> = (0..segments as usize)
        .map(|k| {
            let b = four[k % four.len()];
            let t = TRANSFORMS[k % TRANSFORMS.len()];
            (apply(&bases[b], t, b), b, t)
        })
        .collect();
    let p = assemble(&list);
    let mut e = Engine::new(p.score, Options { passage_key: false, ..Options::default() });
    e.analyze();
    e.store.claims.len() as u32
}
