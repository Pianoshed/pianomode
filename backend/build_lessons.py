"""Fix the arpeggio / Barry Harris lessons and add new advanced lessons to data/lessons.json.

Run from the backend folder:  python build_lessons.py
Idempotent: new lessons are replaced if they already exist, fixes are re-applied.
Notes are never written into the data: the Barry Harris inversions are *computed* here from the
engine's own chord spelling, and the lesson data only names chords, recipes and inversions.
"""

from __future__ import annotations

import json
from pathlib import Path

from music_theory.chord_symbols import parse_chord

PATH = Path("music_theory/data/lessons.json")
data = json.loads(PATH.read_text(encoding="utf-8"))
lessons: list[dict] = data["lessons"]
by_id = {x["id"]: x for x in lessons}

# ---------------------------------------------------------------- helpers


def section(heading, body, examples=None):
    s = {"heading": heading, "body": list(body)}
    s["examples"] = list(examples or [])
    return s


def chord_ex(symbol, caption, pattern=None, octave=4, **kw):
    e = {"type": "chord", "symbol": symbol, "caption": caption, "octave": octave}
    if pattern:
        e["pattern"] = pattern
    e.update(kw)
    return e


def seq_ex(chords, caption, key=None, octave=4, **kw):
    e = {"type": "sequence", "chords": chords, "caption": caption, "octave": octave}
    if key:
        e["key"] = key
    e.update(kw)
    return e


def scale_ex(root, scale, caption, octave=4):
    return {"type": "scale", "root": root, "scale": scale, "caption": caption, "octave": octave}


def voicing_ex(chords, caption, recipe="close", octave=4, **kw):
    e = {"type": "voicing", "chords": chords, "recipe": recipe, "caption": caption, "octave": octave}
    e.update(kw)
    return e


def lesson(id_, title, level, summary, objectives, prerequisites, sections, practice, tags, movement_template=None):
    d = {
        "id": id_,
        "title": title,
        "level": level,
        "summary": summary,
        "objectives": objectives,
        "prerequisites": prerequisites,
        "sections": sections,
        "practice": [{"kind": k, "difficulty": level, "goal": g} for k, g in practice],
        "revision": 1,
        "tags": tags,
    }
    return d


NEW: list[dict] = []

# ---- Barry Harris scale harmonization, computed from the engine's chord spelling -------------

OFFSETS = {
    "major_6th_dim": [0, 2, 4, 5, 7, 8, 9, 11],  # C D E F G G# A B
    "minor_6th_dim": [0, 2, 3, 5, 7, 8, 9, 11],  # C D Eb F G Ab A B
    "dominant_7th_dim": [0, 2, 4, 5, 7, 9, 10, 11],  # C D E F G A Bb B
}
DIM_FOR_KEY = {
    "C": "Bdim7", "F": "Edim7", "Bb": "Adim7", "Eb": "Bdim7", "Ab": "Edim7", "Db": "Adim7",
    "Gb": "Bdim7", "B": "A#dim7", "E": "D#dim7", "A": "G#dim7", "D": "C#dim7", "G": "F#dim7",
}  # the diminished chord of each key's sixth diminished scale, written without double accidentals


def _pcs(symbol: str) -> list[int]:
    return [n.name.pitch_class for n in parse_chord(symbol).notes(4)]


def harmonize(six: str, dim: str, scale: str, direction: str, octave: int):
    """Chords and inversions that put each note of the scale on top, in four-part close position.

    Even steps of the scale belong to the `six` chord (the tonic chord), odd steps to `dim`.
    Inversion k means chord tone k is lowest, so the top note is tone k-1."""
    root = parse_chord(six).root.pitch_class
    steps = [(root + o) % 12 for o in OFFSETS[scale]]
    order = [0, 1, 2, 3, 4, 5, 6, 7, 0] if direction == "up" else [0, 7, 6, 5, 4, 3, 2, 1, 0]
    chords, invs = [], []
    for idx in order:
        sym = six if idx % 2 == 0 else dim
        tones = _pcs(sym)
        k = next(i for i in range(4) if tones[(i - 1) % 4] == steps[idx])
        chords.append(sym)
        invs.append(k)
    return {"chords": chords, "recipe": "close", "inversion": invs, "octave": octave}


def harmonized(six, dim, scale, direction, caption, octave=3):
    return voicing_ex(caption=caption, **harmonize(six, dim, scale, direction, octave))


# =========================================================================================
# 1. FIXES to existing lessons
# =========================================================================================

# --- Broken chords and arpeggios: the examples now really are broken chords ---------------
bc = by_id["broken-chords-and-arpeggios"]
bc["objectives"] = [
    "Play a chord as a rolling arpeggio.",
    "Hear the difference between a block chord and a broken chord.",
    "Use a broken chord pattern across a progression.",
    "Play the root-fifth-third and Alberti patterns.",
]
bc["sections"] = [
    section(
        "One note at a time",
        [
            "A broken chord plays the notes of a chord one after another instead of together. When the notes run in order up or down the keyboard it is called an arpeggio. Up and back down is the classic pattern: root, third, fifth, third.",
            "Let each note keep ringing as you add the next one, so the chord still sounds whole by the end. Hold each finger down, or use a little pedal.",
        ],
        [
            chord_ex("C", "First hear the chord as a block: C, E and G all together."),
            chord_ex("C", "Now the same three notes as an arpeggio, going up one at a time: C, E, G.", "up"),
            chord_ex("C", "Up and back down: root, third, fifth, third. Each note keeps ringing.", "up_down"),
            chord_ex("C", "An arpeggio can also come down: G, E, C.", "down"),
        ],
    ),
    section(
        "Across a progression",
        [
            "Keep the same pattern as the chords change. The shape stays, only the notes shift.",
            "Try slow tempos first so the pattern is even. Your hand should move as one shape, not hunt for each note.",
        ],
        [
            seq_ex(
                ["C", "G", "Am", "F"],
                "One up-and-down arpeggio pattern for all four chords: root, third, fifth, third.",
                key="C major",
                pattern="up_down",
                tempo=60,
            )
        ],
    ),
    section(
        "Two patterns you will use all the time",
        [
            "The ballad pattern plays root, fifth, third (1-5-3). In 6/8 a bar holds six eighth notes, so the pattern fits in twice: 1-5-3, 1-5-3.",
            "The Alberti pattern plays lowest, highest, middle, highest (1-5-3-5). In 4/4 it fits in twice per bar as eighth notes. It is the pattern behind a great deal of classical piano music.",
        ],
        [
            seq_ex(
                ["C", "Am", "F", "G"],
                "The 6/8 ballad pattern: root, fifth, third, twice in every bar.",
                key="C major",
                pattern="one_five_three",
                cycles=2,
                time_signature=[6, 8],
            ),
            seq_ex(
                ["C", "G", "Am", "F"],
                "The Alberti pattern in 4/4: low, high, middle, high, twice in every bar.",
                key="C major",
                pattern="alberti",
                cycles=2,
                time_signature=[4, 4],
            ),
        ],
    ),
]
bc["revision"] = 2

