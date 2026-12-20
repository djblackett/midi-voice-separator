//! Print analysed chords and keys for one passage under each transformation.
use sme_proto::corpus::*;
use sme_proto::engine::{Engine, Options};
use sme_proto::theory::*;
fn main() {
    let which: usize = std::env::args().nth(1).map(|s| s.parse().unwrap()).unwrap_or(0);
    let filter = std::env::args().nth(2);
    let b = &base_passages()[which];
    for t in TRANSFORMS {
        if let Some(f) = &filter { if !format!("{:?}", t).contains(f.as_str()) { continue; } }
        let v = apply(b, t, which);
        let r = realise(&v);
        let mut e = Engine::new(r.score, Options::default());
        e.analyze();
        let chords: Vec<String> = e.chord_segs("harmony").iter().map(|(_, s)| format!("{}@{}", s.label.name(), s.start / 480)).collect();
        let acc: Vec<String> = e.chord_segs("accompaniment").iter().map(|(_, s)| format!("{}/{}", s.label.name(), s.bass_pc)).collect();
        let spec: Vec<String> = v.prog.iter().map(|c| c.roman.chord(v.key).name()).collect();
        println!("{:?} key {}\n  spec  {}\n  full  {}\n  acc   {}", t, e.key_at(0).map(|k| k.1.name()).unwrap_or_default(), spec.join(" "), chords.join(" "), acc.join(" "));
    }
}
