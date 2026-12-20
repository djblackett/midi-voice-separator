//! Analytical algorithms as pure functions over canonical notes. They know
//! nothing about claim stores or architectures; `engine.rs` (unified) and
//! `independent.rs` (separate tools) wrap the same functions differently so that
//! the architectural comparison is not confounded by algorithm differences.
use crate::model::*;
use crate::theory::*;
use serde::Serialize;

// ------------------------------------------------------------------ keys

/// Krumhansl & Kessler (1982) probe-tone profiles.
const KK_MAJOR: [f64; 12] = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KK_MINOR: [f64; 12] = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct KeyScore {
    pub key: Key,
    pub r: f64,
}

pub fn pc_histogram(notes: &[&Note], lo: Tick, hi: Tick) -> [f64; 12] {
    let mut h = [0.0; 12];
    for n in notes {
        let s = n.onset.max(lo);
        let e = n.end().min(hi);
        if e > s {
            h[(n.pitch % 12) as usize] += (e - s) as f64;
        }
    }
    h
}

fn corr(a: &[f64; 12], b: &[f64; 12]) -> f64 {
    let ma = a.iter().sum::<f64>() / 12.0;
    let mb = b.iter().sum::<f64>() / 12.0;
    let (mut num, mut da, mut db) = (0.0, 0.0, 0.0);
    for i in 0..12 {
        num += (a[i] - ma) * (b[i] - mb);
        da += (a[i] - ma).powi(2);
        db += (b[i] - mb).powi(2);
    }
    if da == 0.0 || db == 0.0 {
        0.0
    } else {
        num / (da * db).sqrt()
    }
}

