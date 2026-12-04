"""The three loop lessons made from audio recordings, and their progression templates."""

import pytest

from music_theory.lessons import MIDI_SPLIT, all_lessons, build_example, get_lesson
from music_theory.notes import parse_note_name
from music_theory.progressions import default_library, realize
from music_theory.roman import Key

CASES = {
    "neo-soul-rhodes-loop-in-f-minor": ("neo_soul_minor_vi_iv_v_i", "F", "minor", 87),
    "jazz-minor-loop-with-elevenths-in-f-sharp-minor": ("jazz_minor_i11_iv9_i9_iii_vi_v7b9", "F#", "minor", 90),
    "jazz-cafe-major-ninth-loop-in-f": ("jazz_cafe_major_imaj9_ivmaj9_vimaj9", "F", "major", 80),
}


def test_lessons_are_advanced_present_once_and_linked_to_templates():
    ids = [x.id for x in all_lessons()]
    for lid, (tid, *_rest) in CASES.items():
        assert ids.count(lid) == 1
        lesson = get_lesson(lid)
        assert lesson.level == "advanced" and lesson.movement_template == tid
        assert lesson.practice and lesson.objectives


@pytest.mark.parametrize("lid", sorted(CASES))
def test_every_example_builds(lid):
    for s in get_lesson(lid).sections:
        for e in s.examples:
            assert build_example(e).items


@pytest.mark.parametrize("lid", sorted(CASES))
def test_the_midi_loop_keeps_the_hands_apart_and_plays_at_the_recorded_tempo(lid):
    midi = [e for s in get_lesson(lid).sections for e in s.examples if e.type == "midi"]
    assert len(midi) == 1
    built = build_example(midi[0])
    assert built.tempo == CASES[lid][3] and built.meter.loop
    left = [c for c in built.comping if c.hand == "L"]
    right = [c for c in built.comping if c.hand == "R"]
    assert left and right
    assert max(c.midi for c in left) < MIDI_SPLIT <= min(c.midi for c in right)


@pytest.mark.parametrize("lid", sorted(CASES))
def test_template_realises_in_the_recorded_key(lid):
    tid, tonic, mode, _ = CASES[lid]
    for vocabulary in ("triads", "sevenths"):
        prog = realize(default_library().get(tid), Key(parse_note_name(tonic), mode), vocabulary)
        assert prog.chords


def test_the_f_minor_loop_spells_the_chords_heard_in_the_recording():
    prog = realize(default_library().get("neo_soul_minor_vi_iv_v_i"), Key(parse_note_name("F"), "minor"), "sevenths")
    assert [str(c.chord) for c in prog.chords] == ["Dbmaj7", "Bbm9", "C7b13", "Fm9"]
