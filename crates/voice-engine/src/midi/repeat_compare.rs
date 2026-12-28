//! Experimental: notes that differ by a semitone from other statements of their passage.
//!
//! A passage is what sounds within two quarters of a note. Where most of it returns at
//! another whole-quarter distance, at the same pitch or an octave away, the note itself is
//! looked up there: present, or a semitone neighbour in its place. This is the repetition
//! part of the reference in `docs/research/harmonic-anomaly-research`, at the same pitch
//! level only. It states what the notes say. Which statement is right is not known here:
//! a deliberate variation and a transcription error look the same.
use serde::Serialize;

pub const VERSION: &str = "repeat-compare-1";
/// Work grows with notes times length, so this is lower than for other analyses.
pub const MAX_NOTES: usize = 30_000;
/// Quarters on each side of a note that must return with it.
const CONTEXT: usize = 2;
/// Fewer notes than this around it are no passage.
const MIN_CONTEXT: usize = 5;
/// Part of the surroundings that must return, as a fraction.
const RATIO: (usize, usize) = (3, 4);
const MAX_PLACES: usize = 16;
const MAX_CELLS: u64 = 4_000_000;

#[derive(Clone, Copy, Debug)]
pub struct Sounding {
    pub start: u64,
    pub pitch: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Difference {
    /// Position in the request.
    pub note: usize,
    /// Where the others have it: a semitone below or above.
    pub semitones: i8,
    /// Other statements with the neighbour, and with this same pitch.
    pub differ: u32,
    pub agree: u32,
    /// Starts of statements with the neighbour, in ticks, at most sixteen.
    pub places: Vec<u64>,
}

#[derive(Clone, Default)]
struct Votes {
    agree: u32,
    below: u32,
    above: u32,
    /// Shift in quarters, and which neighbour was found there.
    shifts: Vec<(i64, i8)>,
}

fn shifted(mask: u128, semitones: i32) -> u128 {
    if semitones >= 0 {
        mask << semitones
    } else {
        mask >> -semitones
    }
}

/// `cells` is the timing resolution per quarter: 12 for score-like timing, 4 for played.
pub fn compare(
    notes: &[Sounding],
    ppq: u16,
    cells: u64,
    cancelled: &dyn Fn() -> bool,
) -> Result<Vec<Difference>, &'static str> {
    if notes.len() > MAX_NOTES {
        return Err("Too many notes to compare repeats; choose a smaller part.");
    }
    if ppq == 0 || !(1..=48).contains(&cells) || notes.iter().any(|n| n.pitch > 127) {
        return Err("Invalid notes for comparing repeats.");
    }
    let Some(first) = notes.iter().map(|n| n.start).min() else {
        return Ok(vec![]);
    };
    let ppq = u64::from(ppq);
    let base = first / ppq * ppq;
    let cell_of = |n: &Sounding| ((n.start - base) * cells + ppq / 2) / ppq;
    let last = notes.iter().map(cell_of).max().unwrap_or(0);
    if last > MAX_CELLS {
        return Err("The piece is too long to compare repeats; choose a smaller part.");
    }
    let length = last as usize + 1;
    let mut columns = vec![0u128; length];
    let mut members: Vec<Vec<usize>> = vec![vec![]; length];
    for (i, note) in notes.iter().enumerate() {
        let cell = cell_of(note) as usize;
        // A doubled note is one sound, and must not vote twice for its surroundings.
        columns[cell] |= 1 << note.pitch;
        members[cell].push(i);
    }
    let occupied: Vec<usize> = (0..length).filter(|&t| columns[t] != 0).collect();
    let mut before = vec![0usize; occupied.len() + 1];
    for (k, &t) in occupied.iter().enumerate() {
        before[k + 1] = before[k] + columns[t].count_ones() as usize;
    }
    let step = cells as usize;
    let reach = CONTEXT * step;
    let around: Vec<(usize, usize)> = occupied
        .iter()
        .map(|&t| {
            (
                occupied.partition_point(|&x| x + reach < t),
                occupied.partition_point(|&x| x <= t + reach),
            )
        })
        .collect();

