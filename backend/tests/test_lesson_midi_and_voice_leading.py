"""Voice-led vamps, the `lead` option, uploaded MIDI examples, and the diversified lesson data."""

import json
from pathlib import Path

import pytest

from music_theory import lessons as lx
from music_theory.chord_symbols import parse_chord
from music_theory.meter import Chunk
from music_theory.vamp import VAMPS, lead_right_hands, lead_voices, vamp_comping


def _chunks(symbols: list[str], bar: float = 4.0) -> list[Chunk]:
    out = []
    for i, s in enumerate(symbols):
        notes = tuple(n.midi for n in parse_chord(s).notes(4))
        out.append(Chunk(i * bar, bar, (min(notes) - 12,), notes, i))
    return out


def _movement(chords: list[tuple[int, ...]]) -> int:
    return sum(abs(a - b) for x, y in zip(chords, chords[1:], strict=False) for a, b in zip(x, y, strict=False))


def test_lead_voices_keeps_pitch_classes_and_moves_little():
    root_position = [tuple(n.midi for n in parse_chord(s).notes(4)) for s in ("C", "Am", "F", "G")]
    led = lead_voices(root_position)
    for before, after in zip(root_position, led, strict=True):
        assert {m % 12 for m in before} == {m % 12 for m in after}
    assert _movement(led) < _movement(root_position) / 2
    assert lead_voices(root_position) == led  # deterministic


def test_vamp_right_hand_no_longer_leaps():
    chunks = _chunks(["C", "Am", "F", "G"])
    led = [c.right for c in lead_right_hands(chunks)]
    assert max(abs(a - b) for x, y in zip(led, led[1:], strict=False) for a, b in zip(x, y, strict=False)) <= 4
    for c, v in zip(chunks, lead_right_hands(chunks), strict=True):
        assert v.right[0] >= c.left[0] + 5  # clear of the bass


@pytest.mark.parametrize("name", sorted(VAMPS))
def test_every_vamp_plays_in_its_own_meter_without_overrunning(name):
    num, den = VAMPS[name][0]
    bar = num * 4 / den
    chunks = _chunks(["Dm7", "G7", "Cmaj7"], bar)
    events = vamp_comping(chunks, [name] * 3, num, den)
    assert events
    assert all(0 <= e.start_beat < 3 * bar and e.start_beat + e.duration_beats <= 3 * bar + 1e-6 for e in events)


def test_lead_option_changes_voicing_not_names():
    plain = lx.build_example(lx.ExampleSpec("sequence", "x", {"chords": ["C", "Am", "F", "G"], "key": "C major"}))
    led = lx.build_example(lx.ExampleSpec("sequence", "x", {"chords": ["C", "Am", "F", "G"], "key": "C major", "lead": True}))
    assert [i.label for i in plain.items] == [i.label for i in led.items]
    assert [i.detail for i in plain.items] == [i.detail for i in led.items]
    assert _movement([i.midi for i in led.items]) < _movement([i.midi for i in plain.items])


def _clip() -> list[float]:
    notes: list[float] = []
    for bar, chord in enumerate([(60, 64, 67), (57, 60, 64), (53, 57, 60), (55, 59, 62)]):
        for p in chord:
            notes += [p, bar * 4, 4, 80]
        notes += [chord[0] - 12, bar * 4, 2, 90]
    return notes


def test_midi_example_builds_parts_meter_and_comping():
    b = lx.build_example(lx.ExampleSpec("midi", "clip", {"notes": _clip(), "tempo": 90}))
    assert b.type == "midi" and b.tempo == 90
    assert [i.label for i in b.items] == ["C", "Am", "F", "G"]
    assert b.meter is not None and b.meter.bars == 4.0 and b.meter.total_beats == 16.0
    assert len(b.comping) == 16
    assert {e.hand for e in b.comping} == {"L", "R"}


@pytest.mark.parametrize(
    "data",
    [
        {"notes": []},
        {"notes": [60, 0, 1]},  # not a multiple of four
        {"notes": [10, 0, 1, 80]},  # not a piano key
        {"notes": [60, 0, 1, 0]},  # velocity 0
        {"notes": [60, 0, 500, 80]},  # far too long
        {"notes": [60, 0, 1, 80], "time_signature": [4, 3]},
        {"notes": [60, 0, 1, 80], "tempo": 5},
    ],
)
def test_midi_example_refuses_bad_data(data):
    with pytest.raises(lx.LessonError):
        lx.build_example(lx.ExampleSpec("midi", "bad", data))


def test_midi_example_refuses_too_many_parts():
    notes = [v for k in range(lx.MIDI_MAX_MOMENTS + 1) for v in (60 + k % 12, k, 0.5, 80)]
    with pytest.raises(lx.LessonError, match="too many"):
        lx.build_example(lx.ExampleSpec("midi", "long", {"notes": notes}))


def test_built_in_lessons_are_varied_and_all_build():
    raw = json.loads((Path(lx.__file__).parent / "data" / "lessons.json").read_text(encoding="utf-8"))
    for lesson in lx.parse_lessons(raw):
        for section in lesson.sections:
            for ex in section.examples:
                lx.build_example(ex)
    setups = {
        (str(e.get("vamp")), str(e.get("pattern")), str(e.get("time_signature")), bool(e.get("lead")))
        for lesson in raw["lessons"]
        for s in lesson["sections"]
        for e in s.get("examples", [])
        if e["type"] == "sequence"
    }
    assert len(setups) >= 40