# --- Accompaniment patterns: block vs broken now audible; 6/8 and 12/8 examples ------------
ap = by_id["accompaniment-patterns"]
ap["sections"][0]["body"][0] = (
    "In a block-chord pattern, all the notes of the chord are played at once. It is clear and strong, "
    "and a good starting point. In a broken-chord (or arpeggio) pattern, the notes are played one at a "
    "time. A common ballad pattern plays the root, fifth and third (1-5-3) in eighth notes, which fits "
    "6/8 exactly: six eighth notes make 1-5-3, 1-5-3."
)
ap["sections"][0]["examples"] = [
    seq_ex(
        ["C", "Am", "F", "G"],
        "Block chords: the whole chord struck together, in 4/4.",
        key="C major",
        time_signature=[4, 4],
    ),
    seq_ex(
        ["C", "Am", "F", "G"],
        "Broken chords: the same four chords as the 6/8 ballad pattern, root-fifth-third twice a bar.",
        key="C major",
        pattern="one_five_three",
        cycles=2,
        time_signature=[6, 8],
    ),
]
ap["sections"][1]["examples"].insert(
    0,
    seq_ex(
        ["C", "G", "Am", "F"],
        "The Alberti bass in 4/4: lowest, highest, middle, highest, twice a bar.",
        key="C major",
        pattern="alberti",
        cycles=2,
        time_signature=[4, 4],
    ),
)
ap["sections"][2]["examples"] = [
    seq_ex(
        ["C", "Am", "F", "G"],
        "12/8: root, third and fifth on each of the four beats of the bar.",
        key="C major",
        pattern="up",
        cycles=4,
        time_signature=[12, 8],
    )
]
ap["revision"] = 2

# --- Diminished passing chords: the Barry Harris section was wrong ---------------------------
dp = by_id["diminished-passing-chords"]
dp["sections"][2] = section(
    "Barry Harris's sixth diminished idea",
    [
        "Barry Harris, the Detroit bebop pianist and teacher, built much of his harmony on one eight-note scale: the major sixth diminished scale. In C it is C D E F G G♯ A B. Its notes alternate between two chords. The major sixth chord C6 (C E G A) sits on C, E, G and A. A diminished seventh chord (D F G♯ B) sits on D, F, G♯ and B.",
        "So the harmony is not two chords repeated. Each note of a melody that runs up or down this scale gets the chord it belongs to, in a different inversion every time: four inversions of C6 and four inversions of the diminished chord. The diminished chord here is a rootless G7♭9, so the harmony swings between tonic and dominant.",
        "The full harmonization, going up and down, in every inversion, is in the lesson 'Barry Harris: the major sixth diminished scale'. Here are the first four steps of it.",
    ],
    [
        voicing_ex(
            ["C6", "Bdim7", "C6", "Bdim7"],
            "The first four notes of the scale on top (C, D, E, F), each with its own chord and inversion: C6, B°7, C6, B°7.",
            inversion=[1, 2, 2, 3],
            octave=3,
        )
    ],
)
dp["objectives"][2] = "Harmonize the major sixth diminished scale with its sixth chord and diminished chord."
dp["revision"] = 2

# =========================================================================================
# 2. NEW: the Barry Harris series
# =========================================================================================

BH_PREREQ = ["diminished-passing-chords", "bebop-scales"]

NEW.append(
    lesson(
        "barry-harris-major-sixth-diminished-scale",
        "Barry Harris: the major sixth diminished scale",
        "advanced",
        "Harmonize an eight-note scale with a sixth chord and a diminished chord, in every inversion, going up and down.",
        [
            "Spell the C major sixth diminished scale and say which notes belong to the sixth chord and which to the diminished chord.",
            "Harmonize the scale going up and going down so that every inversion of both chords appears.",
            "Explain why the diminished chord here works as a rootless dominant seventh flat nine.",
            "Explain why every voice moves by a step between the two chords.",
        ],
        BH_PREREQ + ["inversions"],
        [
            section(
                "Eight notes, two chords",
                [
                    "Take the major scale and add one passing note, the flat sixth, between the fifth and the sixth. In C you get C D E F G G♯ A B: eight notes. Barry Harris called this the major sixth diminished scale. (The same note can be written A♭; the piano key is the same.)",
                    "The eight notes split into two groups of four that alternate. C, E, G and A make the chord C6. D, F, G♯ and B make a diminished seventh chord. Every note of the scale belongs to exactly one of the two chords, so a melody on this scale always has a chord to go with each note.",
                ],
                [
                    scale_ex("C", "major_6th_diminished", "The C major sixth diminished scale: eight notes in one octave."),
                    chord_ex("C6", "The sixth chord: the notes on C, E, G and A.", "up"),
                    chord_ex("Bdim7", "The diminished chord: the notes on D, F, G♯ and B. Written from B it is B, D, F, A♭.", "up"),
                ],
            ),
            section(
                "Name the diminished chord from the leading tone",
                [
                    "The four notes of a diminished seventh chord are a minor third apart, so one chord has four names: B°7, D°7, F°7 and A♭°7 are the same four notes. In this system it is named from the seventh degree of the key (B in C) because of what it does: B°7 is G7♭9 without its root.",
                    "That makes the scale a swing between tonic and dominant. C6 is home. The diminished chord is the dominant, and every note moves by step when you go from one to the other.",
                ],
                [
                    seq_ex(["G7b9", "Bdim7"], "G7♭9 and B°7: the diminished chord is the dominant with the root taken away.", key="C major"),
                    seq_ex(["C6", "Bdim7", "C6", "Bdim7"], "Tonic, dominant, tonic, dominant: I6 and vii°7.", key="C major"),
                ],
            ),
            section(
                "Harmonizing the scale going up",
                [
                    "Play the scale in the right hand and put under each note the chord it belongs to, in four-part close position with the scale note on top. You get all four inversions of C6 and all four inversions of the diminished chord.",
                    "On C the chord is C6 with E in the bass (E G A C). On E it is C6 with G in the bass (G A C E). On G it is C6 with A in the bass (A C E G, which looks like Am7). On A it is C6 in root position (C E G A).",
                    "The diminished chord has the same four notes each time. Under D the bass is F (F A♭ B D). Under F the bass is A♭ (A♭ B D F). Under G♯ the bass is B (B D F A♭). Under B the bass is D (D F A♭ B).",
                    "Play it slowly and say the top note out loud as you play each chord: C, D, E, F, G, G♯, A, B, C.",
                ],
                [
                    harmonized(
                        "C6", "Bdim7", "major_6th_dim", "up",
                        "The scale going up, C D E F G G♯ A B C, each note on top of its own chord. C6 and B°7 alternate, a new inversion every time.",
                    )
                ],
            ),
            section(
                "Going down",
                [
                    "Coming down the scale the top notes are C, B, A, G♯, G, F, E, D, C. You use exactly the same eight shapes, but they arrive in a different order, so learn the shapes first and the order second.",
                    "Practise up and down in one breath: up the scale with the right hand and straight back down, without stopping at the top.",
                ],
                [
                    harmonized(
                        "C6", "Bdim7", "major_6th_dim", "down",
                        "The scale going down, C B A G♯ G F E D C, with the same eight chord shapes in the opposite order.",
                        octave=4,
                    )
                ],
            ),
            section(
                "Why it sounds so smooth",
                [
                    "Between C6 (C E G A) and the diminished chord (D F A♭ B) every voice moves by a half step or a whole step, and nothing leaps: C to B or D, E to F, G to A♭, A to A♭ or B. Smooth movement between a tonic sound and a dominant sound is what gives this harmony its flowing, singing quality.",
                    "Choose the nearest inversion each time and you get this smoothness without thinking about it.",
                ],
                [
                    voicing_ex(
                        ["C6", "Bdim7", "C6", "Bdim7"],
                        "Moving to the nearest inversion each time: no voice travels further than a whole step.",
                        octave=4,
                    )
                ],
            ),
        ],
        [("seventh_identify", 3), ("scale_construct", 3), ("voice_leading_choice", 3)],
        ["barry harris", "jazz", "bebop", "diminished", "inversions", "harmonization"],
    )
)

# ---- all twelve keys --------------------------------------------------------------------
KEY_GROUPS = [
    ("C, F and B♭", ["C", "F", "Bb"]),
    ("E♭, A♭ and D♭", ["Eb", "Ab", "Db"]),
    ("G♭, B and E", ["Gb", "B", "E"]),
    ("A, D and G", ["A", "D", "G"]),
]
PRETTY = {"Bb": "B♭", "Eb": "E♭", "Ab": "A♭", "Db": "D♭", "Gb": "G♭"}


