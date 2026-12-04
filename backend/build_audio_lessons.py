"""Add three loop lessons (taken from audio recordings) and their progression templates.

Run from the backend folder:  python build_audio_lessons.py
Idempotent: lessons and templates with these ids are replaced, never duplicated.
Then run `python -m scripts.seed_movements` to publish the new templates as movements.

The chords were read from the recordings (chroma analysis, checked by ear against bass and top
notes). The voicings are written out as real MIDI notes in `midi` examples, left hand below
middle C and right hand from middle C up, so the keyboard shows the hands apart.
"""

from __future__ import annotations

import json
from pathlib import Path

LESSONS = Path("music_theory/data/lessons.json")
PROGS = Path("music_theory/data/progressions.json")

# ---------------------------------------------------------------- voicings (midi numbers)
# name: (left hand, right hand). Left hand stays below 60, right hand at 60 or above.
V = {
    # F minor loop
    "Dbmaj7": ([37, 44], [65, 68, 72]),
    "Bbm9": ([34, 41], [61, 65, 68, 72]),
    "C7b13": ([36, 46], [64, 68, 70]),
    "Fm9": ([41, 48], [63, 67, 68]),
    "Fm11": ([41, 48], [63, 68, 70]),
    "F#dim7": ([42, 48], [63, 66, 69]),
    "Fmaj9": ([41, 48], [64, 67, 69]),
    # F# minor loop
    "F#m11": ([42, 49], [64, 69, 71]),
    "Bm9": ([35, 42], [62, 69, 73]),
    "F#m9": ([42, 49], [64, 68, 69]),
    "Amaj7": ([33, 40], [61, 64, 68]),
    "Dmaj7": ([38, 45], [66, 69, 73]),
    "C#7b9": ([37, 47], [62, 65, 68]),
    # F major loop
    "Bbmaj9": ([34, 41], [62, 69, 72]),
    "Dbmaj9": ([37, 44], [65, 72, 75]),
}


def midi_notes(plan, gap=0.06):
    """plan: (chord, start beat, length in beats) -> flat [pitch, start, length, velocity]."""
    out: list[float] = []
    for chord, start, length in plan:
        left, right = V[chord]
        for p in left:
            out += [p, start, round(length - gap, 3), 72]
        for p in right:
            out += [p, start, round(length - gap, 3), 80]
    return out


def midi_ex(plan, caption, tempo, loop=True):
    return {
        "type": "midi",
        "caption": caption,
        "notes": midi_notes(plan),
        "time_signature": [4, 4],
        "tempo": tempo,
        "loop": loop,
    }


def seq(chords, caption, key, bars, tempo, vamp, octave=4):
    return {
        "type": "sequence",
        "chords": chords,
        "caption": caption,
        "octave": octave,
        "key": key,
        "time_signature": [4, 4],
        "bars": bars,
        "tempo": tempo,
        "lead": True,
        "vamp": vamp,
        "loop": True,
    }


def chord(symbol, caption, octave=3):
    return {"type": "chord", "symbol": symbol, "caption": caption, "octave": octave}


def section(heading, body, examples=None):
    return {"heading": heading, "body": list(body), "examples": list(examples or [])}


def lesson(id_, title, level, summary, objectives, prereqs, sections, practice, tags, template):
    return {
        "id": id_,
        "title": title,
        "level": level,
        "summary": summary,
        "objectives": objectives,
        "prerequisites": prereqs,
        "sections": sections,
        "practice": [{"kind": k, "difficulty": level, "goal": g} for k, g in practice],
        "revision": 1,
        "tags": tags,
        "movement_template": template,
    }


