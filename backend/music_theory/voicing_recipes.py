"""Named voicing recipes for teaching: close, drop 2, drop 3, drop 2+4, quartal and the Bill Evans
rootless types A and B, plus the two ways of moving them (nearest, or in parallel).

This is the engine for the `voicing` lesson example. The lesson data names chords and a recipe;
every note, spelling and degree label here is computed, never written by hand. It is separate from
`voicings.py` (which searches *all* playable two-hand voicings under constraints): a recipe builds
exactly one shape, the one a teacher would name.

Shapes are built as semitone offsets above the lowest note, then placed on the keyboard. A shape
keeps its inside intervals wherever it is placed, which is what makes parallel (planed) motion
parallel: the same recipe and inversion on the next chord, moved so every voice goes the same way.

Limits: recipes need a four-note chord (seventh or sixth chord) except quartal, which works on any
chord, and rootless, which works on the chord types in `_ROOTLESS`. A voicing spans at most 24
semitones (drop 3 and drop 2+4 are wider than one hand and are shared between the hands). Nothing
here judges which voicing sounds best.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Final

from music_theory.chord_symbols import format_chord, parse_chord
from music_theory.chords import Chord
from music_theory.errors import TheoryError
from music_theory.intervals import Interval, parse_interval, transpose_name
from music_theory.notes import NoteName
from music_theory.voicings import _ROOTLESS

RECIPES: Final = ("close", "drop2", "drop3", "drop2and4", "quartal", "rootless_a", "rootless_b")
MOTIONS: Final = ("nearest", "parallel_up", "parallel_down")
RECIPE_NAME: Final = {
    "close": "close",
    "drop2": "drop 2",
    "drop3": "drop 3",
    "drop2and4": "drop 2+4",
    "quartal": "quartal",
    "rootless_a": "Type A",
    "rootless_b": "Type B",
}
PIANO_LO, PIANO_HI = 21, 108
MAX_SPAN: Final = 24  # drop 3 and drop 2+4 spread over up to two octaves: shared between the hands
_DROPS: Final = {
    "drop2": (2,),
    "drop3": (3,),
    "drop2and4": (2, 4),
}  # positions counted from the top
_P4: Final = parse_interval("P4")

_SHORT_LABEL: Final = {
    "P1": "1", "m2": "♭9", "M2": "9", "m3": "♭3", "M3": "3", "P4": "4", "A4": "♯11", "d5": "♭5",
    "P5": "5", "A5": "♯5", "m6": "♭13", "M6": "6", "m7": "♭7", "M7": "7", "d7": "°7",
    "m9": "♭9", "M9": "9", "A9": "♯9", "P11": "11", "A11": "♯11", "m13": "♭13", "M13": "13",
}  # fmt: skip
_PC_LABEL: Final = ("1", "♭9", "9", "♭3", "3", "11", "♯11", "5", "♭13", "13", "♭7", "7")


class RecipeError(TheoryError):
    code = "invalid_example"


def _bad(message: str) -> RecipeError:
    return RecipeError(message)


def _label_of(chord: Chord, pc_above_root: int) -> str:
    """Degree label of a pitch class above the chord root: the chord's own spelling if it is a
    chord tone, otherwise the usual extension name."""
    for iv in chord.type.formula:
        if iv.semitones % 12 == pc_above_root:
            return _SHORT_LABEL.get(iv.short, iv.short)
    return _PC_LABEL[pc_above_root]


@dataclass(frozen=True)
class _Tone:
    rel: int  # semitones above the shape's lowest note
    name: NoteName
    label: str


@dataclass(frozen=True)
class _Shape:
    recipe: str
    inversion: int | None  # which chord tone is lowest in the close voicing it came from
    tones: tuple[_Tone, ...]  # ascending, first rel is 0

    @property
    def span(self) -> int:
        return self.tones[-1].rel

    @property
    def low_pc(self) -> int:
        return self.tones[0].name.pitch_class


@dataclass(frozen=True)
class VoicedNote:
    midi: int
    name: NoteName
    label: str


@dataclass(frozen=True)
class RecipeVoicing:
    chord: Chord
    recipe: str
    inversion: int | None
    right: tuple[VoicedNote, ...]  # the voicing itself, low to high
    root: VoicedNote | None  # an added left-hand root, if asked for

    @property
    def sounding(self) -> tuple[VoicedNote, ...]:
        return ((self.root,) if self.root else ()) + self.right

    @property
    def label(self) -> str:
        return format_chord(self.chord)

    @property
    def detail(self) -> str:
        degrees = " ".join(n.label for n in self.right)
        return f"{RECIPE_NAME[self.recipe]}: {'root + ' if self.root else ''}{degrees}"


# ------------------------------------------------------------------ building shapes


def _four_tones(chord: Chord, recipe: str) -> tuple[Interval, ...]:
    tones = tuple(chord.type.formula)
    if len(tones) != 4 or any(i.number > 7 for i in tones):
        raise _bad(
            f"{recipe} needs a four-note chord such as a seventh chord, not {format_chord(chord)}."
        )
    return tones


def _close_shape(chord: Chord, inversion: int) -> _Shape:
    tones = _four_tones(chord, "close")
    if not 0 <= inversion < 4:
        raise _bad("inversion must be 0 (root position) to 3 (seventh in the bass).")
    order = tones[inversion:] + tones[:inversion]
    out: list[_Tone] = []
    rel = 0
    for i, iv in enumerate(order):
        if i:
            step = (iv.semitones - order[i - 1].semitones) % 12
            rel += step or 12
        out.append(_Tone(rel, transpose_name(chord.root, iv), _label_of(chord, iv.semitones % 12)))
    return _Shape("close", inversion, tuple(out))


def _drop_shape(chord: Chord, recipe: str, inversion: int) -> _Shape:
    close = _close_shape(chord, inversion)
    lowered = {len(close.tones) - pos for pos in _DROPS[recipe]}  # index from the bottom
    moved = [(t.rel - 12 if i in lowered else t.rel, t) for i, t in enumerate(close.tones)]
    moved.sort(key=lambda p: p[0])
    base = moved[0][0]
    return _Shape(recipe, inversion, tuple(_Tone(r - base, t.name, t.label) for r, t in moved))


def _quartal_shape(chord: Chord, start: str, count: int) -> _Shape:
    try:
        first = parse_interval(start)
    except TheoryError as exc:
        raise _bad(f"start: {exc}") from exc
    if not 2 <= count <= 5:
        raise _bad("count must be 2 to 5 stacked fourths-notes.")
    name = transpose_name(chord.root, first)
    tones = []
    for i in range(count):
        above_root = (name.pitch_class - chord.root.pitch_class) % 12
        tones.append(_Tone(5 * i, name, _label_of(chord, above_root)))
        name = transpose_name(name, _P4)
    return _Shape("quartal", None, tuple(tones))


def _rootless_shape(chord: Chord, recipe: str) -> _Shape:
    names = _ROOTLESS.get(chord.type.id)
    if names is None:
        raise _bad(f"{recipe} (Bill Evans rootless) has no voicing for {format_chord(chord)}.")
    ivs = [parse_interval(n) for n in names]  # third, fifth (or 13th), seventh, ninth
    low = ivs[0] if recipe == "rootless_a" else ivs[2]
    low_pc = (chord.root.pitch_class + low.semitones) % 12
    placed = sorted(((chord.root.pitch_class + iv.semitones - low_pc) % 12, iv) for iv in ivs)
    tones = tuple(
        _Tone(rel, transpose_name(chord.root, iv), _label_of(chord, iv.semitones % 12))
        for rel, iv in placed
    )
    return _Shape(recipe, None, tones)


def build_shape(chord: Chord, recipe: str, inversion: int, start: str, count: int) -> _Shape:
    if recipe == "close":
        return _close_shape(chord, inversion)
    if recipe in _DROPS:
        return _drop_shape(chord, recipe, inversion)
    if recipe == "quartal":
        return _quartal_shape(chord, start, count)
    if recipe in ("rootless_a", "rootless_b"):
        return _rootless_shape(chord, recipe)
    raise _bad(f"Unknown voicing recipe {recipe!r}. Choose from: {', '.join(RECIPES)}.")


# ------------------------------------------------------------------ placing on the keyboard


def _bases(low_pc: int, span: int) -> list[int]:
    return [m for m in range(PIANO_LO, PIANO_HI - span + 1) if m % 12 == low_pc]


def _place(shape: _Shape, base: int) -> tuple[int, ...]:
    return tuple(base + t.rel for t in shape.tones)


def _movement(prev: Sequence[int], new: Sequence[int]) -> int:
    """How far the voices travel between two voicings. With the same number of voices it is the
    sum of each voice's move; otherwise it compares where the two voicings sit."""
    if len(prev) == len(new):
        return sum(abs(a - b) for a, b in zip(prev, new, strict=True))
    n = max(len(prev), len(new))
    return round(abs(sum(prev) / len(prev) - sum(new) / len(new)) * n)