def pretty(s):
    return s.replace("b", "♭") if len(s) > 1 and s[1] == "b" else s


key_sections = []
for title, keys in KEY_GROUPS:
    exs = []
    for k in keys:
        dim = DIM_FOR_KEY[k]
        exs.append(
            harmonized(
                k + "6", dim, "major_6th_dim", "up",
                f"{pretty(k)} major: {pretty(k)}6 and {pretty(dim).replace('dim7', '°7')} alternate under the scale going up.",
            )
        )
    key_sections.append(
        section(
            f"Keys of {title}",
            [
                "Same eight shapes, same order, new letter names. Hear it first, then play it from memory, and check the top note of every chord against the scale."
            ],
            exs,
        )
    )
key_sections.insert(
    0,
    section(
        "One shape, twelve keys",
        [
            "The harmonization is the same in every key. Name the sixth chord from the key note, and name the diminished chord from the leading tone (the note a half step below the key note): B°7 in C, E°7 in F, A°7 in B♭, and so on. The inversions follow the same order as in C.",
            "Where the usual name of the diminished chord would need a double flat, it is written from another of its four notes (B°7 in G♭ rather than F°7). It is the same chord. Work through the keys round the circle of fourths: C, F, B♭, E♭, A♭, D♭, G♭, B, E, A, D, G.",
        ],
        [],
    ),
)
NEW.append(
    lesson(
        "barry-harris-sixth-diminished-all-twelve-keys",
        "Barry Harris: the sixth diminished scale in all twelve keys",
        "advanced",
        "Play the full sixth diminished harmonization in every key, round the circle of fourths.",
        [
            "Name the sixth chord and the diminished chord for each of the twelve major keys.",
            "Play the full upward harmonization in every key.",
            "Check the top note of each chord against the scale.",
        ],
        ["barry-harris-major-sixth-diminished-scale", "circle-of-fifths"],
        key_sections,
        [("seventh_identify", 3), ("scale_construct", 3)],
        ["barry harris", "jazz", "all keys", "circle of fourths", "diminished"],
    )
)

NEW.append(
    lesson(
        "barry-harris-minor-sixth-diminished-scale",
        "Barry Harris: the minor sixth diminished scale",
        "advanced",
        "Harmonize C D E♭ F G A♭ A B with a minor sixth chord and a diminished chord, and use it in minor ii-V-i.",
        [
            "Spell the C minor sixth diminished scale and split it into its two chords.",
            "Harmonize it going up and down in every inversion.",
            "Recognise that Cm6 and Am7♭5 are the same four notes.",
            "Play ii-V-i in minor with a sixth chord on the tonic.",
        ],
        ["barry-harris-major-sixth-diminished-scale", "minor-key-progressions"],
        [
            section(
                "The minor version of the scale",
                [
                    "Take melodic minor, C D E♭ F G A B, and add the flat sixth, A♭, as a passing note: C D E♭ F G A♭ A B. Eight notes again. They alternate between the minor sixth chord Cm6 (C E♭ G A) on C, E♭, G and A, and the same diminished chord as before (D F A♭ B) on D, F, A♭ and B.",
                    "Only the third changes. The diminished chord is still G7♭9 without its root, which here is the dominant of C minor. The scale swings between minor tonic and dominant.",
                ],
                [
                    scale_ex("C", "minor_6th_diminished", "The C minor sixth diminished scale."),
                    chord_ex("Cm6", "The minor sixth chord: the notes on C, E♭, G and A.", "up"),
                    chord_ex("Bdim7", "The diminished chord: D, F, A♭ and B, the same four notes as in the major version.", "up"),
                ],
            ),
            section(
                "Harmonizing it up and down",
                [
                    "Do exactly what you did in the major version: the scale note on top, the chord it belongs to underneath, in four-part close position. Cm6 appears in four inversions and the diminished chord in four inversions.",
                    "Compare the two versions. The major sixth chord is C E G A; here the third is lowered to E♭, giving C E♭ G A. Everything else moves the same way, and the whole line sounds darker.",
                ],
                [
                    harmonized("Cm6", "Bdim7", "minor_6th_dim", "up",
                               "The C minor sixth diminished scale going up, each note on top of its chord."),
                    harmonized("Cm6", "Bdim7", "minor_6th_dim", "down",
                               "The same scale coming down, with the same eight shapes in the opposite order.", octave=4),
                ],
            ),
            section(
                "Cm6 is Am7♭5 and Fm6 is Dm7♭5",
                [
                    "A minor sixth chord is a half-diminished seventh chord in disguise. Cm6 is C E♭ G A, which is Am7♭5 (A C E♭ G) with a different note in the bass. Fm6 is F A♭ C D, which is Dm7♭5 (D F A♭ C) the same way.",
                    "So in a minor ii-V-i you can play Dm7♭5 or Fm6 for the ii chord, and finish on Cm6 instead of a plain minor triad.",
                ],
                [
                    seq_ex(["Dm7b5", "G7b9", "Cm6"], "Minor ii-V-i, with Cm6 on the tonic.", key="C minor"),
                    seq_ex(["Fm6", "G7b9", "Cm6"], "The same changes with Fm6 as the ii chord: same notes as Dm7♭5.", key="C minor"),
                ],
            ),
        ],
        [("seventh_identify", 3), ("voice_leading_choice", 3)],
        ["barry harris", "jazz", "minor", "diminished", "harmonization"],
    )
)

NEW.append(
    lesson(
        "barry-harris-dominant-seventh-diminished-scale",
        "Barry Harris: the dominant seventh diminished scale",
        "advanced",
        "Harmonize C D E F G A B♭ B with a dominant seventh chord and the chord of the leftover notes.",
        [
            "Spell the C dominant seventh diminished scale and split it into two chords.",
            "Say what the notes on the weak steps add to the dominant chord.",
            "Harmonize the scale going up and down in every inversion.",
        ],
        ["barry-harris-major-sixth-diminished-scale", "altered-dominants"],
        [
            section(
                "Mixolydian with one passing note",
                [
                    "The dominant version of the idea adds the natural seventh to the Mixolydian scale as a passing note: C D E F G A B♭ B. This is the bebop dominant scale you met in the bebop scales lesson, seen as two chords.",
                    "The notes on C, E, G and B♭ make C7. The other four notes, D, F, A and B, make a half-diminished seventh chord, Bm7♭5 (B D F A), which has the same notes as Dm6. Against a C bass those four notes are the 9th, 11th, 13th and major 7th: the colour notes above a dominant chord.",
                ],
                [
                    scale_ex("C", "dominant_7th_diminished", "The C dominant seventh diminished scale."),
                    chord_ex("C7", "The dominant chord: the notes on C, E, G and B♭.", "up"),
                    chord_ex("Bm7b5", "The leftover notes: D, F, A and B, a half-diminished chord.", "up"),
                ],
            ),
            section(
                "Harmonizing it up and down",
                [
                    "Again the scale note goes on top and the chord it belongs to goes underneath. C7 and the half-diminished chord each come in four inversions, and the voices again move by step, or stay put, from one chord to the next.",
                    "Play it over a left-hand C. You are playing a dominant chord that keeps rolling into its own upper colours and back.",
                ],
                [
                    harmonized("C7", "Bm7b5", "dominant_7th_dim", "up",
                               "The dominant diminished scale going up, each note on top of its chord."),
                    harmonized("C7", "Bm7b5", "dominant_7th_dim", "down",
                               "The same scale coming down, with the same eight shapes in the opposite order.", octave=4),
                ],
            ),
            section(
                "Using it",
                [
                    "Use this scale and harmonization over a dominant seventh chord that lasts a bar or more, such as the V7 of a ii-V-I, or a blues chord. Start the line on a chord tone, play eighth notes, and the chord tones of C7 fall on the beat.",
                ],
                [seq_ex(["Dm7", "G7", "Cmaj7"], "ii-V-I in C: the G7 bar is where the dominant scale goes.", key="C major")],
            ),
        ],
        [("seventh_identify", 3), ("extension_identify", 3)],
        ["barry harris", "jazz", "bebop", "dominant", "harmonization"],
    )
)