# ================================================================ 1. Rhodes loop, F minor, 87 BPM
T1 = "neo_soul_minor_vi_iv_v_i"
L1 = lesson(
    "neo-soul-rhodes-loop-in-f-minor",
    "Neo-soul Rhodes loop in F minor: VI, iv, V and a major ending",
    "advanced",
    "An eight-bar Rhodes loop at 87 BPM: VImaj7, iv9, V7(b13), i9, a passing diminished chord, and a major ending.",
    [
        "Play the loop VImaj7, iv9, V7(b13), i9 with the hands apart.",
        "Voice ninths and elevenths with the third, seventh and ninth in the right hand.",
        "Use a diminished chord as a passing tension and end on a major (Picardy) chord.",
    ],
    ["minor-chord-extensions", "modal-interchange"],
    [
        section(
            "The loop at a glance",
            [
                "In F minor the loop runs Dbmaj7, Bbm9, C7(b13), then Fm9. In Roman numerals that is VImaj7, iv9, V7(b13), i9. The first three chords take one bar, one beat, one beat and two beats; Fm9 settles for the next bar.",
                "The same four bars come round twice. In bar four the second half becomes a diminished chord, which leans back into the top of the loop. The last bar turns Fm9 into Fmaj9 by raising A-flat to A.",
            ],
            [
                midi_ex(
                    [("Dbmaj7", 0, 1), ("Bbm9", 1, 1), ("C7b13", 2, 2), ("Fm9", 4, 2), ("Fm11", 6, 2),
                     ("Dbmaj7", 8, 1), ("Bbm9", 9, 1), ("C7b13", 10, 2), ("Fm9", 12, 2), ("F#dim7", 14, 2),
                     ("Dbmaj7", 16, 1), ("Bbm9", 17, 1), ("C7b13", 18, 2), ("Fm9", 20, 2), ("Fm11", 22, 2),
                     ("Dbmaj7", 24, 1), ("Bbm9", 25, 1), ("C7b13", 26, 2), ("Fm9", 28, 2), ("Fmaj9", 30, 2)],
                    "The full eight bars with the left hand below middle C and the right hand above it.",
                    87,
                )
            ],
        ),
        section(
            "Right hand: three notes per chord",
            [
                "Each right-hand chord has only three or four notes. Keep the hand in one small area and let the chords change under it.",
                "In Fm9 the right hand plays the seventh, the ninth and the third. The hand then needs only small moves to reach the next chord.",
            ],
            [
                chord("Fm9", "The home chord. A minor ninth chord is the sound of the loop."),
                chord("Bbm9", "The minor four chord with a ninth added."),
                chord("Dbmaj7", "The major seventh chord on the flat six."),
            ],
        ),
        section(
            "The altered dominant",
            [
                "C7(b13), which the engine also names C7(#5), has an A-flat on top of the dominant chord. That A-flat falls to G, the ninth of Fm9, so the dominant resolves in a very small step.",
            ],
            [chord("C7b13", "A dominant seventh with a flat thirteenth.")],
        ),
        section(
            "A passing diminished chord and the major ending",
            [
                "On beats three and four of bar four the loop plays a diminished chord on F-sharp. Every note is a minor third from the next, so it feels unstable and pulls back to the start.",
                "Only the last bar is major. Raise the A-flat of Fm9 to A and you have Fmaj9, a bright ending to a minor loop. This is called a Picardy third.",
            ],
            [chord("F#dim7", "A diminished seventh chord, built from stacked minor thirds."),
             chord("Fmaj9", "The major ending chord.")],
        ),
        section(
            "Vamp it",
            [
                "Take the four-chord cycle on its own and vamp it. Keep the left hand to a root and fifth, and play the right hand on the off-beats for a Rhodes feel.",
            ],
            [seq(["Dbmaj7", "Bbm9", "C7b13", "Fm9"], "The four-chord cycle as a laid-back vamp.", "F minor", [1, 1, 2, 4], 87, "laidback")],
        ),
    ],
    [("progression_build", 4), ("roman_numeral", 4), ("extension_identify", 4)],
    ["neo-soul", "rhodes", "minor", "ninth", "altered", "diminished", "vamp", "loop"],
    T1,
)

