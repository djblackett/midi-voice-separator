"""Original M4 development scores. No chord dictionary or analysis imports.
One unit = 120 ticks. Chord annotations are separate from the MIDI voicings.
A missing annotation is unscored. Explicit [] for links means a negative.
"""
C = [48, 55, 64]
F = [41, 57, 60]
G = [43, 59, 62]
V = [43, 53, 59, 62]
A = [45, 60, 64]
D = [50, 57, 65]
E7 = [40, 56, 59, 62]
D7 = [38, 54, 57, 60]
MAJOR = (0, "Major")
MINOR = (9, "Minor")


def score(family, name, blocks, labels=None, *, notes=(), centres=(), links=None,
          ambiguous=(), functions=()):
    events, spans = [], []
    t = 0
    if labels is not None:
        assert len(labels) == len(blocks)
    for i, (length, pitches) in enumerate(blocks):
        events.extend([120*t, 120*(t+length), p, c, 88] for c, p in enumerate(pitches))
        if labels is not None:
            root, quality, *bass = labels[i].split()
            inversion = None if bass == ["-"] else "Pedal" if bass == ["P"] else int(bass[0])
            spans.append([120*t, 120*(t+length), int(root), quality, inversion])
        t += length
    for a, b, p, c in notes:
        events.append([120*a, 120*b, p, c, 88])
    keys = [[120*a, 120*b, k] for a, b, k in centres]
    return dict(family=family, name=name, events=events, spans=spans,
                centres=keys, links=links, ambiguous=ambiguous, functions=functions)


