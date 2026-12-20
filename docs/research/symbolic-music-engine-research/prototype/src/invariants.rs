//! Declared musical invariants and an independent validator. An operation
//! declares what it guarantees; the validator re-checks every declaration on the
//! before and after scores without trusting the operation.
use crate::analysis;
use crate::model::*;
use crate::theory::*;
use serde::Serialize;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub enum Invariant {
    /// Pitch, onset, duration and part identical.
    NotesUnchanged(Vec<NoteId>),
    OnsetsUnchanged(Vec<NoteId>),
    DurationsUnchanged(Vec<NoteId>),
    PitchesUnchanged(Vec<NoteId>),
    /// Successive chromatic intervals between these notes (in onset order).
    IntervalsPreserved(Vec<NoteId>),
    /// Successive diatonic steps under a key.
    DiatonicStepsPreserved { notes: Vec<NoteId>, key: Key },
    /// Inter-onset ratios of these notes (augmentation-invariant).
    RhythmRatiosPreserved(Vec<NoteId>),
    /// Performed onsets (onset + micro) unchanged: expression is kept.
    PerformedTimingPreserved(Vec<NoteId>),
    /// The last note end in the span is unchanged (phrase duration).
    SpanEndUnchanged { start: Tick, end: Tick, part: Option<PartId> },
    MeterMapUnchanged,
    TempoMapUnchanged,
    PartAssignmentsUnchanged,
    /// No note outside the given set changes at all.
    OnlyTheseNotesChange(Vec<NoteId>),
    /// Every note of the set sounds a chord tone of the given mask.
    ChordTones { notes: Vec<NoteId>, mask: u16 },
    PitchRange { notes: Vec<NoteId>, lo: u8, hi: u8 },
    /// No parallel fifths or octaves between consecutive simultaneities of two parts.
    NoParallelPerfects { a: PartId, b: PartId, start: Tick, end: Tick },
    /// No two notes of one part at the same pitch overlap in time.
    NoUnisonOverlap(PartId),
}

pub type Check = Result<(), String>;

fn get<'a>(s: &'a Score, id: &NoteId) -> Option<&'a Note> {
    s.notes.get(id)
}

fn ordered<'a>(s: &'a Score, ids: &[NoteId]) -> Option<Vec<&'a Note>> {
    let mut v: Option<Vec<&Note>> = ids.iter().map(|i| get(s, i)).collect();
    if let Some(v) = v.as_mut() {
        v.sort_by_key(|n| (n.onset, n.pitch, n.id));
    }
    v
}

fn by_id_order<'a>(s: &'a Score, ids: &[NoteId]) -> Option<Vec<&'a Note>> {
    ids.iter().map(|i| get(s, i)).collect()
}

