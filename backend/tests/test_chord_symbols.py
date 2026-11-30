"""Chord symbols as people type them."""

import pytest

from music_theory.chord_symbols import ChordSymbolError, format_chord, parse_chord


@pytest.mark.parametrize("typed", ["Amb5", "Am(b5)", "A-b5", "Aminb5", "A minor b5", "am♭5"])
def test_minor_flat_five_is_the_diminished_triad(typed):
    chord = parse_chord(typed)
    assert format_chord(chord) == "Adim"
    assert [str(n) for n in chord.notes()] == ["A4", "C5", "Eb5"]


@pytest.mark.parametrize("typed", ["A#7", "A♯7", "a#7", "Asharp7", "A sharp 7", "A #7"])
def test_sharp_roots_in_every_spelling(typed):
    assert format_chord(parse_chord(typed)) == "A#7"


def test_flats_and_words():
    assert format_chord(parse_chord("Bflat7")) == "Bb7"
    assert format_chord(parse_chord("bb7")) == "Bb7"
    assert format_chord(parse_chord("C7sharp5")) == "C7#5"
    assert format_chord(parse_chord("bm7")) == "Bm7"


def test_nonsense_is_still_rejected():
    with pytest.raises(ChordSymbolError):
        parse_chord("Cmaj")
    with pytest.raises(ChordSymbolError):
        parse_chord("H7")
