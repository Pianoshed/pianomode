"""Meter: how a bar is felt, clicked and comped. Pure functions, no database, no audio.

Shared by the movement library and the lesson examples so that a time signature means the same
thing everywhere: where the bar lines fall, which pulses are accented, how a chord is comped
across the bar grid, and what a progression written in one meter becomes in another.

Beats are quarter notes, the unit of every `beat` in the library. A bar is `num * 4 / den` of them.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Final

EPS: Final = 1e-9
VALID_DENOMINATORS: Final = (2, 4, 8, 16)


def valid_time_signature(num: int, den: int) -> bool:
    return 1 <= num <= 16 and den in VALID_DENOMINATORS


def meter_groups(num: int, den: int) -> tuple[int, ...]:
    """How a bar is felt, in pulses (quarters for x/4, eighths for x/8): 6/8 -> 3+3, 12/8 ->
    3+3+3+3, 5/4 -> 3+2, 7/8 -> 2+2+3, 3/4 -> 1+1+1, 4/4 -> 1+1+1+1."""
    if den <= 4:
        if num == 5:
            return (3, 2)
        if num == 7:
            return (4, 3)
        return (1,) * num
    if num % 3 == 0:
        return (3,) * (num // 3)
    if num == 5:
        return (3, 2)
    if num == 1:
        return (1,)
    # Even: pairs (4/8 -> 2+2). Odd, like 7/8 or 11/8: pairs and one group of three at the end.
    if num % 2:
        return (2,) * ((num - 3) // 2) + (3,)
    return (2,) * (num // 2)


def bar_length(num: int, den: int) -> float:
    return num * 4.0 / den


def pulse_length(den: int) -> float:
    """One pulse of the meter, in quarter-note beats (a quarter for x/4, an eighth for x/8)."""
    return 4.0 / den


def is_compound(num: int, den: int) -> bool:
    groups = meter_groups(num, den)
    return den > 4 and num % 3 == 0 and all(g == 3 for g in groups)


def click_pattern(num: int, den: int) -> tuple[tuple[float, bool], ...]:
    """One metronome click per pulse of a bar. The bar line is always accented; so is the start
    of each group of two or more pulses (6/8: 1 and 4, 5/4: 1 and 4, 7/8: 1, 3 and 5). In a plain
    meter like 4/4 or 3/4 every group is a single pulse, so only the bar line is accented."""
    unit = pulse_length(den)
    out: list[tuple[float, bool]] = []
    pulse = 0
    for g in meter_groups(num, den):
        for k in range(g):
            out.append((round(pulse * unit, 4), k == 0 and (g > 1 or pulse == 0)))
            pulse += 1
    return tuple(out)


def group_starts(num: int, den: int) -> list[float]:
    unit = pulse_length(den)
    starts, pulse = [], 0
    for g in meter_groups(num, den):
        starts.append(round(pulse * unit, 4))
        pulse += g
    return starts


@dataclass(frozen=True)
class Feel:
    """What the player should call a beat in this meter, so the tempo reads the way a musician
    counts it. Tempo is always stored in quarter notes per minute; `felt_beat` is how many quarter
    notes one *felt* beat lasts (1.5 for 6/8, where the dotted quarter is the beat)."""

    counting: tuple[str, ...]  # what to say for each pulse of a bar: "1 2 3 4", "1 & a 2 & a"
    felt_beat: float
    felt_name: str  # "quarter", "dotted quarter", "eighth", "half"
    compound: bool
    groups: tuple[int, ...]


_NAMES: Final = {0.25: "sixteenth", 0.5: "eighth", 1.0: "quarter", 1.5: "dotted quarter", 2.0: "half"}


def feel_of(num: int, den: int) -> Feel:
    groups = meter_groups(num, den)
    compound = is_compound(num, den)
    if compound:
        beat = pulse_length(den) * 3
    elif den <= 4 and all(g == 1 for g in groups):
        beat = pulse_length(den)
    elif den <= 4:
        beat = pulse_length(den)  # 5/4 and 7/4 are felt in quarters, grouped 3+2 / 4+3
    else:
        beat = pulse_length(den)  # 7/8, 5/8 ... are felt in eighths, grouped 2+2+3 / 3+2
    counting: list[str] = []
    if all(g == 1 for g in groups):
        counting = [str(i + 1) for i in range(len(groups))]
    else:
        for g in groups:
            counting.extend(str(k + 1) for k in range(g))
    if compound:
        counting = []
        for i, g in enumerate(groups):
            counting.extend([str(i + 1), "la", "li"][:g])
    return Feel(tuple(counting), beat, _NAMES.get(beat, f"{beat:g}-beat"), compound, groups)


def felt_tempo(quarter_bpm: float, num: int, den: int) -> float:
    """The tempo as the player counts it: 6/8 at 90 quarters a minute is 60 dotted quarters."""
    return round(quarter_bpm / feel_of(num, den).felt_beat, 1)


def default_tempo(num: int, den: int) -> int:
    """A comfortable practice tempo, in quarter notes per minute, for a meter."""
    if is_compound(num, den):
        return 90  # 60 felt beats a minute
    if den >= 8:
        return 96  # odd eighth-note meters: eighths at 192
    return 72


# ------------------------------------------------------------------ bar position


def bar_position(beat: float, num: int, den: int) -> tuple[int, float]:
    """(bar, count) of a beat: bar counts from 1, count is the 1-based pulse in the bar (it can be
    fractional when the beat falls between pulses)."""
    bar_len = bar_length(num, den)
    bar = int(math.floor(beat / bar_len + EPS))
    into = beat - bar * bar_len
    return bar + 1, round(into / pulse_length(den) + 1, 3)


# ------------------------------------------------------------------ changing meter


def remeter_beats(
    durations: Sequence[float], old: tuple[int, int], new: tuple[int, int]
) -> list[float]:
    """Chord lengths of a progression written in `old` meter, re-laid in `new` meter.

    A chord that filled a bar still fills a bar; a half-bar chord is still about half a bar.
    Chord changes land on whole pulses of the new meter (never between clicks), and because the
    boundaries are rounded together rather than one chord at a time, nothing drifts: if the
    original was a whole number of bars, so is the result."""
    if not durations:
        return []
    old_bar, new_bar = bar_length(*old), bar_length(*new)
    unit = pulse_length(new[1])
    ratio = new_bar / old_bar
    total_old = sum(durations)
    bars = max(1, round(total_old / old_bar))
    total = round(bars * new_bar / unit) * unit  # whole bars of the new meter
    n = len(durations)
    if total < n * unit - EPS:  # more chords than pulses: one pulse each, then round up to a bar
        out = [unit] * n
        extra = math.ceil(n * unit / new_bar - EPS) * new_bar - n * unit
        out[-1] += extra
        return [round(x, 4) for x in out]
    bounds: list[float] = []
    cum = 0.0
    for i, d in enumerate(durations):
        cum += d
        b = math.floor(cum * ratio / unit + 0.5) * unit
        lo = (bounds[-1] if bounds else 0.0) + unit
        hi = total - (n - 1 - i) * unit
        bounds.append(min(max(b, lo), hi))
    bounds[-1] = total
    prev, out = 0.0, []
    for b in bounds:
        out.append(round(b - prev, 4))
        prev = b
    return out


# ------------------------------------------------------------------ comping across the bar grid


@dataclass(frozen=True)
class CompNote:
    midi: int
    hand: str  # "L" or "R"
    start_beat: float
    duration_beats: float
    velocity: int = 78
    chord_index: int = 0


@dataclass(frozen=True)
class Chunk:
    """One chord, as the comping needs it: when it starts, how long, and its notes per hand."""

    beat: float
    duration: float
    left: tuple[int, ...]
    right: tuple[int, ...]
    index: int = 0
    stack: tuple[int, ...] = ()  # the chord in root position, when the hands are already voiced


def _bar_pattern(num: int, den: int) -> tuple[list[tuple[float, float]], list[tuple[float, float, int]]]:
    """(bass hits, chord hits) inside one bar: (at, length) and (at, length, velocity)."""
    bar = bar_length(num, den)
    groups = meter_groups(num, den)
    starts = group_starts(num, den)
    n = len(groups)
    unit = pulse_length(den)
    compound = is_compound(num, den)
    if n == 2:
        low = {0, 1}
    elif len(set(groups)) == 1 and n % 2 == 0:
        low = {0, n // 2}
    else:
        low = {0}
    low_at = sorted(starts[i] for i in low)
    bass = [
        (at, (low_at[k + 1] if k + 1 < len(low_at) else bar) - at) for k, at in enumerate(low_at)
    ]
    chords: list[tuple[float, float, int]] = []
    if compound:  # rolling eighths, big beats stressed
        for k in range(int(round(bar / unit))):
            at = round(k * unit, 4)
            chords.append((at, unit, 70 if at in starts else 62))
    elif den <= 4:
        for k in range(num):
            at = round(k * unit, 4)
            if at not in low_at:
                chords.append((at, unit, 62))
    else:  # odd eighth-note meters: one hit per group, lasting until the next group
        bounds = [*starts[1:], bar]
        for a, b in zip(starts, bounds, strict=True):
            if a not in low_at:
                chords.append((a, b - a, 62))
    return bass, chords


def comp_across_bars(chunks: Sequence[Chunk], num: int, den: int) -> list[CompNote]:
    """A left-hand bass and right-hand comping pattern for the meter.

    The pattern belongs to the *bar*, not to the chord: it is laid on the bar grid and each hit
    sounds whichever chord is current at that moment. So a chord that lasts two beats in 3/4, or
    changes halfway through a bar, still lands its accents on the right counts. A chord that
    changes between hits is struck at once (bass first, then the hand), so a change is never
    silent. Audio only: it is not what a learner is scored against.

    3/4 -> bass on 1, chords on 2 and 3. 4/4 -> bass on 1 and 3, chords on 2 and 4. 6/8 and
    12/8 -> bass on each big beat, rolling chords on every eighth. 5/4 -> bass on 1 and 4.
    7/8 -> bass on 1, chords on the 2 and 3 groups."""
    if not chunks:
        return []
    bar = bar_length(num, den)
    bass, hits = _bar_pattern(num, den)
    end = max(c.beat + c.duration for c in chunks)
    ordered = sorted(chunks, key=lambda c: c.beat)

    def chord_at(t: float) -> Chunk | None:
        for c in ordered:
            if c.beat - EPS <= t < c.beat + c.duration - EPS:
                return c
        return None

    # Every hit on the grid: (time, length, hand, velocity), later clipped to its chord.
    grid: list[tuple[float, float, str, int]] = []
    start = 0.0
    while start < end - EPS and len(grid) < 200_000:
        for at, length in bass:
            grid.append((start + at, length, "L", 78))
        for at, length, vel in hits:
            grid.append((start + at, length, "R", vel))
        start += bar
    out: list[CompNote] = []
    for c in ordered:
        c_end = c.beat + c.duration
        mine = [g for g in grid if c.beat - EPS <= g[0] < c_end - EPS]
        for hand, notes in (("L", c.left), ("R", c.right)):
            times = sorted(g for g in mine if g[2] == hand)
            on_bass = any(g[2] == "L" and abs(g[0] - c.beat) < EPS for g in mine)
            # A change between hits is struck at once, bass first. A change that already lands
            # on a bass hit is left to the pattern (the oom, then the pah).
            late = not times or times[0][0] > c.beat + EPS
            if late and not (hand == "R" and on_bass):
                nxt = times[0][0] if times else c_end
                first_len = min(nxt, c_end) - c.beat
                times = [(c.beat, first_len, hand, 78 if hand == "L" else 66), *times]
            for t, length, _, vel in times:
                t1 = min(t + length, c_end)
                if t1 - t <= EPS:
                    continue
                shape = 0.98 if hand == "L" else (0.9 if den <= 4 or is_compound(num, den) else 0.95)
                for m in notes:
                    out.append(CompNote(m, hand, round(t, 4), round((t1 - t) * shape, 4), vel, c.index))
    out.sort(key=lambda e: (e.start_beat, e.hand, e.midi))
    return out