# ================================================================ 2. Serotonin loop, F# minor, 90 BPM
T2 = "jazz_minor_i11_iv9_i9_iii_vi_v7b9"
L2 = lesson(
    "jazz-minor-loop-with-elevenths-in-f-sharp-minor",
    "Jazz minor loop in F-sharp minor: elevenths, a major III and the flat nine turnaround",
    "advanced",
    "A long jazz-minor groove at 90 BPM built on one minor chord. Learn the cycle i11, iv9, i9, III and the VI to V7(b9) turnaround.",
    [
        "Play a minor eleventh and a minor ninth chord as the home chord.",
        "Move to iv9 and back, then up to the major seventh on III.",
        "Finish a phrase with VImaj7 and V7(b9), which leads back to i.",
    ],
    ["minor-chord-extensions", "jazz-ballad-voicings"],
    [
        section(
            "One home chord, many colours",
            [
                "The recording stays on F-sharp minor for most of its length and colours it with elevenths and ninths. The chords that come back again and again are F#m11, F#m9, Bm9, Amaj7, Dmaj7 and C#7(b9).",
                "In Roman numerals that is i11, i9, iv9, IIImaj7, VImaj7 and V7(b9). The recording is long and improvised, so the lesson uses its core four-bar cycle and a turnaround.",
            ],
            [
                midi_ex(
                    [("F#m11", 0, 4), ("Bm9", 4, 4), ("F#m9", 8, 4), ("Amaj7", 12, 4),
                     ("Dmaj7", 16, 4), ("C#7b9", 20, 2), ("F#m9", 22, 2)],
                    "The cycle and the turnaround, left hand below middle C and right hand above it.",
                    90,
                )
            ],
        ),
        section(
            "The core cycle",
            [
                "F#m11, Bm9, F#m9, Amaj7: a bar each. The right hand holds almost the same notes, because the minor eleventh and ninth chords share their upper notes.",
                "Notice how little the right hand moves between F#m9 and Amaj7. F#m9 already contains every note of Amaj7, so the change sounds like a colour shift, not a new chord.",
            ],
            [
                seq(["F#m11", "Bm9", "F#m9", "Amaj7"], "The four-chord cycle, a bar each, voice-led.", "F# minor", [1, 1, 1, 1], 90, "laidback"),
                chord("F#m11", "A minor eleventh chord, open and floating.", 3),
                chord("Amaj7", "The major seventh chord on the third degree.", 3),
            ],
        ),
        section(
            "The turnaround",
            [
                "To close a phrase the music steps from the major chord on the flat six, Dmaj7, to the dominant on the fifth, C#7(b9), and back to F#m9. The flat nine pulls strongly down to the tonic.",
            ],
            [
                seq(["Dmaj7", "C#7b9", "F#m9"], "The turnaround that resolves back to the home chord.", "F# minor", [2, 1, 1], 90, "laidback"),
                chord("C#7b9", "A dominant seventh with a flat nine.", 3),
            ],
        ),
        section(
            "Key note",
            [
                "The audio sits in F-sharp minor, a half step above the F minor named on the file. If you play along, use F-sharp minor, or transpose the loop down a half step.",
            ],
            [],
        ),
    ],
    [("progression_build", 4), ("roman_numeral", 4), ("extension_identify", 4), ("substitution", 3)],
    ["jazz", "minor", "eleventh", "ninth", "turnaround", "flat nine", "vamp", "loop"],
    T2,
)

# ================================================================ 3. Jazz cafe loop, F major, 80 BPM
T3 = "jazz_cafe_major_imaj9_ivmaj9_vimaj9"
L3 = lesson(
    "jazz-cafe-major-ninth-loop-in-f",
    "Jazz cafe loop in F: Imaj9, IVmaj9 and a borrowed VImaj9",
    "advanced",
    "An eight-bar major loop at 80 BPM: four bars of Fmaj9, two of Bbmaj9, and two of Dbmaj9 borrowed from F minor.",
    [
        "Play a major ninth chord in both hands with the hands apart.",
        "Move from the one chord to the four chord and hear the lift.",
        "Borrow the major chord on the flat six from the parallel minor.",
    ],
    ["ninth-chords", "modal-interchange"],
    [
        section(
            "Eight bars, three chords",
            [
                "Fmaj9 lasts four bars, Bbmaj9 two bars, and Dbmaj9 the last two. In Roman numerals that is Imaj9, IVmaj9 and VImaj9.",
                "Every chord is a major ninth chord, so the sound is soft and warm. The chords change slowly, so use the space to play with the touch and the pedal.",
            ],
            [
                midi_ex(
                    [("Fmaj9", 0, 16), ("Bbmaj9", 16, 8), ("Dbmaj9", 24, 8)],
                    "The whole loop, left hand below middle C and right hand above it.",
                    80,
                )
            ],
        ),
        section(
            "Major ninth voicings",
            [
                "The right hand plays three notes: the third, the seventh and the ninth. The left hand plays the root and the fifth.",
                "Between Fmaj9 and Bbmaj9 the right hand moves only a few steps. Between Bbmaj9 and Dbmaj9 the same shape moves up a minor third.",
            ],
            [
                chord("Fmaj9", "The home chord, a major ninth."),
                chord("Bbmaj9", "The four chord with a ninth."),
                chord("Dbmaj9", "The flat six chord, borrowed from the minor key."),
            ],
        ),
        section(
            "The borrowed chord",
            [
                "D-flat is not in F major. It comes from F minor, where it is the major chord on the sixth degree. Borrowing it makes the end of the loop darker and more dreamy, then the loop returns to the bright Fmaj9.",
                "The recording may pass through a Bbm6 shape just before Dbmaj9. You can add it for a minor four colour.",
            ],
            [seq(["Fmaj9", "Bbmaj9", "Dbmaj9"], "The loop as a vamp: four bars, two bars, two bars.", "F major", [4, 2, 2], 80, "pad")],
        ),
    ],
    [("progression_build", 4), ("roman_numeral", 4), ("modal_interchange", 3)],
    ["jazz", "lofi", "major", "ninth", "borrowed chord", "vamp", "loop"],
    T3,
)

