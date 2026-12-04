"""Theory lessons (spec 8.7).

Lessons are authored data (`data/lessons.json`): objectives, explanation text, examples and
practice goals. **No notes are written in lesson text or data.** An example names a chord, scale,
interval or chord sequence and the theory engine builds the notes, MIDI numbers, Roman numerals
and playback events when the lesson is requested, so a lesson can never disagree with the engine
that marks the exercises.

The loader is strict: it refuses duplicate ids, unknown prerequisites, prerequisite cycles,
unknown exercise kinds, malformed examples (they are built at load time) and empty objectives.

An example can sound its chords together (the default) or as an arpeggio: `"pattern": "up_down"`
(see `PATTERNS`). The notes shown are the same either way; only the playback changes.

One exception to "no notes in the data": a `midi` example holds the notes of a short MIDI file the
author uploaded (`notes`, a flat list of pitch, start beat, length in beats and velocity). The
engine still validates and builds it (items, play steps, meter, clicks); it is never trusted raw.

Limits: lessons are authored in English only; examples are built at one octave of the author's
choosing; prerequisites are advice for the learner and are never enforced by this module.
"""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any, Final, Literal

from music_theory.chord_symbols import format_chord, parse_chord
from music_theory.errors import TheoryError
from music_theory.exercises import DIFFICULTIES, KINDS
from music_theory.intervals import interval_between_notes
from music_theory.keys import Key
from music_theory.meter import (
    Chunk,
    bar_length,
    bar_position,
    click_pattern,
    comp_across_bars,
    default_tempo,
    feel_of,
    pulse_length,
    valid_time_signature,
)
from music_theory.hands import HandVoicing, is_rich, split_hands, voice_progression
from music_theory.identify import identify_chord
from music_theory.notes import note_from_midi, parse_note
from music_theory.roman import analyze_chord
from music_theory.scales import make_scale
from music_theory.validation import parse_key
from music_theory.vamp import STYLES as VAMP_STYLES
from music_theory.vamp import (
    BASS_FLOOR,
    lead_right_hands,
    lead_voices,
    lift_bass,
    style_meter,
    thin_extensions,
    vamp_comping,
)
from music_theory.voicing_recipes import build_voicings

LESSON_SCHEMA_VERSION: Final = 1
DATA_FILE: Final = Path(__file__).parent / "data" / "lessons.json"
EXAMPLE_TYPES: Final = ("chord", "scale", "interval", "sequence", "voicing", "midi")
LEVELS: Final = ("beginner", "intermediate", "advanced", "expert")
DEFAULT_GOAL: Final = 3
MAX_GOAL: Final = 20
Level = Literal["beginner", "intermediate", "advanced", "expert"]


class LessonError(TheoryError):
    code = "invalid_lesson"


def _bad(message: str, code: str = "invalid_lesson") -> LessonError:
    err = LessonError(message)
    err.code = code
    return err


# ------------------------------------------------------------------ authored shapes


@dataclass(frozen=True)
class ExampleSpec:
    type: Literal["chord", "scale", "interval", "sequence", "voicing", "midi"]
    caption: str
    data: dict[str, Any]


@dataclass(frozen=True)
class Section:
    heading: str
    body: tuple[str, ...]
    examples: tuple[ExampleSpec, ...] = ()


@dataclass(frozen=True)
class PracticeGoal:
    kind: str
    difficulty: str
    goal: int = DEFAULT_GOAL


@dataclass(frozen=True)
class Lesson:
    id: str
    title: str
    level: Level
    summary: str
    objectives: tuple[str, ...]
    prerequisites: tuple[str, ...]
    sections: tuple[Section, ...]
    practice: tuple[PracticeGoal, ...]
    revision: int = 1
    movement_template: str | None = None  # a progression template id to link to
    tags: tuple[str, ...] = field(default_factory=tuple)


# ------------------------------------------------------------------ built examples


@dataclass(frozen=True)
class ExampleItem:
    label: str
    notes: tuple[str, ...]  # spelled names, lowest first
    midi: tuple[int, ...]
    detail: str | None = None  # e.g. a Roman numeral or an interval name
    left: tuple[int, ...] = ()  # the notes the left hand plays (a subset of `midi`)
    right: tuple[int, ...] = ()  # ... and the right hand
    left_notes: tuple[str, ...] = ()  # the same, spelled
    right_notes: tuple[str, ...] = ()
    two_hand: bool = False  # the engine voiced this for two hands (bass low, colour on top)
    stack: tuple[int, ...] = ()  # the chord in root position, for the comping figures


@dataclass(frozen=True)
class PlayStep:
    notes: tuple[int, ...]
    start: float
    duration: float
    item: int  # index of the ExampleItem that is sounding
    bar: int | None = None  # with a time signature: the bar it starts in, from 1
    count: float | None = None  # ... and the pulse of that bar it starts on
    left: tuple[int, ...] = ()  # which of `notes` the left hand plays
    right: tuple[int, ...] = ()  # ... and which the right


@dataclass(frozen=True)
class ClickMark:
    at: float  # beats (quarter notes) from the bar line
    accent: bool


@dataclass(frozen=True)
class CompEvent:
    midi: int
    hand: str
    start_beat: float
    duration_beats: float
    chord_index: int
    velocity: int = 78