/// All 24 keys ranked by profile correlation. Ties keep a deterministic order.
pub fn rank_keys(h: &[f64; 12]) -> Vec<KeyScore> {
    let mut v: Vec<KeyScore> = Key::all()
        .into_iter()
        .map(|k| {
            let prof = if k.mode == Mode::Major { KK_MAJOR } else { KK_MINOR };
            let mut rot = [0.0; 12];
            for i in 0..12 {
                rot[(i + k.tonic_pc() as usize) % 12] = prof[i];
            }
            KeyScore { key: k, r: corr(h, &rot) }
        })
        .collect();
    v.sort_by(|a, b| b.r.partial_cmp(&a.r).unwrap().then(a.key.cmp(&b.key)));
    v
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct KeyRegion {
    pub start: Tick,
    pub end: Tick,
    pub key: Key,
    /// Ranked alternatives with their correlation; first is the selection.
    pub alternatives: Vec<KeyScore>,
    pub ambiguous: bool,
}

/// Windowed key analysis smoothed by Viterbi with a modulation penalty. Windows
/// are `window` bars long; an edit anywhere can in principle change every region,
/// which is what the incremental experiment measures.
pub fn key_regions(score: &Score, notes: &[&Note], window_bars: i64, penalty: f64) -> Vec<KeyRegion> {
    let end = notes.iter().map(|n| n.end()).max().unwrap_or(0);
    if end == 0 {
        return vec![];
    }
    let bar = score.bar_ticks_at(0);
    let w = bar * window_bars;
    let nwin = ((end + w - 1) / w) as usize;
    let keys = Key::all();
    let mut scores: Vec<Vec<f64>> = vec![];
    let mut ranked: Vec<Vec<KeyScore>> = vec![];
    for i in 0..nwin {
        // context: the window plus half a window either side
        let lo = (i as Tick * w - w / 2).max(0);
        let hi = (i as Tick + 1) * w + w / 2;
        let h = pc_histogram(notes, lo, hi);
        let r = rank_keys(&h);
        let mut row = vec![0.0; keys.len()];
        for ks in &r {
            let idx = keys.iter().position(|k| *k == ks.key).unwrap();
            row[idx] = ks.r;
        }
        scores.push(row);
        ranked.push(r);
    }
    // Viterbi
    let k = keys.len();
    let mut dp = scores[0].clone();
    let mut back = vec![vec![0usize; k]; nwin];
    for i in 1..nwin {
        let best_prev = (0..k).max_by(|&a, &b| dp[a].partial_cmp(&dp[b]).unwrap()).unwrap();
        let mut nd = vec![0.0; k];
        for j in 0..k {
            let stay = dp[j];
            let mv = dp[best_prev] - penalty;
            if stay >= mv {
                nd[j] = stay + scores[i][j];
                back[i][j] = j;
            } else {
                nd[j] = mv + scores[i][j];
                back[i][j] = best_prev;
            }
        }
        dp = nd;
    }
    let mut path = vec![0usize; nwin];
    path[nwin - 1] = (0..k).max_by(|&a, &b| dp[a].partial_cmp(&dp[b]).unwrap()).unwrap();
    for i in (1..nwin).rev() {
        path[i - 1] = back[i][path[i]];
    }
    let mut out: Vec<KeyRegion> = vec![];
    for i in 0..nwin {
        let key = keys[path[i]];
        let s = i as Tick * w;
        let e = ((i + 1) as Tick * w).min(end);
        let alts = ranked[i].iter().take(4).cloned().collect::<Vec<_>>();
        let sel_r = scores[i][path[i]];
        let ambiguous = alts.iter().any(|a| a.key != key && sel_r - a.r < 0.05);
        match out.last_mut() {
            Some(r) if r.key == key => {
                r.end = e;
                r.ambiguous |= ambiguous;
            }
            _ => out.push(KeyRegion { start: s, end: e, key, alternatives: alts, ambiguous }),
        }
    }
    out
}

/// Whole-passage key with ranked alternatives.
pub const KEY_OPENING_WEIGHT: f64 = 1.0;

pub fn passage_key(notes: &[&Note]) -> Vec<KeyScore> {
    let end = notes.iter().map(|n| n.end()).max().unwrap_or(0);
    let mut h = pc_histogram(notes, 0, end);
    // Opening-bass emphasis: phrases usually begin on the tonic; endings are
    // not emphasised because half cadences end on the dominant.
    if let Some(first) = notes.iter().map(|n| n.onset).min() {
        if let Some(low) = notes.iter().filter(|n| n.onset == first).min_by_key(|n| n.pitch) {
            h[(low.pitch % 12) as usize] += low.dur as f64 * KEY_OPENING_WEIGHT;
        }
    }
    rank_keys(&h)
}

// ------------------------------------------------------------------ harmony

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct ChordSeg {
    pub start: Tick,
    pub end: Tick,
    pub label: ChordLabel,
    pub score: f64,
    pub alternatives: Vec<(ChordLabel, f64)>,
    pub bass_pc: u8,
    pub notes: Vec<NoteId>,
}

fn template_score(weights: &[f64; 12], bass: Option<u8>, label: ChordLabel, key: Option<Key>) -> f64 {
    let mask = label.mask();
    let mut s = 0.0;
    let total: f64 = weights.iter().sum();
    for pc in 0..12u8 {
        if mask_contains(mask, pc) {
            s += weights[pc as usize];
        } else {
            s -= weights[pc as usize];
        }
    }
    // missing root or third is penalised; missing fifth tolerated
    let iv = label.quality.intervals();
    for (i, x) in iv.iter().enumerate() {
        let pc = ((label.root as i32 + x) % 12) as u8;
        if weights[pc as usize] == 0.0 {
            s -= match i {
                0 => 0.35 * total,
                1 => 0.25 * total,
                2 => 0.05 * total,
                _ => 0.30 * total, // a seventh that is absent is not a seventh chord
            };
        }
    }
    // A seventh must be more than a passing tone: compare with the triad tones present.
    if iv.len() == 4 {
        let sev = ((label.root as i32 + iv[3]) % 12) as usize;
        let triad: Vec<f64> = iv[..3].iter().map(|x| weights[((label.root as i32 + x) % 12) as usize]).filter(|w| *w > 0.0).collect();
        let mean = if triad.is_empty() { 0.0 } else { triad.iter().sum::<f64>() / triad.len() as f64 };
        if weights[sev] < 0.5 * mean {
            s -= 0.30 * total;
        }
    }
    if let Some(b) = bass {
        if b == label.root {
            s += 0.10 * total;
        } else if !mask_contains(mask, b) {
            s -= 0.10 * total;
        }
    }
    if let Some(k) = key {
        if label.quality.intervals().iter().all(|x| k.in_scale(((label.root as i32 + x) % 12) as u8)) {
            s += 0.08 * total;
        }
    }
    // mild preference for triads and simpler qualities
    s -= match label.quality {
        Quality::Maj | Quality::Min => 0.0,
        Quality::Dom7 => 0.02 * total,
        Quality::Dim => 0.04 * total,
        _ => 0.06 * total,
    };
    s
}

fn seg_weights(score: &Score, notes: &[&Note], lo: Tick, hi: Tick) -> ([f64; 12], Option<u8>, Vec<NoteId>) {
    let mut w = [0.0; 12];
    let mut bass: Option<u8> = None;
    let mut ids = vec![];
    for n in notes {
        let s = n.onset.max(lo);
        let e = n.end().min(hi);
        if e <= s {
            continue;
        }
        ids.push(n.id);
        let attacked = n.onset >= lo;
        let metric = if attacked { 1.0 + 0.25 * score.weight(n.onset) as f64 } else { 1.0 };
        w[(n.pitch % 12) as usize] += (e - s) as f64 * metric;
        bass = Some(match bass {
            Some(b) if b <= n.pitch => b,
            _ => n.pitch,
        });
    }
    (w, bass.map(|b| b % 12), ids)
}

pub fn best_labels(w: &[f64; 12], bass: Option<u8>, key: Option<Key>) -> Vec<(ChordLabel, f64)> {
    let mut v = vec![];
    for root in 0..12u8 {
        for q in QUALITIES {
            let l = ChordLabel { root, quality: q };
            v.push((l, template_score(w, bass, l, key)));
        }
    }
    v.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap().then(a.0.cmp(&b.0)));
    v
}

