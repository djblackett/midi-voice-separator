//! Semantic query composition over a long piece assembled from the corpus.
//! Predicates are evaluated on engine claims tied to note ids (unified) or on
//! time spans returned by separate tools (independent.rs).
use crate::analysis;
use crate::corpus::*;
use crate::engine::{Body, Engine, Options};
use crate::model::*;
use crate::theory::*;
use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
pub struct Segment {
    pub label: String,
    pub base: usize,
    pub transform: Transform,
    pub start: Tick,
    pub end: Tick,
    pub key: Key,
}

pub struct Piece {
    pub score: Score,
    pub segments: Vec<Segment>,
}

/// Concatenate passages (same metre) into one three-part score.
pub fn assemble(passages: &[(Passage, usize, Transform)]) -> Piece {
    let num = passages[0].0.num;
    let mut score = Score::new(
        &[("melody", Some(Role::Melody)), ("accompaniment", Some(Role::Accompaniment)), ("bass", Some(Role::Bass))],
        num,
        4,
        500_000,
    );
    let mut segments = vec![];
    let mut t = 0;
    let bar = PPQ * num as Tick;
    for (p, base, tr) in passages {
        assert_eq!(p.num, num);
        let r = realise(p);
        let len = {
            let l: Tick = p.melody.iter().map(|m| m.ticks).sum();
            (l + bar - 1) / bar * bar
        };
        for n in r.score.notes.values() {
            score.add(t + n.onset, n.dur, n.pitch, n.part, n.spelling);
        }
        segments.push(Segment { label: p.name.clone(), base: *base, transform: *tr, start: t, end: t + len, key: p.key });
        t += len;
    }
    Piece { score, segments }
}

/// Small deterministic PRNG for null models and assembly order.
pub struct Rng(pub u64);
impl Rng {
    pub fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
    pub fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
    pub fn shuffle<T>(&mut self, v: &mut [T]) {
        for i in (1..v.len()).rev() {
            let j = self.below(i + 1);
            v.swap(i, j);
        }
    }
}

/// Null model for melodic predicates: permute melody pitches within each bar,
/// keeping rhythm, register content and every other part.
pub fn shuffle_melody(score: &Score, seed: u64) -> Score {
    let mut s = score.clone();
    let mel = score.part_by_role(Role::Melody).unwrap();
    let bar = score.bar_ticks_at(0);
    let mut rng = Rng(seed | 1);
    let mut bars: std::collections::BTreeMap<Tick, Vec<NoteId>> = Default::default();
    for n in score.notes.values().filter(|n| n.part == mel) {
        bars.entry(n.onset / bar).or_default().push(n.id);
    }
    for ids in bars.values() {
        let mut pitches: Vec<u8> = ids.iter().map(|i| score.notes[i].pitch).collect();
        rng.shuffle(&mut pitches);
        for (i, p) in ids.iter().zip(pitches) {
            let n = s.notes.get_mut(i).unwrap();
            n.pitch = p;
            n.spelling = None;
        }
    }
    s
}

