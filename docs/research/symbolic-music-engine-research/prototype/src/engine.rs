//! Unified relational architecture: canonical notes + a claim store. Every
//! analytical claim names the notes it is about, the provider and version that
//! produced it, the claims it depends on, and whether it is the preferred
//! reading or an alternative. Musician assertions are claims with
//! `Origin::Asserted` and outrank inference without deleting it.
use crate::analysis::{self, ChordSeg, KeyScore};
use crate::corpus::{classify_cadence, Cadence};
use crate::model::*;
use crate::theory::*;
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet};

pub type ClaimId = u32;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub enum Body {
    Key { key: Key, alternatives: Vec<KeyScore>, ambiguous: bool },
    Chord { label: ChordLabel, bass_pc: u8, alternatives: Vec<(ChordLabel, f64)>, scope: Scope },
    Numeral { roman: Roman, func: Func },
    Degree { note: NoteId, degree: u8, index: i32, alter: i8, convention: bool },
    Structural { note: NoteId, beat: Tick },
    OrnamentOf { ornament: NoteId, host: NoteId },
    Phrase { bars: i64, cadence: Cadence },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum Scope {
    FullTexture,
    Accompaniment,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Claim {
    pub id: ClaimId,
    pub body: Body,
    pub notes: Vec<NoteId>,
    pub span: (Tick, Tick),
    pub provider: &'static str,
    pub version: u16,
    pub depends: Vec<ClaimId>,
    pub origin: Origin,
    /// 0 = preferred reading; alternatives carry rank > 0 inside `Body`.
    pub rank: u8,
    pub revision: u64,
}

#[derive(Clone, Debug, Default, Serialize)]
pub struct Store {
    pub claims: BTreeMap<ClaimId, Claim>,
    next: ClaimId,
}
impl Store {
    pub fn add(&mut self, mut c: Claim) -> ClaimId {
        self.next += 1;
        c.id = self.next;
        self.claims.insert(c.id, c);
        self.next
    }
    pub fn of(&self, provider: &str) -> impl Iterator<Item = &Claim> {
        let p = provider.to_string();
        self.claims.values().filter(move |c| c.provider == p)
    }
    pub fn get(&self, id: ClaimId) -> Option<&Claim> {
        self.claims.get(&id)
    }
    /// Claims that depend, directly or transitively, on any of `roots`.
    pub fn dependants(&self, roots: &BTreeSet<ClaimId>) -> BTreeSet<ClaimId> {
        let mut out = roots.clone();
        loop {
            let before = out.len();
            for c in self.claims.values() {
                if !out.contains(&c.id) && c.depends.iter().any(|d| out.contains(d)) {
                    out.insert(c.id);
                }
            }
            if out.len() == before {
                return out;
            }
        }
    }
    pub fn claims_on(&self, note: NoteId) -> Vec<&Claim> {
        self.claims.values().filter(|c| c.notes.contains(&note)).collect()
    }
}

/// A musician statement. Asserted facts are inputs to providers, never outputs.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub enum Assertion {
    Key { start: Tick, end: Tick, key: Key },
    PhraseEnd { tick: Tick },
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Options {
    /// Use written spellings where the source provides them.
    pub use_spelling: bool,
    /// Whole-passage key (short excerpts) instead of windowed regions.
    pub passage_key: bool,
    pub key_window_bars: i64,
    pub modulation_penalty: f64,
}
impl Default for Options {
    fn default() -> Self {
        Self { use_spelling: false, passage_key: true, key_window_bars: 2, modulation_penalty: 0.6 }
    }
}

pub struct Engine {
    pub score: Score,
    pub store: Store,
    pub assertions: Vec<Assertion>,
    pub options: Options,
}

pub const V: u16 = 1;

impl Engine {
    pub fn new(score: Score, options: Options) -> Self {
        Self { score, store: Store::default(), assertions: vec![], options }
    }

    fn claim(&mut self, body: Body, notes: Vec<NoteId>, span: (Tick, Tick), provider: &'static str, depends: Vec<ClaimId>, origin: Origin) -> ClaimId {
        let revision = self.score.revision;
        self.store.add(Claim { id: 0, body, notes, span, provider, version: V, depends, origin, rank: 0, revision })
    }

    /// Run every provider in dependency order over the whole score.
    pub fn analyze(&mut self) {
        self.store = Store::default();
        let score = self.score.clone();
        let all: Vec<&Note> = score.sorted();
        self.run_keys(&score, &all);
        self.run_harmony(&score, &all, Scope::FullTexture);
        let acc_parts: Vec<PartId> = score
            .parts
            .iter()
            .filter(|p| matches!(p.role, Some(Role::Accompaniment) | Some(Role::Bass)))
            .map(|p| p.id)
            .collect();
        if !acc_parts.is_empty() {
            let acc: Vec<&Note> = all.iter().filter(|n| acc_parts.contains(&n.part)).cloned().collect();
            self.run_harmony(&score, &acc, Scope::Accompaniment);
            let upper: Vec<&Note> = acc.iter().filter(|n| score.parts[n.part.0 as usize].role == Some(Role::Accompaniment)).cloned().collect();
            let period = analysis::broken_figure_period(&score, &upper);
            self.run_harmony_min(&score, &acc, Scope::Accompaniment, "accompaniment_figure", period);
        }
        self.run_numerals();
        let melody = analysis::melody_notes(&score, &all);
        self.run_degrees(&melody);
        self.run_skeleton(&score, &melody);
        self.run_phrase(&score, &melody);
    }

    pub fn key_at(&self, t: Tick) -> Option<(ClaimId, Key)> {
        self.store
            .of("key")
            .filter(|c| c.span.0 <= t && t < c.span.1)
            .max_by_key(|c| (c.origin == Origin::Asserted, std::cmp::Reverse(c.id)))
            .map(|c| match &c.body {
                Body::Key { key, .. } => (c.id, *key),
                _ => unreachable!(),
            })
    }

    fn run_keys(&mut self, score: &Score, all: &[&Note]) {
        let end = score.end_tick();
        for a in self.assertions.clone() {
            if let Assertion::Key { start, end, key } = a {
                let ids = all.iter().filter(|n| n.onset < end && n.end() > start).map(|n| n.id).collect();
                self.claim(Body::Key { key, alternatives: vec![], ambiguous: false }, ids, (start, end), "key", vec![], Origin::Asserted);
            }
        }
        if self.options.passage_key {
            let ranked = analysis::passage_key(all);
            let alts: Vec<KeyScore> = ranked.iter().take(4).cloned().collect();
            let ambiguous = alts.len() > 1 && alts[0].r - alts[1].r < 0.05;
            let ids = all.iter().map(|n| n.id).collect();
            self.claim(Body::Key { key: alts[0].key, alternatives: alts, ambiguous }, ids, (0, end), "key", vec![], Origin::Inferred);
        } else {
            for r in analysis::key_regions(score, all, self.options.key_window_bars, self.options.modulation_penalty) {
                let ids = all.iter().filter(|n| n.onset < r.end && n.end() > r.start).map(|n| n.id).collect();
                self.claim(Body::Key { key: r.key, alternatives: r.alternatives, ambiguous: r.ambiguous }, ids, (r.start, r.end), "key", vec![], Origin::Inferred);
            }
        }
    }

    fn run_harmony(&mut self, score: &Score, notes: &[&Note], scope: Scope) {
        let provider = if scope == Scope::FullTexture { "harmony" } else { "accompaniment" };
        self.run_harmony_min(score, notes, scope, provider, 1)
    }

    fn run_harmony_min(&mut self, score: &Score, notes: &[&Note], scope: Scope, provider: &'static str, min_beats: usize) {
        let key = if self.options.passage_key { self.key_at(0).map(|k| k.1) } else { None };
        let deps: Vec<ClaimId> = self.store.of("key").map(|c| c.id).collect();
        let start = notes.iter().map(|n| n.onset).min().unwrap_or(0);
        let end = notes.iter().map(|n| n.end()).max().unwrap_or(0);
        for seg in analysis::harmony_span_min(score, notes, key, start, end, min_beats) {
            let ChordSeg { start, end, label, alternatives, bass_pc, notes, .. } = seg;
            let kdeps: Vec<ClaimId> = deps
                .iter()
                .filter(|&&d| {
                    let c = self.store.get(d).unwrap();
                    c.span.0 < end && c.span.1 > start
                })
                .cloned()
                .collect();
            self.claim(Body::Chord { label, bass_pc, alternatives, scope }, notes, (start, end), provider, kdeps, Origin::Inferred);
        }
    }

    fn run_numerals(&mut self) {
        let chords: Vec<(ClaimId, ChordLabel, (Tick, Tick), Vec<NoteId>)> = self
            .store
            .of("harmony")
            .map(|c| match &c.body {
                Body::Chord { label, .. } => (c.id, *label, c.span, c.notes.clone()),
                _ => unreachable!(),
            })
            .collect();
        for (cid, label, span, notes) in chords {
            if let Some((kid, key)) = self.key_at(span.0) {
                let roman = roman_of(key, label);
                let func = function_of(key, roman);
                self.claim(Body::Numeral { roman, func }, notes, span, "numeral", vec![kid, cid], Origin::Inferred);
            }
        }
    }

    fn run_degrees(&mut self, melody: &[&Note]) {
        for n in melody {
            if let Some((kid, key)) = self.key_at(n.onset) {
                let (degree, alter, convention) = analysis::degree(n, key, self.options.use_spelling);
                let index = analysis::degree_index(n, key, self.options.use_spelling);
                self.claim(Body::Degree { note: n.id, degree, index, alter, convention }, vec![n.id], (n.onset, n.end()), "degree", vec![kid], Origin::Inferred);
            }
        }
    }

    pub fn chord_segs(&self, provider: &str) -> Vec<(ClaimId, ChordSeg)> {
        self.store
            .of(provider)
            .map(|c| match &c.body {
                Body::Chord { label, bass_pc, alternatives, .. } => (
                    c.id,
                    ChordSeg { start: c.span.0, end: c.span.1, label: *label, score: 0.0, alternatives: alternatives.clone(), bass_pc: *bass_pc, notes: c.notes.clone() },
                ),
                _ => unreachable!(),
            })
            .collect()
    }

    fn run_skeleton(&mut self, score: &Score, melody: &[&Note]) {
        let segs = self.chord_segs("harmony");
        let plain: Vec<ChordSeg> = segs.iter().map(|s| s.1.clone()).collect();
        let sk = analysis::reduce(score, melody, &plain);
        let dep_for = |t: Tick| segs.iter().find(|s| s.1.start <= t && t < s.1.end).map(|s| s.0);
        for (id, beat) in &sk.structural {
            let d = dep_for(*beat).into_iter().collect();
            self.claim(Body::Structural { note: *id, beat: *beat }, vec![*id], (*beat, *beat + score.beat_ticks_at(*beat)), "skeleton", d, Origin::Inferred);
        }
        for (o, h) in &sk.ornaments {
            let n = &score.notes[o];
            let d = dep_for(n.onset).into_iter().collect();
            self.claim(Body::OrnamentOf { ornament: *o, host: *h }, vec![*o, *h], (n.onset, n.end()), "skeleton", d, Origin::Inferred);
        }
    }

    fn run_phrase(&mut self, score: &Score, melody: &[&Note]) {
        let nums: Vec<(ClaimId, Roman, Tick, u8)> = self
            .store
            .of("numeral")
            .map(|c| {
                let bass = self.store.get(c.depends[1]).map(|h| match &h.body {
                    Body::Chord { bass_pc, .. } => *bass_pc,
                    _ => 0,
                });
                match &c.body {
                    Body::Numeral { roman, .. } => (c.id, *roman, c.span.0, bass.unwrap_or(0)),
                    _ => unreachable!(),
                }
            })
            .collect();
        if nums.is_empty() {
            return;
        }
        let end = score.end_tick();
        let bars = (end + score.bar_ticks_at(0) - 1) / score.bar_ticks_at(0);
        let last = nums.last().unwrap();
        let key = self.key_at(last.2).map(|k| k.1).unwrap();
        let inv = |r: Roman, bass: u8| -> u8 {
            let root = r.chord(key).root;
            if bass == root { 0 } else { 1 }
        };
        let penult = (nums.len() >= 2).then(|| nums[nums.len() - 2]);
        let mel_last = melody.last().map(|n| analysis::degree(n, key, self.options.use_spelling).0);
        let cad = classify_cadence(key, penult.map(|p| (p.1, inv(p.1, p.3))), (last.1, inv(last.1, last.3)), mel_last);
        let mut deps = vec![last.0];
        if let Some(p) = penult {
            deps.push(p.0);
        }
        if let Some(m) = melody.last() {
            if let Some(dc) = self.store.claims.values().find(|c| matches!(c.body, Body::Degree { note, .. } if note == m.id)) {
                deps.push(dc.id);
            }
        }
        let ids = score.notes.keys().cloned().collect();
        self.claim(Body::Phrase { bars, cadence: cad }, ids, (0, end), "phrase", deps, Origin::Inferred);
    }

    /// Human-readable provenance chain for a claim.
    pub fn explain(&self, id: ClaimId) -> Vec<String> {
        let mut out = vec![];
        let mut stack = vec![(id, 0usize)];
        let mut seen = BTreeSet::new();
        while let Some((c, depth)) = stack.pop() {
            if !seen.insert(c) {
                continue;
            }
            if let Some(cl) = self.store.get(c) {
                out.push(format!(
                    "{}{} #{} [{:?}, {} v{}, rev {}] on {} notes",
                    "  ".repeat(depth),
                    describe(&cl.body),
                    cl.id,
                    cl.origin,
                    cl.provider,
                    cl.version,
                    cl.revision,
                    cl.notes.len()
                ));
                for d in cl.depends.iter().rev() {
                    stack.push((*d, depth + 1));
                }
            }
        }
        out
    }
}

pub fn describe(b: &Body) -> String {
    match b {
        Body::Key { key, ambiguous, alternatives } => format!(
            "key {}{} (alternatives: {})",
            key.name(),
            if *ambiguous { ", ambiguous" } else { "" },
            alternatives.iter().skip(1).map(|a| format!("{} r={:.2}", a.key.name(), a.r)).collect::<Vec<_>>().join(", ")
        ),
        Body::Chord { label, bass_pc, scope, .. } => format!("chord {} bass pc {} ({:?})", label.name(), bass_pc, scope),
        Body::Numeral { roman, func } => format!("numeral {} function {}", roman.name(), func.letter()),
        Body::Degree { degree, alter, convention, .. } => format!("degree {}{}{}", degree + 1, match alter { 1 => "#", -1 => "b", _ => "" }, if *convention { " (spelling convention)" } else { "" }),
        Body::Structural { beat, .. } => format!("structural note of beat at {beat}"),
        Body::OrnamentOf { .. } => "ornament".into(),
        Body::Phrase { bars, cadence } => format!("phrase of {bars} bars ending {:?}", cadence),
    }
}