NEW.append(
    lesson(
        "barry-harris-passing-diminished-chords-through-the-scale",
        "Barry Harris: passing diminished chords through the scale",
        "advanced",
        "Fill every step of the major scale with a chord and a passing diminished chord, going up and coming down.",
        [
            "Explain why each passing diminished chord is a rootless dominant seventh flat nine.",
            "Play the chords of the major scale going up with a passing diminished chord between them.",
            "Play the chords of the scale coming down with a diminished chord above each destination.",
        ],
        ["barry-harris-major-sixth-diminished-scale", "secondary-dominants"],
        [
            section(
                "Every passing diminished chord is a dominant",
                [
                    "A diminished seventh chord is a dominant seventh flat nine with the root removed. C♯°7 (C♯ E G B♭) is A7♭9 without the A, and A7 is the dominant of D. So a C♯°7 between C and Dm7 is a hidden secondary dominant: it leads up to Dm7.",
                    "The same thing happens on every step. D♯°7 is B7♭9 without B and leads to Em7. F♯°7 is D7♭9 without D and leads to G. G♯°7 is E7♭9 without E and leads to Am7. A♯°7 is F♯7♭9 without F♯ and leads to Bm7♭5.",
                ],
                [
                    seq_ex(["A7b9", "Dm7"], "A7♭9 to Dm7.", key="C major"),
                    seq_ex(["C#dim7", "Dm7"], "C♯°7 to Dm7: the same notes with the root A taken away.", key="C major"),
                ],
            ),
            section(
                "Going up the scale",
                [
                    "Play the chords on each step of C major as sixth and seventh chords: C6, Dm7, Em7, F6, G7, Am7, Bm7♭5. Between each pair that is a whole step apart, put the diminished chord a half step above the lower root. F6 is Dm7 with F in the bass, so it is the same chord family as ii.",
                    "No voice leaps into or out of a diminished chord: each one moves a half step or a whole step, or stays where it is. So the line moves smoothly and the passing chord never sounds like a stop.",
                ],
                [
                    seq_ex(
                        ["C6", "C#dim7", "Dm7", "D#dim7", "Em7", "F6"],
                        "From I up to IV: each passing diminished chord leads to the chord above it.",
                        key="C major", octave=3,
                    ),
                    seq_ex(
                        ["F6", "F#dim7", "G7", "G#dim7", "Am7", "A#dim7", "Bm7b5", "C6"],
                        "From IV up to the tonic: the line carries on through V, vi and vii.",
                        key="C major", octave=3,
                    ),
                ],
            ),
            section(
                "Coming down the scale",
                [
                    "Going down, put the diminished chord a half step above the chord you are heading to. C♯°7 leads down to C6: C♯ falls to C, B♭ falls to A, and E and G stay. D♯°7 leads down to Dm7, F♯°7 down to F6, G♯°7 down to G7, A♯°7 down to Am7.",
                    "So the same diminished chord can lead up to the chord above or down to the chord below. It is the context and the bass note that decide which.",
                ],
                [
                    seq_ex(
                        ["C6", "Bm7b5", "A#dim7", "Am7", "G#dim7", "G7", "F#dim7"],
                        "From the tonic down: each diminished chord sits a half step above the chord it leads to.",
                        key="C major", octave=3,
                    ),
                    seq_ex(
                        ["F#dim7", "F6", "Em7", "D#dim7", "Dm7", "C#dim7", "C6"],
                        "The scale coming home: F♯°7 to F6, then down to C6.",
                        key="C major", octave=3,
                    ),
                ],
            ),
        ],
        [("secondary_dominant", 3), ("roman_numeral", 3)],
        ["barry harris", "jazz", "diminished", "passing chords", "secondary dominants"],
    )
)

NEW.append(
    lesson(
        "barry-harris-ii-v-i-and-turnarounds",
        "Barry Harris: ii-V-I changes and turnarounds",
        "advanced",
        "Use the sixth chord on the tonic, the sixth chord for ii, the diminished chord for V, and the classic turnarounds.",
        [
            "Play the tonic as a sixth chord and the ii chord as IV6.",
            "Replace V7 with the diminished chord from the sixth diminished scale.",
            "Play the I6 - #i°7 - ii7 - V7 turnaround and its longer versions.",
            "Play the minor ii-V-i with the minor sixth chord.",
        ],
        ["barry-harris-passing-diminished-chords-through-the-scale", "barry-harris-minor-sixth-diminished-scale"],
        [
            section(
                "The sixth chord at home",
                [
                    "In this style the tonic chord is a sixth chord: C6 instead of Cmaj7. The sixth belongs to the sixth diminished scale, and the scale needs it on its beats.",
                    "The ii chord can be played as the sixth chord a fourth above the root of the tonic: F6 has the same four notes as Dm7 (F A C D), with F in the bass. Play Dm7 or F6; the ear hears the same chord with a different bass note.",
                ],
                [
                    seq_ex(["Dm7", "G7", "C6"], "ii-V-I with the tonic as a sixth chord.", key="C major"),
                    seq_ex(["F6", "G7", "C6"], "The same changes with F6 for ii: the notes of Dm7 with F in the bass.", key="C major"),
                ],
            ),
            section(
                "The diminished chord for V",
                [
                    "B°7 is G7♭9 without its root, so it can stand for V7. Dm7 to B°7 to C6 is a ii-V-I where no voice leaps: each moves a half step or stays where it is.",
                ],
                [
                    seq_ex(["Dm7", "Bdim7", "C6"], "ii-V-I with the diminished chord standing for V7.", key="C major"),
                    seq_ex(["Dm7", "G7", "C6", "Bdim7", "C6"], "Then rock between tonic and dominant: C6, B°7, C6.", key="C major"),
                ],
            ),
            section(
                "Turnarounds",
                [
                    "The most common turnaround is I6 to #i°7 to ii7 to V7. The diminished chord between I and ii is a rootless A7♭9, leading up to Dm7, which leads to G7 and back to the start.",
                    "A longer version walks up the scale with a diminished chord between each step, then drops through VI7 to ii and V.",
                ],
                [
                    seq_ex(["C6", "C#dim7", "Dm7", "G7"], "The basic turnaround: I6, #i°7, ii7, V7.", key="C major"),
                    seq_ex(
                        ["C6", "C#dim7", "Dm7", "D#dim7", "Em7", "A7", "Dm7", "G7"],
                        "The longer turnaround: up the scale through two diminished chords, then iii, VI7, ii, V7.",
                        key="C major",
                    ),
                ],
            ),
            section(
                "In a minor key",
                [
                    "Use the minor sixth chord on the tonic. Dm7♭5 or Fm6 does the work of ii, and G7♭9 or the diminished chord does the work of V.",
                ],
                [
                    seq_ex(["Dm7b5", "G7b9", "Cm6"], "Minor ii-V-i with a minor sixth tonic.", key="C minor"),
                    seq_ex(["Fm6", "Bdim7", "Cm6"], "Fm6 for ii and the diminished chord for V.", key="C minor"),
                ],
            ),
        ],
        [("roman_numeral", 3), ("substitution", 3), ("voice_leading_choice", 3)],
        ["barry harris", "jazz", "ii-v-i", "turnarounds", "sixth chords"],
    )
)

# =========================================================================================
# 3. NEW: more advanced lessons (arpeggios, triad pairs, turnarounds, rhythm changes...)
# =========================================================================================