@dataclass(frozen=True)
class MeterInfo:
    """What an example needs to count and click in its time signature. Set only when the lesson
    gives one; examples about notes and chords alone carry none."""

    time_signature: tuple[int, int]
    bar_beats: float  # one bar, in quarter-note beats
    total_beats: float
    bars: float
    click: tuple[ClickMark, ...]  # the clicks of ONE bar, repeated for every bar
    counting: tuple[str, ...]  # what to say on each pulse of a bar
    felt_beat: float  # quarter notes in one felt beat (1.5 for 6/8)
    felt_name: str
    compound: bool
    groups: tuple[int, ...]
    loop: bool = False  # a vamp: the player starts with repeat on


@dataclass(frozen=True)
class BuiltExample:
    type: str
    caption: str
    items: tuple[ExampleItem, ...]
    play: tuple[PlayStep, ...]
    tempo: int = 80
    meter: MeterInfo | None = None
    comping: tuple[CompEvent, ...] = ()  # the rhythmic pattern for the meter; `play` stays block


def _need(data: dict[str, Any], key: str, kind: type, where: str) -> Any:
    if key not in data or not isinstance(data[key], kind) or isinstance(data[key], bool):
        raise _bad(f"{where}: needs {key!r} ({kind.__name__}).", "invalid_example")
    return data[key]


def _octave(data: dict[str, Any], where: str) -> int:
    octave = data.get("octave", 4)
    if isinstance(octave, bool) or not isinstance(octave, int) or not 1 <= octave <= 6:
        raise _bad(f"{where}: octave must be a whole number from 1 to 6.", "invalid_example")
    return int(octave)


def _chord_item(symbol: str, octave: int, key: Key | None, where: str) -> ExampleItem:
    try:
        chord = parse_chord(symbol)
        notes = chord.notes(octave)
        detail = analyze_chord(chord, key).figure if key is not None else None
    except TheoryError as exc:
        raise _bad(f"{where}: {exc}", "invalid_example") from exc
    return ExampleItem(
        label=format_chord(chord),
        notes=tuple(str(n.name) for n in notes),
        midi=tuple(n.midi for n in notes),
        detail=detail,
    )


def _voice_led(items: tuple[ExampleItem, ...]) -> tuple[ExampleItem, ...]:
    """The same chords as nearby inversions (`"lead": true`): each moves as little as it can from
    the one before, like a player's hand would. Names and numerals are unchanged; the notes are
    the same pitch classes, listed lowest first in their new octaves."""
    voiced = lead_voices([it.midi for it in items], high=84, centre=62)
    out: list[ExampleItem] = []
    for it, v in zip(items, voiced, strict=True):
        spelling = {m % 12: n for m, n in zip(it.midi, it.notes, strict=True)}
        out.append(
            ExampleItem(it.label, tuple(spelling[m % 12] for m in v), tuple(v), it.detail)
        )
    return tuple(out)


# ------------------------------------------------------------------ hands


def _spelled(item: ExampleItem, midis: tuple[int, ...]) -> tuple[str, ...]:
    """Names for notes that are the same pitch classes as the item's own spelling."""
    spelling = {m % 12: n for m, n in zip(item.midi, item.notes, strict=True)}
    return tuple(spelling.get(m % 12) or str(note_from_midi(m).name) for m in midis)


def _handed(item: ExampleItem, voicing: HandVoicing | None, *, two_hand: bool) -> ExampleItem:
    """The item with its notes shared between the hands. With a voicing, the notes ARE that
    voicing (bass low, colour on top); without, the notes stay where they are and are only
    assigned to a hand."""
    if voicing is None:
        hv = split_hands(item.midi)
        midi, notes = item.midi, item.notes
    else:
        hv = voicing
        midi = hv.all
        notes = _spelled(item, midi)
    named = dict(zip(midi, notes, strict=True))
    return ExampleItem(
        label=item.label, notes=notes, midi=midi, detail=item.detail,
        left=hv.left, right=hv.right,
        left_notes=tuple(named[m] for m in hv.left), right_notes=tuple(named[m] for m in hv.right),
        two_hand=two_hand, stack=item.stack or item.midi,
    )  # fmt: skip


def _two_hand(items: tuple[ExampleItem, ...]) -> tuple[ExampleItem, ...]:
    """Re-voice chords for two hands, each led smoothly from the one before."""
    stacks = [it.stack or it.midi for it in items]
    voiced = voice_progression(stacks)
    return tuple(_handed(it, v, two_hand=True) for it, v in zip(items, voiced, strict=True))


def _ensure_hands(items: tuple[ExampleItem, ...]) -> tuple[ExampleItem, ...]:
    return tuple(it if (it.left or it.right) else _handed(it, None, two_hand=False) for it in items)


def _tag_steps(
    steps: tuple[PlayStep, ...], items: tuple[ExampleItem, ...]
) -> tuple[PlayStep, ...]:
    """Say, for every sounding note, which hand plays it."""
    out: list[PlayStep] = []
    for st in steps:
        it = items[st.item]
        lset = set(it.left)
        left = tuple(n for n in st.notes if n in lset)
        right = tuple(n for n in st.notes if n not in lset)
        out.append(
            PlayStep(st.notes, st.start, st.duration, st.item, st.bar, st.count, left, right)
        )
    return tuple(out)


