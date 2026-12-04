"""A groove plays a lighter version of an extended chord than the one the lesson shows: one colour
tone on top of the third, not the 9th, 11th and 13th stabbed together, and no bass in the rumble."""

from music_theory.lessons import all_lessons, build_example
from music_theory.vamp import BASS_FLOOR, lift_bass, thin_extensions

C = 48  # the root


def test_a_13th_keeps_the_third_and_the_13th_only() -> None:
    # C13 right hand: the 3rd (E), the 13th (A) and the 9th (D), spread wide.
    assert thin_extensions(C, (64, 69, 74)) == (64, 69)


def test_a_dominant_9_with_one_colour_tone_is_untouched() -> None:
    assert thin_extensions(C, (64, 67, 74)) == (64, 67, 74)  # 3rd, 5th, 9th


def test_a_sus_chord_keeps_its_defining_notes() -> None:
    assert thin_extensions(C, (65, 67, 74)) == (65, 67, 74)  # Csus4(9): no third, so left alone


def test_triads_and_sevenths_are_untouched() -> None:
    assert thin_extensions(C, (64, 67, 70)) == (64, 67, 70)
    assert thin_extensions(C, (64, 67)) == (64, 67)


def test_a_flat_third_is_not_mistaken_for_a_sharp_9() -> None:
    assert thin_extensions(C, (63, 67, 70)) == (63, 67, 70)  # Cm7: 3rd, 5th, 7th


def test_an_altered_chord_keeps_one_colour_tone_and_never_all_of_them() -> None:
    # C7(b9,#9): E, Db, Eb above the root. Both alterations sound together as a clash.
    kept = thin_extensions(C, (64, 61 + 12, 63 + 12))
    assert 64 in kept and len(kept) == 2


def test_the_bass_stays_out_of_the_rumble() -> None:
    assert lift_bass((31, 41)) == (43, 53)  # an octave up, the gap between them kept
    assert lift_bass((40, 50)) == (40, 50)
    assert min(lift_bass((24, 34))) >= BASS_FLOOR


def test_no_two_hand_groove_stacks_more_than_one_colour_tone() -> None:
    """Across the real lessons: in a groove's right hand no stab carries two colour tones."""
    checked = 0
    for lesson in all_lessons():
        for section in lesson.sections:
            for ex in section.examples:
                if not ex.data.get("vamp"):
                    continue
                built = build_example(ex)
                roots = {i: min(it.left) for i, it in enumerate(built.items) if it.left}
                stabs: dict[tuple[int, float], list[int]] = {}
                for c in built.comping:
                    if c.hand == "R":
                        stabs.setdefault((c.chord_index, c.start_beat), []).append(c.midi)
                for (idx, _), notes in stabs.items():
                    root = roots.get(idx)
                    if root is None:
                        continue
                    # Distinct notes: a top note doubled an octave higher is not a second colour tone.
                    colour = {(m - root) % 12 for m in notes if (m - root) % 12 in (1, 2, 5, 6, 9)}
                    has_third = any((m - root) % 12 in (3, 4) for m in notes)
                    if has_third:  # a sus chord's 4th or 2nd is the chord, not a colour tone
                        assert len(colour) <= 1, (lesson.id, idx, sorted(notes))
                    checked += 1
    assert checked > 100