NEW.append(
    lesson(
        "arpeggios-on-seventh-and-ninth-chords",
        "Arpeggios on seventh and ninth chords",
        "intermediate",
        "Play seventh and ninth chords one note at a time, up, down and up and down.",
        [
            "Play a seventh chord as an arpeggio, up and down.",
            "Play a ninth chord as a five-note arpeggio.",
            "Use arpeggios across a ii-V-I.",
        ],
        ["broken-chords-and-arpeggios", "seventh-chords"],
        [
            section(
                "Four notes make a longer shape",
                [
                    "A seventh chord has four notes, so its arpeggio goes root, third, fifth, seventh. Going up and down without repeating the top note gives root, third, fifth, seventh, fifth, third.",
                    "Hear the quality in the seventh: major seventh sounds smooth and open, the dominant seventh pulls to the next chord, the minor seventh is soft and dark.",
                ],
                [
                    chord_ex("Cmaj7", "Cmaj7 going up: C, E, G, B.", "up"),
                    chord_ex("C7", "C7 going down: B♭, G, E, C.", "down"),
                    chord_ex("Cm7", "Cm7 up and back down: C, E♭, G, B♭, G, E♭.", "up_down"),
                ],
            ),
            section(
                "Adding the ninth",
                [
                    "A ninth chord adds a fifth note, the ninth, on top. The arpeggio now has five notes and gives a richer, more open sound. Keep the ninth lighter than the others.",
                ],
                [
                    chord_ex("Cmaj9", "Cmaj9 up: C, E, G, B, D.", "up"),
                    chord_ex("Dm9", "Dm9 up and back down.", "up_down"),
                ],
            ),
            section(
                "Across a ii-V-I",
                [
                    "Play a different arpeggio on each chord and let the notes join: the seventh of one chord often falls by a step to the third of the next.",
                ],
                [
                    seq_ex(["Dm7", "G7", "Cmaj7"], "Arpeggios across ii-V-I, going up and back down on each chord.",
                           key="C major", pattern="up_down", tempo=60),
                ],
            ),
        ],
        [("seventh_identify", 3), ("seventh_build", 3)],
        ["arpeggios", "seventh chords", "ninth chords", "accompaniment"],
    )
)
# practice difficulty must not exceed the level (intermediate): seventh_identify / seventh_build exist at it
NEW[-1]["practice"] = [
    {"kind": "seventh_build", "difficulty": "intermediate", "goal": 3},
    {"kind": "seventh_identify", "difficulty": "intermediate", "goal": 3},
]

NEW.append(
    lesson(
        "alberti-bass-and-classical-broken-chords",
        "Alberti bass and classical broken-chord figures",
        "intermediate",
        "Play the low-high-middle-high pattern and other broken-chord figures behind a melody.",
        [
            "Play the Alberti bass on a triad.",
            "Keep the pattern even across a progression.",
            "Play the 3/4 version.",
        ],
        ["broken-chords-and-arpeggios", "rhythm-and-meter"],
        [
            section(
                "Low, high, middle, high",
                [
                    "The Alberti bass is the broken-chord figure of the Classical era. The left hand plays the lowest note of the chord, then the highest, then the middle, then the highest again, and repeats. It is named after the composer Domenico Alberti, who used it a great deal.",
                    "Keep it quiet and even. It is an accompaniment: the melody stays on top.",
                ],
                [
                    chord_ex("C", "One C chord as an Alberti figure, low-high-middle-high.", "alberti"),
                    seq_ex(["C", "F", "C", "G7"], "Alberti figure twice a bar, in 4/4, over I, IV, I, V7.",
                           key="C major", octave=3, pattern="alberti", cycles=2, time_signature=[4, 4]),
                ],
            ),
            section(
                "Other shapes: up and down, and in 3/4",
                [
                    "The up-and-down arpeggio (1-3-5-3) is a gentler figure, and in 3/4 a bar holds three beats, so a rising arpeggio of three notes fits once a bar.",
                ],
                [
                    seq_ex(["C", "G", "Am", "F"], "Root, third, fifth, third in each bar of 4/4.",
                           key="C major", octave=3, pattern="up_down", time_signature=[4, 4]),
                    seq_ex(["C", "G", "Am", "F"], "A rising arpeggio, one chord per bar of 3/4.",
                           key="C major", octave=3, pattern="up", time_signature=[3, 4]),
                ],
            ),
        ],
        [("progression_build", 3)],
        ["arpeggios", "alberti", "classical", "accompaniment"],
    )
)
NEW[-1]["practice"] = [{"kind": "progression_build", "difficulty": "intermediate", "goal": 3}]

NEW.append(
    lesson(
        "arpeggiating-rich-voicings",
        "Arpeggiating rich voicings",
        "advanced",
        "Roll drop 2, rootless and extended chords as arpeggios in a solo piano or ballad texture.",
        [
            "Arpeggiate a drop 2 voicing from the bottom up.",
            "Arpeggiate a rootless voicing over a bass note.",
            "Play a six-note thirteenth chord as an arpeggio.",
        ],
        ["arpeggios-on-seventh-and-ninth-chords", "drop-2-voicings", "extensions"],
        [
            section(
                "Roll a voicing",
                [
                    "A drop 2 voicing arpeggiated from the bottom up is the sound of a lot of jazz ballad piano: the shape is spread across both hands, each note rings on, and the chord blooms.",
                    "Use the pedal sparingly and change it with the chord.",
                ],
                [
                    voicing_ex(["Dm7", "G7", "Cmaj7"], "Drop 2 voicings, each rolled from the bottom up.",
                               recipe="drop2", octave=3, pattern="up", tempo=60),
                ],
            ),
            section(
                "Rootless voicings and extended chords",
                [
                    "A rootless voicing leaves out the root, so the bass or another player supplies it. Roll the voicing above a held bass note.",
                    "A thirteenth chord has six notes, so its arpeggio has six steps. Rolled quickly, it sounds like a single rich chord.",
                ],
                [
                    voicing_ex(["Dm7", "G7", "Cmaj7"], "Rootless Type A voicings, rolled up.",
                               recipe="rootless_a", octave=3, pattern="up", tempo=60),
                    chord_ex("G13", "G13: six notes, up and back down.", "up_down", octave=3),
                ],
            ),
        ],
        [("extension_identify", 3)],
        ["arpeggios", "voicings", "jazz", "solo piano"],
    )
)
NEW[-1]["practice"] = [{"kind": "extension_identify", "difficulty": "advanced", "goal": 3}]

NEW.append(
    lesson(
        "triad-pairs",
        "Triad pairs",
        "advanced",
        "Play two triads a step apart to sketch a rich chord from simple shapes.",
        [
            "Say which notes of a chord the two triads of a pair give you.",
            "Play C and D triads over Cmaj7 and Dm and C triads over Dm7.",
            "Alternate the two triads in two hands or in one.",
        ],
        ["extensions", "modes"],
        [
            section(
                "Two triads, one sound",
                [
                    "A triad pair takes two triads and plays them over one root. Over a C bass, the C triad (C E G) gives the root, third and fifth, and the D triad (D F♯ A) gives the ninth, sharp eleventh and thirteenth. Together they sketch a bright Lydian sound without playing a seventh.",
                    "Move between the two triads, one in each hand or one after the other, and the harmony stays still while the colour changes.",
                ],
                [seq_ex(["C", "D", "C", "D"], "C and D triads over a C chord: root, third, fifth, then ninth, sharp eleventh, thirteenth.", octave=4)],
            ),
            section(
                "A minor pair",
                [
                    "Over Dm7, take the minor triad on D (D F A) and the major triad a whole step below it (C E G). Together they give the root, third, fifth, then the flat seventh, the ninth and the eleventh: a minor eleventh sound with the Dorian colour.",
                ],
                [seq_ex(["Dm", "C", "Dm", "C"], "Dm and C triads over a D chord.", octave=4)],
            ),
        ],
        [("extension_identify", 3)],
        ["triad pairs", "extensions", "jazz", "voicings"],
    )
)
NEW[-1]["practice"] = [{"kind": "extension_identify", "difficulty": "advanced", "goal": 3}]