def _per_chord(value: Any, n: int, kind: type, name: str, where: str) -> list[Any] | None:
    """A single value applies to every chord; a list gives one value per chord."""
    if value is None:
        return None
    items = [value] * n if not isinstance(value, list) else value
    if len(items) != n or not all(isinstance(v, kind) and not isinstance(v, bool) for v in items):
        raise _bad(f"{where}: {name} must be one value, or one for each chord.", "invalid_example")
    return items


MIN_TEMPO: Final = 30
MAX_TEMPO: Final = 220
MAX_BARS_PER_CHORD: Final = 8.0


PATTERNS: Final = ("block", "up", "down", "up_down", "down_up", "alberti", "one_five_three")
PATTERN_NAME: Final = {
    "block": "all notes together",
    "up": "up, one note at a time",
    "down": "down, one note at a time",
    "up_down": "up and back down",
    "down_up": "down and back up",
    "alberti": "low, high, middle, high (Alberti)",
    "one_five_three": "root, fifth, third",
}


def _pattern_of(d: dict[str, Any], where: str) -> str:
    """How an example sounds its chords: together (`block`, the default) or one note at a time.

    `up`/`down` play the chord tones in turn; `up_down` goes up and back without repeating the top
    (root, third, fifth, third); `alberti` is low-high-middle-high; `one_five_three` is the ballad
    pattern root-fifth-third (then the rest of the chord, if it has more than three notes)."""
    pattern = d.get("pattern", "block")
    if not isinstance(pattern, str) or pattern not in PATTERNS:
        raise _bad(f"{where}: pattern must be one of {', '.join(PATTERNS)}.", "invalid_example")
    return pattern


def _cycles_of(d: dict[str, Any], where: str) -> int:
    """How many times the pattern repeats within each chord (`cycles`, 1 to 4, default 1): an
    Alberti bass in eighth notes is `alberti` twice in a 4/4 bar; the 6/8 ballad is
    `one_five_three` twice in a bar."""
    cycles = d.get("cycles", 1)
    if isinstance(cycles, bool) or not isinstance(cycles, int) or not 1 <= cycles <= 4:
        raise _bad(f"{where}: cycles must be a whole number from 1 to 4.", "invalid_example")
    return cycles


def _pattern_order(pattern: str, n: int) -> list[int]:
    """Which chord tone (0 = lowest) sounds on each step of the pattern."""
    up = list(range(n))
    if pattern == "up":
        return up
    if pattern == "down":
        return up[::-1]
    if pattern == "up_down":
        return up + up[-2:0:-1]
    if pattern == "down_up":
        return up[::-1] + up[1:-1]
    if pattern == "alberti":
        return [0, n - 1, 1, n - 1] if n >= 3 else up
    if pattern == "one_five_three":
        return ([0, 2, 1] + up[3:]) if n >= 3 else up
    return []


def _spread(
    steps: tuple[PlayStep, ...],
    items: tuple[ExampleItem, ...],
    pattern: str,
    meter: tuple[int, int] | None = None,
    cycles: int = 1,
) -> tuple[PlayStep, ...]:
    """Turn each chord's single block strike into the notes of an arpeggio over the same time.

    Every note keeps sounding until the chord ends, so the chord still rings whole, which is what
    a broken chord or arpeggio is. The chord's time (`start`, `duration`) is unchanged; only the
    way it is filled differs, so the clicks and bars of a time signature still line up."""
    if pattern == "block":
        return steps
    out: list[PlayStep] = []
    for step in steps:
        tones = sorted(set(items[step.item].midi))
        order = _pattern_order(pattern, len(tones)) * cycles
        each = step.duration / len(order)
        for k, idx in enumerate(order):
            start = round(step.start + k * each, 4)
            bar_no, count = bar_position(start, *meter) if meter else (None, None)
            out.append(
                PlayStep(
                    (tones[idx],), start, round(step.duration - k * each, 4), step.item, bar_no,
                    count,
                )
            )  # fmt: skip
    return tuple(out)


def _vamps_of(d: dict[str, Any], n: int, num: int, den: int, where: str) -> list[str]:
    """`vamp`: the figure a looping example is played with (see `vamp.py`). One name for every
    chord, or a list with one name per chord, which is how a vamp is built up layer by layer."""
    raw = d.get("vamp")
    if raw is None:
        return []
    names = [raw] * n if isinstance(raw, str) else raw
    if not isinstance(names, list) or len(names) != n or not all(isinstance(x, str) for x in names):
        raise _bad(f"{where}: vamp must be one name, or one name for each of the {n} chords.", "invalid_example")
    for name in names:
        if name not in VAMP_STYLES:
            raise _bad(f"{where}: vamp must be one of {', '.join(VAMP_STYLES)}.", "invalid_example")
        if style_meter(name) != (num, den):
            want = style_meter(name)
            raise _bad(f"{where}: the {name!r} vamp is written in {want[0]}/{want[1]}.", "invalid_example")
    if d.get("comp", "meter") != "meter" or d.get("pattern", "block") != "block":
        raise _bad(f"{where}: a vamp replaces comp and pattern; give only one.", "invalid_example")
    return names


