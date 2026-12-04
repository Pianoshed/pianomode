"""The five newer left-hand figures must come out as real two-hand comping, because the lesson
piano roll draws from it (and colours each note by its hand)."""

import pytest

from music_theory.meter import Chunk
from music_theory.vamp import STYLES, style_meter, vamp_comping

NEW = ["walking", "stride", "broken_left", "ballad_tenths", "flow68"]


def chunks(bar_beats: float) -> list[Chunk]:
    return [
        Chunk(0.0, 2 * bar_beats, (48, 58), (64, 69, 74), 0, (48, 64, 67, 70, 74, 81)),  # C13
        Chunk(2 * bar_beats, 2 * bar_beats, (50, 60), (65, 69, 72), 1, (50, 53, 57, 60)),  # Dm7
    ]


@pytest.mark.parametrize("name", NEW)
def test_new_figure_is_listed_and_has_a_meter(name: str) -> None:
    assert name in STYLES
    assert style_meter(name) in {(4, 4), (6, 8)}


@pytest.mark.parametrize("name", NEW)
def test_new_figure_plays_both_hands_for_every_chord(name: str) -> None:
    num, den = style_meter(name)
    bar = float(num) if den == 4 else num / 2
    out = vamp_comping(chunks(bar), [name, name], num, den, voiced=True)
    assert {e.hand for e in out} == {"L", "R"}
    assert {e.chord_index for e in out} == {0, 1}
    assert all(e.duration_beats > 0 for e in out)


@pytest.mark.parametrize("name", NEW)
def test_the_left_hand_answers_differently_every_second_bar(name: str) -> None:
    if name in {"stride", "ballad_tenths"}:
        pytest.skip("a single-bar figure by design")
    num, den = style_meter(name)
    bar = float(num) if den == 4 else num / 2
    out = vamp_comping(chunks(bar)[:1], [name], num, den, voiced=True)
    first = [e.midi for e in out if e.hand == "L" and e.start_beat < bar - 1e-6]
    second = [e.midi for e in out if e.hand == "L" and e.start_beat >= bar - 1e-6]
    assert first != second
