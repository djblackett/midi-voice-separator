//! Experiment E2/E3: composed semantic queries in long pieces, null calibration,
//! and the unified-vs-independent architecture comparison.
use sme_proto::corpus::*;
use sme_proto::engine::Engine;
use sme_proto::independent::{self as ind, ToolConfig};
use sme_proto::model::*;
use sme_proto::query::*;
use sme_proto::theory::*;
use std::collections::BTreeMap;
use std::fmt::Write as _;
use std::sync::Mutex;
use std::time::Instant;

static FPT: Mutex<BTreeMap<String, usize>> = Mutex::new(BTreeMap::new());
static FP_BY: Mutex<BTreeMap<(String, i64, String), usize>> = Mutex::new(BTreeMap::new());

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Q {
    Motif,
    MotifOverDifferentHarmony,
    SameProgressionDifferentVoicing,
    RhythmicVariant,
    ContourKeptIntervalsChanged,
    AccompanimentFunctionDifferentSurface,
    SameDegreesDifferentFunction,
    MotifOverDifferentHarmonyRobust,
    SameDegreesDifferentFunctionRobust,
}
const QS: [Q; 9] = [
    Q::Motif,
    Q::MotifOverDifferentHarmony,
    Q::SameProgressionDifferentVoicing,
    Q::RhythmicVariant,
    Q::ContourKeptIntervalsChanged,
    Q::AccompanimentFunctionDifferentSurface,
    Q::SameDegreesDifferentFunction,
    Q::MotifOverDifferentHarmonyRobust,
    Q::SameDegreesDifferentFunctionRobust,
];

fn harmonic_anchor(q: Q) -> bool {
    matches!(q, Q::SameProgressionDifferentVoicing | Q::AccompanimentFunctionDifferentSurface)
}

fn cut(p: &Passage, bars: i64) -> Passage {
    let mut q = p.clone();
    let lim = bars * PPQ * p.num as Tick;
    let mut t = 0;
    q.melody = p.melody.iter().filter_map(|m| { let s = t; t += m.ticks; (s < lim).then(|| MelNote { ticks: m.ticks.min(lim - s), ..m.clone() }) }).collect();
    let mut t = 0;
    q.prog = p.prog.iter().filter_map(|c| { let s = t; t += c.ticks; (s < lim).then(|| ProgChord { ticks: c.ticks.min(lim - s), ..c.clone() }) }).collect();
    q
}

/// First `m` melody notes and the harmony under them.
fn cut_notes(p: &Passage, m: usize) -> Passage {
    let mut q = p.clone();
    let mut t = 0;
    let mut k = 0;
    let mut mel = vec![];
    for n in &p.melody {
        if k == m {
            break;
        }
        mel.push(n.clone());
        t += n.ticks;
        if !n.rest {
            k += 1;
        }
    }
    q.melody = mel;
    let lim = t;
    let mut t = 0;
    q.prog = p.prog.iter().filter_map(|c| { let s = t; t += c.ticks; (s < lim).then(|| ProgChord { ticks: c.ticks.min(lim - s), ..c.clone() }) }).collect();
    q
}

fn accomp_oracle(p: &Passage) -> Vec<(Tick, Tick, i32, u16)> {
    let r = realise(p);
    let l: Vec<(Tick, Tick, u8, u16)> = r.score.notes.values().filter(|n| n.part == r.accomp).map(|n| (n.onset, n.dur, n.pitch, n.part.0)).collect();
    translate_normal(&l)
}

/// Ground truth from the construction spec of the query excerpt and the segment excerpt.
fn truth(q: Q, a: &Passage, b: &Passage) -> bool {
    let (oa, ob) = (oracle(a), oracle(b));
    use Property::*;
    match q {
        Q::Motif => oa.equal(&ob, MelodyChromatic),
        Q::MotifOverDifferentHarmony | Q::MotifOverDifferentHarmonyRobust => oa.equal(&ob, MelodyChromatic) && !oa.equal(&ob, HarmonyRoman),
        Q::SameProgressionDifferentVoicing => oa.equal(&ob, HarmonyRoman) && accomp_oracle(a) != accomp_oracle(b),
        Q::RhythmicVariant => oa.equal(&ob, MelodyChromatic) && !oa.equal(&ob, RhythmExact),
        Q::ContourKeptIntervalsChanged => oa.equal(&ob, MelodyContour) && !oa.equal(&ob, MelodyChromatic),
        Q::AccompanimentFunctionDifferentSurface => oa.accomp.0 == ob.accomp.0 && accomp_oracle(a) != accomp_oracle(b),
        Q::SameDegreesDifferentFunction | Q::SameDegreesDifferentFunctionRobust => oa.equal(&ob, MelodySteps) && !oa.equal(&ob, HarmonyFunction),
    }
}

