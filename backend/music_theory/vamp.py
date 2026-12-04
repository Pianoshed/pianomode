"""Vamp figures: how a short repeating chord pattern is actually played.

A vamp is a one- or two-chord loop, and what makes it a vamp is the *figure* played on it: a left
hand bass pattern and a right hand rhythm, the same every bar. The plain meter comping in `meter.py`
(bass on 1 and 3, chords on 2 and 4) is only a generic accompaniment, so lessons name a figure here
instead: `"vamp": "gospel"` or, to build a vamp up layer by layer, one figure per chord.

Pure functions, no audio. Times are in quarter-note beats from the start of the bar. A figure may be
two bars long (a clave pattern is): it is cycled over the bars. Hits are
`(hand, what, at, length, velocity)`, where `what` is a root, fifth or octave in the bass, the whole
chord, the chord with its top note doubled, or the n-th chord tone (a broken chord).
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Final

from music_theory.meter import EPS, Chunk, CompNote, bar_length

Hit = tuple[str, str, float, float, int]  # hand, what, start in bar, length, velocity


def _quarters(hand: str, what: str, vel: int, bars: int = 4, length: float = 1.0) -> list[Hit]:
    return [(hand, what, float(i), length, vel) for i in range(bars)]


# name -> (time signature it is written for, the bar patterns it cycles through, description)
VAMPS: Final[dict[str, tuple[tuple[int, int], tuple[tuple[Hit, ...], ...], str]]] = {
    "bass": (
        (4, 4),
        (((("L", "root", 0.0, 4.0, 72)),),),
        "bass note alone, held the whole bar",
    ),
    "pad": (
        (4, 4),
        ((("L", "root", 0.0, 4.0, 62), ("R", "chord", 0.0, 4.0, 56)),),
        "bass note and chord held the whole bar",
    ),
    "pulse": (
        (4, 4),
        (
            (
                ("L", "root", 0.0, 1.0, 80), ("L", "fifth", 1.0, 1.0, 70),
                ("L", "root", 2.0, 1.0, 76), ("L", "fifth", 3.0, 1.0, 70),
                ("R", "chord", 0.0, 4.0, 56),
            ),
        ),
        "root and fifth in quarter notes under a held chord",
    ),
    "root_octave": (
        (4, 4),
        (
            (
                ("L", "root", 0.0, 2.0, 80), ("L", "octave", 2.0, 2.0, 72),
                ("R", "chord", 1.0, 1.0, 64), ("R", "chord", 3.0, 1.0, 64),
            ),
        ),
        "root on beat 1, octave on beat 3, chords on beats 2 and 4",
    ),
    "full": (
        (4, 4),
        (
            tuple(_quarters("L", "root_octave", 82))
            + tuple(_quarters("R", "chord_top_octave", 76)),
        ),
        "octaves in both hands on every beat",
    ),
    "praise": (
        (4, 4),
        (
            (
                ("L", "root_octave", 0.0, 1.0, 88), ("L", "fifth", 2.0, 1.0, 80),
                ("R", "chord", 1.0, 0.5, 74), ("R", "chord", 1.5, 0.5, 66),
                ("R", "chord", 3.0, 0.5, 74), ("R", "chord", 3.5, 0.5, 66),
            ),
        ),
        "bass root with its octave on beat 1 and fifth on beat 3; short chords on beats 2 and 4, each pushed by an eighth",
    ),
    "drive": (
        (4, 4),
        (
            (
                ("L", "root", 0.0, 1.0, 88), ("L", "fifth", 2.0, 1.0, 80),
                ("R", "chord", 0.5, 0.4, 70), ("R", "chord", 1.5, 0.4, 70),
                ("R", "chord", 2.5, 0.4, 70), ("R", "chord", 3.5, 0.4, 70),
            ),
        ),
        "root on beat 1, fifth on beat 3, short right-hand chords on every off-beat",
    ),
    "montuno": (
        (4, 4),
        (  # 3-2 son clave: the three side (1, 2-and, 4), then the two side (2, 3)
            (
                ("L", "root", 1.5, 1.5, 84), ("L", "fifth", 3.0, 1.0, 80),
                ("R", "chord", 0.0, 0.9, 72), ("R", "chord", 1.5, 0.9, 74), ("R", "chord", 3.0, 0.9, 72),
            ),
            (
                ("L", "root", 1.5, 1.5, 84), ("L", "fifth", 3.0, 1.0, 80),
                ("R", "chord", 1.0, 0.9, 72), ("R", "chord", 2.0, 0.9, 72),
            ),
        ),
        "tumbao bass on the 'and' of 2 and on 4; chords locked to a 3-2 clave over two bars",
    ),
    "funk": (
        (4, 4),
        (
            (
                ("L", "root", 0.0, 0.5, 90), ("L", "root", 2.0, 0.5, 84),
                ("R", "chord", 0.5, 0.25, 74), ("R", "chord", 1.5, 0.25, 74),
                ("R", "chord", 2.5, 0.25, 74), ("R", "chord", 3.5, 0.25, 74),
            ),
        ),
        "short bass on 1 and 3, short chords on the 'and' of every beat, space between",
    ),
    "laidback": (
        (4, 4),
        (
            (
                ("L", "root", 0.0, 2.0, 74),
                ("R", "chord", 1.5, 1.0, 66), ("R", "chord", 3.0, 1.0, 66),
            ),
        ),
        "bass on 1, chords pushed to the 'and' of 2 and to beat 4",
    ),
    "bossa": (
        (4, 4),
        (
            (
                ("L", "root", 0.0, 1.5, 78), ("L", "fifth", 1.5, 2.5, 72),
                ("R", "chord", 0.5, 1.0, 62), ("R", "chord", 2.5, 1.0, 62),
            ),
        ),
        "bass root on 1 then fifth on the 'and' of 2; chords only on off-beats",
    ),
    "rolling": (
        (6, 8),
        (
            (
                ("L", "root", 0.0, 1.5, 80), ("L", "fifth", 1.5, 1.5, 72),
                *[("R", f"tone{k % 3}", 0.5 * k, 0.5, 70 if k % 3 == 0 else 62) for k in range(6)],
            ),
        ),
        "bass on 1 and 4, right hand rolling up through the three chord tones on every group of three",
    ),
    "rolling12": (
        (12, 8),
        (
            (
                ("L", "root", 0.0, 1.5, 80), ("L", "fifth", 1.5, 1.5, 72),
                ("L", "root", 3.0, 1.5, 76), ("L", "fifth", 4.5, 1.5, 72),
                *[("R", f"tone{k % 3}", 0.5 * k, 0.5, 70 if k % 3 == 0 else 62) for k in range(12)],
            ),
        ),
        "bass on each of the four beats, right hand rolling up through the three chord tones on every beat",
    ),
    "shuffle": (
        (12, 8),
        (
            (
                ("L", "root", 0.0, 1.0, 84), ("L", "fifth", 1.5, 1.0, 76),
                ("L", "root", 3.0, 1.0, 82), ("L", "fifth", 4.5, 1.0, 76),
                *[
                    ("R", "chord", 1.5 * g + off, 0.5, 72 if off == 0.0 else 64)
                    for g in range(4)
                    for off in (0.0, 1.0)
                ],
            ),
        ),
        "long-short swing: chords on the first and third of every triplet, the middle left out",
    ),
    "highlife": (
        (4, 4),
        (
            (  # bouncing bass answered by guitar-like chord pairs on the off-beats
                ("L", "root", 0.0, 0.75, 88), ("L", "fifth", 1.0, 0.5, 74),
                ("L", "root", 1.5, 0.5, 80), ("L", "octave", 2.5, 0.5, 78),
                ("L", "fifth", 3.0, 0.5, 74), ("L", "root", 3.5, 0.5, 70),
                ("R", "chord", 0.5, 0.3, 72), ("R", "chord", 1.0, 0.3, 66),
                ("R", "chord", 2.0, 0.3, 74), ("R", "chord", 2.5, 0.3, 66),
                ("R", "chord", 3.5, 0.3, 72),
            ),
            (
                ("L", "root", 0.0, 0.75, 88), ("L", "fifth", 1.0, 0.5, 74),
                ("L", "root", 1.5, 0.5, 80), ("L", "octave", 2.5, 0.5, 78),
                ("L", "fifth", 3.0, 0.5, 74), ("L", "root", 3.5, 0.5, 70),
                ("R", "chord", 0.5, 0.3, 72), ("R", "chord", 1.5, 0.3, 66),
                ("R", "chord", 2.0, 0.3, 74), ("R", "chord", 3.0, 0.3, 70),
                ("R", "chord", 3.5, 0.3, 72),
            ),
        ),
        "bouncing root-fifth-octave bass with guitar-like chord pairs on the off-beats, a different answer each second bar",
    ),
    "afrobeats": (
        (4, 4),
        (
            (  # 3 + 3 + 2 bass, chords stabbed in the gaps
                ("L", "root", 0.0, 1.0, 90), ("L", "root", 1.5, 0.75, 82),
                ("L", "fifth", 3.0, 0.75, 80),
                ("R", "chord", 1.0, 0.25, 70), ("R", "chord", 2.5, 0.25, 72),
                ("R", "chord", 3.5, 0.25, 68),
            ),
        ),
        "bass in a 3 + 3 + 2 pattern (beat 1, the 'and' of 2, beat 4) with short chords stabbed in the gaps",
    ),
    "afrobeat_fela": (
        (4, 4),
        (
            (  # sixteenth-note groove: short bass, chopped chords
                ("L", "root", 0.0, 0.5, 92), ("L", "root", 0.75, 0.25, 74),
                ("L", "fifth", 1.5, 0.25, 76), ("L", "root", 2.0, 0.5, 86),
                ("L", "octave", 2.75, 0.25, 74), ("L", "root", 3.5, 0.25, 78),
                ("R", "chord", 0.5, 0.2, 76), ("R", "chord", 1.25, 0.2, 70),
                ("R", "chord", 2.5, 0.2, 76), ("R", "chord", 3.25, 0.2, 70),
                ("R", "chord", 3.75, 0.2, 66),
            ),
        ),
        "short sixteenth-note bass with chopped chords on the in-between beats, the pocket of classic Afrobeat",
    ),
    "amapiano": (
        (4, 4),
        (
            (  # log-drum bass with a soft held chord and two pushes
                ("L", "root", 0.0, 0.75, 88), ("L", "octave", 0.75, 0.5, 76),
                ("L", "root", 1.5, 0.5, 80), ("L", "fifth", 2.5, 0.75, 78),
                ("L", "root", 3.25, 0.5, 72),
                ("R", "chord", 0.0, 1.0, 52), ("R", "chord", 1.5, 0.5, 66),
                ("R", "chord", 3.0, 0.75, 64),
            ),
        ),
        "log-drum style bass that hops between root, octave and fifth under a soft chord, with two small pushes",
    ),
    "shout": (
        (4, 4),
        (
            (  # fast praise: accents on 1, the 'and' of 2 and 4
                ("L", "root_octave", 0.0, 0.5, 96), ("L", "root_octave", 1.5, 0.5, 92),
                ("L", "fifth", 2.0, 0.5, 80), ("L", "root_octave", 3.0, 0.5, 94),
                ("R", "chord_top_octave", 0.0, 0.4, 92), ("R", "chord", 0.5, 0.3, 70),
                ("R", "chord_top_octave", 1.5, 0.4, 92), ("R", "chord", 2.5, 0.3, 72),
                ("R", "chord_top_octave", 3.0, 0.4, 94), ("R", "chord", 3.5, 0.3, 74),
            ),
        ),
        "octave bass and doubled chords hit on beat 1, the 'and' of 2 and beat 4, answered by lighter chords",
    ),
    "juju": (
        (12, 8),
        (
            (  # triplet bounce: bass on the beat, chord on the second and third of each triplet
                ("L", "root", 0.0, 1.0, 86), ("L", "octave", 1.5, 0.75, 74),
                ("L", "root", 3.0, 1.0, 84), ("L", "fifth", 4.5, 0.75, 74),
                *[("R", "chord", 1.5 * g + off, 0.4, 70 if off == 0.5 else 62)
                  for g in range(4) for off in (0.5, 1.0)],
            ),
        ),
        "bass on every beat with the octave and fifth in between, chords on the second and third of each triplet",
    ),
    "lift68": (
        (6, 8),
        (
            (  # a fuller worship figure than 'rolling': doubled octaves, chords on the lift
                ("L", "root_octave", 0.0, 1.5, 88), ("L", "fifth", 1.5, 1.5, 76),
                ("R", "chord_top_octave", 0.0, 0.5, 80), ("R", "chord", 0.5, 0.5, 64),
                ("R", "chord", 1.0, 0.5, 64), ("R", "chord_top_octave", 1.5, 0.5, 78),
                ("R", "chord", 2.0, 0.5, 66), ("R", "chord", 2.5, 0.5, 66),
            ),
        ),
        "octave bass on 1 and fifth on 4, doubled chords on both big beats with the groups of three filled in",
    ),
}

VAMPS.update(
    {
        "walking": (
            (4, 4),
            (
                (  # bar 1: root, third, fifth, sixth climbing; bar 2: root, fifth, seventh, third
                    ("L", "root", 0.0, 1.0, 82), ("L", "third", 1.0, 1.0, 72),
                    ("L", "fifth", 2.0, 1.0, 76), ("L", "sixth", 3.0, 1.0, 72),
                    ("R", "chord", 1.0, 0.8, 62), ("R", "chord", 3.0, 0.8, 62),
                ),
                (
                    ("L", "root", 0.0, 1.0, 82), ("L", "fifth", 1.0, 1.0, 72),
                    ("L", "seventh", 2.0, 1.0, 74), ("L", "third_up", 3.0, 1.0, 72),
                    ("R", "chord", 1.0, 0.8, 62), ("R", "chord", 3.0, 0.8, 62),
                ),
            ),
            "walking bass line in quarter notes (root, third, fifth, sixth, then root, fifth, seventh, third) under chords on 2 and 4",
        ),
        "stride": (
            (4, 4),
            (
                (  # bass note on 1 and 3, a small left-hand chord (3rd + 7th) on 2 and 4
                    ("L", "root", 0.0, 0.9, 84), ("L", "shell", 1.0, 0.8, 66),
                    ("L", "fifth", 2.0, 0.9, 78), ("L", "shell", 3.0, 0.8, 66),
                    ("R", "chord", 1.5, 0.5, 66), ("R", "chord", 3.5, 0.5, 66),
                ),
            ),
            "oom-pah left hand: a bass note, then a small chord (third and seventh), repeated; the right hand answers on the off-beats",
        ),
        "broken_left": (
            (4, 4),
            (
                (  # eighth-note broken chord in the left hand under a soft held right hand
                    ("L", "root", 0.0, 0.5, 80), ("L", "fifth", 0.5, 0.5, 66),
                    ("L", "octave", 1.0, 0.5, 72), ("L", "tenth", 1.5, 0.5, 66),
                    ("L", "octave", 2.0, 0.5, 72), ("L", "fifth", 2.5, 0.5, 66),
                    ("L", "tenth", 3.0, 0.5, 70), ("L", "octave", 3.5, 0.5, 66),
                    ("R", "chord", 0.0, 4.0, 52),
                ),
                (
                    ("L", "root", 0.0, 0.5, 80), ("L", "fifth", 0.5, 0.5, 66),
                    ("L", "seventh", 1.0, 0.5, 72), ("L", "tenth", 1.5, 0.5, 66),
                    ("L", "seventh", 2.0, 0.5, 72), ("L", "fifth", 2.5, 0.5, 66),
                    ("L", "tenth", 3.0, 0.5, 70), ("L", "fifth", 3.5, 0.5, 66),
                    ("R", "chord", 0.0, 4.0, 52),
                ),
            ),
            "a flowing eighth-note left hand that climbs through the chord (root, fifth, octave, tenth), with the seventh added every second bar; the right hand holds the chord softly",
        ),
        "ballad_tenths": (
            (4, 4),
            (
                (
                    ("L", "root_tenth", 0.0, 2.0, 76), ("L", "root_seventh", 2.0, 2.0, 70),
                    ("R", "chord", 1.0, 0.9, 62), ("R", "chord", 3.0, 0.9, 60),
                ),
                (
                    ("L", "root_fifth", 0.0, 2.0, 76), ("L", "root_tenth", 2.0, 2.0, 70),
                    ("R", "chord", 1.0, 0.9, 62), ("R", "chord", 2.5, 0.5, 56),
                    ("R", "chord", 3.0, 0.9, 60),
                ),
            ),
            "wide two-note left hand (root with its tenth or seventh) that changes every two beats under gentle right-hand chords",
        ),
        "naija_praise": (
            (4, 4),
            (
                (  # measured from a Nigerian praise vamp: both hands land on the "a" before each
                   # beat, on beat 4, and on the "e" of 2 and 3; beats 1, 2 and 3 stay empty
                    ("L", "root", 0.75, 0.5, 88), ("L", "root", 1.25, 0.25, 68),
                    ("L", "root", 1.75, 0.5, 86), ("L", "root", 2.25, 0.25, 68),
                    ("L", "octave", 2.75, 0.25, 80), ("L", "root", 3.0, 0.5, 90),
                    ("L", "root", 3.75, 0.25, 84),
                    ("R", "chord", 0.75, 0.25, 74), ("R", "chord", 1.25, 0.25, 66),
                    ("R", "chord", 1.75, 0.25, 74), ("R", "chord", 2.25, 0.25, 66),
                    ("R", "chord", 2.75, 0.25, 62), ("R", "chord", 3.0, 0.5, 78),
                    ("R", "chord", 3.75, 0.25, 72),
                ),
                (  # same rhythm, the bass answers with the fifth on the last hit of each half
                    ("L", "root", 0.75, 0.5, 88), ("L", "root", 1.25, 0.25, 68),
                    ("L", "root", 1.75, 0.5, 86), ("L", "root", 2.25, 0.25, 68),
                    ("L", "fifth", 2.75, 0.25, 80), ("L", "root", 3.0, 0.5, 90),
                    ("L", "fifth", 3.75, 0.25, 84),
                    ("R", "chord", 0.75, 0.25, 74), ("R", "chord", 1.25, 0.25, 66),
                    ("R", "chord", 1.75, 0.25, 74), ("R", "chord", 2.25, 0.25, 66),
                    ("R", "chord", 2.75, 0.25, 62), ("R", "chord", 3.0, 0.5, 78),
                    ("R", "chord", 3.75, 0.25, 72),
                ),
            ),
            "Nigerian praise vamp: bass and chords anticipate every beat (the sixteenth before it), land on beat 4, and leave beats 1, 2 and 3 empty",
        ),
        "salsa": (
            (4, 4),
            (
                (  # tumbao bass on the "and" of 2 and on 4; guajeo = broken chord tones
                    ("L", "root", 1.5, 0.5, 86), ("L", "fifth", 3.0, 0.5, 90),
                    ("R", "tone0", 0.5, 0.25, 66), ("R", "tone1", 1.0, 0.25, 64),
                    ("R", "tone2", 1.5, 0.25, 78), ("R", "tone1", 2.0, 0.25, 64),
                    ("R", "tone0", 2.5, 0.25, 66), ("R", "tone2", 3.0, 0.25, 78),
                    ("R", "tone1", 3.5, 0.25, 64),
                ),
                (  # the same bass with a pickup into the next bar, the guajeo turned round
                    ("L", "root", 1.5, 0.5, 86), ("L", "fifth", 3.0, 0.5, 90),
                    ("L", "root", 3.5, 0.5, 72),
                    ("R", "tone1", 0.5, 0.25, 64), ("R", "tone2", 1.0, 0.25, 78),
                    ("R", "tone1", 1.5, 0.25, 64), ("R", "tone0", 2.0, 0.25, 66),
                    ("R", "tone2", 2.5, 0.25, 78), ("R", "tone1", 3.0, 0.25, 64),
                    ("R", "tone0", 3.5, 0.25, 66),
                ),
            ),
            "salsa: a tumbao bass (the 'and' of 2 and beat 4) under a piano guajeo, broken chord tones in syncopated eighths, over two bars",
        ),
        "highlife_carib": (
            (4, 4),
            (
                (  # a Caribbean-leaning highlife: bouncing bass, chords skipping on the off-beats
                    ("L", "root", 0.0, 0.5, 88), ("L", "fifth", 1.0, 0.5, 72),
                    ("L", "root", 1.5, 0.5, 80), ("L", "fifth", 2.5, 0.5, 74),
                    ("L", "root", 3.0, 0.5, 84),
                    ("R", "chord", 0.5, 0.25, 70), ("R", "chord", 1.25, 0.25, 62),
                    ("R", "chord", 2.0, 0.25, 72), ("R", "chord", 2.75, 0.25, 62),
                    ("R", "chord", 3.5, 0.25, 70),
                ),
                (
                    ("L", "root", 0.0, 0.5, 88), ("L", "fifth", 1.0, 0.5, 72),
                    ("L", "octave", 2.0, 0.5, 78), ("L", "fifth", 2.5, 0.5, 74),
                    ("L", "root", 3.5, 0.5, 80),
                    ("R", "chord", 0.5, 0.25, 70), ("R", "chord", 1.25, 0.25, 62),
                    ("R", "chord", 2.0, 0.25, 72), ("R", "chord", 3.0, 0.25, 66),
                    ("R", "chord", 3.75, 0.25, 68),
                ),
            ),
            "highlife with a Caribbean lilt in 4/4: a bouncing root-fifth bass with the chords skipping on the off-beats, a different answer every second bar",
        ),
        "flow68": (
            (6, 8),
            (
                (
                    ("L", "root", 0.0, 0.5, 80), ("L", "fifth", 0.5, 0.5, 66),
                    ("L", "octave", 1.0, 0.5, 70), ("L", "tenth", 1.5, 0.5, 66),
                    ("L", "octave", 2.0, 0.5, 68), ("L", "fifth", 2.5, 0.5, 62),
                    ("R", "chord", 0.0, 3.0, 54),
                ),
                (
                    ("L", "root", 0.0, 0.5, 80), ("L", "fifth", 0.5, 0.5, 66),
                    ("L", "seventh", 1.0, 0.5, 70), ("L", "tenth", 1.5, 0.5, 66),
                    ("L", "seventh", 2.0, 0.5, 68), ("L", "fifth", 2.5, 0.5, 62),
                    ("R", "chord", 0.0, 3.0, 54),
                ),
            ),
            "a rocking six-eight left hand arpeggio (root, fifth, octave, tenth), the seventh added every second bar, under a soft held chord",
        ),
    }
)


def _vary(name: str, left_b: tuple[Hit, ...]) -> None:
    """Give a one-bar figure a second bar: same right hand, a different left-hand answer, so the
    bass is not the same four hits forever."""
    ts, bars, desc = VAMPS[name]
    a = bars[0]
    b = (*left_b, *(h for h in a if h[0] == "R"))
    VAMPS[name] = (ts, (a, b), desc + "; the bass answers differently every second bar")


_vary("pulse", (("L", "root", 0.0, 1.0, 80), ("L", "fifth", 1.0, 1.0, 70),
                ("L", "octave", 2.0, 1.0, 74), ("L", "fifth", 3.0, 1.0, 70)))
_vary("root_octave", (("L", "root", 0.0, 2.0, 80), ("L", "seventh", 2.0, 2.0, 70)))
_vary("laidback", (("L", "root", 0.0, 1.5, 74), ("L", "fifth", 1.5, 1.5, 68),
                   ("L", "third", 3.0, 1.0, 64)))
_vary("bossa", (("L", "root", 0.0, 1.5, 78), ("L", "fifth", 1.5, 1.0, 72),
                ("L", "octave", 3.0, 1.0, 70)))
_vary("praise", (("L", "root_octave", 0.0, 1.0, 88), ("L", "fifth", 2.0, 1.0, 80),
                 ("L", "seventh", 3.0, 1.0, 70)))
_vary("drive", (("L", "root", 0.0, 1.0, 88), ("L", "third", 1.0, 1.0, 70),
                ("L", "fifth", 2.0, 1.0, 80), ("L", "octave", 3.0, 1.0, 76)))
_vary("funk", (("L", "root", 0.0, 0.5, 90), ("L", "root", 1.5, 0.5, 80),
               ("L", "octave", 2.0, 0.5, 84), ("L", "fifth", 3.0, 0.5, 76)))
_vary("afrobeats", (("L", "root", 0.0, 1.0, 90), ("L", "root", 1.5, 0.75, 82),
                    ("L", "octave", 2.5, 0.5, 78), ("L", "fifth", 3.0, 0.75, 80)))
_vary("amapiano", (("L", "root", 0.0, 0.75, 88), ("L", "fifth", 0.75, 0.5, 76),
                   ("L", "root", 1.5, 0.5, 80), ("L", "octave", 2.5, 0.75, 78),
                   ("L", "fifth", 3.25, 0.5, 72)))

STYLES: Final = tuple(VAMPS)


def style_meter(style: str) -> tuple[int, int]:
    return VAMPS[style][0]


def describe(style: str) -> str:
    return VAMPS[style][2]


BASS_FLOOR: Final = 36  # no comping bass below C2: lower than that only rumbles on most speakers

# How far above the root each colour tone sits, best first: the 13th and 9th say most about a
# chord and sound cleanest, the natural 11th and the flat 9th clash the soonest.
_TENSION_ORDER: Final = (9, 2, 6, 8, 3, 1, 5)


def lift_bass(left: Sequence[int]) -> tuple[int, ...]:
    """The left hand an octave up when its lowest note is below `BASS_FLOOR`, all notes together so
    the intervals between them stay."""
    return tuple(m + 12 for m in left) if left and min(left) < BASS_FLOOR else tuple(left)


def thin_extensions(root: int, right: Sequence[int]) -> tuple[int, ...]:
    """The right hand for a groove: with two or more colour tones (9th, 11th, 13th, altered notes)
    on top of the chord, keep the lowest note and the single best colour tone. The plain fifth goes too.

    A pianist comping a C13 over a groove plays the third and the 13th and leaves the rest: stabbing
    the 9th, the 11th and the 13th together every beat sounds like a cluster. Chords with one colour
    tone or none (triads, sevenths, a lone 9th) are left exactly as they are.
    """
    notes = sorted(right)
    steps = {m: (m - root) % 12 for m in notes}
    if not any(s in (3, 4) for s in steps.values()):
        return tuple(notes)  # no third (a sus chord, or the third is in the other hand): leave it
    major_third = any(s == 4 for s in steps.values())
    fifth = any(s == 7 for s in steps.values())

    def is_tension(s: int) -> bool:
        if s in (1, 2, 5, 6, 9):
            return True
        # 3 is a flat third unless the chord also has a major third; 8 is a sharp 5 unless there is a 5.
        return (s == 3 and major_third) or (s == 8 and fifth)

    tensions = [m for m in notes if is_tension(steps[m])]
    if len(tensions) < 2:
        return tuple(notes)
    best = min(tensions, key=lambda m: _TENSION_ORDER.index(steps[m]) if steps[m] in _TENSION_ORDER else 99)
    # Keep every chord note that defines the chord (root, third, seventh) but not the plain fifth,
    # which says nothing; add the one colour tone.
    guide = [m for m in notes if m not in tensions and steps[m] != 7]
    return tuple(sorted({*guide, best}))


RH_LOW: Final = 55  # lowest note the right hand is led to (G3)
RH_HIGH: Final = 81  # highest (A5)


def lead_voices(
    chords: Sequence[Sequence[int]],
    floors: Sequence[int] | None = None,
    *,
    high: int = RH_HIGH,
    centre: int = 66,
) -> list[tuple[int, ...]]:
    """Re-voice a list of chords so each moves as little as possible from the one before.

    Each chord becomes the inversion (and octave) nearest the previous chord, no lower than its
    floor (`RH_LOW` unless `floors` says otherwise) and no higher than `high`. The pitch classes
    are unchanged. The first chord is placed nearest `centre`. A chord that cannot fit the window
    keeps its original notes. Deterministic.
    """
    out: list[tuple[int, ...]] = []
    prev: list[int] | None = None
    for k, chord in enumerate(chords):
        tones = sorted(set(chord))
        n = len(tones)
        if n == 0:
            out.append(tuple(chord))
            continue
        low = max(RH_LOW, floors[k]) if floors is not None else RH_LOW
        cands: list[list[int]] = []
        for inv in range(n):
            base = tones[inv:] + [t + 12 for t in tones[:inv]]
            for shift in range(-36, 37, 12):
                v = [x + shift for x in base]
                if v[0] >= low and v[-1] <= high:
                    cands.append(v)
        if not cands:
            out.append(tuple(chord))
            prev = list(tones)
            continue

        def cost(v: list[int], prev: list[int] | None = prev) -> tuple[float, float, int]:
            mid = abs(sum(v) / len(v) - centre)
            if prev is None:
                return (mid, mid, v[0])
            if len(prev) == len(v):
                move = sum(abs(a - b) for a, b in zip(v, prev, strict=True))
            else:  # a chord with a different number of notes: compare the outer notes
                move = abs(v[0] - prev[0]) + abs(v[-1] - prev[-1])
            return (move + 0.25 * mid, mid, v[0])

        best = min(cands, key=cost)
        prev = best
        out.append(tuple(best))
    return out


def lead_right_hands(chunks: Sequence[Chunk], voiced: bool = False) -> list[Chunk]:
    """The same chords with the right hand voice-led.

    The lesson engine builds every chord in root position at one octave, so a vamp over C, Am, F, G
    would leap up to Am, back down to F and so on, which is not how anybody plays a vamp. Each chord
    here is re-voiced by `lead_voices`, kept a fourth or more above its bass note. Only the order
    of the notes and their octave change.
    """
    if voiced:  # `hands.py` already spaced the chords for two hands: do not re-pack them
        return list(chunks)
    floors = [c.left[0] + 5 if c.left else RH_LOW for c in chunks]
    led = lead_voices([c.right for c in chunks], floors)
    return [
        Chunk(c.beat, c.duration, c.left, v, c.index, c.stack)
        for c, v in zip(chunks, led, strict=True)
    ]


def _fifth(root: int, notes: Sequence[int]) -> int:
    for gap in (7, 6, 8):
        if any((m - root) % 12 == gap for m in notes):
            return root + gap
    return root + 7


def _degree(c: Chunk, root: int, kinds: tuple[int, ...], fallback: int) -> int:
    """The chord's third (3, 4) or seventh (10, 11) as a note above `root`, from the chord's own
    notes; `fallback` semitones above the root if the chord lacks it."""
    for m in c.stack or (*c.left, *c.right):
        st = (m - root) % 12
        if st in kinds:
            return root + st
    return root + fallback


_LEFT_TOKENS: Final = (
    "third", "third_up", "tenth", "seventh", "sixth", "shell", "root_tenth", "root_seventh",
    "root_fifth",
)


def _left_notes(what: str, root: int, c: Chunk) -> list[int]:
    """Left-hand note(s) for the figures that walk, break or widen a chord."""
    third = _degree(c, root, (3, 4), 4)
    seventh = _degree(c, root, (10, 11), 10)
    fifth = root + 7
    if what == "third":
        return [third]
    if what == "third_up":
        return [third + 12]
    if what == "tenth":
        return [third + 12]
    if what == "seventh":
        return [seventh]
    if what == "sixth":
        return [root + 9]
    if what == "shell":  # third and seventh together, an octave up: a small left-hand chord
        return [third + 12, seventh + 12 if seventh + 12 <= root + 24 else seventh]
    if what == "root_tenth":
        return [root, third + 12]
    if what == "root_seventh":
        return [root, seventh]
    return [root, fifth]  # root_fifth


def vamp_comping(
    chunks: Sequence[Chunk], styles: Sequence[str], num: int, den: int, voiced: bool = False
) -> list[CompNote]:
    """The notes of a vamp: each chord gets its own figure, laid on the bar grid."""
    if not chunks:
        return []
    bar = bar_length(num, den)
    out: list[CompNote] = []
    for c, style in zip(lead_right_hands(chunks, voiced), styles, strict=True):
        patterns = VAMPS[style][1]
        root = c.left[0]
        tones = sorted(c.right)
        c_end = c.beat + c.duration
        first_bar = int(max(c.beat, 0.0) // bar + EPS)
        g = first_bar
        while g * bar < c_end - EPS:
            for hand, what, at, length, vel in patterns[g % len(patterns)]:
                t = g * bar + at
                if t < c.beat - EPS or t >= c_end - EPS:
                    continue
                t1 = min(t + length, c_end)
                dur = round((t1 - t) * 0.97, 4)
                if dur <= EPS:
                    continue
                if what in _LEFT_TOKENS:
                    notes = _left_notes(what, root, c)
                elif what == "root":
                    notes = [root]
                elif what == "fifth":
                    notes = [_fifth(root, tones)]
                elif what == "octave":
                    notes = [root + 12]
                elif what == "root_octave":
                    notes = [root, root + 12]
                elif what == "chord":
                    notes = list(tones)
                elif what == "chord_top_octave":
                    notes = [*tones, tones[-1] + 12]
                else:  # tone0, tone1, tone2: a broken chord, root-third-fifth
                    notes = [tones[min(int(what[4:]), len(tones) - 1)]]
                for m in notes:
                    out.append(CompNote(m, hand, round(t, 4), dur, vel, c.index))
            g += 1
    out.sort(key=lambda e: (e.start_beat, e.hand, e.midi))
    return out
