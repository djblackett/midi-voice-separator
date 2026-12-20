//! Incremental analysis with explicit dependencies. Harmony is bar-local by
//! construction (segments never cross a barline), key window scores are local to
//! their context, but the key path is chosen by a global Viterbi pass, and
//! numerals and degrees depend on the key. This module recomputes only what an
//! edit can reach and is checked against full recomputation after every edit.
use crate::analysis::{self, ChordSeg};
use crate::model::*;
use crate::theory::*;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, PartialEq)]
pub struct Results {
    pub bar_chords: Vec<Vec<ChordSeg>>,
    pub window_scores: Vec<[f64; 24]>,
    pub path: Vec<usize>,
    pub numerals: BTreeMap<(usize, Tick), Roman>,
    pub degrees: BTreeMap<NoteId, (u8, i32)>,
    pub revision: u64,
    /// Onset index (a real engine would keep an interval tree).
    pub by_onset: BTreeSet<(Tick, NoteId)>,
    pub max_dur: Tick,
}

pub struct Analyzer {
    pub window_bars: i64,
    pub penalty: f64,
    pub keys: Vec<Key>,
}

#[derive(Debug, Default, Clone)]
pub struct Work {
    pub bars_recomputed: usize,
    pub windows_rescored: usize,
    pub key_windows_changed: usize,
    pub numerals_recomputed: usize,
    pub degrees_recomputed: usize,
    /// Farthest changed key window from the edit, in bars.
    pub key_reach_bars: i64,
}

