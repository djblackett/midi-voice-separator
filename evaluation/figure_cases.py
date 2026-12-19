"""Original hand-authored M3 development references, PPQ 480, implicit 4/4.
Keys are positions in the source table (before blinding). Ranges are half-open.
One primary figure group per positive. Unknown readings are excluded from accuracy.
"""
from dataclasses import dataclass


@dataclass
class Case:
    family: str
    name: str
    events: list
    kind: str = "None"
    groups: tuple = ()
    # Per subsequent occurrence: tick displacement and semitones (None = rhythm only).
    transfers: tuple = ()
    # Corresponding positions in the first and second statement for edited copies.
    alignment: tuple = ()
    period: int = 0
    bars: tuple = ()
    cycles: tuple = ()  # (source keys, period) under editor semantics
    collapsed_cycles: tuple | None = None


def notes(ticks, pitches, length=70, channel=0):
    return [[t, t + length, p, channel, 88] for t, p in zip(ticks, pitches, strict=True)]


def pulse(start, step, pitches, **kwargs):
    return notes(range(start, start + len(pitches) * step, step), pitches, **kwargs)


def cases():
    pair = (range(6), range(6, 12))
    theme = notes([0, 120, 360, 450, 600, 840], [60, 65, 62, 69, 67, 64])
    copy = notes([1920, 2040, 2280, 2370, 2520, 2760], [60, 65, 62, 69, 67, 64])
    yield Case("statement", "literal", theme + copy, "Melody", pair, ((1920, 0),), bars=pair)
    yield Case("statement", "pickup", theme + notes(
        [1410, 1530, 1770, 1860, 2010, 2250], [60, 65, 62, 69, 67, 64]),
        "Melody", pair, ((1410, 0),))
    yield Case("statement", "up", theme + notes(
        [1920, 2040, 2280, 2370, 2520, 2760], [67, 72, 69, 76, 74, 71]),
        "Melody", pair, ((1920, 7),))
    yield Case("statement", "new-pitches", theme + notes(
        [1350, 1470, 1710, 1800, 1950, 2190], [75, 71, 64, 62, 66, 60]),
        "Rhythm", pair, ((1350, None),))
    yield Case("statement", "lost", theme + notes(
        [1500, 1620, 1950, 2100, 2340], [57, 62, 66, 64, 61]),
        "Melody", (range(6), range(6, 11)), ((1500, -3),),
        ((0, 0), (1, 1), (3, 2), (4, 3), (5, 4)))
    yield Case("statement", "turn", theme + notes(
        [1680, 1800, 1910, 2040, 2130, 2280, 2520], [62, 67, 66, 64, 71, 69, 66], 55),
        "Melody", (range(6), range(6, 13)), ((1680, 2),),
        ((0, 0), (1, 1), (2, 3), (3, 4), (4, 5), (5, 6)))
    yield Case("statement", "shuffled-gaps", theme + notes(
        [1420, 1660, 1810, 1930, 2170, 2260], [71, 69, 60, 64, 66, 62]))
    yield Case("statement", "interlocked", [e[:3] + [i % 2, 88]
                                            for i, e in enumerate(theme + copy)], bars=pair)
    # Same displaced contour played by different sources is still a recurrence.
    yield Case("answer", "down-jitter", notes(
        [80, 260, 350, 650, 770, 980], [71, 68, 73, 65, 67, 66]) + notes(
        [1660, 1844, 1925, 2236, 2350, 2556], [63, 60, 65, 57, 59, 58], channel=1),
        "Melody", pair, ((1580, -8),))
    yield Case("answer", "rhythmic-jitter", notes(
        [80, 260, 350, 650, 770, 980], [71, 68, 73, 65, 67, 66]) + notes(
        [1660, 1844, 1925, 2236, 2350, 2556], [42, 45, 47, 50, 48, 46]),
        "Rhythm", pair, ((1580, None),))
    yield Case("leap", "pulse-contour", pulse(0, 150, [53, 64, 62, 56, 60]) +
               pulse(2175, 150, [58, 69, 67, 61, 65]),
               "Melody", (range(5), range(5, 10)), ((2175, 5),))
    yield Case("leap", "small-fragment", pulse(0, 120, [61, 66, 64]) +
               pulse(960, 120, [64, 69, 67]))
    yield Case("pulse", "plain", pulse(0, 120, [55] * 16))
    yield Case("pulse", "scales", pulse(0, 160, [48, 50, 52, 54, 56, 58]) +
               pulse(1200, 160, [55, 57, 59, 61, 63, 65]))
    yield Case("pulse", "unrelated", pulse(0, 120, [60, 68, 63, 62, 72, 66]) +
               pulse(1920, 120, [40, 43, 41, 47, 49, 46]))
    yield Case("backbeat", "accents", notes([0, 90, 300, 480, 840], [43, 45, 51, 43, 47]) +
               notes([1560, 1650, 1860, 2040, 2400], [64, 60, 57, 62, 65]),
               "Rhythm", (range(5), range(5, 10)), ((1560, None),))
    vamp = notes([0, 120, 360, 540, 720, 960, 1080, 1320, 1500, 1680,
                  1920, 2040, 2280, 2460, 2640], [40, 47, 43, 46, 41] * 3)
    triple = (range(5), range(5, 10), range(10, 15))
    yield Case("ground", "vamp", vamp, "Ostinato", triple, ((960, 0), (1920, 0)))
    yield Case("ground", "under-lead", vamp + notes([0, 420, 1080, 1590, 2250],
               [74, 70, 73, 71, 69], 365, 1), "Ostinato", triple, ((960, 0), (1920, 0)))
    yield Case("riff", "syncopated", notes([30, 270, 390, 450, 750, 990, 1110, 1170,
               1470, 1710, 1830, 1890], [62, 57, 64, 61] * 3, 50), "Ostinato",
               (range(4), range(4, 8), range(8, 12)), ((720, 0), (1440, 0)))
    triad = pulse(0, 120, [60, 64, 67] * 3)
    cycle = ((range(9), 3),)
    yield Case("triad", "cycle", triad, "Arpeggio", (range(9),), period=3, cycles=cycle)
    yield Case("triad", "held-and-staggered", triad + notes(
        [0, 180, 480, 780], [40, 76, 73, 75], 175, 1), "Arpeggio", (range(9),),
        period=3, cycles=cycle, collapsed_cycles=())
    yield Case("triad", "in-line", pulse(0, 120, [62, 61] + [60, 64, 67] * 3 + [66, 69]),
               "Arpeggio", (range(2, 11),), period=3)
    yield Case("triad", "octave-cycle", pulse(0, 120, [60, 64, 67, 72, 76, 79]),
               "Arpeggio", (range(6),), period=3)
    yield Case("triad", "braid", [e[:3] + [i % 3, 88] for i, e in enumerate(triad)],
               "Ambiguous", collapsed_cycles=cycle)
    yield Case("triad", "wrong-order", pulse(0, 120, [60, 64, 67, 64, 60, 67]))
    yield Case("broken", "alberti", pulse(0, 100, [48, 55, 52, 55] * 2),
               "Arpeggio", (range(8),), period=4, cycles=((range(8), 4),))
    yield Case("broken", "slow", pulse(0, 360, [48, 55, 52, 55] * 2),
               "Arpeggio", (range(8),), period=4)
    yield Case("broken", "two-streams", pulse(0, 200, [43, 47, 43, 47]) +
               pulse(100, 200, [76, 76, 76, 76], channel=1))
    yield Case("ornaments", "tremolo", pulse(0, 90, [62, 64] * 5), cycles=((range(10), 2),))
    yield Case("ornaments", "alternating", pulse(0, 180, [48] * 5) +
               pulse(90, 180, [67] * 5, channel=1),
               collapsed_cycles=(([0, 5, 1, 6, 2, 7, 3, 8, 4, 9], 2),))
    yield Case("ornaments", "ambiguous-trill", pulse(0, 120, [60, 67] * 4),
               "Ambiguous", cycles=((range(8), 2),))
    yield Case("bars", "drum-only", pulse(0, 120, [36, 38, 42], channel=9) +
               pulse(1920, 120, [36, 38, 42], channel=9), bars=(range(3), range(3, 6)))
    yield Case("bars", "singleton", notes([0, 1920], [61, 61]))
    yield Case("bars", "changed-tail", notes([0, 480], [60, 64]) +
               notes([1920, 2400], [60, 64], 80))

    # Second development batch. More texture and weaker cues, still no held-out music.
    yield Case("breath", "rest-inside", notes(
        [0, 130, 360, 1080, 1200, 1390], [62, 60, 64, 55, 61, 57]) + notes(
        [2310, 2440, 2670, 3390, 3510, 3700], [65, 63, 67, 58, 64, 60]),
        "Melody", pair, ((2310, 3),))
    yield Case("backbeat", "two-lengths", notes(
        [0, 180, 270, 360, 540, 720], [53, 57, 54, 60, 65, 63]) + notes(
        [1210, 1390, 1480, 1570, 1750, 1930], [39, 46, 42, 40, 43, 47]),
        "Rhythm", pair, ((1210, None),))
    yield Case("triad", "cluster", triad +
               pulse(0, 120, [57, 59, 63, 61, 62, 59, 61, 63, 65], channel=1) +
               pulse(0, 120, [72, 69, 66, 70, 68, 73, 68, 69, 71], channel=2),
               "Arpeggio", (range(9),), period=3, cycles=cycle, collapsed_cycles=())
    yield Case("broken", "neighbour", pulse(0, 110, [51, 58, 55, 58] * 2) +
               notes([60, 175, 650], [62, 57, 61], 85, 1),
               "Arpeggio", (range(8),), period=4, cycles=((range(8), 4),), collapsed_cycles=())
    yield Case("quartet", "seventh", notes(
        [0, 97, 190, 291, 383, 483, 577, 673], [60, 64, 67, 70] * 2),
        "Arpeggio", (range(8),), period=4, cycles=((range(8), 4),))
    yield Case("quartet", "revoiced", pulse(0, 100, [60, 64, 67, 70, 70, 67, 64, 60]))
    yield Case("ground", "soft-variation", notes(
        [0, 120, 360, 540, 720, 960, 1087, 1313, 1503, 1681,
         1920, 2048, 2276, 2456, 2645], [40, 47, 43, 46, 41] * 3),
        "Ostinato", triple, ((960, 0), (1920, 0)))
    yield Case("statement", "velocity", theme + [e[:4] + [55] for e in copy],
               "Melody", pair, ((1920, 0),), bars=pair)
    yield Case("exchange", "parallel-triads", pulse(0, 180, [48, 50, 52, 53, 55, 57]) +
               pulse(0, 180, [52, 54, 56, 57, 59, 61], channel=1) +
               pulse(0, 180, [55, 57, 59, 60, 62, 64], channel=2))
    yield Case("exchange", "staggered-sources", notes([0, 240, 510, 690, 900],
               [48, 53, 51, 55, 50]) + notes([1000, 1240, 1510, 1690, 1900],
               [72, 77, 75, 79, 74], channel=1), "Melody", (range(5), range(5, 10)),
               ((1000, 24),))
