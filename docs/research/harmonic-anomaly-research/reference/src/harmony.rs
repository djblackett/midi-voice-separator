//! Key layer (Viterbi over 24 keys, or declared regions) and chord layer (forward/backward over 108 chords)
//! with an exact leave-one-note-out reading: the harmony that *judges* a note is computed without that note.
use crate::{collection::*, Note};
pub const FRAME: f64 = 0.5;
pub const QUALITIES: [(&str, &[u8]); 9] = [
    ("", &[0, 4, 7]), ("m", &[0, 3, 7]), ("dim", &[0, 3, 6]), ("aug", &[0, 4, 8]), ("7", &[0, 4, 7, 10]),
    ("m7", &[0, 3, 7, 10]), ("maj7", &[0, 4, 7, 11]), ("m7b5", &[0, 3, 6, 10]), ("dim7", &[0, 3, 6, 9]),
];
pub const NQ: usize = 9;
pub const NC: usize = 108;
const COMPLEXITY: [f64; 9] = [1.0, 1.0, 0.35, 0.1, 0.45, 0.35, 0.25, 0.25, 0.2];
const P_CHORD: f64 = 0.80;
const P_IN: f64 = 0.165;
const P_OUT: f64 = 0.035;
const STAY: f64 = 0.75;
const KAPPA: f64 = 1.5;
const CAP: f64 = 1.5;
const BASS_W: f64 = 0.4;
const KEY_CHANGE: f64 = 14.0;