/// Dynamic-programming chord segmentation on beat boundaries (segments of 1–4
/// beats within a bar), in the spirit of Pardo & Birmingham (2002).
pub fn harmony(score: &Score, notes: &[&Note], key: Option<Key>) -> Vec<ChordSeg> {
    let end = notes.iter().map(|n| n.end()).max().unwrap_or(0);
    let start = notes.iter().map(|n| n.onset).min().unwrap_or(0);
    harmony_span(score, notes, key, start, end)
}

pub fn harmony_span(score: &Score, notes: &[&Note], key: Option<Key>, start: Tick, end: Tick) -> Vec<ChordSeg> {
    harmony_span_min(score, notes, key, start, end, 1)
}

/// Broken-chord figure detection: most beats contain successive single attacks
/// rather than simultaneous chords. Returns the figure period in beats.
pub fn broken_figure_period(score: &Score, notes: &[&Note]) -> usize {
    let mut onsets: std::collections::BTreeMap<Tick, usize> = Default::default();
    for n in notes {
        *onsets.entry(n.onset).or_default() += 1;
    }
    if onsets.is_empty() {
        return 1;
    }
    let single = onsets.values().filter(|&&c| c == 1).count();
    let beat = score.beat_ticks_at(0);
    let per_beat = onsets.len() as f64 / ((score.end_tick().max(1) as f64) / beat as f64);
    let bar_beats = score.meter_at(0).num as usize;
    if single * 10 >= onsets.len() * 8 && per_beat >= 1.5 && bar_beats % 2 == 0 { 2 } else { 1 }
}

pub fn harmony_span_min(score: &Score, notes: &[&Note], key: Option<Key>, start: Tick, end: Tick, min_beats: usize) -> Vec<ChordSeg> {
    if end <= start {
        return vec![];
    }
    let beat = score.beat_ticks_at(start);
    let first = score.metric(start);
    let b0 = first.bar_start + first.beat * beat;
    let mut bounds = vec![];
    let mut t = b0;
    while t < end {
        bounds.push(t);
        t += beat;
    }
    bounds.push(end.max(t.min(end)));
    let nb = bounds.len() - 1;
    let lambda = 0.35;
    let mut best = vec![f64::NEG_INFINITY; nb + 1];
    let mut from = vec![0usize; nb + 1];
    best[0] = 0.0;
    for j in 1..=nb {
        for len in min_beats.min(j)..=4.min(j) {
            let i = j - len;
            if len < min_beats && i != 0 {
                continue;
            }
            // do not cross a barline
            if len > 1 && score.metric(bounds[i]).bar != score.metric(bounds[j] - 1).bar {
                continue;
            }
            let (w, bass, _) = seg_weights(score, notes, bounds[i], bounds[j]);
            let total: f64 = w.iter().sum();
            let s = if total == 0.0 { 0.0 } else { best_labels(&w, bass, key)[0].1 / beat as f64 - lambda };
            if best[i] + s > best[j] {
                best[j] = best[i] + s;
                from[j] = i;
            }
        }
    }
    let mut cuts = vec![nb];
    let mut j = nb;
    while j > 0 {
        j = from[j];
        cuts.push(j);
    }
    cuts.reverse();
    let mut segs: Vec<ChordSeg> = vec![];
    for w2 in cuts.windows(2) {
        let (lo, hi) = (bounds[w2[0]], bounds[w2[1]]);
        let (w, bass, ids) = seg_weights(score, notes, lo, hi);
        if w.iter().sum::<f64>() == 0.0 {
            continue;
        }
        let ranked = best_labels(&w, bass, key);
        let top = ranked[0];
        let alternatives: Vec<(ChordLabel, f64)> =
            ranked.iter().skip(1).take(3).filter(|x| top.1 - x.1 < 0.15 * w.iter().sum::<f64>()).cloned().collect();
        let seg = ChordSeg { start: lo, end: hi, label: top.0, score: top.1, alternatives, bass_pc: bass.unwrap_or(0), notes: ids };
        match segs.last_mut() {
            Some(prev) if prev.label == seg.label && prev.bass_pc == seg.bass_pc => {
                prev.end = hi;
                prev.notes.extend(seg.notes);
                prev.notes.sort();
                prev.notes.dedup();
            }
            _ => segs.push(seg),
        }
    }
    segs
}