impl Analyzer {
    pub fn new(window_bars: i64, penalty: f64) -> Self {
        Self { window_bars, penalty, keys: Key::all() }
    }
    fn bar(&self, s: &Score) -> Tick {
        s.bar_ticks_at(0)
    }
    fn nbars(&self, s: &Score) -> usize {
        ((s.end_tick() + self.bar(s) - 1) / self.bar(s)) as usize
    }
    fn nwin(&self, s: &Score) -> usize {
        (self.nbars(s) + self.window_bars as usize - 1) / self.window_bars as usize
    }
    fn notes_overlapping<'a>(&self, s: &'a Score, r: &Results, lo: Tick, hi: Tick) -> Vec<&'a Note> {
        r.by_onset
            .range((lo - r.max_dur, NoteId(0))..(hi, NoteId(0)))
            .filter_map(|(_, id)| s.notes.get(id))
            .filter(|n| n.onset < hi && n.end() > lo)
            .collect()
    }
    fn chords_of_bar(&self, s: &Score, b: usize, notes: &[&Note]) -> Vec<ChordSeg> {
        let bar = self.bar(s);
        let (lo, hi) = (b as Tick * bar, (b as Tick + 1) * bar);
        let mut v: Vec<&Note> = notes.iter().filter(|n| n.onset < hi && n.end() > lo).cloned().collect();
        v.sort_by_key(|n| (n.onset, n.pitch, n.id));
        analysis::harmony_span(s, &v, None, lo, hi)
    }
    fn window_score(&self, s: &Score, w: usize, notes: &[&Note]) -> [f64; 24] {
        let wl = self.bar(s) * self.window_bars;
        let lo = (w as Tick * wl - wl / 2).max(0);
        let hi = (w as Tick + 1) * wl + wl / 2;
        let h = analysis::pc_histogram(notes, lo, hi);
        let r = analysis::rank_keys(&h);
        let mut row = [0.0; 24];
        for ks in r {
            let i = self.keys.iter().position(|k| *k == ks.key).unwrap();
            row[i] = ks.r;
        }
        row
    }
    pub fn viterbi(&self, scores: &[[f64; 24]]) -> Vec<usize> {
        let n = scores.len();
        if n == 0 {
            return vec![];
        }
        let mut dp = scores[0].to_vec();
        let mut back = vec![[0usize; 24]; n];
        for i in 1..n {
            let bp = (0..24).max_by(|&a, &b| dp[a].partial_cmp(&dp[b]).unwrap()).unwrap();
            let mut nd = vec![0.0; 24];
            for j in 0..24 {
                let (stay, mv) = (dp[j], dp[bp] - self.penalty);
                if stay >= mv {
                    nd[j] = stay + scores[i][j];
                    back[i][j] = j;
                } else {
                    nd[j] = mv + scores[i][j];
                    back[i][j] = bp;
                }
            }
            dp = nd;
        }
        let mut path = vec![0; n];
        path[n - 1] = (0..24).max_by(|&a, &b| dp[a].partial_cmp(&dp[b]).unwrap()).unwrap();
        for i in (1..n).rev() {
            path[i - 1] = back[i][path[i]];
        }
        path
    }
    fn key_of(&self, r: &Results, s: &Score, t: Tick) -> Key {
        let w = (t / (self.bar(s) * self.window_bars)) as usize;
        self.keys[r.path[w.min(r.path.len() - 1)]]
    }

    pub fn full(&self, s: &Score) -> Results {
        let all: Vec<&Note> = s.sorted();
        let nb = self.nbars(s);
        let bar_chords: Vec<Vec<ChordSeg>> = (0..nb).map(|b| self.chords_of_bar(s, b, &all)).collect();
        let window_scores: Vec<[f64; 24]> = (0..self.nwin(s)).map(|w| self.window_score(s, w, &all)).collect();
        let path = self.viterbi(&window_scores);
        let by_onset = s.notes.values().map(|n| (n.onset, n.id)).collect();
        let max_dur = s.notes.values().map(|n| n.dur).max().unwrap_or(0);
        let mut r = Results { bar_chords, window_scores, path, numerals: BTreeMap::new(), degrees: BTreeMap::new(), revision: s.revision, by_onset, max_dur };
        let mut numerals = BTreeMap::new();
        for (b, segs) in r.bar_chords.iter().enumerate() {
            for c in segs {
                numerals.insert((b, c.start), roman_of(self.key_of(&r, s, c.start), c.label));
            }
        }
        let mel = s.part_by_role(Role::Melody);
        let mut degrees = BTreeMap::new();
        for n in s.notes.values().filter(|n| Some(n.part) == mel) {
            let k = self.key_of(&r, s, n.onset);
            degrees.insert(n.id, (analysis::degree(n, k, false).0, analysis::degree_index(n, k, false)));
        }
        r.numerals = numerals;
        r.degrees = degrees;
        r
    }

    /// Update `r` (computed for the score before `cs`) to the score `s` after it.
    pub fn update(&self, r: &mut Results, s: &Score, cs: &ChangeSet) -> Work {
        let mut w = Work::default();
        for e in &cs.edits {
            match e {
                Edit::Insert(n) => {
                    r.by_onset.insert((n.onset, n.id));
                    r.max_dur = r.max_dur.max(n.dur);
                }
                Edit::Delete(n) => {
                    r.by_onset.remove(&(n.onset, n.id));
                }
                Edit::Modify { before, after } => {
                    r.by_onset.remove(&(before.onset, before.id));
                    r.by_onset.insert((after.onset, after.id));
                    r.max_dur = r.max_dur.max(after.dur);
                }
            }
        }
        let (lo, hi) = cs.span().unwrap_or((0, 0));
        let bar = self.bar(s);
        let nb = self.nbars(s);
        r.bar_chords.resize(nb, vec![]);
        let b0 = (lo / bar) as usize;
        let b1 = (((hi + bar - 1) / bar) as usize).min(nb);
        let local = self.notes_overlapping(s, r, b0 as Tick * bar, b1 as Tick * bar);
        let mut dirty_bars: BTreeSet<usize> = BTreeSet::new();
        for b in b0..b1.max(b0 + 1).min(nb) {
            let new = self.chords_of_bar(s, b, &local);
            if new != r.bar_chords[b] {
                dirty_bars.insert(b);
            }
            r.bar_chords[b] = new;
            w.bars_recomputed += 1;
        }
        // key windows whose context includes the edit
        let wl = bar * self.window_bars;
        let nw = self.nwin(s);
        r.window_scores.resize(nw, [0.0; 24]);
        let w0 = ((lo - wl / 2).max(0) / wl) as usize;
        let w1 = (((hi + wl / 2) / wl) as usize + 1).min(nw);
        let ctx = self.notes_overlapping(s, r, (w0 as Tick * wl - wl / 2).max(0), w1 as Tick * wl + wl / 2);
        for win in w0..w1 {
            r.window_scores[win] = self.window_score(s, win, &ctx);
            w.windows_rescored += 1;
        }
        let old_path = std::mem::take(&mut r.path);
        r.path = self.viterbi(&r.window_scores);
        let changed: Vec<usize> = (0..nw).filter(|i| old_path.get(*i) != r.path.get(*i)).collect();
        w.key_windows_changed = changed.len();
        let edit_bar = (lo / bar) as i64;
        w.key_reach_bars = changed
            .iter()
            .map(|&c| {
                let (a, b) = (c as i64 * self.window_bars, (c as i64 + 1) * self.window_bars - 1);
                if edit_bar >= a && edit_bar <= b { 0 } else { (edit_bar - a).abs().min((edit_bar - b).abs()) }
            })
            .max()
            .unwrap_or(0);
        // numerals: dirty bars + bars in changed key windows
        let mut nb_set: BTreeSet<usize> = dirty_bars.clone();
        for b in b0..b1.max(b0 + 1).min(nb) {
            nb_set.insert(b);
        }
        for &c in &changed {
            for b in (c * self.window_bars as usize)..((c + 1) * self.window_bars as usize).min(nb) {
                nb_set.insert(b);
            }
        }
        for &b in &nb_set {
            r.numerals.retain(|k, _| k.0 != b);
            for c in r.bar_chords[b].clone() {
                let k = self.key_of(r, s, c.start);
                r.numerals.insert((b, c.start), roman_of(k, c.label));
                w.numerals_recomputed += 1;
            }
        }
        // degrees: touched melody notes + melody notes in changed key windows
        let mel = s.part_by_role(Role::Melody);
        for id in cs.touched() {
            r.degrees.remove(&id);
        }
        let mut spans: Vec<(Tick, Tick)> = changed.iter().map(|&c| (c as Tick * wl, (c as Tick + 1) * wl)).collect();
        spans.push((lo, hi.max(lo + 1)));
        let touched = cs.touched();
        let mut todo: BTreeSet<NoteId> = touched.iter().cloned().collect();
        for (a, b) in &spans {
            for (_, id) in r.by_onset.range((*a, NoteId(0))..(*b, NoteId(0))) {
                todo.insert(*id);
            }
        }
        for id in todo {
            if let Some(n) = s.notes.get(&id) {
                if Some(n.part) == mel {
                    let k = self.key_of(r, s, n.onset);
                    r.degrees.insert(n.id, (analysis::degree(n, k, false).0, analysis::degree_index(n, k, false)));
                    w.degrees_recomputed += 1;
                }
            }
        }
        r.revision = s.revision;
        w
    }

}

/// A background analysis result is accepted only if it was computed for the
/// current revision; otherwise it is stale and is discarded (or recomputed).
pub fn accept_result(current_revision: u64, r: &Results) -> bool {
    r.revision == current_revision
}