def _timing(
    d: dict[str, Any], items: tuple[ExampleItem, ...], where: str, legacy_length: float
) -> tuple[tuple[PlayStep, ...], int, MeterInfo | None, tuple[CompEvent, ...]]:
    """Play steps, tempo, meter and comping for a list of chords.

    Without `time_signature` the example keeps its old shape: each chord is struck and held for
    `legacy_length` beats, at tempo 72, with no click. With it (`"time_signature": [6, 8]`) the
    example is *in that meter*: a chord lasts `bars` bars (default one; a number, or one per chord;
    0.5 is half a bar), the bar lines, accents and click follow the meter, and the chords are
    comped the way the meter is played. Optional: `tempo` (quarter notes a minute), `comp`
    ("meter", the default, or "block") and `loop` (a vamp: the player starts with repeat on)."""
    ts_raw = d.get("time_signature")
    tempo_raw = d.get("tempo")
    pattern, cycles = _pattern_of(d, where), _cycles_of(d, where)
    if tempo_raw is not None and (
        isinstance(tempo_raw, bool)
        or not isinstance(tempo_raw, int)
        or not MIN_TEMPO <= tempo_raw <= MAX_TEMPO
    ):
        raise _bad(f"{where}: tempo must be {MIN_TEMPO} to {MAX_TEMPO}.", "invalid_example")
    if ts_raw is None:
        for key in ("bars", "comp", "loop"):
            if key in d:
                raise _bad(f"{where}: {key!r} needs a time_signature.", "invalid_example")
        steps = tuple(
            PlayStep(it.midi, i * legacy_length, legacy_length, i) for i, it in enumerate(items)
        )
        return _spread(steps, items, pattern, None, cycles), int(tempo_raw or 72), None, ()
    if (
        not isinstance(ts_raw, list)
        or len(ts_raw) != 2
        or not all(isinstance(x, int) and not isinstance(x, bool) for x in ts_raw)
        or not valid_time_signature(ts_raw[0], ts_raw[1])
    ):
        raise _bad(f"{where}: time_signature must look like [3, 4] or [6, 8].", "invalid_example")
    num, den = ts_raw
    n = len(items)
    bars = _per_chord(d.get("bars", 1), n, (int, float), "bars", where) or [1] * n
    comp = d.get("comp", "meter")
    loop = d.get("loop", False)
    vamp = _vamps_of(d, n, num, den, where)
    if comp not in ("meter", "block"):
        raise _bad(f"{where}: comp must be 'meter' or 'block'.", "invalid_example")
    if not isinstance(loop, bool):
        raise _bad(f"{where}: loop must be true or false.", "invalid_example")
    bar, unit = bar_length(num, den), pulse_length(den)
    steps_list: list[PlayStep] = []
    chunks: list[Chunk] = []
    beat = 0.0
    for i, (it, b) in enumerate(zip(items, bars, strict=True)):
        length = float(b) * bar
        if not 0 < b <= MAX_BARS_PER_CHORD or abs(length / unit - round(length / unit)) > 1e-6:
            raise _bad(
                f"{where}: each chord lasts whole pulses of the bar, up to {MAX_BARS_PER_CHORD:g} "
                "bars.",
                "invalid_example",
            )
        bar_no, count = bar_position(beat, num, den)
        steps_list.append(PlayStep(it.midi, round(beat, 4), round(length, 4), i, bar_no, count))
        # The groove plays a lighter version of the chord than the one shown: the bass kept out of
        # the rumble, and no more than one colour tone on top of the third.
        if it.two_hand:
            left = lift_bass(it.left)
            chunks.append(Chunk(beat, length, left, thin_extensions(it.left[0], it.right), i, it.stack))
        else:
            low = min(it.midi) - 12
            left = (low if low >= BASS_FLOOR else min(it.midi),)
            chunks.append(Chunk(beat, length, left, thin_extensions(left[0], it.midi), i))
        beat += length
    feel = feel_of(num, den)
    meter = MeterInfo(
        time_signature=(num, den),
        bar_beats=round(bar, 4),
        total_beats=round(beat, 4),
        bars=round(beat / bar, 4),
        click=tuple(ClickMark(a, acc) for a, acc in click_pattern(num, den)),
        counting=feel.counting,
        felt_beat=feel.felt_beat,
        felt_name=feel.felt_name,
        compound=feel.compound,
        groups=feel.groups,
        loop=loop,
    )
    voiced = all(it.two_hand for it in items)
    if vamp:
        made = vamp_comping(chunks, vamp, num, den, voiced=voiced)  # else voice-leads the right hand
    elif comp == "meter" and pattern == "block":
        made = comp_across_bars(chunks if voiced else lead_right_hands(chunks), num, den)
    else:
        made = []
    comping = tuple(
        CompEvent(e.midi, e.hand, e.start_beat, e.duration_beats, e.chord_index, e.velocity)
        for e in made
    )
    steps = _spread(tuple(steps_list), items, pattern, (num, den), cycles)
    return steps, int(tempo_raw or default_tempo(num, den)), meter, comping