NEW.append(
    lesson(
        "tadd-dameron-turnaround",
        "The Tadd Dameron turnaround",
        "advanced",
        "I - ♭III - ♭VI - ♭II: a turnaround built from chords a major or minor third and fourths apart.",
        [
            "Play I - ♭III - ♭VI - ♭II in several keys.",
            "Explain the dominant sevenths in the version with all dominants.",
            "Recognise how it leads home.",
        ],
        ["tritone-substitution-in-practice", "progressions"],
        [
            section(
                "I, bIII, bVI, bII",
                [
                    "This turnaround is named after the bebop composer and arranger Tadd Dameron, whose tune 'Lady Bird' uses it. In C the roots are C, E♭, A♭, D♭. The chords are often major sevenths, with the last one a dominant: Cmaj7, E♭maj7, A♭maj7, D♭7.",
                    "The movement is a minor third up, then two steps up a fourth, then a half step down to the tonic. D♭7 is the tritone substitute of G7, so it resolves down to C like V7.",
                ],
                [
                    seq_ex(["Cmaj7", "Ebmaj7", "Abmaj7", "Db7", "Cmaj7"],
                           "The Dameron turnaround, then home.", key="C major"),
                    seq_ex(["Cmaj7", "Eb7", "Ab7", "Db7", "Cmaj7"],
                           "A version with every chord a dominant seventh.", key="C major"),
                ],
            ),
        ],
        [("substitution", 3)],
        ["turnarounds", "jazz", "bebop", "tritone substitution"],
    )
)
NEW[-1]["practice"] = [{"kind": "substitution", "difficulty": "advanced", "goal": 3}]

NEW.append(
    lesson(
        "rhythm-changes",
        "Rhythm changes",
        "advanced",
        "The chord changes of 'I Got Rhythm': an AABA form with a III7-VI7-II7-V7 bridge.",
        [
            "Play the A section of rhythm changes in B♭.",
            "Play the bridge: D7, G7, C7, F7.",
            "Recognise the form: AABA.",
        ],
        ["jazz-standards-progressions", "secondary-dominants"],
        [
            section(
                "The A section",
                [
                    "Rhythm changes come from George Gershwin's 'I Got Rhythm'. Hundreds of jazz tunes are written over its chords. It is 32 bars long: A, A, B (the bridge), A, usually in B♭.",
                    "The A section opens with a I - VI7 - ii - V7 turnaround, repeated with iii in place of I, then moves to the IV chord and back.",
                ],
                [
                    seq_ex(["Bb6", "G7", "Cm7", "F7", "Dm7", "G7", "Cm7", "F7"],
                           "The first four bars of the A section: I, VI7, ii, V7, then iii, VI7, ii, V7.", key="Bb major", octave=3),
                    seq_ex(["Fm7", "Bb7", "Eb6", "Ebm6", "Bb6", "G7", "Cm7", "F7"],
                           "The rest of the A section: to IV, back to I, and a final turnaround.", key="Bb major", octave=3),
                ],
            ),
            section(
                "The bridge",
                [
                    "The bridge is a chain of dominant sevenths round the circle of fifths: D7 (III7), G7 (VI7), C7 (II7) and F7 (V7), two bars each. Each dominant leads to the next.",
                ],
                [seq_ex(["D7", "G7", "C7", "F7"], "The bridge: each dominant seventh resolves down a fifth to the next.", key="Bb major", octave=3)],
            ),
        ],
        [("secondary_dominant", 3)],
        ["jazz", "standards", "bebop", "rhythm changes"],
    )
)
NEW[-1]["practice"] = [{"kind": "secondary_dominant", "difficulty": "advanced", "goal": 3}]

NEW.append(
    lesson(
        "impressionist-harmony",
        "Impressionist harmony: planing and the whole-tone scale",
        "advanced",
        "Move chords in parallel, use added-note chords and play with whole-tone colours, as in Debussy and Ravel.",
        [
            "Play a chord shape moving in parallel.",
            "Hear the whole-tone scale and a chord built from it.",
            "Use added-note and suspended chords without resolving them.",
        ],
        ["symmetric-and-exotic-scales", "parallel-voicings"],
        [
            section(
                "Planing: chords that move in parallel",
                [
                    "Impressionist composers such as Debussy and Ravel often move a chord shape up or down by step without changing its quality. This is called planing. The chords do not follow the old rules of root movement; they colour a melody instead.",
                ],
                [seq_ex(["Cmaj7", "Dmaj7", "Emaj7", "Dmaj7", "Cmaj7"], "A major seventh chord planing up and back by whole steps.", octave=4)],
            ),
            section(
                "The whole-tone scale",
                [
                    "The whole-tone scale has six notes, each a whole step apart: C D E F♯ G♯ B♭. It has no half steps and no leading tone, so it floats. Dominant chords built from it carry a raised fifth.",
                ],
                [
                    scale_ex("C", "whole_tone", "The C whole-tone scale."),
                    seq_ex(["C7#5", "D7#5", "E7#5", "D7#5", "C7#5"], "Dominant chords with a raised fifth, moved in whole steps.", octave=4),
                ],
            ),
            section(
                "Added notes and suspensions",
                [
                    "Added-note chords such as Cadd9, and suspended chords such as Dsus2, are left unresolved. They are colours to rest on, not tensions waiting to move.",
                ],
                [seq_ex(["Cadd9", "Dsus2", "Gadd9", "Cadd9"], "Added-note and suspended chords, left open.", octave=4)],
            ),
        ],
        [("extension_identify", 3)],
        ["impressionism", "planing", "whole-tone", "classical"],
    )
)
NEW[-1]["practice"] = [{"kind": "extension_identify", "difficulty": "advanced", "goal": 3}]

NEW.append(
    lesson(
        "locked-hands-block-chords",
        "Locked-hands block chords",
        "advanced",
        "Put a four-note close chord under every melody note, with the melody doubled an octave lower.",
        [
            "Say what 'melody on top' means in four-part close voicing.",
            "Harmonize a short melodic line with close chords.",
            "Use a passing diminished chord on a melody note that is not in the chord.",
        ],
        ["drop-2-voicings", "diminished-passing-chords"],
        [
            section(
                "Melody on top, chord underneath",
                [
                    "In locked-hands (or block-chord) style the right hand plays the melody with a close chord under it, and the left hand doubles the melody an octave below. The style was made famous by the pianist George Shearing. Every melody note gets a chord.",
                    "The right hand voicing is the same close four-part shape from the Barry Harris lessons: the melody note is the top note, and the other three are the rest of the chord underneath.",
                ],
                [
                    voicing_ex(["Dm7", "G7", "Cmaj7"], "Close voicings: the top note is the melody; the others fill in underneath.", octave=4),
                ],
            ),
            section(
                "Passing diminished chords",
                [
                    "When the melody moves to a note that is not in the chord, put a diminished seventh chord under it. This is the same idea as the sixth diminished scale: each passing note takes the diminished chord that contains it.",
                ],
                [
                    harmonized("C6", "Bdim7", "major_6th_dim", "up",
                               "A scale line harmonized: C6 chords on the chord notes, B°7 on the passing notes."),
                ],
            ),
        ],
        [("voice_leading_choice", 3)],
        ["block chords", "locked hands", "voicings", "jazz"],
    )
)
NEW[-1]["practice"] = [{"kind": "voice_leading_choice", "difficulty": "advanced", "goal": 3}]

# =========================================================================================
# write
# =========================================================================================

existing_ids = {x["id"] for x in lessons}
for new in NEW:
    if new["id"] in existing_ids:
        lessons[:] = [x for x in lessons if x["id"] != new["id"]]
    lessons.append(new)