struct Ctx<'a> {
    #[allow(dead_code)]
    piece: &'a Piece,
    e: &'a Engine,
    qstart: Tick,
    qend: Tick,
    qbars: i64,
}

/// Unified evaluation: predicates over claims about the matched notes.
fn unified(q: Q, c: &Ctx) -> Vec<Tick> {
    let s = &c.e.score;
    let mel = melody_seq(s);
    let qn: Vec<&Note> = mel.iter().filter(|n| n.onset >= c.qstart && n.onset < c.qend).cloned().collect();
    let deg = degree_fn(c.e);
    let qroman = romans_in(c.e, c.qstart, c.qend);
    let qacc = accomp_literal(s, c.qstart, c.qend);
    let qaf = accomp_fn_in(c.e, c.qstart, c.qend);
    let qrh = rhythm_ratio(&qn);
    let qfunc: Vec<Func> = dedup(romans_in(c.e, c.qstart, c.qend).iter().map(|r| function_at(c.e, c.qstart, *r)).collect());
    let notes_of = |m: &Match| -> Vec<&Note> { m.notes.iter().map(|i| &s.notes[i]).collect() };
    match q {
        Q::Motif => melodic_matches(s, &qn, Melodic::Chromatic, &deg).iter().map(|m| m.start).collect(),
        Q::MotifOverDifferentHarmony => melodic_matches(s, &qn, Melodic::Chromatic, &deg)
            .into_iter()
            .filter(|m| romans_in(c.e, m.start, m.end) != qroman)
            .map(|m| m.start)
            .collect(),
        Q::RhythmicVariant => melodic_matches(s, &qn, Melodic::Chromatic, &deg)
            .into_iter()
            .filter(|m| rhythm_ratio(&notes_of(m)) != qrh)
            .map(|m| m.start)
            .collect(),
        Q::ContourKeptIntervalsChanged => {
            let qc: Vec<i32> = qn.windows(2).map(|w| w[1].pitch as i32 - w[0].pitch as i32).collect();
            melodic_matches(s, &qn, Melodic::Contour, &deg)
                .into_iter()
                .filter(|m| {
                    let n = notes_of(m);
                    n.windows(2).map(|w| w[1].pitch as i32 - w[0].pitch as i32).collect::<Vec<_>>() != qc
                })
                .map(|m| m.start)
                .collect()
        }
        Q::SameDegreesDifferentFunction => melodic_matches(s, &qn, Melodic::Degrees, &deg)
            .into_iter()
            .filter(|m| {
                let f: Vec<Func> = dedup(romans_in(c.e, m.start, m.end).iter().map(|r| function_at(c.e, m.start, *r)).collect());
                f != qfunc
            })
            .map(|m| m.start)
            .collect(),
        Q::MotifOverDifferentHarmonyRobust => melodic_matches(s, &qn, Melodic::Chromatic, &deg)
            .into_iter()
            .filter(|m| !possibly_same(c.e, (c.qstart, c.qend), (m.start, m.end), false))
            .map(|m| m.start)
            .collect(),
        Q::SameDegreesDifferentFunctionRobust => melodic_matches(s, &qn, Melodic::Degrees, &deg)
            .into_iter()
            .filter(|m| !possibly_same(c.e, (c.qstart, c.qend), (m.start, m.end), true))
            .map(|m| m.start)
            .collect(),
        Q::SameProgressionDifferentVoicing | Q::AccompanimentFunctionDifferentSurface => {
            let bar = s.bar_ticks_at(0);
            let len = c.qbars * bar;
            let end = s.end_tick();
            let mut out = vec![];
            let mut t = 0;
            while t + len <= end {
                let ok = if q == Q::SameProgressionDifferentVoicing {
                    romans_in(c.e, t, t + len) == qroman && accomp_literal(s, t, t + len) != qacc
                } else {
                    accomp_fn_in(c.e, t, t + len) == qaf && accomp_literal(s, t, t + len) != qacc
                };
                if ok {
                    out.push(t);
                }
                t += bar;
            }
            out
        }
    }
}