def _build_voicing_example(spec: ExampleSpec, where: str) -> BuiltExample:
    """Named voicings (drop 2, quartal, Bill Evans rootless, ...) of a list of chords, built by
    `voicing_recipes`. The data names chords and a recipe; it never contains notes."""
    d = spec.data
    symbols = _need(d, "chords", list, where)
    if not symbols or len(symbols) > 12 or not all(isinstance(s, str) for s in symbols):
        raise _bad(f"{where}: chords must be 1 to 12 chord symbols.", "invalid_example")
    n = len(symbols)
    recipes = _per_chord(d.get("recipe", "close"), n, str, "recipe", where)
    inversions = _per_chord(d.get("inversion"), n, int, "inversion", where)
    starts = _per_chord(d.get("start"), n, str, "start", where)
    counts = _per_chord(d.get("count"), n, int, "count", where)
    motion, left_root = d.get("motion", "nearest"), d.get("left_root", False)
    if not isinstance(motion, str):
        raise _bad(f"{where}: motion must be text.", "invalid_example")
    if not isinstance(left_root, bool):
        raise _bad(f"{where}: left_root must be true or false.", "invalid_example")
    try:
        voiced = build_voicings(
            symbols, recipes or [], inversions=inversions, motion=motion,
            octave=_octave(d, where), left_root=left_root, starts=starts, counts=counts,
        )  # fmt: skip
    except TheoryError as exc:
        raise _bad(f"{where}: {exc}", "invalid_example") from exc
    items = tuple(
        ExampleItem(
            label=v.label,
            notes=tuple(str(x.name) for x in v.sounding),
            midi=tuple(x.midi for x in v.sounding),
            detail=v.detail,
        )
        for v in voiced
    )
    items = _ensure_hands(items)
    steps, tempo, meter, comping = _timing(d, items, where, 3.0 if n == 1 else 2.0)
    return BuiltExample(
        "sequence", spec.caption, items, _tag_steps(steps, items), tempo, meter, comping
    )


MIDI_MAX_NOTES: Final = 400
MIDI_MAX_MOMENTS: Final = 96  # distinct moments (notes that start together) shown as parts
MIDI_MAX_BEATS: Final = 128.0
MIDI_SPLIT: Final = 60  # notes below middle C are the left hand
_GROUP_EPS: Final = 0.04  # beats: notes this close together start "together"


def _midi_notes(d: dict[str, Any], where: str) -> list[tuple[int, float, float, int]]:
    raw = d.get("notes")
    if (
        not isinstance(raw, list)
        or not raw
        or len(raw) % 4
        or len(raw) > 4 * MIDI_MAX_NOTES
        or not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in raw)
    ):
        raise _bad(
            f"{where}: notes must be a list of pitch, start, length, velocity for each of 1 to "
            f"{MIDI_MAX_NOTES} notes.",
            "invalid_example",
        )
    notes: list[tuple[int, float, float, int]] = []
    for i in range(0, len(raw), 4):
        pitch, start, length, vel = raw[i : i + 4]
        if int(pitch) != pitch or not 21 <= pitch <= 108:
            raise _bad(f"{where}: note {i // 4 + 1} is not a piano key (21 to 108).", "invalid_example")
        if not 0 <= start <= MIDI_MAX_BEATS or not 0 < length <= MIDI_MAX_BEATS:
            raise _bad(f"{where}: note {i // 4 + 1} has a bad start or length.", "invalid_example")
        if int(vel) != vel or not 1 <= vel <= 127:
            raise _bad(f"{where}: note {i // 4 + 1} has a velocity outside 1 to 127.", "invalid_example")
        notes.append((int(pitch), round(float(start), 3), round(float(length), 3), int(vel)))
    if max(n[1] + n[2] for n in notes) > MIDI_MAX_BEATS + 1e-6:
        raise _bad(f"{where}: the music is longer than {MIDI_MAX_BEATS:g} beats.", "invalid_example")
    return sorted(notes, key=lambda n: (n[1], n[0]))


def _moment_label(midis: tuple[int, ...]) -> tuple[str, tuple[str, ...], str | None]:
    """A chord name when the notes make one, otherwise the note names."""
    names = tuple(str(note_from_midi(m).name) for m in midis)
    if len(midis) >= 3:
        try:
            found = identify_chord(list(midis), max_candidates=1)
            if found.candidates:
                top = found.candidates[0]
                return str(top.symbol), names, None
        except TheoryError:
            pass
    return " ".join(names), names, None