fn chord_mask(c: usize) -> u16 {
    let r = (c / NQ) as u8;
    QUALITIES[c % NQ].1.iter().fold(0, |m, x| m | 1 << ((r + x) % 12))
}
struct Table { emit: Vec<[f64; 12]>, prior: Vec<f64> }
fn table(k: &Collection) -> Table {
    let mut emit = vec![[0.0; 12]; NC];
    let mut prior = vec![0.0; NC];
    for c in 0..NC {
        let ct = chord_mask(c);
        let inn = k.mask & !ct;
        let out = !k.mask & !ct & 0xFFF;
        let (mut b, mut o) = (P_IN, P_OUT);
        if inn == 0 { o += b; b = 0.0; }
        if out == 0 { b += o; o = 0.0; }
        for p in 0..12 {
            let bit = 1u16 << p;
            let v = if ct & bit != 0 { P_CHORD / ct.count_ones() as f64 }
                else if inn & bit != 0 { b / inn.count_ones() as f64 }
                else { o / out.count_ones() as f64 };
            emit[c][p] = v.ln();
        }
        let root = (c / NQ) as u8;
        let anchor = k.family != Family::Other && k.tonic.is_some_and(|t| matches!((root + 12 - t) % 12, 0 | 7));
        prior[c] = if ct & !k.mask == 0 { 1.0 } else { 0.06 } * COMPLEXITY[c % NQ] * if anchor { 3.0 } else { 1.0 };
    }
    let s: f64 = prior.iter().sum();
    prior.iter_mut().for_each(|p| *p /= s);
    Table { emit, prior }
}
fn bass_log(c: usize, pc: usize) -> f64 {
    let r = (c / NQ) as u8;
    match QUALITIES[c % NQ].1.iter().position(|x| (r + x) as usize % 12 == pc) {
        Some(0) => 0.62f64.ln(), Some(1) => 0.17f64.ln(), Some(2) => 0.10f64.ln(), Some(_) => 0.06f64.ln(), None => 0.02f64.ln(),
    }
}
/// Degree profile of the automatic key layer. Hand-set: tonic .20, dominant .19, other members .115, raised 6/7 in minor .05.
fn profile(minor: bool) -> [f64; 12] {
    let mut d = [0.012; 12];
    let s: &[u8] = if minor { &[0, 2, 3, 5, 7, 8, 10] } else { NAMED[0].1 };
    s.iter().for_each(|&x| d[x as usize] = 0.115);
    if minor { d[9] = 0.05; d[11] = 0.05; }
    d[0] = 0.2;
    d[7] = 0.19;
    let t: f64 = d.iter().sum();
    d.map(|v| (v / t).ln())
}
pub struct Reading {
    /// log P(pitch class | everything else), one row per note
    pub predict: Vec<[f64; 12]>,
    /// most supported chord while the note sounds, judged without the note
    pub chord: Vec<usize>,
    /// share of support for that chord and the best rival with another root
    pub support: Vec<f64>,
    pub rival: Vec<(usize, f64)>,
    pub collection: Vec<Collection>,
    pub origin: f64,
    pub frame_key: Vec<usize>,
    pub keys: Vec<Collection>,
}
fn frames(n: &Note, s0: f64, nf: usize) -> (usize, usize) {
    let a = (n.onset - s0).max(0.0);
    let b = n.onset - s0 + n.dur.max(0.05);
    ((a / FRAME) as usize, (((b - 1e-6).max(0.0) / FRAME) as usize).min(nf - 1))
}
fn overlap(n: &Note, s0: f64, f: usize) -> f64 {
    let a = n.onset - s0;
    let b = a + n.dur.max(0.05);
    (b.min((f + 1) as f64 * FRAME) - a.max(f as f64 * FRAME)) / FRAME
}
fn argmax(v: &[f64]) -> usize {
    let mut j = 0;
    for i in 1..v.len() { if v[i] > v[j] { j = i } }
    j
}
fn viterbi(w: &[[f64; 12]]) -> Vec<usize> {
    let pr = [profile(false), profile(true)];
    let em = |t: usize| -> [f64; 24] {
        std::array::from_fn(|k| (0..12).map(|p| w[t][p].min(1.5) * pr[k / 12][(p + 12 - k % 12) % 12]).sum())
    };
    let mut s = em(0);
    let mut back = vec![[0u8; 24]; w.len()];
    for t in 1..w.len() {
        let j = argmax(&s);
        let m = s[j] - KEY_CHANGE;
        let e = em(t);
        for k in 0..24 {
            if s[k] >= m { back[t][k] = k as u8 } else { back[t][k] = j as u8; s[k] = m }
            s[k] += e[k];
        }
    }
    let mut p = vec![0; w.len()];
    let last = w.len() - 1;
    p[last] = argmax(&s);
    for t in (1..=last).rev() { p[t - 1] = back[t][p[t]] as usize }
    p
}
fn normalised(le: &[f64]) -> Vec<f64> {
    let m = le.iter().cloned().fold(f64::MIN, f64::max);
    le.iter().map(|x| (x - m).exp()).collect()
}
/// `notes` must be sorted by onset, then pitch. `declared` empty = automatic.
pub fn read(notes: &[Note], declared: &[Region]) -> Reading {
    let origin = (notes[0].onset / 4.0).floor() * 4.0;
    let end = notes.iter().map(|n| n.end() - origin).fold(0.0, f64::max);
    let nf = (end / FRAME).ceil() as usize + 1;
    let mut w = vec![[0.0; 12]; nf];
    let mut low: Vec<(f64, usize, f64)> = vec![(999.0, usize::MAX, 999.0); nf];
    for (i, n) in notes.iter().enumerate() {
        let (a, b) = frames(n, origin, nf);
        for f in a..=b {
            let ov = overlap(n, origin, f);
            w[f][n.pc()] += ov;
            if ov < 0.3 { continue }
            let p = n.pitch as f64;
            if p < low[f].0 { low[f] = (p, i, low[f].0) } else if p < low[f].2 { low[f].2 = p }
        }
    }
    let (keys, fk): (Vec<Collection>, Vec<usize>) = if declared.is_empty() {
        ((0..24).map(|k| if k < 12 { Collection::major(k as u8) } else { Collection::minor(k as u8 - 12) }).collect(), viterbi(&w))
    } else {
        let k = declared.iter().map(|r| r.collection).collect();
        let f = (0..nf).map(|f| declared.iter().rposition(|r| r.start - origin <= f as f64 * FRAME + 1e-6).unwrap_or(0)).collect();
        (k, f)
    };
    let mut tables: Vec<Option<Table>> = (0..keys.len()).map(|_| None).collect();
    for &k in &fk { if tables[k].is_none() { tables[k] = Some(table(&keys[k])) } }
    let tab = |f: usize| tables[fk[f]].as_ref().unwrap();
    let bass: Vec<[f64; 12]> = (0..NC).map(|c| std::array::from_fn(|p| bass_log(c, p))).collect();
    let le: Vec<Vec<f64>> = (0..nf).map(|f| {
        let t = tab(f);
        (0..NC).map(|c| {
            let mut s: f64 = (0..12).map(|p| w[f][p].min(CAP) * KAPPA * t.emit[c][p]).sum();
            if low[f].0 < 900.0 { s += BASS_W * bass[c][low[f].0 as usize % 12] }
            s
        }).collect()
    }).collect();
    let step = |prev: Option<&[f64]>, f: usize, e: &[f64]| -> Vec<f64> {
        let pr = &tab(f).prior;
        let mut v: Vec<f64> = (0..NC).map(|c| prev.map_or(pr[c], |a| STAY * a[c] + (1.0 - STAY) * pr[c]) * e[c]).collect();
        let s: f64 = v.iter().sum();
        v.iter_mut().for_each(|x| *x /= s);
        v
    };
    let backstep = |f: usize, e: &[f64], b: &[f64]| -> Vec<f64> {
        let pr = &tab(f).prior;
        let z: f64 = (0..NC).map(|c| pr[c] * e[c] * b[c]).sum::<f64>() * (1.0 - STAY);
        let mut v: Vec<f64> = (0..NC).map(|c| STAY * e[c] * b[c] + z).collect();
        let m = v.iter().cloned().fold(0.0, f64::max);
        v.iter_mut().for_each(|x| *x /= m);
        v
    };
    let es: Vec<Vec<f64>> = le.iter().map(|l| normalised(l)).collect();
    let mut fwd: Vec<Vec<f64>> = Vec::with_capacity(nf);
    for f in 0..nf { let v = step(f.checked_sub(1).map(|p| fwd[p].as_slice()), f, &es[f]); fwd.push(v) }
    let mut bwd = vec![vec![1.0; NC]; nf];
    for f in (0..nf - 1).rev() { bwd[f] = backstep(f + 1, &es[f + 1], &bwd[f + 1]) }
    let mut r = Reading { predict: vec![], chord: vec![], support: vec![], rival: vec![], collection: vec![], origin, frame_key: fk.clone(), keys: keys.clone() };
    for (i, n) in notes.iter().enumerate() {
        let (f0, f1) = frames(n, origin, nf);
        let (f0, f1) = (f0.min(nf - 1), f1.max(f0).min(f0 + 7).min(nf - 1));
        let pc = n.pc();
        let mut e = Vec::new();
        let mut a: Vec<Vec<f64>> = Vec::new();
        for f in f0..=f1 {
            let ov = overlap(n, origin, f);
            let d = w[f][pc].min(CAP) - (w[f][pc] - ov).max(0.0).min(CAP);
            let t = tab(f);
            let l: Vec<f64> = (0..NC).map(|c| {
                let mut x = le[f][c] - d * KAPPA * t.emit[c][pc];
                if low[f].1 == i {
                    x -= BASS_W * bass[c][pc];
                    if low[f].2 < 900.0 { x += BASS_W * bass[c][low[f].2 as usize % 12] }
                }
                x
            }).collect();
            e.push(normalised(&l));
            let prev = if f == 0 { None } else if f == f0 { Some(fwd[f - 1].as_slice()) } else { a.last().map(|v| v.as_slice()) };
            let v = step(prev, f, e.last().unwrap());
            a.push(v);
        }
        let mut b = bwd[f1].clone();
        let (mut out, mut post, mut tot) = ([0.0; 12], vec![0.0; NC], 0.0);
        for k in (0..a.len()).rev() {
            let f = f0 + k;
            let mut g: Vec<f64> = (0..NC).map(|c| a[k][c] * b[c]).collect();
            let s: f64 = g.iter().sum();
            g.iter_mut().for_each(|x| *x /= s);
            let ov = overlap(n, origin, f);
            let t = tab(f);
            for c in 0..NC {
                post[c] += ov * g[c];
                if g[c] > 1e-12 { for p in 0..12 { out[p] += ov * g[c] * t.emit[c][p].exp() } }
            }
            tot += ov;
            if k > 0 { b = backstep(f, &e[k], &b) }
        }
        r.predict.push(out.map(|x| (x / tot).max(1e-6).ln()));
        let best = argmax(&post);
        let rv = (0..NC).filter(|c| c / NQ != best / NQ).max_by(|x, y| post[*x].total_cmp(&post[*y])).unwrap();
        r.support.push(post[best] / tot);
        r.rival.push((rv, post[rv] / tot));
        r.chord.push(best);
        r.collection.push(keys[fk[f0]]);
    }
    r
}