fn function_at(e: &Engine, t: Tick, r: Roman) -> Func {
    e.key_at(t).map(|(_, k)| function_of(k, r)).unwrap_or(Func::Other)
}

/// Independent evaluation: separate tools, joined by time-span overlap.
fn independent(q: Q, piece: &Piece, qstart: Tick, qend: Tick, qbars: i64, mel_cfg: ToolConfig, rom_cfg: ToolConfig, conflicts: &mut usize) -> Vec<Tick> {
    let midi = ind::export(&piece.score);
    let num = piece.score.meter[0].num;
    let query: Vec<(Tick, u8)> = midi.iter().filter(|n| n.3 == 0 && n.0 >= qstart && n.0 < qend).map(|n| (n.0, n.2)).collect();
    let romans_over = |rt: &Vec<(Tick, Tick, Roman, Func, Key)>, a: Tick, b: Tick| -> Vec<Roman> { dedup(rt.iter().filter(|x| x.0 < b && x.1 > a).map(|x| x.2).collect()) };
    let funcs_over = |rt: &Vec<(Tick, Tick, Roman, Func, Key)>, a: Tick, b: Tick| -> Vec<Func> { dedup(rt.iter().filter(|x| x.0 < b && x.1 > a).map(|x| x.3).collect()) };
    let acc_lit = |a: Tick, b: Tick| -> Vec<(Tick, Tick, i32, u16)> { translate_normal(&ind::notes_in_span(&midi, 1, a, b)) };
    let rh = |a: Tick, b: Tick| -> Vec<Tick> {
        let n = ind::notes_in_span(&midi, 0, a, b);
        let mut v: Vec<Tick> = n.windows(2).map(|w| w[1].0 - w[0].0).collect();
        v.push(n.last().map(|x| x.1).unwrap_or(0));
        v
    };
    let q = match q {
        Q::MotifOverDifferentHarmonyRobust => Q::MotifOverDifferentHarmony,
        Q::SameDegreesDifferentFunctionRobust => Q::SameDegreesDifferentFunction,
        q => q,
    };
    match q {
        Q::Motif => ind::melodic_tool(&midi, num, 0, &query, Melodic::Chromatic, mel_cfg).iter().map(|m| m.0).collect(),
        Q::MotifOverDifferentHarmony | Q::MotifOverDifferentHarmonyRobust => {
            let rt = ind::roman_tool(&midi, num, rom_cfg);
            let qr = romans_over(&rt, qstart, qend);
            ind::melodic_tool(&midi, num, 0, &query, Melodic::Chromatic, mel_cfg).into_iter().filter(|m| romans_over(&rt, m.0, m.1) != qr).map(|m| m.0).collect()
        }
        Q::RhythmicVariant => {
            let qrh = rh(qstart, qend);
            ind::melodic_tool(&midi, num, 0, &query, Melodic::Chromatic, mel_cfg)
                .into_iter()
                .filter(|m| rh(m.0, m.2.last().unwrap().0 + 1) != qrh)
                .map(|m| m.0)
                .collect()
        }
        Q::ContourKeptIntervalsChanged => {
            let qc: Vec<i32> = query.windows(2).map(|w| w[1].1 as i32 - w[0].1 as i32).collect();
            ind::melodic_tool(&midi, num, 0, &query, Melodic::Contour, mel_cfg)
                .into_iter()
                .filter(|m| m.2.windows(2).map(|w| w[1].1 as i32 - w[0].1 as i32).collect::<Vec<_>>() != qc)
                .map(|m| m.0)
                .collect()
        }
        Q::SameDegreesDifferentFunction | Q::SameDegreesDifferentFunctionRobust => {
            let rt = ind::roman_tool(&midi, num, rom_cfg);
            let qf = funcs_over(&rt, qstart, qend);
            let ms = ind::melodic_tool(&midi, num, 0, &query, Melodic::Degrees, mel_cfg);
            let mut out = vec![];
            for m in ms {
                let rk = rt.iter().find(|x| x.0 <= m.0 && m.0 < x.1).map(|x| x.4);
                if rk.is_some() && m.3.is_some() && rk != m.3 {
                    *conflicts += 1;
                }
                if funcs_over(&rt, m.0, m.1) != qf {
                    out.push(m.0);
                }
            }
            out
        }
        Q::SameProgressionDifferentVoicing | Q::AccompanimentFunctionDifferentSurface => {
            let bar = piece.score.bar_ticks_at(0);
            let len = qbars * bar;
            let end = piece.score.end_tick();
            let qacc = acc_lit(qstart, qend);
            let mut out = vec![];
            if q == Q::SameProgressionDifferentVoicing {
                let rt = ind::roman_tool(&midi, num, rom_cfg);
                let qr = romans_over(&rt, qstart, qend);
                let mut t = 0;
                while t + len <= end {
                    if romans_over(&rt, t, t + len) == qr && acc_lit(t, t + len) != qacc {
                        out.push(t);
                    }
                    t += bar;
                }
            } else {
                let at = ind::accompaniment_tool(&midi, num, &[1, 2]);
                let over = |a: Tick, b: Tick| -> Vec<(u16, u8)> { dedup(at.iter().filter(|x| x.0 < b && x.1 > a).map(|x| (x.2, x.3)).collect()) };
                let qa = over(qstart, qend);
                let mut t = 0;
                while t + len <= end {
                    if over(t, t + len) == qa && acc_lit(t, t + len) != qacc {
                        out.push(t);
                    }
                    t += bar;
                }
            }
            out
        }
    }
}