def _first_base(shape: _Shape, octave: int) -> int:
    floor = 12 * (octave + 1)
    for base in _bases(shape.low_pc, shape.span):
        if base >= floor:
            return base
    raise _bad("octave puts the voicing above the top of the piano.")


def _voiced(
    chord: Chord, shape: _Shape, base: int, *, left_root: bool
) -> RecipeVoicing:  # fmt: skip
    right = tuple(VoicedNote(base + t.rel, t.name, t.label) for t in shape.tones)
    if shape.span > MAX_SPAN:
        raise _bad(
            f"{RECIPE_NAME[shape.recipe]} on {format_chord(chord)} spans {shape.span} semitones."
        )
    root = None
    if left_root:
        root_midi = next(m for m in range(36, 48) if m % 12 == chord.root.pitch_class)
        if root_midi >= right[0].midi - 2:
            raise _bad(
                "The left-hand root would sit too close to the voicing; use a higher octave."
            )
        root = VoicedNote(root_midi, chord.root, "1")
    return RecipeVoicing(chord, shape.recipe, shape.inversion, right, root)


def build_voicings(
    symbols: Sequence[str],
    recipes: Sequence[str],
    *,
    inversions: Sequence[int] | None = None,
    motion: str = "nearest",
    octave: int = 4,
    left_root: bool = False,
    starts: Sequence[str] | None = None,
    counts: Sequence[int] | None = None,
) -> list[RecipeVoicing]:
    """One voicing per chord symbol.

    - `recipes`: one recipe per chord.
    - `inversions`: for close and drop recipes, which chord tone is lowest in the close voicing
      before dropping (0 root ... 3 seventh). Given, it is used as written. Left out, the first
      chord uses 0 and later chords pick the inversion that moves the voices least (nearest) or
      keep the previous chord's inversion (parallel).
    - `motion`: nearest, parallel_up or parallel_down. Parallel moves every voice the same way,
      so each voice of one chord is below (or above) the same voice of the next.
    - `starts` / `counts`: for quartal, the chord tone or extension (an interval name such as P5
      or M9) the stack of fourths starts on, and how many notes it has. Default P5 and 3.
    - `octave`: the first chord's lowest note is the first one at or above C of this octave.
    """
    if motion not in MOTIONS:
        raise _bad(f"motion must be one of {', '.join(MOTIONS)}.")
    if len(recipes) != len(symbols):
        raise _bad("recipe needs one entry for each chord.")
    if inversions is not None and len(inversions) != len(symbols):
        raise _bad("inversion needs one whole number for each chord.")
    starts = list(starts) if starts is not None else ["P5"] * len(symbols)
    counts = list(counts) if counts is not None else [3] * len(symbols)
    if len(starts) != len(symbols) or len(counts) != len(symbols):
        raise _bad("start and count need one entry for each chord.")
    chords = []
    for s in symbols:
        try:
            chords.append(parse_chord(s))
        except TheoryError as exc:
            raise _bad(str(exc)) from exc

    out: list[RecipeVoicing] = []
    prev_notes: tuple[int, ...] = ()
    prev_inv = 0
    for i, (chord, recipe) in enumerate(zip(chords, recipes, strict=True)):
        uses_inv = recipe == "close" or recipe in _DROPS
        if inversions is not None:
            candidates = [inversions[i]] if uses_inv else [0]
        elif i == 0:
            candidates = [0]
        elif motion == "nearest" and uses_inv:
            candidates = [0, 1, 2, 3]
        else:
            candidates = [prev_inv] if uses_inv else [0]
        shapes = [build_shape(chord, recipe, inv, starts[i], counts[i]) for inv in candidates]

        if i == 0:
            shape = shapes[0]
            base = _first_base(shape, octave)
        else:
            best: tuple[int, int, int, _Shape] | None = None
            for order, sh in enumerate(shapes):
                for b in _bases(sh.low_pc, sh.span):
                    notes = _place(sh, b)
                    if motion == "parallel_up" and not _all_move(prev_notes, notes, 1):
                        continue
                    if motion == "parallel_down" and not _all_move(prev_notes, notes, -1):
                        continue
                    key = (_movement(prev_notes, notes), order, b)
                    if best is None or key < best[:3]:
                        best = (*key, sh)
            if best is None:
                way = motion.replace("_", " ")
                raise _bad(
                    f"{format_chord(chord)} cannot follow the chord before it in {way} motion."
                )
            shape, base = best[3], best[2]
        v = _voiced(chord, shape, base, left_root=left_root)
        out.append(v)
        prev_notes = tuple(n.midi for n in v.right)
        prev_inv = shape.inversion if shape.inversion is not None else prev_inv
    return out


def _all_move(prev: Sequence[int], new: Sequence[int], direction: int) -> bool:
    return len(prev) == len(new) and all(
        (b - a) * direction > 0 for a, b in zip(prev, new, strict=True)
    )