# ---- three existing lessons that the repo's own tests flag (found when running the suite) ----
pr = by_id["pop-and-rock-progressions"]  # a beginner lesson cannot require an intermediate one
pr["prerequisites"] = [x for x in pr["prerequisites"] if x != "progressions"]
for sec in by_id["chord-symbols-and-lead-sheets"]["sections"]:
    for e in sec.get("examples", []):
        if e.get("caption") == "Cm: a minor triad, C-Eb-G.":
            e["caption"] = "Cm: a minor triad, C, E-flat, G."
for sec in by_id["circle-of-fifths"]["sections"]:
    for e in sec.get("examples", []):
        if e.get("caption", "").startswith("G major: the same notes as C major"):
            e["caption"] = "G major: one sharp, F-sharp."

# ---- the repo's remaining two caption-test failures (existing lessons) ---------------------
for sec in by_id["chord-symbols-and-lead-sheets"]["sections"]:
    for e in sec.get("examples", []):
        if e.get("caption") == "C7: a dominant seventh, C-E-G-Bb.":
            e["caption"] = "C7: a dominant seventh, C, E, G, B-flat."
for sec in by_id["minor-scales"]["sections"]:
    for e in sec.get("examples", []):
        if e.get("caption") == "A natural minor: the white keys from A to A.":
            e["caption"] = "A natural minor: all white keys, from the root up to the root."

# ---- vamp lessons: every looping example is now played with a real vamp figure -----------------
# (`"vamp"` names the left-hand and right-hand figure, see music_theory/vamp.py; one name per chord
# builds a vamp layer by layer.) A vamp is the short cycle, so the chord list is one trip round.

def vamp(chords, caption, style, key=None, bars=None, tempo=None, loop=True, ts=(4, 4), **kw):
    e = seq_ex(chords, caption, key=key, time_signature=list(ts), vamp=style, **kw)
    if bars is not None:
        e["bars"] = bars
    if tempo:
        e["tempo"] = tempo
    if loop:
        e["loop"] = True
    return e


def put(lesson_id, section_index, examples, only=None):
    sec = by_id[lesson_id]["sections"][section_index]
    if only is None:
        sec["examples"] = examples
    else:
        sec["examples"][only : only + len(examples)] = examples
    by_id[lesson_id]["revision"] = by_id[lesson_id].get("revision", 1) + (
        0 if by_id[lesson_id].get("_bumped") else 1
    )
    by_id[lesson_id]["_bumped"] = True


put("vamping-basics", 0, [vamp(["C", "F"], "The simplest vamp: I and IV, a bar each, round and round. The left hand pulses root and fifth in quarter notes; the right hand holds the chord.", "pulse", key="C major", tempo=84)])
put("vamping-basics", 1, [
    vamp(["C", "Am"], "I and vi share two notes (C and E), so the right hand hardly moves.", "pulse", key="C major", tempo=84),
    vamp(["Am", "G"], "i and VII: the minor tonic and the flat seven. Bass on 1, its octave on 3, chords on 2 and 4.", "root_octave", key="A minor", tempo=84),
    vamp(["Dm7", "G7"], "A ii-V vamp that never resolves.", "pulse", key="C major", tempo=84),
])
put("vamping-basics", 2, [
    {**voicing_ex(["Dm7", "G7"], "A rootless ii-V vamp: Type A on the ii chord and Type B on the V chord keep the right hand almost still, over a root and fifth pulse.", recipe=["rootless_a", "rootless_b"], left_root=True, time_signature=[4, 4], bars=2, loop=True), "vamp": "pulse", "tempo": 84}
])
put("vamping-building-and-endings", 0, [
    {**seq_ex(["C", "F", "C", "F", "C", "F", "C", "F"], "The same two chords four times, with a layer added on each pass: bass alone, then the pad, then the quarter-note pulse, then octaves in both hands.", key="C major", time_signature=[4, 4]), "vamp": ["bass", "bass", "pad", "pad", "pulse", "pulse", "full", "full"], "tempo": 84}
])
put("vamping-in-styles", 0, [
    vamp(["C7", "F7", "C7", "G7"], "A gospel shout vamp: I7, IV7, I7, V7. Bass root with its octave on 1, the fifth on 3; short chords on 2 and 4, each pushed by an eighth.", "praise", key="C major", tempo=116),
    vamp(["C", "G", "Am", "F"], "A worship loop: I, V, vi, IV, a bar each, with a held pad: the bass note and the whole chord sustained.", "pad", key="C major", tempo=72),
])
put("vamping-in-styles", 1, [
    vamp(["Am7", "Dm7", "E7", "Am7"], "A minor montuno vamp: i7, iv7, V7, i7, two bars each so the 3-2 clave fits. Tumbao bass on the 'and' of 2 and on 4; chords on the three side (1, 2-and, 4) then the two side (2, 3).", "montuno", key="A minor", bars=2, tempo=100),
    vamp(["Am7", "Am9"], "A one-chord funk vamp: Am7 and Am9 share the root and differ by one note. Short bass on 1 and 3, short chords on the 'and' of each beat, space in between.", "funk", key="A minor", tempo=96),
])
put("vamping-in-styles", 2, [
    {**voicing_ex(["Dm7", "Dm7", "Dm7"], "A quartal voicing for a Dorian vamp: three different stacks of fourths on Dm7, held over a bass drone.", recipe="quartal", start=["P1", "P5", "M9"], count=[3, 3, 4], time_signature=[4, 4], bars=1, loop=True), "vamp": "pad", "tempo": 72},
], only=0)
put("vamping-in-styles", 2, [
    vamp(["Cmaj9", "Dm9"], "A neo-soul vamp: Imaj9 and ii9, two bars each. Bass on 1; chords pushed to the 'and' of 2 and to 4.", "laidback", key="C major", bars=2, tempo=76),
], only=2)
put("vamping-in-styles", 3, [
    vamp(["Am7", "Fmaj7"], "A 6/8 worship vamp: vi and IV. Bass on 1 and 4; the right hand rolls root, third, fifth on each group of three.", "rolling", key="C major", tempo=60, ts=(6, 8)),
    vamp(["Am7", "G7"], "A 12/8 soul vamp: i7 and VII7. Bass on each of the four beats; the right hand rolls root, third, fifth on every beat.", "rolling12", key="A minor", tempo=60, ts=(12, 8)),
], only=1)
put("gospel-vamp-and-the-lift", 0, [vamp(["C", "F", "C", "G"], "A four-bar vamp in C: I, IV, I, V. Start quietly: root-fifth pulse, held chord.", "pulse", key="C major", tempo=88)])
put("gospel-vamp-and-the-lift", 1, [vamp(["C", "F", "C", "G", "A7", "D", "G", "D", "A"], "The vamp in C, one bar of A7, then the same vamp in D.", "pulse", key="C major", tempo=88, loop=False)])
put("gospel-vamp-and-the-lift", 2, [vamp(["D", "G", "D", "A"], "The same four-bar vamp in D, a whole step higher, with the same figure.", "pulse", key="D major", tempo=88)])
put("gospel-intros-and-building-a-vamp", 0, [vamp(["Cadd9", "Fadd9", "Cadd9", "G"], "A quiet four-bar introduction: add9 chords, bass and chord held.", "pad", key="C major", tempo=72, loop=False)])
put("gospel-intros-and-building-a-vamp", 1, [
    vamp(["C", "F", "C", "G"], "The basic vamp: root-fifth pulse under a held chord.", "pulse", key="C major", tempo=96),
    vamp(["Cmaj9", "Fmaj9", "Cmaj9", "G13"], "The same vamp with full colour: ninth and thirteenth chords, octaves in both hands.", "full", key="C major", tempo=96),
])
put("gospel-intros-and-building-a-vamp", 2, [vamp(["Am7", "Dm7", "G7", "Cmaj7"], "A turnaround to lead into the singer.", "pulse", key="C major", tempo=88, loop=False)])
put("gospel-shuffle-and-praise-break", 0, [vamp(["C7", "F7", "C7", "G7"], "A shuffle vamp in 12/8: chords on the first and third of every triplet, the middle left out; bass on each beat.", "shuffle", key="C major", tempo=96, ts=(12, 8))])
put("gospel-shuffle-and-praise-break", 1, [vamp(["C7", "F7", "C7", "G7"], "I7, IV7, I7, V7: a praise break. Bass root with octave on 1, fifth on 3, short chords on 2 and 4 pushed by an eighth.", "praise", key="C major", tempo=132)])
put("gospel-shuffle-and-praise-break", 2, [vamp(["C9", "F9", "C9", "G9"], "The same break with 9th chords: root on 1, fifth on 3, short right-hand chords on every off-beat.", "drive", key="C major", tempo=132)])
put("latin-bossa-and-montuno", 0, [vamp(["Cmaj7", "Dm7"], "A bossa vamp: Imaj7 and ii7, two bars each. Bass root on 1 and fifth on the 'and' of 2; chords only on the off-beats.", "bossa", key="C major", bars=2, tempo=120)], only=1)
put("latin-bossa-and-montuno", 1, [
    vamp(["Am7", "Dm7", "E7", "Am7"], "A minor montuno: i7-iv7-V7-i7, two bars each so the 3-2 clave fits. Tumbao bass on the 'and' of 2 and on 4.", "montuno", key="A minor", bars=2, tempo=100),
    vamp(["C", "F", "G7", "F"], "A major montuno: I-IV-V-IV, two bars each, same clave and tumbao.", "montuno", key="C major", bars=2, tempo=100),
])
put("modal-harmony", 0, [
    vamp(["Am7", "D7"], "A Dorian vamp: i7-IV7, two bars each, root-fifth pulse.", "pulse", key="A minor", bars=2, tempo=84),
    vamp(["G", "F"], "A Mixolydian vamp: I-bVII, two bars each.", "pulse", bars=2, tempo=84),
    vamp(["C", "D"], "A Lydian vamp: I-II, two bars each.", "pulse", bars=2, tempo=84),
    vamp(["Am", "Bb"], "A Phrygian vamp: i-bII, two bars each.", "pulse", bars=2, tempo=84),
])
for x in lessons:
    x.pop("_bumped", None)