#[derive(Default, Clone)]
struct Tally {
    fp_kinds: [usize; 3],
    tp: usize,
    fp: usize,
    fp_seg_start: usize,
    gt: usize,
}

fn score_hits(piece: &Piece, hits: &[Tick], gt: &[bool], qbase: usize) -> Tally {
    let mut t = Tally::default();
    let mut found = vec![false; piece.segments.len()];
    for &h in hits {
        match piece.segments.iter().position(|s| h >= s.start && h < s.start + PPQ) {
            Some(j) if gt[j] && !found[j] => {
                found[j] = true;
                t.tp += 1;
            }
            Some(j) if gt[j] => {}
            Some(j) => {
                t.fp += 1;
                t.fp_seg_start += 1;
                t.fp_kinds[if piece.segments[j].base == qbase { 0 } else { 1 }] += 1;
                *FPT.lock().unwrap().entry(format!("{:?}", piece.segments[j].transform)).or_default() += 1;
            }
            None => {
                t.fp += 1;
                t.fp_kinds[2] += 1;
            }
        }
    }
    t.gt = gt.iter().filter(|&&g| g).count();
    t
}

fn main() {
    let out = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../results/queries");
    std::fs::create_dir_all(&out).unwrap();
    let bases = base_passages();
    let four: Vec<usize> = (0..bases.len()).filter(|&i| bases[i].num == 4).collect();
    let same = ToolConfig { key_window_bars: 2, modulation_penalty: 0.6 };
    let own = ToolConfig { key_window_bars: 4, modulation_penalty: 0.0 };
    let mut rows: BTreeMap<(Q, i64, &str), Tally> = BTreeMap::new();
    let mut nulls: BTreeMap<(Q, i64), (f64, usize)> = BTreeMap::new();
    let mut times: BTreeMap<&str, f64> = BTreeMap::new();
    let mut counts: BTreeMap<&str, ind::Counters> = BTreeMap::new();
    let mut conflicts = 0usize;
    let mut degree_matches_checked = 0usize;
    let mut piece_info = vec![];
    for &qi in &four {
        let mut rng = Rng(0x9E37_79B9_7F4A_7C15 ^ (qi as u64 + 1));
        let mut list: Vec<(Passage, usize, Transform)> = TRANSFORMS.iter().map(|&t| (apply(&bases[qi], t, qi), qi, t)).collect();
        for &o in four.iter().filter(|&&o| o != qi) {
            let mut ts = TRANSFORMS.to_vec();
            rng.shuffle(&mut ts);
            for &t in ts.iter().take(5) {
                list.push((apply(&bases[o], t, o), o, t));
            }
        }
        rng.shuffle(&mut list);
        let piece = assemble(&list);
        let t0 = Instant::now();
        let e = unified_engine(piece.score.clone());
        *times.entry("unified analysis (once per piece)").or_default() += t0.elapsed().as_secs_f64();
        let mut ea = sme_proto::engine::Engine::new(piece.score.clone(), sme_proto::engine::Options { passage_key: false, key_window_bars: 2, modulation_penalty: 0.6, use_spelling: false });
        ea.assertions = piece.segments.iter().map(|s| sme_proto::engine::Assertion::Key { start: s.start, end: s.end, key: s.key }).collect();
        ea.analyze();
        let qseg = piece.segments.iter().find(|s| s.base == qi && s.transform == Transform::Identity).unwrap().clone();
        piece_info.push(format!("{}: {} segments, {} notes, {} bars", bases[qi].name, piece.segments.len(), piece.score.notes.len(), piece.score.end_tick() / piece.score.bar_ticks_at(0)));
        for qbars in [1i64, 2] {
            let qend = qseg.start + qbars * piece.score.bar_ticks_at(0);
            let qpass = cut(&bases[qi], qbars);
            let ctx = Ctx { piece: &piece, e: &e, qstart: qseg.start, qend, qbars };
            for q in QS {
                let m = qpass.melody.iter().filter(|n| !n.rest).count();
                let gt: Vec<bool> = list
                    .iter()
                    .map(|(p, _, _)| if harmonic_anchor(q) { truth(q, &qpass, &cut(p, qbars)) } else { truth(q, &cut_notes(&qpass, m), &cut_notes(p, m)) })
                    .collect();
                // list order == segment order
                let t1 = Instant::now();
                let hu = unified(q, &ctx);
                *times.entry("unified queries").or_default() += t1.elapsed().as_secs_f64();
                let tu = { FPT.lock().unwrap().clear(); let r = score_hits(&piece, &hu, &gt, qi); let snap = FPT.lock().unwrap().clone(); let e = FP_BY.lock().unwrap(); drop(e); let mut fb = FP_BY.lock().unwrap(); for (k, v) in snap { *fb.entry((format!("{:?}", q), qbars, k)).or_default() += v; } r };
                for (name, mcfg) in [("independent (same parameters)", same), ("independent (own defaults)", own)] {
                    ind::reset_counters();
                    let t2 = Instant::now();
                    let mut cf = 0;
                    let hi = independent(q, &piece, qseg.start, qend, qbars, mcfg, same, &mut cf);
                    *times.entry(name).or_default() += t2.elapsed().as_secs_f64();
                    let c = ind::counters();
                    let e2 = counts.entry(name).or_default();
                    e2.parses += c.parses;
                    e2.key_runs += c.key_runs;
                    e2.harmony_runs += c.harmony_runs;
                    if q == Q::SameDegreesDifferentFunction && name.contains("own") {
                        conflicts += cf;
                        degree_matches_checked += hi.len();
                    }
                    let ti = { let r = score_hits(&piece, &hi, &gt, qi); FPT.lock().unwrap().clear(); r };
                    let r = rows.entry((q, qbars, name)).or_default();
                    r.tp += ti.tp;
                    r.fp += ti.fp;
                    r.fp_seg_start += ti.fp_seg_start;
                    r.gt += ti.gt;
                }
                let ctxa = Ctx { piece: &piece, e: &ea, qstart: qseg.start, qend, qbars };
                let ha = unified(q, &ctxa);
                let ta = { let r = score_hits(&piece, &ha, &gt, qi); FPT.lock().unwrap().clear(); r };
                let r = rows.entry((q, qbars, "unified + musician-asserted keys")).or_default();
                r.tp += ta.tp;
                r.fp += ta.fp;
                r.fp_seg_start += ta.fp_seg_start;
                r.gt += ta.gt;
                let r = rows.entry((q, qbars, "unified")).or_default();
                for k in 0..3 { r.fp_kinds[k] += tu.fp_kinds[k]; }
                r.tp += tu.tp;
                r.fp += tu.fp;
                r.fp_seg_start += tu.fp_seg_start;
                r.gt += tu.gt;
                // null model: how many matches does this composed query produce by chance?
                let mut total = 0usize;
                let k = 6;
                for seed in 0..k {
                    let ns = if harmonic_anchor(q) { shuffle_harmony(&piece.score, 17 + seed) } else { shuffle_melody(&piece.score, 17 + seed) };
                    // the selection itself stays as the musician made it
                    let mut ns = ns;
                    for n in piece.score.notes.values().filter(|n| n.onset >= qseg.start && n.onset < qend) {
                        ns.notes.insert(n.id, n.clone());
                    }
                    let ne = unified_engine(ns);
                    let nctx = Ctx { piece: &piece, e: &ne, qstart: qseg.start, qend, qbars };
                    let h = unified(q, &nctx);
                    total += h.iter().filter(|&&x| !(x >= qseg.start && x < qend)).count();
                }
                let nl = nulls.entry((q, qbars)).or_default();
                nl.0 += total as f64 / k as f64;
                nl.1 += 1;
            }
        }
    }
    let mut md = String::new();
    writeln!(md, "# E2/E3 · Composed semantic queries and architecture comparison\n").unwrap();
    writeln!(md, "Generated by `cargo run --release --bin exp_queries`. One long piece per 4/4 base passage: the passage, its 14 transformations and 25 transformed fillers from the other passages, in shuffled order. The query is the first 1 or 2 bars of the untransformed passage inside the piece. A hit is correct when it starts on the first beat of a segment whose construction spec satisfies the query.\n").unwrap();
    for p in &piece_info {
        writeln!(md, "- {p}").unwrap();
    }
    writeln!(md, "\n## Precision and recall by query, selection length and architecture\n").unwrap();
    writeln!(md, "| query | bars | architecture | true occurrences | found | false hits (at a segment start) | precision % | recall % | chance hits per piece (null) |").unwrap();
    writeln!(md, "|---|---|---|---|---|---|---|---|---|").unwrap();
    let mut js = vec![];
    for ((q, b, a), t) in &rows {
        let nl = nulls.get(&(*q, *b)).map(|x| x.0 / x.1 as f64).unwrap_or(0.0);
        let prec = if t.tp + t.fp == 0 { "–".to_string() } else { format!("{:.0}", 100.0 * t.tp as f64 / (t.tp + t.fp) as f64) };
        let rec = if t.gt == 0 { "–".to_string() } else { format!("{:.0}", 100.0 * t.tp as f64 / t.gt as f64) };
        writeln!(md, "| {:?} | {} | {} | {} | {} | {} ({}) | {} | {} | {} |", q, b, a, t.gt, t.tp, t.fp, t.fp_seg_start, prec, rec, if *a == "unified" { format!("{nl:.2}") } else { "".into() }).unwrap();
        js.push(serde_json::json!({"query": format!("{q:?}"), "bars": b, "arch": a, "gt": t.gt, "tp": t.tp, "fp": t.fp, "fp_at_segment_start": t.fp_seg_start, "null_hits_per_piece": nl}));
    }
    writeln!(md, "\n## Where the unified engine's false hits come from\n").unwrap();
    writeln!(md, "Columns: false hits at the start of a variant of the *same* passage (the right material, wrongly accepted by a filter), at the start of an unrelated passage, and elsewhere (mid-passage chance matches).\n").unwrap();
    writeln!(md, "| query | bars | same passage | unrelated passage | mid-passage |").unwrap();
    writeln!(md, "|---|---|---|---|---|").unwrap();
    for ((q, b, a), t) in &rows {
        if *a == "unified" {
            writeln!(md, "| {:?} | {} | {} | {} | {} |", q, b, t.fp_kinds[0], t.fp_kinds[1], t.fp_kinds[2]).unwrap();
        }
    }
    writeln!(md, "\nFalse hits at segment starts by the transformation of the segment hit:\n").unwrap();
    for ((q, b, tr), n) in FP_BY.lock().unwrap().iter() {
        writeln!(md, "- {q} ({b} bar): {tr} × {n}").unwrap();
    }
    writeln!(md, "\n## Cost\n").unwrap();
    writeln!(md, "| path | seconds (all pieces, release build) |").unwrap();
    writeln!(md, "|---|---|").unwrap();
    for (k, v) in &times {
        writeln!(md, "| {k} | {v:.3} |").unwrap();
    }
    writeln!(md, "\n| architecture | MIDI parses | key analyses | harmony analyses |").unwrap();
    writeln!(md, "|---|---|---|---|").unwrap();
    writeln!(md, "| unified | {} | {} | {} |", four.len(), four.len(), four.len() * 3).unwrap();
    for (k, c) in &counts {
        writeln!(md, "| {k} | {} | {} | {} |", c.parses, c.key_runs, c.harmony_runs).unwrap();
    }
    writeln!(md, "\n## Interpretation consistency\n").unwrap();
    writeln!(md, "In the independent configuration with each tool's own defaults, {conflicts} of the melodic-degree candidates examined ({degree_matches_checked} composed hits kept) were judged under a different key by the degree tool than by the harmony tool. In the unified engine both predicates read the same key claim, so this count is zero by construction.").unwrap();
    std::fs::write(out.join("queries.md"), md).unwrap();
    std::fs::write(out.join("queries.json"), serde_json::to_string_pretty(&serde_json::json!({"rows": js, "conflicts": conflicts, "times": times})).unwrap()).unwrap();
    println!("wrote {}", out.display());
}