/// Null model for harmonic predicates: rotate whole bars of accompaniment and bass
/// within each four-bar group so that chords move away from the melody.
pub fn shuffle_harmony(score: &Score, seed: u64) -> Score {
    let mut s = score.clone();
    let bar = score.bar_ticks_at(0);
    let mut rng = Rng(seed | 1);
    let end = score.end_tick();
    let groups = (end + 4 * bar - 1) / (4 * bar);
    for g in 0..groups {
        let mut order: Vec<Tick> = (0..4).collect();
        rng.shuffle(&mut order);
        for n in s.notes.values_mut() {
            if score.parts[n.part.0 as usize].role == Some(Role::Melody) {
                continue;
            }
            let b = n.onset / bar;
            if b / 4 == g {
                let within = b % 4;
                n.onset += (order[within as usize] - within) * bar;
                n.spelling = None;
            }
        }
    }
    s
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum Melodic {
    Chromatic,
    Contour,
    Degrees,
}

#[derive(Clone, Debug, Serialize)]
pub struct Match {
    pub notes: Vec<NoteId>,
    pub start: Tick,
    pub end: Tick,
}

pub fn melody_seq(score: &Score) -> Vec<&Note> {
    let all = score.sorted();
    analysis::melody_notes(score, &all)
}

fn sig_of(notes: &[&Note], kind: Melodic, degree: &dyn Fn(&Note) -> Option<i32>) -> Option<Vec<i32>> {
    match kind {
        Melodic::Chromatic => Some(notes.windows(2).map(|w| w[1].pitch as i32 - w[0].pitch as i32).collect()),
        Melodic::Contour => Some(notes.windows(2).map(|w| (w[1].pitch as i32 - w[0].pitch as i32).signum()).collect()),
        Melodic::Degrees => {
            let d: Option<Vec<i32>> = notes.iter().map(|n| degree(n)).collect();
            d.map(|d| d.windows(2).map(|w| w[1] - w[0]).collect())
        }
    }
}

/// Anchor predicate: consecutive melody notes whose signature equals the query's.
pub fn melodic_matches(score: &Score, query: &[&Note], kind: Melodic, degree: &dyn Fn(&Note) -> Option<i32>) -> Vec<Match> {
    let mel = melody_seq(score);
    let q = match sig_of(query, kind, degree) {
        Some(q) => q,
        None => return vec![],
    };
    let m = query.len();
    let mut out = vec![];
    if mel.len() < m {
        return out;
    }
    for i in 0..=mel.len() - m {
        let w = &mel[i..i + m];
        if sig_of(w, kind, degree).as_ref() == Some(&q) {
            out.push(Match { notes: w.iter().map(|n| n.id).collect(), start: w[0].onset, end: w[m - 1].end() });
        }
    }
    out
}

/// Rhythm signature of consecutive notes: IOI ratios (augmentation-invariant).
pub fn rhythm_ratio(notes: &[&Note]) -> Vec<Tick> {
    let mut v: Vec<Tick> = notes.windows(2).map(|w| w[1].onset - w[0].onset).collect();
    v.push(notes.last().map(|n| n.dur).unwrap_or(0));
    v
}

pub fn unified_engine(score: Score) -> Engine {
    let mut e = Engine::new(score, Options { passage_key: false, key_window_bars: 2, modulation_penalty: 0.6, use_spelling: false });
    e.analyze();
    e
}

/// Roman numerals of the full-texture harmony claims overlapping a span.
pub fn romans_in(e: &Engine, start: Tick, end: Tick) -> Vec<Roman> {
    let mut v: Vec<(Tick, Roman)> = e
        .store
        .of("numeral")
        .filter(|c| c.span.0 < end && c.span.1 > start)
        .map(|c| match c.body {
            Body::Numeral { roman, .. } => (c.span.0, roman),
            _ => unreachable!(),
        })
        .collect();
    v.sort_by_key(|x| x.0);
    dedup(v.into_iter().map(|x| x.1).collect())
}

/// Accompaniment-function signature (chord mask + bass pc) over a span.
pub fn accomp_fn_in(e: &Engine, start: Tick, end: Tick) -> Vec<(u16, u8)> {
    let mut v: Vec<(Tick, (u16, u8))> = e
        .chord_segs("accompaniment")
        .into_iter()
        .filter(|(_, s)| s.start < end && s.end > start)
        .map(|(_, s)| (s.start, (s.label.mask(), s.bass_pc)))
        .collect();
    v.sort_by_key(|x| x.0);
    dedup(v.into_iter().map(|x| x.1).collect())
}

/// Accompaniment notes over a span, normalised for translation.
pub fn accomp_literal(score: &Score, start: Tick, end: Tick) -> Vec<(Tick, Tick, i32, u16)> {
    let acc = score.part_by_role(Role::Accompaniment).unwrap();
    let l: Vec<(Tick, Tick, u8, u16)> = score
        .notes
        .values()
        .filter(|n| n.part == acc && n.onset >= start && n.onset < end)
        .map(|n| (n.onset, n.dur, n.pitch, n.part.0))
        .collect();
    translate_normal(&l)
}

pub fn degree_fn<'a>(e: &'a Engine) -> impl Fn(&Note) -> Option<i32> + 'a {
    let map: std::collections::HashMap<NoteId, i32> = e
        .store
        .of("degree")
        .filter_map(|c| match c.body {
            Body::Degree { note, index, .. } => Some((note, index)),
            _ => None,
        })
        .collect();
    move |n: &Note| map.get(&n.id).cloned()
}

fn triad(r: Roman) -> Roman {
    Roman { quality: r.quality.triad(), ..r }
}

/// Can `target` be read as a run-length grouping of `cands`, where each candidate
/// position offers a set of plausible values?
fn groups_match<T: PartialEq>(target: &[T], cands: &[Vec<T>]) -> bool {
    let (n, m) = (cands.len(), target.len());
    if m == 0 || n < m {
        return n == 0 && m == 0;
    }
    // dp[i][j]: first i candidates explain first j targets, the i-th in group j
    let mut dp = vec![vec![false; m + 1]; n + 1];
    dp[0][0] = true;
    for i in 1..=n {
        for j in 1..=m {
            if cands[i - 1].contains(&target[j - 1]) && (dp[i - 1][j] && i > 1 || dp[i - 1][j - 1]) {
                dp[i][j] = true;
            }
        }
    }
    dp[n][m]
}

/// "Possibly the same harmony": some plausible reading of the candidate span
/// (chord alternatives × key alternatives, compared as triads) matches the
/// query's preferred reading. Used to make a negated predicate robust.
pub fn possibly_same(e: &Engine, q: (Tick, Tick), c: (Tick, Tick), functions: bool) -> bool {
    let qkey = e.key_at(q.0).map(|k| k.1);
    let target_r: Vec<Roman> = dedup(romans_in(e, q.0, q.1).into_iter().map(triad).collect());
    let target_f: Vec<Func> = dedup(romans_in(e, q.0, q.1).into_iter().map(|r| qkey.map(|k| function_of(k, r)).unwrap_or(Func::Other)).collect());
    let keys: Vec<Key> = e
        .store
        .of("key")
        .filter(|k| k.span.0 <= c.0 && c.0 < k.span.1)
        .flat_map(|k| match &k.body {
            Body::Key { key, alternatives, .. } => std::iter::once(*key).chain(alternatives.iter().take(3).map(|a| a.key)).collect::<Vec<_>>(),
            _ => vec![],
        })
        .collect();
    let mut segs = e.chord_segs("harmony");
    segs.retain(|(_, s)| s.start < c.1 && s.end > c.0);
    segs.sort_by_key(|(_, s)| s.start);
    for k in keys {
        if functions {
            let cands: Vec<Vec<Func>> = segs
                .iter()
                .map(|(_, s)| std::iter::once(s.label).chain(s.alternatives.iter().map(|a| a.0)).map(|l| function_of(k, roman_of(k, l))).collect())
                .collect();
            if groups_match(&target_f, &cands) {
                return true;
            }
        } else {
            let cands: Vec<Vec<Roman>> = segs
                .iter()
                .map(|(_, s)| std::iter::once(s.label).chain(s.alternatives.iter().map(|a| a.0)).map(|l| triad(roman_of(k, l))).collect())
                .collect();
            if groups_match(&target_r, &cands) {
                return true;
            }
        }
    }
    false
}
