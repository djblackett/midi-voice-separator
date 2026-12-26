//! The scorecard: eight small rules with half-point weights, plus alternatives and plain-language reasons.
use crate::{collection::*, harmony, local, repeat, Note};
#[derive(Clone, Debug, PartialEq)]
pub struct Evidence { pub rule: &'static str, pub points: f64, pub value: f64 }
#[derive(Clone, Debug)]
pub struct Finding {
    pub note: usize,
    pub points: f64,
    pub evidence: Vec<Evidence>,
    /// Always starts with "keep". Changes follow, best supported first: (semitones, log support relative to keeping).
    pub alternatives: Vec<(i32, f64)>,
    pub chord: String,
    pub rival_chord: String,
    /// the leading chord has less than half of the support
    pub harmony_unclear: bool,
    pub outside: bool,
    pub partial_of: Option<(usize, u8)>,
    pub votes: repeat::Votes,
    /// Mean surprise of the 80 surrounding notes. Above [`WEAK_BASIS`] harmony and rarity say little here: keep quiet or say so.
    pub basis: f64,
}
pub const WEAK_BASIS: f64 = 2.4;
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Sensitivity { Strict, Normal, Wide }
impl Sensitivity {
    /// Chosen on development scores for 80 / 50 / 30 % right at 2 % injected semitone errors. Not a promise on other material.
    pub fn threshold(self) -> f64 { match self { Self::Strict => STRICT, Self::Normal => NORMAL, Self::Wide => WIDE } }
}
include!("thresholds.rs");
pub struct Options<'a> { pub declared: &'a [Region], pub repeat: repeat::Params }
impl Default for Options<'_> { fn default() -> Self { Self { declared: &[], repeat: repeat::Params::default() } } }
const NAMES: [&str; 12] = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
fn chord_name(c: usize) -> String { format!("{}{}", NAMES[c / harmony::NQ], harmony::QUALITIES[c % harmony::NQ].0) }
fn ln1p(v: u32) -> f64 { (v.min(8) as f64).ln_1p() }
/// One finding per note, in input order. The caller filters by points; an empty list is a valid result.
pub fn review(notes: &[Note], o: &Options) -> Vec<Finding> {
    if notes.is_empty() { return vec![] }
    let h = harmony::read(notes, o.declared);
    let l = local::surroundings(notes);
    let v = repeat::votes(notes, &o.repeat);
    let steps = local::steps(notes);
    let surprise: Vec<f64> = (0..notes.len()).map(|i| -h.predict[i][notes[i].pc()]).collect();
    let basis = local::mean_of_neighbours(&surprise, 40);
    (0..notes.len()).map(|i| {
        let pc = notes[i].pc();
        let p = &h.predict[i];
        let (dn, up) = (p[(pc + 11) % 12] - p[pc], p[(pc + 1) % 12] - p[pc]);
        let clash = (l[i].clash[0] - l[i].clash[1].min(l[i].clash[2])).min(2.0);
        let [s, sm, sp] = v[i].same;
        let [t, tm, tp] = v[i].moved;
        let mut e = vec![];
        let mut add = |rule, w: f64, value: f64| if value != 0.0 { e.push(Evidence { rule, points: w * value, value }) };
        add("harmony", 0.5, dn.max(up));
        add("repeats-differ", 3.5, (sm.max(sp) > s) as u8 as f64);
        add("repeats-agree", -5.0, ln1p(s));
        add("rare-here", 0.5, l[i].rarity);
        add("clash", 0.5, clash);
        add("transposed-repeats-differ", 2.5, (tm.max(tp) > t) as u8 as f64);
        add("transposed-repeats-agree", -4.0, ln1p(t));
        let (into, out) = steps[i];
        let small = |x: Option<i32>| x.is_some_and(|x| matches!(x.abs(), 1 | 2));
        let semi = |x: Option<i32>| x.is_some_and(|x| x.abs() == 1);
        let through = small(into) && small(out) && (into.unwrap().signum() == out.unwrap().signum() || into.unwrap() == -out.unwrap());
        let ornament = through && (semi(into) || semi(out)) && notes[i].dur <= 1.0;
        add("passing-or-neighbour", -1.5, ornament as u8 as f64);
        // order of the two neighbours: harmony, then votes, then clash
        let vote = |a: u32, b: u32| ((a as f64 + 0.3 * b as f64 + 0.3) / (s as f64 + 0.3 * t as f64 + 0.3)).ln();
        let mut alt = vec![(-1, dn + vote(sm, tm) + l[i].clash[0] - l[i].clash[1]), (1, up + vote(sp, tp) + l[i].clash[0] - l[i].clash[2])];
        alt.sort_by(|a, b| b.1.total_cmp(&a.1));
        alt.insert(0, (0, 0.0));
        Finding {
            note: i, points: e.iter().map(|x| x.points).sum(), evidence: e, alternatives: alt,
            chord: chord_name(h.chord[i]), rival_chord: chord_name(h.rival[i].0), harmony_unclear: h.support[i] < 0.5,
            outside: !h.collection[i].has(pc), partial_of: l[i].partial_of, votes: v[i], basis: basis[i],
        }
    }).collect()
}
/// Notes outside the collection, grouped by pitch class: the tool for one note name that is wrong again and again.
pub fn outside_groups(notes: &[Note], f: &[Finding], part: &[bool]) -> Vec<(usize, Vec<usize>)> {
    let mut g: Vec<(usize, Vec<usize>)> = (0..12).map(|p| (p, (0..notes.len()).filter(|&i| part[i] && f[i].outside && notes[i].pc() == p).collect())).collect();
    g.retain(|x: &(usize, Vec<usize>)| !x.1.is_empty());
    g.sort_by(|a, b| b.1.len().cmp(&a.1.len()).then(a.0.cmp(&b.0)));
    g
}
fn name(p: i32) -> String { format!("{}{}", NAMES[p.rem_euclid(12) as usize], p.div_euclid(12) - 1) }
/// One or two sentences built only from evidence that is present. States facts and what speaks for keeping the note.
pub fn explain(notes: &[Note], f: &Finding, declared: Option<&str>) -> String {
    let n = notes[f.note];
    let me = name(n.pitch as i32);
    let mut against = vec![];
    let mut keep: Vec<String> = vec![];
    let mut notes_on: Vec<String> = vec![];
    if f.outside { against.push(match declared { Some(d) => format!("is outside the declared {d}"), None => "is outside the key read from the surrounding notes".into() }) }
    let has = |r: &str| f.evidence.iter().find(|e| e.rule == r).map_or(0.0, |e| e.value);
    let harmony = has("harmony");
    if harmony > 1.0 { against.push(if f.harmony_unclear { format!("fits neither {} nor {}, the two likeliest chords", f.chord, f.rival_chord) } else { format!("does not belong to the {} around it", f.chord) }) }
    let [s, a, b] = f.votes.same;
    if a.max(b) > s {
        let other = name(n.pitch as i32 + if a >= b { -1 } else { 1 });
        against.push(format!("is {other} in {} other occurrence{} of this passage{}", a.max(b), if a.max(b) == 1 { "" } else { "s" }, if s > 0 { format!(" (and {me} in {s})") } else { String::new() }));
    }
    let [mt, ma, mb] = f.votes.moved;
    if ma.max(mb) > mt { against.push(format!("differs by a semitone from {} transposed statement{}", ma.max(mb), if ma.max(mb) == 1 { "" } else { "s" })) }
    if has("clash") > 0.5 { against.push("rubs a semitone against a held note".into()) }
    if s >= a.max(b) && s > 0 { keep.push(format!("it returns in {s} other occurrence{} of this passage", if s == 1 { "" } else { "s" })) }
    if has("passing-or-neighbour") > 0.0 { keep.push("it is short and moves by step on both sides, like a passing or neighbour note".into()) }
    if mt >= ma.max(mb) && mt > 0 && s == 0 { keep.push(format!("it returns in {mt} transposed statement{}", if mt == 1 { "" } else { "s" })) }
    if let Some((_, iv)) = f.partial_of { notes_on.push(format!("it sits {} above a sounding note, where an overtone can be mistaken for a note", match iv { 12 => "an octave", 19 => "a twelfth", 24 => "two octaves", 28 => "two octaves and a major third", _ => "two octaves and a fifth" })) }
    let mut t = if against.is_empty() { format!("{me}: nothing here speaks against it.") } else { format!("{me} {}.", join(&against)) };
    if !keep.is_empty() { t += &format!(" For keeping it: {}.", join(&keep)) }
    if !notes_on.is_empty() { t += &format!(" Worth checking by ear: {}.", join(&notes_on)) }
    if f.basis > WEAK_BASIS { t += " The surroundings follow no clear key or chords, so this rests on little." }
    t
}
fn join(v: &[String]) -> String {
    match v.len() { 1 => v[0].clone(), n => format!("{} and {}", v[..n - 1].join(", "), v[n - 1]) }
}
