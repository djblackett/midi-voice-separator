//! Repetition votes. For every time shift (whole quarters) and transposition: if the notes around a note recur,
//! does the note itself recur, or is a semitone neighbour there instead? Onset columns are 128-bit pitch masks.
use crate::Note;
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Votes {
    /// same pitch level (or octave): [agree, semitone below, semitone above]
    pub same: [u32; 3],
    /// other transpositions
    pub moved: [u32; 3],
}
pub struct Params { pub grid: f64, pub context: f64, pub min_context: usize, pub ratio: f64, pub max_shift: i32 }
impl Default for Params {
    /// grid: cells per quarter; use 12 for score-like timing, 4 for performed timing.
    fn default() -> Self { Self { grid: 12.0, context: 2.0, min_context: 5, ratio: 0.75, max_shift: 12 } }
}
fn shift(m: u128, d: i32) -> u128 { if d >= 0 { m << d } else { m >> -d } }
pub fn votes(notes: &[Note], p: &Params) -> Vec<Votes> {
    let base = notes[0].onset.floor();
    let cell: Vec<i64> = notes.iter().map(|n| ((n.onset - base) * p.grid).round_ties_even() as i64).collect();
    let last = *cell.iter().max().unwrap();
    let n_t = last + 2;
    let mut col = vec![0u128; n_t as usize];
    let mut at: Vec<Vec<usize>> = vec![vec![]; n_t as usize];
    for (i, n) in notes.iter().enumerate() { col[cell[i] as usize] |= 1 << n.pitch; at[cell[i] as usize].push(i) }
    let ticks: Vec<i64> = (0..n_t).filter(|&t| !at[t as usize].is_empty()).collect();
    let ctx = (p.context * p.grid) as i64;
    // notes per column (duplicates count) and the context range of each column, as indices into `ticks`
    let mut before = vec![0usize; ticks.len() + 1];
    for (k, &t) in ticks.iter().enumerate() { before[k + 1] = before[k] + at[t as usize].len() }
    let range: Vec<(usize, usize)> = ticks.iter().map(|&t| (ticks.partition_point(|&x| x < t - ctx), ticks.partition_point(|&x| x <= t + ctx))).collect();
    let dup: Vec<bool> = ticks.iter().map(|&t| col[t as usize].count_ones() as usize != at[t as usize].len()).collect();
    let mut out = vec![Votes::default(); notes.len()];
    let step = p.grid as i64;
    let mut hit = vec![0usize; ticks.len() + 1];
    let need = p.min_context as f64 * p.ratio;
    let mut dt = -(n_t / step) * step;
    while dt < n_t {
        if dt == 0 { dt += step; continue }
        for dp in -p.max_shift..=p.max_shift {
            let mut any = 0;
            for (k, &t) in ticks.iter().enumerate() {
                let u = t + dt;
                let h = if u < 0 || u >= n_t { 0 } else {
                    let other = shift(col[u as usize], -dp);
                    if dup[k] { at[t as usize].iter().filter(|&&i| in_range(notes[i].pitch, dp) && other >> notes[i].pitch & 1 == 1).count() }
                    else { (col[t as usize] & other).count_ones() as usize }
                };
                any += h;
                hit[k + 1] = hit[k] + h;
            }
            if (any as f64) < need { continue }
            for (k, &t) in ticks.iter().enumerate() {
                let u = t + dt;
                if u < 0 || u >= n_t { continue }
                let (a, b) = range[k];
                let around = before[b] - before[a] - 1;
                if around < p.min_context { continue }
                let h = hit[b] - hit[a];
                if (h as f64) < p.ratio * around as f64 { continue }
                for &i in &at[t as usize] {
                    let q = notes[i].pitch as i32 + dp;
                    let there = |x: i32| (0..128).contains(&x) && col[u as usize] >> x & 1 == 1;
                    let me = there(q);
                    if ((h - me as usize) as f64) < p.ratio * around as f64 { continue }
                    let v = if matches!(dp, 0 | 12 | -12) { &mut out[i].same } else { &mut out[i].moved };
                    if me { v[0] += 1 } else if there(q - 1) { v[1] += 1 } else if there(q + 1) { v[2] += 1 }
                }
            }
        }
        dt += step;
    }
    out
}
fn in_range(p: u8, d: i32) -> bool { (0..128).contains(&(p as i32 + d)) }
