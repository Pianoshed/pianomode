"""Voicing recipes: drop 2/3/2+4, quartal, Bill Evans rootless, and nearest or parallel motion."""

import pytest

from music_theory.chord_symbols import parse_chord
from music_theory.errors import TheoryError
from music_theory.voicing_recipes import RECIPES, build_voicings

FOUR_NOTE = ["Cmaj7", "Dm7", "G7", "Cm7b5", "Cdim7", "C6", "Bbmaj7", "F#m7", "Ebmaj7", "Abm7"]


def midi(v):
    return [n.midi for n in v.right]


def pcs(notes):
    return {n % 12 for n in notes}


def single(symbol, recipe, **kw):
    return build_voicings([symbol], [recipe], **kw)[0]


# ------------------------------------------------------------------ drop voicings


@pytest.mark.parametrize("symbol", FOUR_NOTE)
@pytest.mark.parametrize("inversion", range(4))
def test_drop_two_lowers_the_second_note_from_the_top_by_an_octave(symbol, inversion):
    close = midi(single(symbol, "close", inversions=[inversion]))
    drop2 = midi(single(symbol, "drop2", inversions=[inversion]))
    expected = sorted([close[0], close[1], close[2] - 12, close[3]])
    expected = [n + (drop2[0] - expected[0]) for n in expected]  # same shape, any octave
    assert drop2 == expected
    assert drop2[-1] % 12 == close[-1] % 12  # the top note is the same note


@pytest.mark.parametrize("symbol", FOUR_NOTE)
def test_drop_voicings_keep_the_chord_notes_and_the_top_note(symbol):
    close = single(symbol, "close", inversions=[0])
    for recipe in ("drop2", "drop3", "drop2and4"):
        v = single(symbol, recipe, inversions=[0])
        assert pcs(midi(v)) == pcs(midi(close))
        assert midi(v)[-1] % 12 == midi(close)[-1] % 12
        assert midi(v) == sorted(set(midi(v)))


def test_drop_three_and_drop_two_plus_four_on_cmaj7():
    vs = build_voicings(
        ["Cmaj7"] * 3, ["close", "drop3", "drop2and4"], inversions=[0, 0, 0], octave=3
    )
    close, drop3, drop24 = (midi(v) for v in vs)
    assert close == [48, 52, 55, 59]  # C E G B
    assert drop3 == [40, 48, 55, 59]  # the third from the top (E) goes down: E C G B
    assert drop24 == [36, 43, 52, 59]  # the second (G) and fourth (C) from the top go down: C G E B
    assert close[-1] == drop3[-1] == drop24[-1]  # the melody note is unchanged


def test_four_drop_two_shapes_of_one_chord_have_four_different_top_notes():
    vs = build_voicings(["Cmaj7"] * 4, ["drop2"] * 4, inversions=[0, 1, 2, 3], octave=3)
    tops = [midi(v)[-1] % 12 for v in vs]
    assert sorted(tops) == [0, 4, 7, 11]  # C, E, G, B in some order
    assert [v.detail.split(": ")[1] for v in vs][0] == "5 1 3 7"


def test_labels_name_the_degrees_lowest_to_highest():
    assert single("Cmaj7", "drop2", inversions=[0]).detail == "drop 2: 5 1 3 7"
    assert single("G7", "close", inversions=[0]).detail == "close: 1 3 5 ♭7"


def test_spelling_follows_the_chord():
    v = single("Bbmaj7", "close", inversions=[0])
    assert [str(n.name) for n in v.right] == ["Bb", "D", "F", "A"]
    v = single("F#m7", "close", inversions=[0])
    assert [str(n.name) for n in v.right] == ["F#", "A", "C#", "E"]


# ------------------------------------------------------------------ quartal


def test_quartal_stacks_perfect_fourths_with_chord_degrees():
    v = single("Dm7", "quartal", starts=["M9"], counts=[4], octave=4)
    notes = midi(v)
    assert [b - a for a, b in zip(notes, notes[1:], strict=False)] == [5, 5, 5]
    assert [str(n.name) for n in v.right] == ["E", "A", "D", "G"]
    assert v.detail == "quartal: 9 5 1 11"


@pytest.mark.parametrize(("start", "expected"), [("P1", "1 11 ♭7"), ("P5", "5 1 11")])
def test_quartal_from_root_and_fifth(start, expected):
    assert single("Dm7", "quartal", starts=[start]).detail == f"quartal: {expected}"


def test_quartal_bad_settings():
    with pytest.raises(TheoryError):
        single("Dm7", "quartal", starts=["nonsense"])
    with pytest.raises(TheoryError):
        single("Dm7", "quartal", counts=[9])
    with pytest.raises(TheoryError):
        build_voicings(["Dm7", "Em7"], ["quartal"] * 2, starts=["P5"])


# ------------------------------------------------------------------ Bill Evans rootless


@pytest.mark.parametrize("symbol", ["Dm7", "G7", "Cmaj7", "Dm7b5", "G9", "Cmaj9"])
def test_rootless_types_leave_out_the_root_and_keep_third_and_seventh(symbol):
    chord = parse_chord(symbol)
    third = (
        chord.root.pitch_class + next(i for i in chord.type.formula if i.number == 3).semitones
    ) % 12
    seventh = (
        chord.root.pitch_class + next(i for i in chord.type.formula if i.number == 7).semitones
    ) % 12
    a = single(symbol, "rootless_a")
    b = single(symbol, "rootless_b")
    for v in (a, b):
        assert chord.root.pitch_class not in pcs(midi(v))
        assert {third, seventh} <= pcs(midi(v))
    assert midi(a)[0] % 12 == third  # Type A: the third is lowest
    assert midi(b)[0] % 12 == seventh  # Type B: the seventh is lowest
    assert pcs(midi(a)) == pcs(midi(b))


