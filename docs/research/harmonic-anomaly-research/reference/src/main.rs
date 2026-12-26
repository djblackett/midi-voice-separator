//! notectx review FILE [--declare START:TONIC:NAME]... [--grid N] [--min POINTS]   FILE: "id onset dur pitch part" per line (quarters), '#' comments
//! notectx bench
use note_context::{review::*, *};
use std::time::Instant;
const PC: [&str; 12] = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    match a.first().map(|s| s.as_str()) {
        Some("review") => run(&a[1..]),
        Some("bench") => bench(),
        _ => eprintln!("usage: notectx review FILE [--declare START:TONIC:NAME] [--grid N] [--min POINTS] | notectx bench"),
    }
}
fn run(a: &[String]) {
    let text = std::fs::read_to_string(&a[0]).expect("readable file");
    let mut rows: Vec<(String, Note, String)> = text.lines().filter(|l| !l.starts_with('#') && !l.trim().is_empty()).map(|l| {
        let w: Vec<&str> = l.split_whitespace().collect();
        (w[0].into(), Note { onset: w[1].parse().unwrap(), dur: w[2].parse().unwrap(), pitch: w[3].parse().unwrap() }, w.get(4).unwrap_or(&"0").to_string())
    }).collect();
    rows.sort_by(|x, y| x.1.onset.total_cmp(&y.1.onset).then(x.1.pitch.cmp(&y.1.pitch)));
    let (mut declared, mut label, mut min, mut rp) = (vec![], None, f64::MIN, repeat::Params::default());
    let mut i = 1;
    while i < a.len() {
        match a[i].as_str() {
            "--declare" => {
                let w: Vec<&str> = a[i + 1].split(':').collect();
                let t = PC.iter().position(|p| *p == w[1]).expect("tonic like E or Eb") as u8;
                declared.push(Region { start: w[0].parse().unwrap(), collection: Collection::named(t, w[2]).expect("known collection") });
                label = Some(format!("{} {}", w[1], w[2]));
            }
            "--grid" => rp.grid = a[i + 1].parse().unwrap(),
            "--min" => min = a[i + 1].parse().unwrap(),
            x => panic!("unknown option {x}"),
        }
        i += 2;
    }
    let notes: Vec<Note> = rows.iter().map(|r| r.1).collect();
    let f = review(&notes, &Options { declared: &declared, repeat: rp });
    println!("id\tonset\tpitch\tpoints\toutside\tchord\talternative\tevidence\ttext");
    for x in f.iter().filter(|x| x.points >= min) {
        let e: Vec<String> = x.evidence.iter().map(|e| format!("{}={:.4}", e.rule, e.value)).collect();
        println!("{}\t{}\t{}\t{:.4}\t{}\t{}\t{:+}\t{}\t{}", rows[x.note].0, notes[x.note].onset, notes[x.note].pitch, x.points, x.outside as u8, x.chord, x.alternatives[1].0, e.join(";"), explain(&notes, x, label.as_deref()));
    }
}
fn bench() {
    // a repeating four-part texture with pseudo-random decoration, about eight notes per quarter-note bar beat group
    for n in [1_000usize, 5_000, 10_000, 25_000, 50_000] {
        let mut s = 12345u64;
        let mut r = |k: u64| { s ^= s << 13; s ^= s >> 7; s ^= s << 17; s % k };
        let roots = [0, 5, 7, 9, 2, 7, 0, 4];
        let mut v = vec![];
        let mut q = 0;
        while v.len() < n {
            let root = roots[(q / 4) % 8] as u8;
            v.push(Note { onset: q as f64, dur: 1.0, pitch: 36 + root });
            for k in 0..3u8 { v.push(Note { onset: q as f64, dur: 1.0, pitch: 60 + (root + [0, 4, 7][k as usize]) % 12 }) }
            for k in 0..4 { v.push(Note { onset: q as f64 + k as f64 * 0.25, dur: 0.25, pitch: 72 + [0, 2, 4, 5, 7, 9, 11][r(7) as usize] }) }
            q += 1;
        }
        v.truncate(n);
        v.sort_by(|x, y| x.onset.total_cmp(&y.onset).then(x.pitch.cmp(&y.pitch)));
        let t = Instant::now(); let h = harmony::read(&v, &[]); let a = t.elapsed();
        let t = Instant::now(); let l = local::surroundings(&v); let b = t.elapsed();
        let t = Instant::now(); let p = repeat::votes(&v, &repeat::Params { max_shift: 0, ..Default::default() }); let c = t.elapsed();
        let d = if n <= 25_000 { let t = Instant::now(); let x = repeat::votes(&v, &repeat::Params::default()); let e = t.elapsed(); std::hint::black_box(x); format!("{:.1}", e.as_secs_f64() * 1e3) } else { "not run".into() };
        std::hint::black_box((h, l, p));
        println!("{n} notes, {q} quarters: harmony {:.1} ms, surroundings {:.1} ms, repeats at same level {:.1} ms, all 25 transpositions {d} ms", a.as_secs_f64() * 1e3, b.as_secs_f64() * 1e3, c.as_secs_f64() * 1e3);
    }
}
