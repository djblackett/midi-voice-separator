//! Write every corpus passage and transformation as a Standard MIDI File, plus
//! its construction spec as JSON, to ../corpus/.
use sme_proto::corpus::*;
fn main() {
    let out = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../corpus");
    std::fs::create_dir_all(out.join("midi")).unwrap();
    std::fs::create_dir_all(out.join("spec")).unwrap();
    let mut index = String::from("file\tbase\ttransform\tkey\tmetre\tnotes\n");
    for (i, b) in base_passages().iter().enumerate() {
        for t in TRANSFORMS {
            let v = apply(b, t, i);
            let r = realise(&v);
            let name = format!("{}__{:?}", b.name, t);
            std::fs::write(out.join("midi").join(format!("{name}.mid")), r.score.to_midi(false)).unwrap();
            std::fs::write(out.join("spec").join(format!("{name}.json")), serde_json::to_string_pretty(&v).unwrap()).unwrap();
            index.push_str(&format!("{name}.mid\t{}\t{:?}\t{}\t{}/{}\t{}\n", b.name, t, v.key.name(), v.num, v.den, r.score.notes.len()));
        }
    }
    std::fs::write(out.join("index.tsv"), index).unwrap();
    println!("wrote {}", out.display());
}