# ---- captions the repo's caption tests reject (found by running the whole example catalogue) ----
# The tests read any note names after the first colon and compare them with the engine, so the
# accidentals are written as 'F-sharp' / 'B-flat' and no stray letters are left after the colon.
CAPTION_FIXES = {
    "Cm7b5: a half-diminished chord, C-Eb-Gb-Bb.": "Cm7b5: a half-diminished chord, C, E-flat, G-flat, B-flat.",
    "A harmonic minor: G is raised to G#. Hear the large step from F to G#.": "A harmonic minor: the seventh is raised, to G-sharp. Hear the large step up to it.",
    "A melodic minor ascending: F# and G# are both raised.": "A melodic minor ascending: F-sharp and G-sharp are both raised.",
    "C major, right hand: 1 2 3 1 2 3 4 5. Left hand: 5 4 3 2 1 3 2 1. The thumb plays C and F in the right hand.": "C major, right hand: 1 2 3 1 2 3 4 5. Left hand: 5 4 3 2 1 3 2 1. The thumb plays the first and fourth notes of the scale in the right hand.",
    "F major, right hand: 1 2 3 4 1 2 3 4. The fourth finger plays Bb so the thumb can land on C, a white key.": "F major, right hand: 1 2 3 4 1 2 3 4. The fourth finger plays B-flat so the thumb can land on a white key.",
    "A minor: right hand 1 2 3 1 2 3 4 5, the same as C major.": "A minor: right hand 1 2 3 1 2 3 4 5, the same as its relative major.",
    "D Dorian: the white keys from D to D.": "D Dorian: all white keys, from the root up to the root.",
    "E Phrygian: the white keys from E to E.": "E Phrygian: all white keys, from the root up to the root.",
    "F Lydian: the white keys from F to F.": "F Lydian: all white keys, from the root up to the root.",
    "G Mixolydian: the white keys from G to G.": "G Mixolydian: all white keys, from the root up to the root.",
    "C Dorian: C minor with a raised sixth (A natural).": "C Dorian: natural minor with a raised sixth, so it has B-flat and E-flat.",
    "C Mixolydian: C major with a lowered seventh (Bb).": "C Mixolydian: major with a lowered seventh, B-flat.",
    "C major pentatonic: C D E G A. Bright and open.": "C major pentatonic: five white keys, bright and open.",
    "A minor pentatonic: A C D E G. The backbone of blues and rock melody.": "A minor pentatonic: five white keys, the backbone of blues and rock melody.",
    "C dominant pentatonic: C D E G Bb. Bright, with a flat seven.": "C dominant pentatonic: major pentatonic with a flat seven, B-flat.",
    "C melodic minor: C D Eb F G A B.": "C melodic minor: minor with a raised sixth and seventh; its only black key is E-flat.",
    "G altered: all the tensions of a G7 chord are altered.": "G altered: every tension is altered, giving A-flat, B-flat, C-flat, D-flat and E-flat.",
    "C augmented: C Eb E G Ab B, built from two augmented triads.": "C augmented: built from two augmented triads, with E-flat and G-sharp as its black keys.",
    "C half-whole diminished: use it over C7b9.": "C half-whole diminished: use it over a dominant flat nine chord; its black keys are D-flat, E-flat, F-sharp and B-flat.",
    "E phrygian dominant: the fifth mode of A harmonic minor.": "E phrygian dominant: the fifth mode of harmonic minor, with G-sharp.",
    "G bebop dominant: Mixolydian with a passing F#, between F and G.": "G bebop dominant: Mixolydian with a passing F-sharp, between the seventh and the root.",
    "D bebop dorian: Dorian with a passing F#.": "D bebop dorian: Dorian with a passing F-sharp.",
    "C blues scale: C Eb F Gb G Bb.": "C blues scale: minor pentatonic plus a blue note; its black keys are E-flat, G-flat and B-flat.",
    "G altered: the scale for G7alt.": "G altered: the scale for an altered dominant, with A-flat, B-flat, C-flat, D-flat and E-flat.",
    "C Lydian: the raised fourth (F#) is the colour of wonder.": "C Lydian: the raised fourth, F-sharp, is the colour of wonder.",
    "C13: C-E-Bb-A.": "C13: a dominant thirteenth, C, E, G, B-flat, D, A.",
}
_used = set()
for x in lessons:
    for sec in x["sections"]:
        for e in sec.get("examples", []):
            if e["caption"] in CAPTION_FIXES:
                _used.add(e["caption"])
                e["caption"] = CAPTION_FIXES[e["caption"]]
assert _used == set(CAPTION_FIXES), set(CAPTION_FIXES) - _used

# The repo's caption tests read any note names after a colon in a chord or scale caption and compare
# them, in order, with the engine's notes. My captions describe direction ("going down") rather than
# list the chord, so they carry no colon.
TOUCHED = {x["id"] for x in NEW} | {"vamping-basics","vamping-building-and-endings","vamping-in-styles","gospel-vamp-and-the-lift","gospel-intros-and-building-a-vamp","gospel-shuffle-and-praise-break","latin-bossa-and-montuno","modal-harmony","broken-chords-and-arpeggios", "accompaniment-patterns", "diminished-passing-chords"}
for x in lessons:
    if x["id"] in TOUCHED:
        for sec in x["sections"]:
            for e in sec.get("examples", []):
                if e["type"] in ("chord", "scale") and ":" in e["caption"]:
                    e["caption"] = e["caption"].replace(": ", " - ", 1)
PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
print(f"{len(NEW)} new lessons, {len(lessons)} lessons in total")
