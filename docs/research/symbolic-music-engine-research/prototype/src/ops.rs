//! Semantic edit operations as proposals. An operation never edits the score:
//! it returns ranked proposals (competing valid outcomes), a question for the
//! musician, or an infeasibility report. A session previews, accepts, rejects,
//! undoes and redoes proposals. Every proposal carries its provenance (the claims
//! it relied on), its declared guarantees and an independent validation.
use crate::analysis;
use crate::engine::{describe, Body, ClaimId, Engine};
use crate::invariants::{self, Invariant};
use crate::model::*;
use crate::theory::*;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, Serialize)]
pub struct Proposal {
    pub op: String,
    pub summary: String,
    pub base_revision: u64,
    pub changes: ChangeSet,
    pub guarantees: Vec<Invariant>,
    /// Properties the operation intentionally changes (documentation, not checked).
    pub may_change: Vec<&'static str>,
    pub validation: Vec<(String, Result<(), String>)>,
    /// Claims the proposal relied on, with their content at proposal time.
    pub provenance: Vec<(ClaimId, String)>,
    /// Claims about touched notes that the edit may invalidate.
    pub affects: Vec<(ClaimId, String)>,
    /// Effective key readings at the touched notes when the proposal was made.
    pub keys_used: Vec<(Tick, String)>,
    pub rank: usize,
    pub of: usize,
}

