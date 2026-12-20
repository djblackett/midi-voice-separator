//! Runs every verification family against the correct implementation and the
//! mutation matrix against every deliberately defective variant.
//! Usage: verify [scale] [out_dir]
use agx::faults::Faults;
use agx::harness::*;
use agx::plan::CompileOpts;
use std::io::Write;
use std::time::Instant;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let scale: usize = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(20);
    let out = args.get(2).cloned().unwrap_or_else(|| "results".into());
    std::fs::create_dir_all(&out).unwrap();
    let base = base_opts();
    let t = Instant::now();
    let mut md = String::new();
    md.push_str(&format!("# Verification results (scale {scale})\n\n## Correct implementation\n\n| family | cases | failures | first failure |\n|---|---|---|---|\n"));
    let mut json = String::from("{\n  \"correct\": [\n");
    let fams = all_families(scale, &base);
    let l = family_l(scale);
    let x1 = family_x(scale / 2 + 1, 1);
    let x3 = family_x(scale / 4 + 1, 3);
    let extra = [l, x1, x3];
    for (i, f) in fams.iter().chain(extra.iter()).enumerate() {
        println!("{:28} cases {:5} failures {:3} {:?}", f.name, f.cases, f.failures, f.first);
        md.push_str(&format!("| {} | {} | {} | {} |\n", f.name, f.cases, f.failures, f.first.clone().unwrap_or_default().replace('|', "/")));
        json.push_str(&format!("    {{\"family\": \"{}\", \"cases\": {}, \"failures\": {}}}{}\n", f.name, f.cases, f.failures, if i + 1 == fams.len() + extra.len() { "" } else { "," }));
    }
    json.push_str("  ],\n  \"mutants\": [\n");
    println!("correct implementation: {:.1}s", t.elapsed().as_secs_f64());
    // Mutation matrix at reduced scale.
    let ms = (scale / 2).max(4);
    let mut variants: Vec<(String, String, agx::scenario::RunOpts)> = Faults::TABLE.iter().map(|(l, f, d)| (l.to_string(), d.to_string(), agx::scenario::RunOpts { faults: *f, ..base.clone() })).collect();
    variants.push(("O1_dead_node_elim_stateless".into(), "optimisation: skip stateless nodes that reach no sink or stateful node".into(), agx::scenario::RunOpts { compile: CompileOpts { reuse_buffers: true, dead_node_elim: true, parallel: false }, ..base.clone() }));
    let fam_names: Vec<&str> = all_families(0, &base).iter().map(|f| f.name).collect::<Vec<_>>();
    let _ = fam_names;
    md.push_str(&format!("\n## Mutation matrix (scale {ms}); cell = failing cases / cases\n\n"));
    let mut header = false;
    for (vi, (label, desc, o)) in variants.iter().enumerate() {
        let t = Instant::now();
        let res = all_families(ms, o);
        if !header {
            md.push_str("| variant | ");
            for f in &res {
                md.push_str(&format!("{} | ", f.name));
            }
            md.push_str("detected |\n|---|");
            for _ in &res {
                md.push_str("---|");
            }
            md.push_str("---|\n");
            header = true;
        }
        let detected = res.iter().any(|f| f.failures > 0);
        md.push_str(&format!("| {label} | "));
        for f in &res {
            md.push_str(&format!("{}/{} | ", f.failures, f.cases));
        }
        md.push_str(&format!("{} |\n", if detected { "yes" } else { "**no**" }));
        json.push_str(&format!("    {{\"variant\": \"{label}\", \"description\": \"{desc}\", \"families\": {{"));
        for (j, f) in res.iter().enumerate() {
            json.push_str(&format!("\"{}\": [{}, {}]{}", f.name, f.failures, f.cases, if j + 1 == res.len() { "" } else { ", " }));
        }
        json.push_str(&format!("}}, \"detected\": {detected}}}{}\n", if vi + 1 == variants.len() { "" } else { "," }));
        println!("{label:40} detected={detected} ({:.1}s) {}", t.elapsed().as_secs_f64(), res.iter().map(|f| format!("{}/{}", f.failures, f.cases)).collect::<Vec<_>>().join(" "));
    }
    json.push_str("  ]\n}\n");
    md.push_str(&format!("\nTotal time {:.1}s\n", t.elapsed().as_secs_f64()));
    std::fs::File::create(format!("{out}/verification.md")).unwrap().write_all(md.as_bytes()).unwrap();
    std::fs::File::create(format!("{out}/verification.json")).unwrap().write_all(json.as_bytes()).unwrap();
}