pub fn check(inv: &Invariant, before: &Score, after: &Score) -> Check {
    let fail = |m: String| Err(m);
    match inv {
        Invariant::NotesUnchanged(ids) => {
            for i in ids {
                match (get(before, i), get(after, i)) {
                    (Some(a), Some(b)) if (a.onset, a.dur, a.pitch, a.part) == (b.onset, b.dur, b.pitch, b.part) => {}
                    _ => return fail(format!("note {} changed or disappeared", i.0)),
                }
            }
            Ok(())
        }
        Invariant::OnsetsUnchanged(ids) | Invariant::DurationsUnchanged(ids) | Invariant::PitchesUnchanged(ids) => {
            for i in ids {
                let (a, b) = match (get(before, i), get(after, i)) {
                    (Some(a), Some(b)) => (a, b),
                    _ => return fail(format!("note {} missing", i.0)),
                };
                let same = match inv {
                    Invariant::OnsetsUnchanged(_) => a.onset == b.onset,
                    Invariant::DurationsUnchanged(_) => a.dur == b.dur,
                    _ => a.pitch == b.pitch,
                };
                if !same {
                    return fail(format!("note {} changed ({:?})", i.0, std::mem::discriminant(inv)));
                }
            }
            Ok(())
        }
        Invariant::IntervalsPreserved(ids) => {
            let (a, b) = match (by_id_order(before, ids), by_id_order(after, ids)) {
                (Some(a), Some(b)) => (a, b),
                _ => return fail("notes missing".into()),
            };
            let iv = |v: &[&Note]| v.windows(2).map(|w| w[1].pitch as i32 - w[0].pitch as i32).collect::<Vec<_>>();
            if iv(&a) == iv(&b) { Ok(()) } else { fail(format!("chromatic intervals changed: {:?} -> {:?}", iv(&a), iv(&b))) }
        }
        Invariant::DiatonicStepsPreserved { notes, key } => {
            let (a, b) = match (by_id_order(before, notes), by_id_order(after, notes)) {
                (Some(a), Some(b)) => (a, b),
                _ => return fail("notes missing".into()),
            };
            let st = |v: &[&Note]| v.windows(2).map(|w| analysis::degree_index(w[1], *key, true) - analysis::degree_index(w[0], *key, true)).collect::<Vec<_>>();
            if st(&a) == st(&b) { Ok(()) } else { fail(format!("diatonic steps changed under {}: {:?} -> {:?}", key.name(), st(&a), st(&b))) }
        }
        Invariant::RhythmRatiosPreserved(ids) => {
            let (a, b) = match (ordered(before, ids), ordered(after, ids)) {
                (Some(a), Some(b)) => (a, b),
                _ => return fail("notes missing".into()),
            };
            let r = |v: &[&Note]| {
                let mut x: Vec<Tick> = v.windows(2).map(|w| w[1].onset - w[0].onset).collect();
                x.push(v.last().map(|n| n.dur).unwrap_or(0));
                x
            };
            if crate::corpus::ratio_eq(&r(&a), &r(&b)) { Ok(()) } else { fail(format!("rhythm ratios changed: {:?} -> {:?}", r(&a), r(&b))) }
        }
        Invariant::PerformedTimingPreserved(ids) => {
            for i in ids {
                match (get(before, i), get(after, i)) {
                    (Some(a), Some(b)) if a.performed_onset() == b.performed_onset() => {}
                    _ => return fail(format!("performed timing of note {} changed", i.0)),
                }
            }
            Ok(())
        }
        Invariant::SpanEndUnchanged { start, end, part } => {
            let last = |s: &Score| {
                s.notes
                    .values()
                    .filter(|n| n.onset >= *start && n.onset < *end && part.map_or(true, |p| n.part == p))
                    .map(|n| n.end())
                    .max()
            };
            if last(before) == last(after) { Ok(()) } else { fail(format!("span end moved {:?} -> {:?}", last(before), last(after))) }
        }
        Invariant::MeterMapUnchanged => if before.meter == after.meter { Ok(()) } else { fail("meter map changed".into()) },
        Invariant::TempoMapUnchanged => if before.tempo == after.tempo { Ok(()) } else { fail("tempo map changed".into()) },
        Invariant::PartAssignmentsUnchanged => {
            for (id, a) in &before.notes {
                if let Some(b) = after.notes.get(id) {
                    if a.part != b.part {
                        return fail(format!("note {} moved to another part", id.0));
                    }
                }
            }
            Ok(())
        }
        Invariant::OnlyTheseNotesChange(ids) => {
            for (id, a) in &before.notes {
                if !ids.contains(id) && after.notes.get(id) != Some(a) {
                    return fail(format!("note {} outside the declared set changed", id.0));
                }
            }
            for id in after.notes.keys() {
                if !before.notes.contains_key(id) && !ids.contains(id) {
                    return fail(format!("undeclared new note {}", id.0));
                }
            }
            Ok(())
        }
        Invariant::ChordTones { notes, mask } => {
            for i in notes {
                match get(after, i) {
                    Some(n) if mask_contains(*mask, n.pitch % 12) => {}
                    Some(n) => return fail(format!("note {} (pc {}) is not a chord tone", i.0, n.pitch % 12)),
                    None => return fail(format!("note {} missing", i.0)),
                }
            }
            Ok(())
        }
        Invariant::PitchRange { notes, lo, hi } => {
            for i in notes {
                if let Some(n) = get(after, i) {
                    if n.pitch < *lo || n.pitch > *hi {
                        return fail(format!("note {} pitch {} outside {}..={}", i.0, n.pitch, lo, hi));
                    }
                }
            }
            Ok(())
        }
        Invariant::NoParallelPerfects { a, b, start, end } => parallels(after, *a, *b, *start, *end),
        Invariant::NoUnisonOverlap(p) => {
            let v = after.sorted_filtered(|n| n.part == *p);
            for (i, x) in v.iter().enumerate() {
                for y in v.iter().skip(i + 1) {
                    if y.onset >= x.end() {
                        break;
                    }
                    if y.pitch == x.pitch {
                        return fail(format!("notes {} and {} overlap at the same pitch", x.id.0, y.id.0));
                    }
                }
            }
            Ok(())
        }
    }
}

/// Parallel perfect fifths/octaves between the highest note of part `a` and the
/// lowest of part `b` at consecutive common onsets.
pub fn parallels(s: &Score, a: PartId, b: PartId, start: Tick, end: Tick) -> Check {
    let mut onsets: Vec<Tick> = s.notes.values().filter(|n| (n.part == a || n.part == b) && n.onset >= start && n.onset < end).map(|n| n.onset).collect();
    onsets.sort();
    onsets.dedup();
    let sounding = |t: Tick, p: PartId, high: bool| {
        let it = s.notes.values().filter(move |n| n.part == p && n.onset <= t && t < n.end()).map(|n| n.pitch);
        if high { it.max() } else { it.min() }
    };
    let mut prev: Option<(u8, u8)> = None;
    for t in onsets {
        let (x, y) = match (sounding(t, a, false), sounding(t, b, true)) {
            (Some(x), Some(y)) => (x, y),
            _ => continue,
        };
        if let Some((px, py)) = prev {
            let iv = |u: u8, l: u8| (u as i32 - l as i32).rem_euclid(12);
            let perfect = |i: i32| i == 0 || i == 7;
            if (px, py) != (x, y) && px != x && py != y && perfect(iv(px, py)) && iv(px, py) == iv(x, y) {
                return Err(format!("parallel {} at tick {t}", if iv(x, y) == 0 { "octaves" } else { "fifths" }));
            }
        }
        prev = Some((x, y));
    }
    Ok(())
}

pub fn check_all(invs: &[Invariant], before: &Score, after: &Score) -> Vec<(Invariant, Check)> {
    invs.iter().map(|i| (i.clone(), check(i, before, after))).collect()
}

pub fn name(inv: &Invariant) -> String {
    let s = format!("{:?}", inv);
    s.split(['(', ' ', '{']).next().unwrap_or("").to_string()
}