def test_a_dominant_uses_the_thirteenth_in_place_of_the_fifth():
    labels = single("G7", "rootless_b").detail
    assert labels == "Type B: ♭7 9 3 13"


def test_left_hand_root_sits_below_the_voicing():
    v = single("Dm7", "rootless_a", left_root=True)
    assert v.root is not None and v.root.midi % 12 == 2
    assert v.root.midi < v.right[0].midi - 12
    assert v.sounding[0] is v.root
    assert v.detail.startswith("Type A: root + ")


def test_rootless_has_no_voicing_for_a_chord_it_does_not_cover():
    with pytest.raises(TheoryError):
        single("C6", "rootless_a")


def test_bill_evans_ii_v_i_barely_moves():
    for recipes in (
        ["rootless_a", "rootless_b", "rootless_a"],
        ["rootless_b", "rootless_a", "rootless_b"],
    ):
        vs = build_voicings(["Dm7", "G7", "Cmaj7"], recipes, left_root=True)
        for a, b in zip(vs, vs[1:], strict=False):
            moves = [abs(x - y) for x, y in zip(midi(a), midi(b), strict=True)]
            assert max(moves) <= 2, (recipes, midi(a), midi(b))


# ------------------------------------------------------------------ motion


def test_parallel_up_moves_every_voice_up():
    vs = build_voicings(
        ["Cmaj7", "Dm7", "Em7", "Fmaj7", "G7"],
        ["drop2"] * 5,
        inversions=[0] * 5,
        motion="parallel_up",
        octave=3,
    )
    for a, b in zip(vs, vs[1:], strict=False):
        assert all(y > x for x, y in zip(midi(a), midi(b), strict=True)), (midi(a), midi(b))


def test_parallel_down_moves_every_voice_down():
    vs = build_voicings(
        ["G7", "Fmaj7", "Em7", "Dm7", "Cmaj7"],
        ["drop2"] * 5,
        inversions=[0] * 5,
        motion="parallel_down",
        octave=4,
    )
    for a, b in zip(vs, vs[1:], strict=False):
        assert all(y < x for x, y in zip(midi(a), midi(b), strict=True)), (midi(a), midi(b))


def test_real_parallel_keeps_every_gap_inside_the_shape():
    vs = build_voicings(
        ["Emaj7", "Dmaj7", "Cmaj7", "Bbmaj7"],
        ["drop2"] * 4,
        inversions=[0] * 4,
        motion="parallel_down",
        octave=3,
    )
    gaps = {tuple(b - a for a, b in zip(midi(v), midi(v)[1:], strict=False)) for v in vs}
    assert len(gaps) == 1
    for a, b in zip(vs, vs[1:], strict=False):
        assert {x - y for x, y in zip(midi(a), midi(b), strict=True)} == {2}  # whole steps down


def test_quartal_planing_keeps_fourths_and_moves_together():
    vs = build_voicings(
        ["Dm7", "Em7", "Gm7", "Am7"], ["quartal"] * 4, motion="parallel_up", octave=3
    )
    for v in vs:
        assert [b - a for a, b in zip(midi(v), midi(v)[1:], strict=False)] == [5, 5]
    for a, b in zip(vs, vs[1:], strict=False):
        assert all(y > x for x, y in zip(midi(a), midi(b), strict=True))


def test_nearest_motion_through_a_ii_v_i_keeps_two_notes_still():
    vs = build_voicings(["Dm7", "G7", "Cmaj7"], ["drop2"] * 3, octave=3)
    for a, b in zip(vs, vs[1:], strict=False):
        moves = [abs(x - y) for x, y in zip(midi(a), midi(b), strict=True)]
        assert max(moves) <= 2
        assert moves.count(0) == 2


def test_the_same_input_gives_the_same_voicings():
    args = (["Dm7", "G7", "Cmaj7"], ["drop2"] * 3)
    assert build_voicings(*args, octave=3) == build_voicings(*args, octave=3)


# ------------------------------------------------------------------ refusals


@pytest.mark.parametrize(
    ("args", "kwargs"),
    [
        ((["C"], ["close"]), {}),  # a triad has no drop 2 shape
        ((["Cmaj9"], ["drop2"]), {}),
        ((["Cmaj7"], ["nonsense"]), {}),
        ((["Cmaj7"], ["close"]), {"inversions": [4]}),
        ((["Cmaj7"], ["close"]), {"inversions": [0, 0]}),
        ((["Cmaj7", "Dm7"], ["close"]), {}),
        ((["Cmaj7"], ["close"]), {"motion": "sideways"}),
        ((["Cmaj"], ["close"]), {}),
        ((["Cmaj7"], ["close"]), {"octave": 8}),
        ((["Cmaj7", "Dm7"], ["quartal", "drop2"]), {"motion": "parallel_up"}),  # 3 voices then 4
    ],
)
def test_bad_requests_are_refused(args, kwargs):
    with pytest.raises(TheoryError):
        build_voicings(*args, **kwargs)


def test_every_recipe_is_listed():
    assert set(RECIPES) == {
        "close",
        "drop2",
        "drop3",
        "drop2and4",
        "quartal",
        "rootless_a",
        "rootless_b",
    }