// ------------------------------------------------------------------ degrees

/// Degree of a note under a key: written spelling if present and allowed,
/// otherwise the default reading of its pitch class.
pub fn degree(n: &Note, key: Key, use_spelling: bool) -> (u8, i8, bool) {
    match (use_spelling, n.spelling) {
        (true, Some(s)) => {
            let (d, a) = key.degree_of_spelling(s);
            (d, a, false)
        }
        _ => key.degree_of_pc(n.pitch % 12),
    }
}

/// Diatonic degree index including octave, so that steps can be computed.
pub fn degree_index(n: &Note, key: Key, use_spelling: bool) -> i32 {
    let (d, a, _) = degree(n, key, use_spelling);
    // pitch = tonic + 12*o + offset(d) + alter, so the octave is exact.
    let rel = n.pitch as i32 - key.tonic_pc() as i32;
    let o = (rel - key.offsets()[d as usize] - a as i32).div_euclid(12);
    o * 7 + d as i32
}

// ------------------------------------------------------------------ reduction

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Skeleton {
    pub structural: Vec<(NoteId, Tick)>,
    /// (ornament, structural note it elaborates)
    pub ornaments: Vec<(NoteId, NoteId)>,
}

/// One structural note per beat: the attacked chord tone with the strongest
/// metric position (then the longest), assigned to the beat onset. Attacked
/// notes that are not chosen are ornaments of the nearest structural note.
pub fn reduce(score: &Score, melody: &[&Note], harmony: &[ChordSeg]) -> Skeleton {
    let mut structural = vec![];
    let mut ornaments = vec![];
    if melody.is_empty() {
        return Skeleton { structural, ornaments };
    }
    let start = melody[0].onset;
    let end = melody.iter().map(|n| n.end()).max().unwrap();
    let beat = score.beat_ticks_at(start);
    let m0 = score.metric(start);
    let mut b = m0.bar_start + m0.beat * beat;
    let mut pending: Vec<NoteId> = vec![];
    while b < end {
        let mask = harmony.iter().find(|s| s.start <= b && b < s.end).map(|s| s.label.mask()).unwrap_or(0);
        let attacked: Vec<&&Note> = melody.iter().filter(|n| n.onset >= b && n.onset < b + beat).collect();
        let mut chord_tones: Vec<&&Note> = attacked.iter().filter(|n| mask_contains(mask, n.pitch % 12)).cloned().collect();
        chord_tones.sort_by_key(|n| (std::cmp::Reverse(score.weight(n.onset)), std::cmp::Reverse(n.dur), n.onset));
        let pick = chord_tones.first().cloned().or_else(|| attacked.iter().max_by_key(|n| n.dur).cloned());
        if let Some(p) = pick {
            structural.push((p.id, b));
            for x in pending.drain(..) {
                ornaments.push((x, p.id));
            }
            for a in &attacked {
                if a.id != p.id {
                    if a.onset < p.onset {
                        ornaments.push((a.id, p.id));
                    } else {
                        pending.push(a.id);
                    }
                }
            }
        }
        b += beat;
    }
    if let Some(&(last, _)) = structural.last() {
        for x in pending {
            ornaments.push((x, last));
        }
    }
    Skeleton { structural, ornaments }
}

// ------------------------------------------------------------------ geometric baseline

/// V3-style translation matching of point sets (onset, pitch): the best common
/// difference vector's one-to-one matched fraction of the larger set.
pub fn translation_match(a: &[(Tick, i32)], b: &[(Tick, i32)]) -> f64 {
    if a.is_empty() || b.is_empty() {
        return 0.0;
    }
    let mut votes: std::collections::HashMap<(Tick, i32), usize> = std::collections::HashMap::new();
    for x in a {
        for y in b {
            *votes.entry((y.0 - x.0, y.1 - x.1)).or_default() += 1;
        }
    }
    let best = votes.values().max().cloned().unwrap_or(0);
    best as f64 / a.len().max(b.len()) as f64
}

pub fn melody_notes<'a>(score: &'a Score, notes: &[&'a Note]) -> Vec<&'a Note> {
    match score.part_by_role(Role::Melody) {
        Some(p) => notes.iter().filter(|n| n.part == p).cloned().collect(),
        None => skyline(notes),
    }
}

/// Highest sounding note per onset: the classic fallback when no part says "melody".
pub fn skyline<'a>(notes: &[&'a Note]) -> Vec<&'a Note> {
    let mut out: Vec<&Note> = vec![];
    for n in notes {
        match out.last_mut() {
            Some(l) if l.onset == n.onset => {
                if n.pitch > l.pitch {
                    *l = n;
                }
            }
            _ => out.push(n),
        }
    }
    out
}