NEW = [L1, L2, L3]

# ---------------------------------------------------------------- progression templates
def tpl(id_, name, mode, difficulty, styles, explanation, practice, chords, category, lesson_id):
    return {
        "id": id_, "name": name, "mode": mode, "difficulty": difficulty, "styles": styles,
        "time_signature": [4, 4], "explanation": explanation, "practice": practice,
        "chords": [{"triads": t, "sevenths": s, "beats": b} for t, s, b in chords],
        "category": category, "lesson": lesson_id,
    }


TEMPLATES = [
    tpl(T1, "VI–iv–V–i (neo-soul)", "minor", "advanced", ["neo-soul", "jazz", "minor", "rhodes"],
        "A neo-soul minor loop. The major seventh on the flat six moves to a minor four with a ninth, then to an altered dominant and home to a minor ninth.",
        "Keep the right hand on three notes and let the left hand carry the root and fifth. Listen for the flat thirteenth falling to the ninth.",
        [("VI", "VImaj7", 1), ("iv", "iv9", 1), ("V", "V7b13", 2), ("i", "i9", 4)], "loop", L1["id"]),
    tpl(T2, "i11–iv9–i9–III–VI–V7(b9)", "minor", "advanced", ["jazz", "minor", "eleventh", "flat nine"],
        "A jazz-minor cycle on one home chord. Minor elevenths and ninths colour i and iv, the major seventh on III lifts, and VI to V7(b9) turns back.",
        "Play i11, iv9 and i9 with almost the same right-hand notes, then the major chord on III, then the turnaround.",
        [("i", "i11", 4), ("iv", "iv9", 4), ("i", "i9", 4), ("III", "IIImaj7", 4), ("VI", "VImaj7", 4), ("V", "V7b9", 2), ("i", "i9", 2)], "loop", L2["id"]),
    tpl(T3, "Imaj9–IVmaj9–VImaj9 (jazz cafe)", "major", "advanced", ["jazz", "lofi", "major", "borrowed"],
        "A slow major loop of major ninth chords, closing on the flat six borrowed from the parallel minor.",
        "Hold each chord for the full count and use the right hand's three notes to hear the ninth.",
        [("I", "Imaj9", 16), ("IV", "IVmaj9", 8), ("bVI", "bVImaj9", 8)], "loop", L3["id"]),
]


def main() -> None:
    data = json.loads(LESSONS.read_text(encoding="utf-8"))
    ids = {x["id"] for x in NEW}
    data["lessons"] = [x for x in data["lessons"] if x["id"] not in ids] + NEW
    LESSONS.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    p = json.loads(PROGS.read_text(encoding="utf-8"))
    tids = {t["id"] for t in TEMPLATES}
    p["progressions"] = [t for t in p["progressions"] if t["id"] not in tids] + TEMPLATES
    PROGS.write_text(json.dumps(p, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"{len(NEW)} lessons and {len(TEMPLATES)} templates written; {len(data['lessons'])} lessons in total")


if __name__ == "__main__":
    main()