#[derive(Clone, Debug, Serialize)]
pub enum Outcome {
    Proposals(Vec<Proposal>),
    NeedsInput { question: String, options: Vec<String> },
    Infeasible { reasons: Vec<String> },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Chromatic {
    /// Keep a chromatic note's alteration relative to its new degree.
    KeepAlteration,
    /// Replace it by the diatonic degree (not invertible).
    Snap,
    /// Ask the musician when the selection contains chromatic notes.
    Ask,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum KeyChoice {
    /// Use the preferred key claim; offer the runner-up as an alternative outcome when ambiguous.
    Preferred,
    /// Use this key (a musician assertion for this operation only).
    This(Key),
}

fn finish(e: &Engine, op: &str, summary: String, changes: ChangeSet, guarantees: Vec<Invariant>, may_change: Vec<&'static str>, provenance: Vec<ClaimId>, required: &[Invariant]) -> Result<Proposal, Vec<String>> {
    let mut after = e.score.clone();
    after.apply(&changes).map_err(|x| vec![x])?;
    let mut all = guarantees.clone();
    all.extend(required.iter().cloned());
    let validation: Vec<(String, Result<(), String>)> = invariants::check_all(&all, &e.score, &after).into_iter().map(|(i, r)| (invariants::name(&i), r)).collect();
    let failures: Vec<String> = validation
        .iter()
        .enumerate()
        .filter_map(|(k, (n, r))| r.as_ref().err().map(|m| format!("{} {}: {}", if k < guarantees.len() { "guarantee" } else { "requirement" }, n, m)))
        .collect();
    if !failures.is_empty() {
        return Err(failures);
    }
    let touched: BTreeSet<NoteId> = changes.touched().into_iter().collect();
    let affects = e
        .store
        .claims
        .values()
        .filter(|c| c.notes.iter().any(|n| touched.contains(n)) && c.provider != "phrase")
        .map(|c| (c.id, describe(&c.body)))
        .collect();
    let provenance = provenance.into_iter().filter_map(|id| e.store.get(id).map(|c| (id, describe(&c.body)))).collect();
    let mut keys_used: Vec<(Tick, String)> = changes
        .edits
        .iter()
        .filter_map(|ed| match ed {
            Edit::Modify { before, .. } | Edit::Delete(before) => Some(before.onset),
            Edit::Insert(_) => None,
        })
        .filter_map(|t| e.key_at(t).map(|k| (t, k.1.name())))
        .collect();
    keys_used.sort();
    keys_used.dedup_by(|a, b| a.1 == b.1);
    Ok(Proposal { op: op.into(), summary, base_revision: e.score.revision, changes, guarantees, may_change, validation, provenance, affects, keys_used, rank: 0, of: 1 })
}

fn rank(mut v: Vec<Proposal>) -> Vec<Proposal> {
    let n = v.len();
    for (i, p) in v.iter_mut().enumerate() {
        p.rank = i + 1;
        p.of = n;
    }
    v
}

// ------------------------------------------------------------ 1. diatonic transposition

pub fn diatonic_transpose(e: &Engine, notes: &[NoteId], steps: i32, key: KeyChoice, chromatic: Chromatic, required: &[Invariant]) -> Outcome {
    let sel: Vec<&Note> = notes.iter().filter_map(|i| e.score.notes.get(i)).collect();
    if sel.is_empty() {
        return Outcome::Infeasible { reasons: vec!["empty selection".into()] };
    }
    let t0 = sel.iter().map(|n| n.onset).min().unwrap();
    let mut keys: Vec<(Option<ClaimId>, Key, String)> = vec![];
    match key {
        KeyChoice::This(k) => keys.push((None, k, "key stated by the musician for this operation".into())),
        KeyChoice::Preferred => {
            let kc = match e.key_at(t0) {
                Some(k) => k,
                None => return Outcome::Infeasible { reasons: vec!["no key interpretation covers the selection".into()] },
            };
            keys.push((Some(kc.0), kc.1, "preferred key claim".into()));
            if let Some(c) = e.store.get(kc.0) {
                if let Body::Key { ambiguous: true, alternatives, .. } = &c.body {
                    if let Some(alt) = alternatives.iter().find(|a| a.key != kc.1) {
                        keys.push((Some(kc.0), alt.key, format!("runner-up of an ambiguous key claim (r = {:.2})", alt.r)));
                    }
                }
            }
        }
    }
    let mut proposals = vec![];
    let mut errors = vec![];
    for (kid, k, why) in &keys {
        let degs: Vec<(u8, i8, bool)> = sel.iter().map(|n| analysis::degree(n, *k, true)).collect();
        let chromatic_notes: Vec<NoteId> = sel.iter().zip(&degs).filter(|(_, d)| d.1 != 0).map(|(n, _)| n.id).collect();
        if !chromatic_notes.is_empty() && chromatic == Chromatic::Ask {
            return Outcome::NeedsInput {
                question: format!("{} selected note(s) are chromatic in {}. Keep their alteration on the new degree, or replace them by the diatonic note?", chromatic_notes.len(), k.name()),
                options: vec!["Keep alteration".into(), "Use the diatonic note".into()],
            };
        }
        let mut cs = ChangeSet::default();
        for (n, (_d, a, _)) in sel.iter().zip(&degs) {
            let idx = analysis::degree_index(n, *k, true);
            let new_idx = idx + steps;
            let alter = if chromatic == Chromatic::Snap { 0 } else { *a };
            // degree_index counts octaves from the tonic in MIDI octave -1.
            let pitch = k.degree_pitch(new_idx, alter, -1);
            let mut after = (*n).clone();
            after.pitch = pitch;
            after.spelling = Some(k.degree_spelling(new_idx.rem_euclid(7), alter));
            if after != **n {
                cs.edits.push(Edit::Modify { before: (*n).clone(), after });
            }
        }
        let ids: Vec<NoteId> = sel.iter().map(|n| n.id).collect();
        let mut prov: Vec<ClaimId> = kid.iter().cloned().collect();
        prov.extend(e.store.of("degree").filter(|c| c.notes.iter().any(|x| ids.contains(x))).map(|c| c.id));
        let mut guarantees = vec![
            Invariant::OnsetsUnchanged(ids.clone()),
            Invariant::DurationsUnchanged(ids.clone()),
            Invariant::OnlyTheseNotesChange(ids.clone()),
            Invariant::PartAssignmentsUnchanged,
            Invariant::MeterMapUnchanged,
            Invariant::TempoMapUnchanged,
        ];
        if chromatic != Chromatic::Snap || chromatic_notes.is_empty() {
            guarantees.push(Invariant::DiatonicStepsPreserved { notes: ids.clone(), key: *k });
        }
        let summary = format!("move {} note(s) {} diatonic step(s) {} in {} ({why})", ids.len(), steps.abs(), if steps >= 0 { "up" } else { "down" }, k.name());
        match finish(e, "diatonic_transpose", summary, cs, guarantees, vec!["pitches", "chromatic intervals", "harmony of the span"], prov, required) {
            Ok(p) => proposals.push(p),
            Err(r) => errors.extend(r.into_iter().map(|x| format!("in {}: {x}", k.name()))),
        }
    }
    if proposals.is_empty() {
        Outcome::Infeasible { reasons: errors }
    } else {
        Outcome::Proposals(rank(proposals))
    }
}

// ------------------------------------------------------------ 2. revoicing under constraints

#[derive(Clone, Debug, Serialize)]
pub struct RevoiceSpec {
    pub start: Tick,
    pub end: Tick,
    pub lo: u8,
    pub hi: u8,
    /// Notes the musician pinned: they must keep their pitch.
    pub pinned: Vec<NoteId>,
    pub forbid_parallels: bool,
}

pub fn revoice(e: &Engine, spec: &RevoiceSpec, required: &[Invariant]) -> Outcome {
    let s = &e.score;
    let acc = match s.part_by_role(Role::Accompaniment) {
        Some(p) => p,
        None => return Outcome::Infeasible { reasons: vec!["no accompaniment part".into()] },
    };
    let mel = s.part_by_role(Role::Melody);
    let bass = s.part_by_role(Role::Bass);
    // attack groups of the accompaniment
    let mut groups: BTreeMap<Tick, Vec<&Note>> = BTreeMap::new();
    for n in s.notes.values().filter(|n| n.part == acc && n.onset >= spec.start && n.onset < spec.end) {
        groups.entry(n.onset).or_default().push(n);
    }
    if groups.is_empty() {
        return Outcome::Infeasible { reasons: vec!["no accompaniment notes in the span".into()] };
    }
    if groups.values().filter(|g| g.len() == 1).count() * 2 > groups.len() {
        return Outcome::NeedsInput {
            question: "This accompaniment is a broken-chord figure, not chords. Revoicing it changes the figure's note order. Revoice the implied chords, or leave the figure?".into(),
            options: vec!["Revoice the implied chords".into(), "Leave the figure".into()],
        };
    }
    let chords = e.chord_segs("accompaniment");
    let mut prov = vec![];
    // per group: candidate voicings (sorted pitch vectors)
    let mut cands: Vec<Vec<Vec<u8>>> = vec![];
    let mut reasons = vec![];
    let keys: Vec<Tick> = groups.keys().cloned().collect();
    for &t in &keys {
        let g = &groups[&t];
        let Some((cid, seg)) = chords.iter().find(|(_, c)| c.start <= t && t < c.end) else {
            reasons.push(format!("no chord claim covers tick {t}"));
            cands.push(vec![]);
            continue;
        };
        prov.push(*cid);
        let mask = seg.label.mask();
        let tones: Vec<u8> = (0..12u8).filter(|p| mask_contains(mask, *p)).collect();
        let k = g.len();
        let top_limit = mel
            .and_then(|m| s.notes.values().filter(|n| n.part == m && n.onset <= t && t < n.end()).map(|n| n.pitch).min())
            .map(|p| p.saturating_sub(1))
            .unwrap_or(spec.hi)
            .min(spec.hi);
        let pinned: Vec<u8> = g.iter().filter(|n| spec.pinned.contains(&n.id)).map(|n| n.pitch).collect();
        for p in &pinned {
            if !mask_contains(mask, p % 12) {
                reasons.push(format!("pinned note at tick {t} (pc {}) is not a tone of {}", p % 12, seg.label.name()));
            }
        }
        let pool: Vec<u8> = (spec.lo..=top_limit).filter(|p| mask_contains(mask, p % 12)).collect();
        let mut out = vec![];
        let mut cur = vec![];
        fn rec(pool: &[u8], k: usize, start: usize, cur: &mut Vec<u8>, out: &mut Vec<Vec<u8>>) {
            if cur.len() == k {
                out.push(cur.clone());
                return;
            }
            for i in start..pool.len() {
                cur.push(pool[i]);
                rec(pool, k, i + 1, cur, out);
                cur.pop();
            }
        }
        rec(&pool, k, 0, &mut cur, &mut out);
        out.retain(|v| {
            let pcs: BTreeSet<u8> = v.iter().map(|p| p % 12).collect();
            let need = tones.len().min(k);
            // root and third must be present; fifth may be omitted when voices are few
            let root = seg.label.root;
            let third = ((root as i32 + seg.label.quality.intervals()[1]) % 12) as u8;
            pcs.len() >= need.min(pcs.len().max(need - 1)) && pcs.contains(&third) && (pcs.contains(&root) || seg.bass_pc == root)
                && pinned.iter().all(|p| v.contains(p))
                && v.windows(2).all(|w| w[1] - w[0] <= 12)
        });
        if out.is_empty() {
            reasons.push(format!("no voicing of {} with {} voices fits between {} and {} at tick {t}", seg.label.name(), k, spec.lo, top_limit));
        }
        cands.push(out);
    }
    if !reasons.is_empty() {
        return Outcome::Infeasible { reasons };
    }
    prov.sort();
    prov.dedup();
    // Viterbi over groups minimising total voice movement (from the original as start)
    let orig: Vec<Vec<u8>> = keys.iter().map(|t| {
        let mut v: Vec<u8> = groups[t].iter().map(|n| n.pitch).collect();
        v.sort();
        v
    }).collect();
    let cost = |a: &[u8], b: &[u8]| -> i32 { a.iter().zip(b).map(|(x, y)| (*x as i32 - *y as i32).abs()).sum() };
    let bass_at = |t: Tick| bass.and_then(|b| s.notes.values().filter(|n| n.part == b && n.onset <= t && t < n.end()).map(|n| n.pitch).min());
    let par = |pa: &[u8], pb: &[u8], ta: Tick, tb: Tick| -> bool {
        // parallel perfects between lowest accompaniment voice and bass
        match (bass_at(ta), bass_at(tb)) {
            (Some(ba), Some(bb)) if ba != bb && pa[0] != pb[0] => {
                let i1 = (pa[0] as i32 - ba as i32).rem_euclid(12);
                let i2 = (pb[0] as i32 - bb as i32).rem_euclid(12);
                (i1 == 7 || i1 == 0) && i1 == i2
            }
            _ => false,
        }
    };
    // two best distinct paths: run Viterbi twice, the second excluding the first's choice at its most costly group
    let solve = |exclude: Option<(usize, Vec<u8>)>| -> Option<(i32, Vec<Vec<u8>>)> {
        let n = keys.len();
        let mut dp: Vec<Vec<(i32, usize)>> = vec![];
        for i in 0..n {
            let mut row = vec![];
            for c in cands[i].iter() {
                if let Some((ei, ev)) = &exclude {
                    if *ei == i && ev == c {
                        row.push((i32::MAX / 2, 0));
                        continue;
                    }
                }
                let here = if c == &orig[i] { 6 } else { 0 }; // prefer an actual change
                if i == 0 {
                    row.push((cost(c, &orig[0]) / 2 + here, 0));
                } else {
                    let mut best = (i32::MAX / 2, 0);
                    for (pi, p) in cands[i - 1].iter().enumerate() {
                        if spec.forbid_parallels && par(p, c, keys[i - 1], keys[i]) {
                            continue;
                        }
                        let v = dp[i - 1][pi].0 + cost(p, c) + here;
                        if v < best.0 {
                            best = (v, pi);
                        }
                    }
                    row.push(best);
                }
            }
            dp.push(row);
        }
        let (mut bi, best) = dp[n - 1].iter().enumerate().min_by_key(|x| x.1 .0).map(|(i, v)| (i, v.0))?;
        if best >= i32::MAX / 2 {
            return None;
        }
        let mut path = vec![vec![]; n];
        for i in (0..n).rev() {
            path[i] = cands[i][bi].clone();
            bi = dp[i][bi].1;
        }
        Some((best, path))
    };
    let Some((_, p1)) = solve(None) else {
        return Outcome::Infeasible { reasons: vec!["every combination of voicings creates parallel fifths or octaves with the bass".into()] };
    };
    let mut sols = vec![p1.clone()];
    let worst = (0..keys.len()).max_by_key(|&i| cost(&p1[i], &orig[i])).unwrap();
    if let Some((_, p2)) = solve(Some((worst, p1[worst].clone()))) {
        if p2 != p1 {
            sols.push(p2);
        }
    }
    let acc_ids: Vec<NoteId> = groups.values().flatten().map(|n| n.id).collect();
    let mut fixed: Vec<NoteId> = s.notes.values().filter(|n| Some(n.part) == mel || Some(n.part) == bass).map(|n| n.id).collect();
    fixed.extend(spec.pinned.iter().cloned());
    let mut proposals = vec![];
    let mut errs = vec![];
    for sol in sols {
        let mut cs = ChangeSet::default();
        for (i, t) in keys.iter().enumerate() {
            let mut g: Vec<&Note> = groups[t].clone();
            g.sort_by_key(|n| n.pitch);
            // pinned notes keep their own pitch; the others take the remaining pitches in order
            let mut free: Vec<u8> = sol[i].clone();
            for n in g.iter().filter(|n| spec.pinned.contains(&n.id)) {
                if let Some(k) = free.iter().position(|p| *p == n.pitch) {
                    free.remove(k);
                }
            }
            let mut assign: Vec<(&Note, u8)> = vec![];
            let mut it = free.into_iter();
            for n in &g {
                if spec.pinned.contains(&n.id) {
                    assign.push((n, n.pitch));
                } else if let Some(p) = it.next() {
                    assign.push((n, p));
                }
            }
            for (n, p) in assign.iter().map(|(n, p)| (n, p)) {
                if n.pitch != *p {
                    let mut a = (*n).clone();
                    a.pitch = *p;
                    a.spelling = None;
                    cs.edits.push(Edit::Modify { before: (*n).clone(), after: a });
                }
            }
        }
        let mut guarantees = vec![
            Invariant::NotesUnchanged(fixed.clone()),
            Invariant::OnsetsUnchanged(acc_ids.clone()),
            Invariant::DurationsUnchanged(acc_ids.clone()),
            Invariant::OnlyTheseNotesChange(acc_ids.clone()),
            Invariant::PitchRange { notes: acc_ids.clone(), lo: spec.lo, hi: spec.hi },
            Invariant::NoUnisonOverlap(acc),
        ];
        for (cid, seg) in chords.iter().filter(|(_, c)| c.start < spec.end && c.end > spec.start) {
            let _ = cid;
            let ids: Vec<NoteId> = acc_ids.iter().filter(|i| { let n = &s.notes[i]; n.onset >= seg.start && n.onset < seg.end }).cloned().collect();
            guarantees.push(Invariant::ChordTones { notes: ids, mask: seg.label.mask() });
        }
        if spec.forbid_parallels {
            if let Some(b) = bass {
                guarantees.push(Invariant::NoParallelPerfects { a: acc, b, start: spec.start, end: spec.end });
            }
        }
        let summary = format!("revoice {} chord attack(s) between ticks {} and {}", keys.len(), spec.start, spec.end);
        match finish(e, "revoice", summary, cs, guarantees, vec!["accompaniment pitches", "spacing", "voice leading"], prov.clone(), required) {
            Ok(p) => proposals.push(p),
            Err(r) => errs.extend(r),
        }
    }
    if proposals.is_empty() { Outcome::Infeasible { reasons: errs } } else { Outcome::Proposals(rank(proposals)) }
}

// ------------------------------------------------------------ 3. rhythm

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Grid {
    Sixteenths,
    EighthTriplets,
}

/// Move score onsets of the selected notes onto a metrical grid while storing
/// the deviation as expressive timing, so the performance is unchanged and the
/// edit is exactly reversible. Notes that fit both grids about equally are
/// reported and two outcomes are offered.
pub fn clarify_rhythm(e: &Engine, notes: &[NoteId], grid: Option<Grid>, required: &[Invariant]) -> Outcome {
    let s = &e.score;
    let sel: Vec<&Note> = notes.iter().filter_map(|i| s.notes.get(i)).collect();
    let snap = |t: Tick, g: Grid| -> Tick {
        let beat = s.beat_ticks_at(t);
        let unit = match g {
            Grid::Sixteenths => beat / 4,
            Grid::EighthTriplets => beat / 3,
        };
        let m = s.metric(t);
        let base = m.bar_start + m.beat * beat;
        let k = ((m.offset as f64) / unit as f64).round() as Tick;
        base + k * unit
    };
    let err = |g: Grid| -> Tick { sel.iter().map(|n| (n.performed_onset() - snap(n.performed_onset(), g)).abs()).sum() };
    let grids: Vec<Grid> = match grid {
        Some(g) => vec![g],
        None => {
            let (a, b) = (err(Grid::Sixteenths), err(Grid::EighthTriplets));
            let tol = (sel.len() as Tick) * PPQ / 48;
            if (a - b).abs() <= tol { vec![Grid::Sixteenths, Grid::EighthTriplets] } else if a < b { vec![Grid::Sixteenths] } else { vec![Grid::EighthTriplets] }
        }
    };
    let ids: Vec<NoteId> = sel.iter().map(|n| n.id).collect();
    let mut proposals = vec![];
    let mut errs = vec![];
    for g in grids {
        let mut cs = ChangeSet::default();
        for n in &sel {
            let perf = n.performed_onset();
            let on = snap(perf, g);
            let end_perf = perf + n.dur;
            let end_q = snap(end_perf, g).max(on + 1);
            let mut a = (*n).clone();
            a.onset = on;
            a.micro = (perf - on) as i32;
            a.dur = end_q - on;
            if a != **n {
                cs.edits.push(Edit::Modify { before: (*n).clone(), after: a });
            }
        }
        let guarantees = vec![
            Invariant::PerformedTimingPreserved(ids.clone()),
            Invariant::PitchesUnchanged(ids.clone()),
            Invariant::OnlyTheseNotesChange(ids.clone()),
            Invariant::PartAssignmentsUnchanged,
            Invariant::MeterMapUnchanged,
        ];
        let summary = format!("place {} onset(s) on the {:?} grid, keeping the played timing as expression", ids.len(), g);
        match finish(e, "clarify_rhythm", summary, cs, guarantees, vec!["score onsets", "notated durations"], vec![], required) {
            Ok(p) => proposals.push(p),
            Err(r) => errs.extend(r),
        }
    }
    if proposals.is_empty() { Outcome::Infeasible { reasons: errs } } else { Outcome::Proposals(rank(proposals)) }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Collision {
    /// Refuse when the stretched notes would run into following notes.
    Refuse,
    /// Shift every later note of the same part by the added length.
    ShiftLater,
}

/// Rhythmic augmentation (factor > 1) or diminution (< 1) anchored at the first note.
pub fn scale_rhythm(e: &Engine, notes: &[NoteId], num: Tick, den: Tick, collision: Collision, required: &[Invariant]) -> Outcome {
    let s = &e.score;
    let mut sel: Vec<&Note> = notes.iter().filter_map(|i| s.notes.get(i)).collect();
    sel.sort_by_key(|n| (n.onset, n.pitch));
    if sel.is_empty() {
        return Outcome::Infeasible { reasons: vec!["empty selection".into()] };
    }
    let t0 = sel[0].onset;
    let part = sel[0].part;
    let old_end = sel.iter().map(|n| n.end()).max().unwrap();
    let new_end = t0 + (old_end - t0) * num / den;
    if (old_end - t0) * num % den != 0 || sel.iter().any(|n| ((n.onset - t0) * num) % den != 0 || (n.dur * num) % den != 0) {
        return Outcome::Infeasible { reasons: vec![format!("the rhythm cannot be scaled by {num}/{den} exactly at {} ticks per quarter", PPQ)] };
    }
    let ids: Vec<NoteId> = sel.iter().map(|n| n.id).collect();
    let later: Vec<&Note> = s.notes.values().filter(|n| n.part == part && n.onset >= old_end.min(new_end) && n.onset < new_end.max(old_end) && !ids.contains(&n.id)).collect();
    let all_later: Vec<&Note> = s.notes.values().filter(|n| n.part == part && n.onset >= old_end && !ids.contains(&n.id)).collect();
    let mut cs = ChangeSet::default();
    for n in &sel {
        let mut a = (*n).clone();
        a.onset = t0 + (n.onset - t0) * num / den;
        a.dur = n.dur * num / den;
        cs.edits.push(Edit::Modify { before: (*n).clone(), after: a });
    }
    let mut changed = ids.clone();
    if num > den && !later.is_empty() {
        match collision {
            Collision::Refuse => {
                return Outcome::NeedsInput {
                    question: format!("The stretched figure would overlap {} later note(s) of the same part. Shift the rest of the part later, or cancel?", later.len()),
                    options: vec!["Shift later material".into(), "Cancel".into()],
                };
            }
            Collision::ShiftLater => {
                for n in all_later {
                    let mut a = n.clone();
                    a.onset += new_end - old_end;
                    changed.push(n.id);
                    cs.edits.push(Edit::Modify { before: n.clone(), after: a });
                }
            }
        }
    }
    let guarantees = vec![
        Invariant::RhythmRatiosPreserved(ids.clone()),
        Invariant::PitchesUnchanged(ids.clone()),
        Invariant::IntervalsPreserved(ids.clone()),
        Invariant::OnlyTheseNotesChange(changed),
        Invariant::MeterMapUnchanged,
    ];
    let summary = format!("scale the rhythm of {} note(s) by {num}/{den} from tick {t0}", ids.len());
    match finish(e, "scale_rhythm", summary, cs, guarantees, vec!["onsets", "durations", "phrase length"], vec![], required) {
        Ok(p) => Outcome::Proposals(rank(vec![p])),
        Err(r) => Outcome::Infeasible { reasons: r },
    }
}

// ------------------------------------------------------------ 4. motif families with overlap

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum OverlapPolicy {
    Ask,
    /// Transform each shared note once (union of occurrences).
    Union,
    /// Skip occurrences that share notes with an earlier one.
    SkipOverlapping,
}

#[derive(Clone, Debug, Serialize)]
pub struct Family {
    pub occurrences: Vec<Vec<NoteId>>,
    pub shared: Vec<NoteId>,
}

/// All occurrences of a melodic shape (diatonic steps + rhythm ratios) in the
/// same part as the selection, including overlapping ones.
pub fn find_family(e: &Engine, selection: &[NoteId], key: Key) -> Family {
    let s = &e.score;
    let sel: Vec<&Note> = selection.iter().filter_map(|i| s.notes.get(i)).collect();
    let part = sel[0].part;
    let line = s.sorted_filtered(|n| n.part == part);
    let steps = |v: &[&Note]| v.windows(2).map(|w| analysis::degree_index(w[1], key, true) - analysis::degree_index(w[0], key, true)).collect::<Vec<_>>();
    let rhythm = |v: &[&Note]| v.windows(2).map(|w| w[1].onset - w[0].onset).collect::<Vec<_>>();
    let (qs, qr) = (steps(&sel), rhythm(&sel));
    let m = sel.len();
    let mut occ = vec![];
    for i in 0..=line.len().saturating_sub(m) {
        let w = &line[i..i + m];
        if steps(w) == qs && crate::corpus::ratio_eq(&rhythm(w), &qr) {
            occ.push(w.iter().map(|n| n.id).collect::<Vec<_>>());
        }
    }
    let mut count: BTreeMap<NoteId, usize> = BTreeMap::new();
    for o in &occ {
        for n in o {
            *count.entry(*n).or_default() += 1;
        }
    }
    Family { occurrences: occ, shared: count.into_iter().filter(|x| x.1 > 1).map(|x| x.0).collect() }
}

pub fn transpose_family(e: &Engine, fam: &Family, steps: i32, key: Key, policy: OverlapPolicy, required: &[Invariant]) -> Outcome {
    if !fam.shared.is_empty() && policy == OverlapPolicy::Ask {
        return Outcome::NeedsInput {
            question: format!("{} occurrence(s) found; {} note(s) belong to more than one occurrence. Move each shared note once, or skip occurrences that overlap an earlier one?", fam.occurrences.len(), fam.shared.len()),
            options: vec!["Move shared notes once".into(), "Skip overlapping occurrences".into()],
        };
    }
    let mut chosen: Vec<NoteId> = vec![];
    let mut used: BTreeSet<NoteId> = BTreeSet::new();
    let mut kept = 0;
    for o in &fam.occurrences {
        if policy == OverlapPolicy::SkipOverlapping && o.iter().any(|n| used.contains(n)) {
            continue;
        }
        kept += 1;
        for n in o {
            if used.insert(*n) {
                chosen.push(*n);
            }
        }
    }
    match diatonic_transpose(e, &chosen, steps, KeyChoice::This(key), Chromatic::KeepAlteration, required) {
        Outcome::Proposals(mut ps) => {
            for p in ps.iter_mut() {
                p.op = "transpose_family".into();
                p.summary = format!("{} occurrence(s) kept of {} ({:?}); {}", kept, fam.occurrences.len(), policy, p.summary);
            }
            Outcome::Proposals(ps)
        }
        other => other,
    }
}

// ------------------------------------------------------------ session

#[derive(Debug, Serialize)]
pub struct Diff {
    pub inserted: usize,
    pub deleted: usize,
    pub modified: usize,
    /// Claims present before and not after (by description), and the reverse.
    pub lost_claims: Vec<String>,
    pub new_claims: Vec<String>,
}

pub struct Session {
    pub engine: Engine,
    pub undo: Vec<(String, ChangeSet)>,
    pub redo: Vec<(String, ChangeSet)>,
}

impl Session {
    pub fn new(engine: Engine) -> Self {
        Self { engine, undo: vec![], redo: vec![] }
    }
    /// Apply a proposal to a copy and re-analyse it, without touching the session.
    pub fn preview(&self, p: &Proposal) -> Result<(Score, Diff), String> {
        let mut s = self.engine.score.clone();
        s.apply(&p.changes)?;
        let mut e2 = Engine::new(s.clone(), self.engine.options);
        e2.assertions = self.engine.assertions.clone();
        e2.analyze();
        let descs = |e: &Engine| -> BTreeSet<String> { e.store.claims.values().filter(|c| c.provider != "degree").map(|c| format!("{} @{}..{}", describe(&c.body), c.span.0, c.span.1)).collect() };
        let (a, b) = (descs(&self.engine), descs(&e2));
        let (mut ins, mut del, mut md) = (0, 0, 0);
        for ed in &p.changes.edits {
            match ed {
                Edit::Insert(_) => ins += 1,
                Edit::Delete(_) => del += 1,
                Edit::Modify { .. } => md += 1,
            }
        }
        Ok((s, Diff { inserted: ins, deleted: del, modified: md, lost_claims: a.difference(&b).cloned().collect(), new_claims: b.difference(&a).cloned().collect() }))
    }
    /// Accept: refuse when the score changed under the proposal's notes or when a
    /// claim the proposal relied on no longer holds.
    pub fn accept(&mut self, p: &Proposal) -> Result<(), String> {
        // 1. the notes the proposal edits must be exactly as they were
        let mut probe = self.engine.score.clone();
        probe.apply(&p.changes).map_err(|m| format!("stale proposal: {m}"))?;
        // 2. the key readings it was computed under must still be the effective ones
        if p.op.contains("transpose") {
            for (t, k) in &p.keys_used {
                let now = self.engine.key_at(*t).map(|x| x.1.name()).unwrap_or_default();
                if &now != k {
                    return Err(format!("stale proposal: computed in {k}, but the effective key at tick {t} is now {now}"));
                }
            }
        }
        // 3. every other claim it relied on must still exist with the same content
        for (id, desc) in &p.provenance {
            match self.engine.store.get(*id) {
                Some(c) if &describe(&c.body) == desc => {}
                _ => {
                    // the claim id may have been renumbered by re-analysis: accept if an identical claim exists
                    if !self.engine.store.claims.values().any(|c| &describe(&c.body) == desc) {
                        return Err(format!("stale proposal: the analysis it relied on changed ({desc})"));
                    }
                }
            }
        }
        self.engine.score.apply(&p.changes)?;
        self.engine.analyze();
        self.undo.push((p.summary.clone(), p.changes.clone()));
        self.redo.clear();
        Ok(())
    }
    pub fn undo(&mut self) -> Result<String, String> {
        let (label, cs) = self.undo.pop().ok_or("nothing to undo")?;
        self.engine.score.apply(&cs.inverse())?;
        self.engine.analyze();
        self.redo.push((label.clone(), cs));
        Ok(label)
    }
    pub fn redo(&mut self) -> Result<String, String> {
        let (label, cs) = self.redo.pop().ok_or("nothing to redo")?;
        self.engine.score.apply(&cs)?;
        self.engine.analyze();
        self.undo.push((label.clone(), cs));
        Ok(label)
    }
}
