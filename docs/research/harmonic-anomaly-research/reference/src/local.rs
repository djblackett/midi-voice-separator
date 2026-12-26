//! What surrounds a note: semitone clashes, pitch-class use within four bars, overtone relations.
use crate::Note;
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Local {
    /// share of the note spent a semitone (mod octave) from another sounding note, and the same after moving it -1 / +1
    pub clash: [f64; 3],
    /// minus log share of this pitch class in the surrounding 16 quarters each side
    pub rarity: f64,
    /// interval above a sounding, not-shorter, earlier-or-equal note when it matches a low partial (12, 19, 24, 28, 31)
    pub partial_of: Option<(usize, u8)>,
    /// how long the neighbours a semitone below and above are used nearby, in quarters
    pub neighbours: [f64; 2],
    pub own: f64,
}
pub fn surroundings(notes: &[Note]) -> Vec<Local> {
    let longest = notes.iter().map(|n| n.dur).fold(0.0, f64::max).min(16.0);
    let mut out = Vec::with_capacity(notes.len());
    let mut lo = 0;
    for (i, n) in notes.iter().enumerate() {
        let (a, b) = (n.onset, n.end());
        while notes[lo].onset < a - 16.0 - longest { lo += 1 }
        let mut l = Local::default();
        let mut mass = [0.0; 12];
        for (j, m) in notes.iter().enumerate().skip(lo) {
            if m.onset > b + 16.0 { break }
            if j == i { continue }
            let near = m.end().min(b + 16.0) - m.onset.max(a - 16.0);
            if near > 0.0 { mass[m.pc()] += near.min(2.0) }
            let ov = b.min(m.end()) - a.max(m.onset);
            if ov > 0.0 {
                let iv = n.pitch as i32 - m.pitch as i32;
                for (k, s) in [0, -1, 1].iter().enumerate() { if matches!((iv + s).rem_euclid(12), 1 | 11) { l.clash[k] += ov / (b - a) } }
                if matches!(iv, 12 | 19 | 24 | 28 | 31) && m.onset <= a + 0.12 && m.end() - m.onset >= 0.8 * (b - a) && l.partial_of.is_none() {
                    l.partial_of = Some((j, iv as u8));
                }
            }
        }
        let pc = n.pc();
        l.rarity = -((mass[pc] + 0.5) / (mass.iter().sum::<f64>() + 6.0)).ln();
        l.neighbours = [mass[(pc + 11) % 12], mass[(pc + 1) % 12]];
        l.own = mass[pc];
        out.push(l);
    }
    out
}

/// Interval into and out of each note along the nearest line: (from the previous note, to the next note). No voices needed.
pub fn steps(notes: &[Note]) -> Vec<(Option<i32>, Option<i32>)> {
    let p = |i: usize| notes[i].pitch as i32;
    (0..notes.len()).map(|i| {
        let (a, end) = (notes[i].onset, notes[i].onset + notes[i].dur);
        let mut prev = (1e9, None);
        for j in (0..i).rev() {
            let m = notes[j];
            if m.onset < a - 4.0 { break }
            let e = m.onset + m.dur;
            if m.onset < a - 1e-3 && e >= a - 1.0 && e <= a + 0.13 {
                let c = (p(j) - p(i)).abs() as f64 + 0.5 * (a - m.onset);
                if c < prev.0 { prev = (c, Some(p(i) - p(j))) }
            }
        }
        let mut next = (1e9, None);
        for (j, m) in notes.iter().enumerate().skip(i + 1) {
            if m.onset > end + 1.0 { break }
            if m.onset > a + 1e-3 && m.onset >= end - 0.13 {
                let c = (p(j) - p(i)).abs() as f64 + 0.5 * (m.onset - end);
                if c < next.0 { next = (c, Some(p(j) - p(i))) }
            }
        }
        (prev.1, next.1)
    }).collect()
}
pub fn mean_of_neighbours(v: &[f64], w: usize) -> Vec<f64> {
    let mut c = vec![0.0];
    for x in v { c.push(c.last().unwrap() + x) }
    (0..v.len()).map(|i| { let (a, b) = (i.saturating_sub(w), (i + w + 1).min(v.len())); if b - a < 2 { 0.0 } else { (c[b] - c[a] - v[i]) / (b - a - 1) as f64 } }).collect()
}
