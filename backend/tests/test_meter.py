"""Meter: re-laying chords, comping on the bar grid, and movements/lessons that follow the meter."""

import pytest

from music_theory import lessons as lx
from music_theory import movements as mv
from music_theory.meter import Chunk, comp_across_bars, feel_of, remeter_beats
from music_theory.validation import parse_key


def _movement(ts, template="major_i_iv_v_i"):
    d = mv.MovementDefinition(
        name="t", key=parse_key("C", "major"), template_id=template, tempo=80, time_signature=ts
    )
    return mv.build_movement(d)


@pytest.mark.parametrize("ts", [(4, 4), (3, 4), (6, 8), (12, 8), (5, 4), (7, 8)])
def test_template_movement_follows_its_time_signature(ts):
    for v in _movement(ts).versions:
        assert v.progression.time_signature == ts
        assert v.bar_beats == ts[0] * 4 / ts[1]
        assert v.progression.total_beats % v.bar_beats == pytest.approx(0)
        assert not v.validation_errors
        assert v.steps[0].bar == 1 and v.steps[1].bar == 2


def test_remeter_keeps_whole_bars():
    assert remeter_beats([4, 4, 4, 4], (4, 4), (3, 4)) == [3, 3, 3, 3]
    assert remeter_beats([4, 4], (4, 4), (7, 8)) == [3.5, 3.5]
    assert sum(remeter_beats([2, 2, 4], (4, 4), (3, 4))) == 6


def test_comping_belongs_to_the_bar_not_the_chord():
    # two-beat chords in 3/4: the second chord starts mid-bar and is still struck at once,
    # and the next bar's bass lands on its downbeat
    chunks = [Chunk(0, 2, (48,), (60,), 0), Chunk(2, 2, (53,), (65,), 1)]
    bass = sorted((e.start_beat, e.midi) for e in comp_across_bars(chunks, 3, 4) if e.hand == "L")
    assert bass == [(0.0, 48), (2.0, 53), (3.0, 53)]


def test_feel_counts_the_way_musicians_do():
    assert feel_of(4, 4).counting == ("1", "2", "3", "4")
    six = feel_of(6, 8)
    assert six.felt_beat == 1.5 and six.compound
    assert feel_of(5, 4).groups == (3, 2)


def test_custom_chords_are_retimed_for_a_new_meter():
    d = mv.MovementDefinition(
        name="c", key=parse_key("C", "major"),
        custom_chords=(mv.CustomChord("C", 4), mv.CustomChord("G", 4)),
    )  # fmt: skip
    moved = mv.with_meter(d, (3, 4))
    assert [c.beats for c in moved.custom_chords] == [3, 3]


def test_lesson_examples_play_in_their_meter():
    spec = lx.ExampleSpec("sequence", "x", {"chords": ["C", "F"], "time_signature": [6, 8]})
    ex = lx.build_example(spec)
    assert ex.meter and ex.meter.time_signature == (6, 8) and ex.meter.bar_beats == 3
    assert [p.duration for p in ex.play] == [3, 3] and ex.comping
    legacy = lx.build_example(lx.ExampleSpec("sequence", "x", {"chords": ["C", "F"]}))
    assert legacy.meter is None and legacy.tempo == 72


def test_lesson_meter_options_are_checked():
    for bad in ({"time_signature": [6, 7]}, {"bars": 2}, {"time_signature": [4, 4], "bars": 0.1}):
        with pytest.raises(lx.LessonError):
            lx.build_example(lx.ExampleSpec("sequence", "x", {"chords": ["C"], **bad}))


def test_every_lesson_that_names_a_meter_loads():
    assert any(
        lx.build_example(e).meter for x in lx.all_lessons() for s in x.sections for e in s.examples
    )