    let mut votes = vec![Votes::default(); notes.len()];
    let mut hits = vec![0usize; occupied.len() + 1];
    let quarters = (length / step) as i64;
    for shift in (-quarters..=quarters).filter(|&s| s != 0) {
        if cancelled() {
            return Err("Cancelled.");
        }
        let there = |t: usize| {
            let u = t as i64 + shift * step as i64;
            usize::try_from(u)
                .ok()
                .and_then(|u| columns.get(u).copied())
                .unwrap_or(0)
        };
        for octave in [0i32, -12, 12] {
            for (k, &t) in occupied.iter().enumerate() {
                // Theirs, moved to this level, so one mask answers for the whole column.
                let theirs = shifted(there(t), -octave);
                hits[k + 1] = hits[k] + (columns[t] & theirs).count_ones() as usize;
            }
            if hits[occupied.len()] * RATIO.1 < MIN_CONTEXT * RATIO.0 {
                continue;
            }
            for (k, &t) in occupied.iter().enumerate() {
                let (from, to) = around[k];
                let others = before[to] - before[from] - 1;
                let found = hits[to] - hits[from];
                if others < MIN_CONTEXT || found * RATIO.1 < RATIO.0 * others {
                    continue;
                }
                let theirs = shifted(there(t), -octave);
                for &i in &members[t] {
                    let pitch = i32::from(notes[i].pitch);
                    let has = |p: i32| (0..128).contains(&p) && theirs >> p & 1 == 1;
                    let same = has(pitch);
                    if (found - usize::from(same)) * RATIO.1 < RATIO.0 * others {
                        continue;
                    }
                    let vote = &mut votes[i];
                    // A neighbour that this statement has as well is another note, not this one.
                    let own = |p: i32| (0..128).contains(&p) && columns[t] >> p & 1 == 1;
                    if same {
                        vote.agree += 1;
                    } else if has(pitch - 1) && !own(pitch - 1) {
                        vote.below += 1;
                        vote.shifts.push((shift, -1));
                    } else if has(pitch + 1) && !own(pitch + 1) {
                        vote.above += 1;
                        vote.shifts.push((shift, 1));
                    }
                }
            }
        }
    }

    let mut found: Vec<Difference> = votes
        .into_iter()
        .enumerate()
        .filter(|(_, v)| v.below.max(v.above) > v.agree)
        .map(|(note, v)| {
            let semitones = if v.below >= v.above { -1 } else { 1 };
            let mut places: Vec<u64> = v
                .shifts
                .iter()
                .filter(|(_, s)| *s == semitones)
                .filter_map(|(q, _)| notes[note].start.checked_add_signed(q * ppq as i64))
                .collect();
            places.sort_unstable();
            places.dedup();
            places.truncate(MAX_PLACES);
            Difference {
                note,
                semitones,
                differ: v.below.max(v.above),
                agree: v.agree,
                places,
            }
        })
        .collect();
    // The clearest majorities first; time decides between equals.
    found.sort_by_key(|d| {
        (
            std::cmp::Reverse(d.differ - d.agree),
            notes[d.note].start,
            d.note,
        )
    });
    Ok(found)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PPQ: u16 = 480;
    const LINE: [u8; 8] = [64, 65, 67, 69, 67, 65, 64, 60];

    /// Eight eighths and a held bass per bar, the same in every bar.
    fn bars(count: u64) -> Vec<Sounding> {
        (0..count)
            .flat_map(|bar| {
                let at = bar * 1920;
                let line = LINE.iter().enumerate().map(move |(i, &pitch)| Sounding {
                    start: at + i as u64 * 240,
                    pitch,
                });
                line.chain([Sounding {
                    start: at,
                    pitch: 40,
                }])
            })
            .collect()
    }

    fn run(notes: &[Sounding]) -> Vec<Difference> {
        compare(notes, PPQ, 12, &|| false).unwrap()
    }

    #[test]
    fn faithful_repeats_have_no_differences() {
        assert_eq!(run(&bars(6)), []);
        assert_eq!(run(&[]), []);
    }

    #[test]
    fn one_changed_note_is_named_with_the_places_that_disagree() {
        let mut notes = bars(5);
        // Bar 3, fourth eighth: 69 becomes 70.
        notes[2 * 9 + 3].pitch = 70;
        let found = run(&notes);
        assert_eq!(found.len(), 1);
        assert_eq!((found[0].note, found[0].semitones), (21, -1));
        assert_eq!((found[0].differ, found[0].agree), (4, 0));
        assert_eq!(found[0].places, [720, 2640, 6480, 8400]);
    }

    #[test]
    fn an_even_split_is_nobodys_mistake() {
        let mut notes = bars(4);
        notes[3].pitch = 70;
        notes[9 + 3].pitch = 70;
        // Two and two: each note has one that agrees and two that differ, so both sides
        // are listed alike and the list cannot suggest which is right.
        let found = run(&notes);
        assert_eq!(found.len(), 4);
        assert!(found.iter().all(|d| (d.differ, d.agree) == (2, 1)));
    }

    #[test]
    fn slightly_late_notes_still_count_and_other_intervals_do_not() {
        let mut notes = bars(5);
        notes[9 + 4].start += 15;
        notes[2 * 9 + 3].pitch = 72;
        assert_eq!(run(&notes), []);
    }

    #[test]
    fn refuses_what_it_cannot_do_and_can_be_cancelled() {
        let many = vec![
            Sounding {
                start: 0,
                pitch: 60
            };
            MAX_NOTES + 1
        ];
        assert!(compare(&many, PPQ, 12, &|| false).is_err());
        assert!(compare(&bars(2), 0, 12, &|| false).is_err());
        assert_eq!(compare(&bars(2), PPQ, 12, &|| true), Err("Cancelled."));
    }

    #[test]
    fn note_order_does_not_change_the_answer() {
        let mut notes = bars(5);
        notes[2 * 9 + 3].pitch = 70;
        let forward = run(&notes);
        notes.reverse();
        let backward = run(&notes);
        assert_eq!(forward[0].places, backward[0].places);
        assert_eq!(notes[backward[0].note].pitch, 70);
    }
}