def cases():
    c, f, g, v, a = "0 Major 0", "5 Major 0", "7 Major 0", "7 Dominant7 0", "9 Minor 0"
    d, e7, d7 = "2 Minor 0", "4 Dominant7 0", "2 Dominant7 0"
    cadence = [C, F, V, C]
    for name, lengths in [("square", [4]*4), ("pickup", [3, 6, 2, 5]),
                          ("rush", [2, 1, 2, 3]), ("anticipate", [7, 4, 3, 2])]:
        yield score("rhythm", name, list(zip(lengths, cadence)), [c, f, v, c],
                    centres=[(0, sum(lengths), MAJOR)], links=[],
                    functions=[(2, "Dominant")])
    yield score("rhythm", "one-beat", [(1, p) for p in [C, D, G, C]], [c, d, g, c])
    yield score("bass", "inversions", [(5, [40, 55, 60]), (3, [48, 57, 65]),
                                      (6, [41, 55, 59, 62]), (6, C)],
                ["0 Major 1", "5 Major 2", "7 Dominant7 3", c], links=[])
    yield score("bass", "pedal", [(4, x) for x in [C, F, V, C]],
                ["0 Major P", "5 Major P", "7 Dominant7 P", "0 Major P"],
                notes=[(0, 16, 36, 4)], links=[], centres=[(0, 16, MAJOR)])
    yield score("bass", "moving", [(4, x) for x in cadence], [c, f, v, c],
                notes=[(i*4, 4+i*4, p, 4) for i, p in enumerate([36, 29, 31, 36])],
                links=[], centres=[(0, 16, MAJOR)])
    yield score("colour", "omitted-fifths", [(6, [48, 64]), (3, [43, 53, 59]), (7, C)],
                [c, v, c], centres=[(0, 16, MAJOR)])
    yield score("colour", "sus", [(5, [48, 55, 65]), (3, C), (5, [43, 57, 62]), (3, G)],
                ["0 Sus4 0", c, "7 Sus2 0", g])
    yield score("colour", "sevenths", [(4, [50, 57, 60, 65]), (4, V), (8, [48, 55, 59, 64])],
                ["2 Minor7 0", v, "0 Major7 0"], centres=[(0, 16, MAJOR)])
    yield score("colour", "chromatic-mediant", [(5, C), (3, [44, 60, 63]), (3, G), (5, C)],
                [c, "8 Major 0", g, c], centres=[(0, 16, MAJOR)])
    for name, durations, sequence, labels, function in [
        ("applied", [8, 4, 4, 4, 4, 8], [C, F, D7, G, V, C], [c, f, d7, g, v, c],
         "AppliedDominant"),
        ("deceptive", [8, 4, 4, 4, 4, 8], [C, F, V, A, V, C], [c, f, v, a, v, c],
         "DeceptiveDominant"),
        ("relative", [8, 4, 4, 4, 4, 8], [C, F, E7, A, V, C], [c, f, e7, a, v, c],
         "AppliedDominant")]:
        yield score("cadence", name, list(zip(durations, sequence)), labels,
                    centres=[(0, 32, MAJOR)], functions=[(2, function)], links=[])
    first = [(8, C), (4, F), (4, V), (8, C)]
    minor = [(8, A), (4, D), (4, E7), (8, A)]
    remote = [(8, [42, 58, 61]), (4, [47, 54, 63]), (4, [37, 53, 56, 59]), (8, [42, 58, 61])]
    for name, tail, labels, key in [
        ("to-minor", minor, [a, d, e7, a], MINOR),
        ("to-fsharp", remote, ["6 Major 0", "11 Major 0", "1 Dominant7 0", "6 Major 0"],
         (6, "Major"))]:
        yield score("modulation", name, first + tail, [c, f, v, c] + labels,
                    centres=[(0, 24, MAJOR), (24, 48, key)])
    yield score("modulation", "back", minor + first, [a, d, e7, a, c, f, v, c],
                centres=[(0, 24, MINOR), (24, 48, MAJOR)])
    yield score("minor", "home", minor, [a, d, e7, a], centres=[(0, 24, MINOR)])
    for name, pitches in [("broken", [48, 64, 55]*2 + [43, 59, 62]*2 + [48, 55, 64]*2),
                          ("descending", [76, 67, 60]*2 + [74, 71, 67]*2 + [72, 67, 64]*2)]:
        yield score("broken", name, [(6, [])]*3, ["0 Major -", "7 Major -", "0 Major -"],
                    notes=[(i, i+1, p, 0) for i, p in enumerate(pitches)], links=[])
    # Edge endpoints are identified by (onset unit, pitch), never parser ordinals.
    for name, melody, kind in [
        ("passing", [72, 74, 76], "Passing"), ("lower", [72, 71, 72], "Neighbour"),
        ("upper", [76, 77, 76], "Neighbour"), ("approach", [79, 75, 76], "Chromatic"),
        ("leap", [72, 74, 79], None), ("unprepared", [79, 74, 76], None),
        ("repeat", [72, 74, 74], None)]:
        yield score("line", name, [(8, C)], [c],
                    notes=[(0, 3, melody[0], 4), (3, 4, melody[1], 4), (4, 8, melody[2], 4)],
                    links=[] if not kind else [(3, melody[1], 4, melody[2], kind)])
    for name, next_chord, label, links in [
        ("prepared", G, g, [(2, 72, 6, 71, "Suspension")]), ("unchanged", C, c, [])]:
        yield score("hold", name, [(4, C), (4, next_chord)] if name == "prepared" else [(8, C)],
                    [c, label] if name == "prepared" else [c],
                    notes=[(2, 6, 72, 4), (6, 8, 71, 4)], links=links)
    yield score("line", "contrary", [(8, C)], [c],
                notes=[(0, 3, 72, 4), (3, 4, 74, 4), (4, 8, 76, 4),
                       (0, 3, 67, 5), (3, 4, 65, 5), (4, 8, 64, 5)],
                links=[(3, 74, 4, 76, "Passing"), (3, 65, 4, 64, "Passing")])
    yield score("null", "drums", [], notes=[(0, 8, p, 9) for p in C], links=[])
    yield score("null", "rest", [], notes=[(8, 9, 36, 9)], links=[])
    yield score("null", "solitary", [(8, [60])], links=[])
    yield score("null", "saturation", [(8, list(range(48, 54)) + list(range(66, 69)))],
                notes=[(0, 8, p, 0) for p in [57, 58, 59]], links=[])
    yield score("ambiguous", "relative-loop", [(4, p) for p in [C, A, F, G]*2],
                ambiguous=["C major", "A minor"])
    yield score("ambiguous", "sixth", [(8, [45, 60, 64, 67])], ambiguous=["Am7", "C6/A"])
    yield score("ambiguous", "symmetric", [(8, [47, 50, 53, 56])],
                ambiguous=["Bdim7", "Ddim7", "Fdim7", "Abdim7"])
    yield score("ambiguous", "dorian", [(4, p) for p in [D, G, D, C]*2],
                ambiguous=["D Dorian", "C major", "no conventional key"])
    yield score("ambiguous", "quartal", [(3, [p, p+5, p+10]) for p in [48, 50, 54, 56]],
                ambiguous=["parallel fourths", "suspended chords"])
    yield score("ambiguous", "imitative", [],
                notes=[(i+2*c, i+2*c+1, p+7*c, c) for c in range(2)
                       for i, p in enumerate([60, 64, 62, 65, 64, 67, 65, 62])],
                ambiguous=["displaced lines", "vertical dyads"])
    yield score("ambiguous", "rivals", [],
                notes=[(0, 4, 48, 0), (4, 8, 43, 0), (4, 8, 62, 1),
                       (2, 6, 72, 2), (4, 6, 69, 3), (6, 8, 71, 2)],
                ambiguous=["C-B suspension", "A-B pickup", "Gsus4 to G"])

    # Second development batch after first inspection. Changes of inversion
    # alone are not changes of root or quality.
    yield score("bass", "walk", [(4, C), (4, [40, 55, 60]), (4, [43, 60, 64]), (4, C)],
                [c, "0 Major 1", "0 Major 2", c], links=[])
    yield score("bass", "held-upper", [(4, [48, 64]), (4, [40, 60]), (4, [43, 64, 60])],
                [c, "0 Major 1", "0 Major 2"], notes=[(0, 12, 67, 4)], links=[])
    for name, melody, kind in [
        ("down", [76, 74, 72], "Passing"), ("return", [79, 81, 79], "Neighbour"),
        ("side-slip", [72, 80, 79], "Chromatic"), ("escape", [76, 74, 67], None)]:
        yield score("line", name, [(8, C)], [c],
                    notes=[(0, 4, melody[0], 3), (4, 5, melody[1], 3), (5, 8, melody[2], 3)],
                    links=[] if not kind else [(4, melody[1], 5, melody[2], kind)])
    yield score("line", "fork", [(8, C)], [c],
                notes=[(0, 3, 72, 3), (3, 4, 74, 3), (4, 8, 76, 3), (4, 8, 72, 4)],
                links=[(3, 74, 4, 76, "Passing")])
    yield score("line", "two-in", [(8, C)], [c],
                notes=[(0, 3, 72, 3), (3, 4, 74, 3), (4, 8, 76, 3),
                       (0, 3, 76, 4), (3, 4, 77, 4)], links=[(3, 74, 4, 76, "Passing")])