def _build_midi_example(spec: ExampleSpec, where: str) -> BuiltExample:
    """An uploaded MIDI clip as an example: the keyboard follows it, and it plays with the same
    metronome, count-in, repeat and tempo controls as any other metered example."""
    d = spec.data
    notes = _midi_notes(d, where)
    ts = d.get("time_signature", [4, 4])
    if (
        not isinstance(ts, list)
        or len(ts) != 2
        or not all(isinstance(x, int) and not isinstance(x, bool) for x in ts)
        or not valid_time_signature(ts[0], ts[1])
    ):
        raise _bad(f"{where}: time_signature must look like [4, 4] or [6, 8].", "invalid_example")
    num, den = ts
    tempo = d.get("tempo", default_tempo(num, den))
    if isinstance(tempo, bool) or not isinstance(tempo, int) or not MIN_TEMPO <= tempo <= MAX_TEMPO:
        raise _bad(f"{where}: tempo must be {MIN_TEMPO} to {MAX_TEMPO}.", "invalid_example")
    loop = d.get("loop", False)
    if not isinstance(loop, bool):
        raise _bad(f"{where}: loop must be true or false.", "invalid_example")

    # Group notes that start together into moments: each is one part of the example.
    moments: list[list[tuple[int, float, float, int]]] = []
    for n in notes:
        if moments and n[1] - moments[-1][0][1] <= _GROUP_EPS:
            moments[-1].append(n)
        else:
            moments.append([n])
    if len(moments) > MIDI_MAX_MOMENTS:
        raise _bad(
            f"{where}: {len(moments)} separate moments is too many to show as parts "
            f"({MIDI_MAX_MOMENTS} at most). Upload a shorter clip.",
            "invalid_example",
        )
    bar, unit = bar_length(num, den), pulse_length(den)
    end = max(n[1] + n[2] for n in notes)
    total = max(bar, -(-round(end / bar, 6) // 1) * bar)  # whole bars, at least one
    items: list[ExampleItem] = []
    steps: list[PlayStep] = []
    comping: list[CompEvent] = []
    for i, group in enumerate(moments):
        start = group[0][1]
        midis = tuple(sorted({n[0] for n in group}))
        label, names, detail = _moment_label(midis)
        items.append(ExampleItem(label=label, notes=names, midi=midis, detail=detail))
        bar_no, count = bar_position(start, num, den)
        steps.append(
            PlayStep(midis, round(start, 4), round(max(n[2] for n in group), 4), i, bar_no, count)
        )
        for pitch, st, length, vel in group:
            comping.append(
                CompEvent(pitch, "L" if pitch < MIDI_SPLIT else "R", st, length, i, vel)
            )
    feel = feel_of(num, den)
    meter = MeterInfo(
        time_signature=(num, den),
        bar_beats=round(bar, 4),
        total_beats=round(total, 4),
        bars=round(total / bar, 4),
        click=tuple(ClickMark(a, acc) for a, acc in click_pattern(num, den)),
        counting=feel.counting,
        felt_beat=feel.felt_beat,
        felt_name=feel.felt_name,
        compound=feel.compound,
        groups=feel.groups,
        loop=loop,
    )
    _ = unit
    items_t = _ensure_hands(tuple(items))
    return BuiltExample(
        "midi", spec.caption, items_t, _tag_steps(tuple(steps), items_t), tempo, meter,
        tuple(comping),
    )  # fmt: skip


def build_example(spec: ExampleSpec) -> BuiltExample:
    """Build one example with the engine. Raises LessonError if the spec cannot be built."""
    where = f"example {spec.caption!r}"
    d = spec.data
    if spec.type == "chord":
        item = _chord_item(_need(d, "symbol", str, where), _octave(d, where), None, where)
        pattern, cycles = _pattern_of(d, where), _cycles_of(d, where)
        tempo = d.get("tempo", 80)
        if isinstance(tempo, bool) or not isinstance(tempo, int) or not MIN_TEMPO <= tempo <= MAX_TEMPO:
            raise _bad(f"{where}: tempo must be {MIN_TEMPO} to {MAX_TEMPO}.", "invalid_example")
        # A single chord is taught as its spelling (root, third, fifth, ...), so its notes stay in
        # that order; only the hands are assigned.
        items1 = _ensure_hands((item,))
        steps = _spread((PlayStep(items1[0].midi, 0.0, 3.0, 0),), items1, pattern, None, cycles)
        return BuiltExample("chord", spec.caption, items1, _tag_steps(steps, items1), tempo=tempo)
    if spec.type == "sequence":
        key = None
        if "key" in d:
            try:
                tonic, _, mode = str(_need(d, "key", str, where)).partition(" ")
                key = parse_key(tonic, mode or "major")
            except TheoryError as exc:
                raise _bad(f"{where}: {exc}", "invalid_example") from exc
        symbols = _need(d, "chords", list, where)
        if not symbols or len(symbols) > 12 or not all(isinstance(s, str) for s in symbols):
            raise _bad(f"{where}: chords must be 1 to 12 chord symbols.", "invalid_example")
        octave = _octave(d, where)
        octaves = d.get("octaves")
        if octaves is None:
            octaves = [octave] * len(symbols)
        elif (
            not isinstance(octaves, list)
            or len(octaves) != len(symbols)
            or not all(
                isinstance(o, int) and not isinstance(o, bool) and 1 <= o <= 6 for o in octaves
            )
        ):
            raise _bad(
                f"{where}: octaves must be one whole number (1 to 6) for each chord.",
                "invalid_example",
            )
        # `octave` places the root-position chord; an inversion sits above it, so an author who
        # wants close voicings gives a lower octave to the inverted chords.
        items = tuple(_chord_item(s, o, key, where) for s, o in zip(symbols, octaves, strict=True))
        lead = d.get("lead", False)
        if not isinstance(lead, bool):
            raise _bad(f"{where}: lead must be true or false.", "invalid_example")
        # Voice-led, vamped or metered chords get the two-hand voicing (bass low, colour spaced on
        # top); plain block chords keep the order the author wrote them in.
        played = lead or bool(d.get("vamp")) or d.get("time_signature") is not None
        if "octaves" not in d and (lead or (played and any(is_rich(it.midi) for it in items))):
            items = _two_hand(items)
        items = _ensure_hands(items)
        steps, tempo, meter, comping = _timing(d, items, where, 2.0)
        return BuiltExample(
            "sequence", spec.caption, items, _tag_steps(steps, items), tempo, meter, comping
        )
    if spec.type == "voicing":
        return _build_voicing_example(spec, where)
    if spec.type == "midi":
        return _build_midi_example(spec, where)
    if spec.type == "scale":
        octave = _octave(d, where)
        try:
            scale = make_scale(_need(d, "root", str, where), _need(d, "scale", str, where))
            notes = scale.keyboard_notes(octave, include_octave=True)
        except TheoryError as exc:
            raise _bad(f"{where}: {exc}", "invalid_example") from exc
        items = tuple(
            ExampleItem(
                str(n.name),
                (str(n.name),),
                (n.midi,),
                f"degree {i + 1}" if i < len(notes) - 1 else None,
            )
            for i, n in enumerate(notes)
        )
        steps = tuple(PlayStep(it.midi, i * 0.5, 0.5, i) for i, it in enumerate(items))
        items = _ensure_hands(items)
        return BuiltExample("scale", spec.caption, items, _tag_steps(steps, items), tempo=120)
    if spec.type == "interval":
        try:
            low = parse_note(_need(d, "lower", str, where))
            high = parse_note(_need(d, "upper", str, where))
            iv = interval_between_notes(low, high)
        except TheoryError as exc:
            raise _bad(f"{where}: {exc}", "invalid_example") from exc
        item = ExampleItem(
            label=f"{iv.short} ({iv.semitones} semitones)",
            notes=(str(low.name), str(high.name)),
            midi=(low.midi, high.midi),
            detail=iv.short,
        )
        steps = (
            PlayStep((low.midi,), 0.0, 1.0, 0),
            PlayStep((high.midi,), 1.0, 1.0, 0),
            PlayStep((low.midi, high.midi), 2.5, 2.0, 0),
        )
        items1 = _ensure_hands((item,))
        return BuiltExample("interval", spec.caption, items1, _tag_steps(steps, items1), tempo=80)
    raise _bad(f"{where}: unknown example type {spec.type!r}.", "invalid_example")


# ------------------------------------------------------------------ loading


def _text(d: dict[str, Any], key: str, where: str, *, limit: int = 2000) -> str:
    val = d.get(key)
    if not isinstance(val, str) or not val.strip() or len(val) > limit:
        raise _bad(f"{where}: {key!r} must be 1-{limit} characters of text.", "invalid_lesson")
    return val


def _strings(
    d: dict[str, Any], key: str, where: str, *, minimum: int = 0, maximum: int = 12
) -> tuple[str, ...]:
    val = d.get(key, [])
    if not isinstance(val, list) or not all(isinstance(s, str) and s.strip() for s in val):
        raise _bad(f"{where}: {key!r} must be a list of text.", "invalid_lesson")
    if not minimum <= len(val) <= maximum:
        raise _bad(f"{where}: {key!r} needs {minimum} to {maximum} items.", "invalid_lesson")
    return tuple(val)


def _parse_lesson(raw: dict[str, Any]) -> Lesson:
    if not isinstance(raw, dict):
        raise _bad("A lesson must be an object.")
    lid = raw.get("id")
    if (
        not isinstance(lid, str)
        or not lid
        or not all(c.islower() or c.isdigit() or c == "-" for c in lid)
    ):
        raise _bad(f"Lesson id {lid!r} must be lower-case letters, digits and hyphens.")
    where = f"lesson {lid}"
    level = raw.get("level")
    if level not in LEVELS:
        raise _bad(f"{where}: level must be one of {', '.join(LEVELS)}.")
    sections = []
    for i, s in enumerate(raw.get("sections", [])):
        sw = f"{where} section {i + 1}"
        examples = []
        for e in s.get("examples", []):
            etype = e.get("type")
            if etype not in EXAMPLE_TYPES:
                raise _bad(f"{sw}: unknown example type {etype!r}.", "invalid_example")
            data = {k: v for k, v in e.items() if k not in ("type", "caption")}
            examples.append(ExampleSpec(etype, _text(e, "caption", sw, limit=200), data))
        sections.append(
            Section(
                _text(s, "heading", sw, limit=120),
                _strings(s, "body", sw, minimum=1, maximum=8),
                tuple(examples),
            )
        )
    if not sections:
        raise _bad(f"{where}: needs at least one section.")
    practice = []
    for p in raw.get("practice", []):
        kind, diff, goal = p.get("kind"), p.get("difficulty"), p.get("goal", DEFAULT_GOAL)
        if kind not in KINDS:
            raise _bad(f"{where}: unknown exercise kind {kind!r}.", "unknown_exercise_kind")
        if diff not in DIFFICULTIES:
            raise _bad(f"{where}: unknown difficulty {diff!r}.")
        if isinstance(goal, bool) or not isinstance(goal, int) or not 1 <= goal <= MAX_GOAL:
            raise _bad(f"{where}: goal must be a whole number from 1 to {MAX_GOAL}.")
        practice.append(PracticeGoal(kind, diff, goal))
    if not practice:
        raise _bad(f"{where}: needs at least one practice goal.")
    template = raw.get("movement_template")
    return Lesson(
        id=lid,
        title=_text(raw, "title", where, limit=120),
        level=level,
        summary=_text(raw, "summary", where, limit=300),
        objectives=_strings(raw, "objectives", where, minimum=1, maximum=6),
        prerequisites=_strings(raw, "prerequisites", where, maximum=6),
        sections=tuple(sections),
        practice=tuple(practice),
        revision=int(raw.get("revision", 1)),
        movement_template=template if isinstance(template, str) else None,
        tags=_strings(raw, "tags", where, maximum=8),
    )


def _check_graph(lessons: list[Lesson]) -> None:
    ids = [x.id for x in lessons]
    if len(set(ids)) != len(ids):
        dup = next(i for i in ids if ids.count(i) > 1)
        raise _bad(f"Duplicate lesson id {dup!r}.", "duplicate_lesson")
    known = set(ids)
    by_id = {x.id: x for x in lessons}
    for x in lessons:
        for p in x.prerequisites:
            if p not in known:
                raise _bad(
                    f"Lesson {x.id!r} lists unknown prerequisite {p!r}.", "unknown_prerequisite"
                )
            if p == x.id:
                raise _bad(f"Lesson {x.id!r} lists itself as a prerequisite.", "prerequisite_cycle")
    state: dict[str, int] = {}

    def visit(lid: str, path: tuple[str, ...]) -> None:
        if state.get(lid) == 2:
            return
        if state.get(lid) == 1:
            raise _bad("Prerequisite cycle: " + " -> ".join((*path, lid)), "prerequisite_cycle")
        state[lid] = 1
        for p in by_id[lid].prerequisites:
            visit(p, (*path, lid))
        state[lid] = 2

    for lid in ids:
        visit(lid, ())


def parse_lessons(data: dict[str, Any], *, check_templates: bool = True) -> tuple[Lesson, ...]:
    """Validate and build lesson objects from loaded JSON. Builds every example once, so a lesson
    with a broken example cannot be loaded."""
    if data.get("schema_version") != LESSON_SCHEMA_VERSION:
        raise _bad(
            f"Lesson data has schema version {data.get('schema_version')!r}; "
            f"expected {LESSON_SCHEMA_VERSION}.",
            "unsupported_lesson_version",
        )
    lessons = [_parse_lesson(r) for r in data.get("lessons", [])]
    if not lessons:
        raise _bad("No lessons found.")
    _check_graph(lessons)
    for x in lessons:
        for s in x.sections:
            for e in s.examples:
                build_example(e)
    if check_templates:
        from music_theory.progressions import default_library

        lib = default_library()
        for x in lessons:
            if x.movement_template is not None:
                lib.get(x.movement_template)  # raises a stable error if it does not exist
    return tuple(lessons)


@lru_cache(maxsize=1)
def all_lessons() -> tuple[Lesson, ...]:
    return parse_lessons(json.loads(DATA_FILE.read_text(encoding="utf-8")))


def get_lesson(lesson_id: str) -> Lesson:
    for x in all_lessons():
        if x.id == lesson_id:
            return x
    raise _bad(f"No lesson named {lesson_id!r}.", "lesson_not_found")


def followers(lesson_id: str) -> tuple[str, ...]:
    """Lessons that list this one as a prerequisite, in curriculum order."""
    return tuple(x.id for x in all_lessons() if lesson_id in x.prerequisites)


# ------------------------------------------------------------------ authored-lesson helpers


def validate_lesson(raw: dict[str, Any], *, check_template: bool = True) -> Lesson:
    """Validate one authored lesson on its own: structure, every example built by the engine,
    and the linked progression template. Prerequisites are checked against a catalogue
    separately (`check_lesson_graph`), because they depend on which other lessons are live."""
    lesson = _parse_lesson(raw)
    for s in lesson.sections:
        for e in s.examples:
            build_example(e)
    if check_template and lesson.movement_template is not None:
        from music_theory.progressions import default_library

        default_library().get(lesson.movement_template)
    return lesson


def check_lesson_graph(lessons: list[Lesson]) -> None:
    """Refuse duplicate ids, unknown prerequisites and prerequisite cycles in a catalogue."""
    _check_graph(lessons)


def lesson_publication_blockers(lesson: Lesson) -> list[str]:
    """Why an authored lesson cannot be published. Empty means it can. The loader already
    guarantees objectives, a section with text and a practice goal; publication also needs at least
    one engine-built example so learners always see and hear something."""
    blockers: list[str] = []
    if not any(s.examples for s in lesson.sections):
        blockers.append("Add at least one musical example (chord, scale, interval or sequence).")
    return blockers


def lesson_publication_warnings(lesson: Lesson, levels_of: Mapping[str, str]) -> list[str]:
    """Advice that does not block publication."""
    warnings: list[str] = []
    for i, s in enumerate(lesson.sections, start=1):
        if not s.examples:
            warnings.append(f"Section {i} ({s.heading}) has no example.")
    if len(lesson.objectives) < 2:
        warnings.append("Only one learning objective; most lessons state two or three.")
    order = {name: n for n, name in enumerate(LEVELS)}
    for p in lesson.prerequisites:
        if p in levels_of and order[levels_of[p]] > order[lesson.level]:
            warnings.append(
                f"Prerequisite {p!r} is a harder level ({levels_of[p]}) than this lesson."
            )
    return warnings
