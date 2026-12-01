"""Arpeggio playback and the Barry Harris sixth diminished harmonization."""

from music_theory.lessons import ExampleSpec, build_example, get_lesson


def test_arpeggio_plays_one_note_at_a_time_and_keeps_ringing():
    b = build_example(ExampleSpec("chord", "x", {"symbol": "C", "pattern": "up_down"}))
    assert [s.notes for s in b.play] == [(60,), (64,), (67,), (64,)]
    assert len({s.start for s in b.play}) == 4
    assert len({round(s.start + s.duration, 4) for s in b.play}) == 1  # all end together


def test_block_is_still_the_default():
    b = build_example(ExampleSpec("chord", "x", {"symbol": "C"}))
    assert len(b.play) == 1 and b.play[0].notes == (60, 64, 67)


def test_broken_chord_lesson_really_is_broken():
    ex = get_lesson("broken-chords-and-arpeggios").sections[0].examples[1]
    assert all(len(s.notes) == 1 for s in build_example(ex).play)


def test_sixth_diminished_harmonization_has_all_inversions_and_scale_on_top():
    lesson = get_lesson("barry-harris-major-sixth-diminished-scale")
    items = build_example(lesson.sections[2].examples[0]).items
    assert [i.notes[-1] for i in items] == ["C", "D", "E", "F", "G", "Ab", "A", "B", "C"]
    sixth = {i.notes for i in items if i.label == "C6"}
    dim = {i.notes for i in items if i.label == "Bdim7"}
    assert len(sixth) == 4 and len(dim) == 4  # four different inversions of each chord


def test_pattern_and_cycles_are_validated():
    import pytest
    from music_theory.errors import TheoryError

    with pytest.raises(TheoryError):
        build_example(ExampleSpec("chord", "x", {"symbol": "C", "pattern": "zigzag"}))
    with pytest.raises(TheoryError):
        build_example(ExampleSpec("chord", "x", {"symbol": "C", "pattern": "up", "cycles": 9}))
