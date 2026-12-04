"""Two-hand voicings: which notes the left hand plays and which the right, and how to space
extended chords (7ths, 9ths, 11ths, 13ths) so they sound like a pianist's chord and not a cluster.

Why this exists. A chord symbol such as C13 names six notes (C E G B-flat D A). Stacked in
root position they are fine, but rotating them into the nearest inversion (what plain voice
leading does) packs B-flat, C, D, E, G and A inside one octave: seconds everywhere, which is harsh.
Pianists do not play it that way. They:

- put the **root** (and the **seventh**, the other guide tone) in the **left hand**, low;
- leave the **fifth** out of a rich chord (it adds nothing and muddies the 3rd and 9th);
- play the **third and the colour notes** (9, 11, 13, altered tones) in the **right hand**, spread
  so that no two notes sit a semitone apart and whole-tone seconds are rare;
- keep the top note and the hand moving as little as possible from chord to chord.

Everything here is computed from the chord's own notes, nothing is written by hand. Pure
functions, deterministic, no audio.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from itertools import product
from typing import Final

LH_ROOT_LOW: Final = 36  # C2: the lowest the left-hand root goes
LH_ROOT_HIGH: Final = 47  # B2
RH_LOW: Final = 58  # B-flat3: the lowest the right hand goes in a two-hand voicing
RH_HIGH: Final = 83  # B5
MAX_REACH: Final = 15  # semitones the right hand spans at most (a ninth-ish stretch)
RH_CENTRE: Final = 68


@dataclass(frozen=True)
class HandVoicing:
    left: tuple[int, ...]
    right: tuple[int, ...]

    @property
    def all(self) -> tuple[int, ...]:
        return tuple(sorted({*self.left, *self.right}))


def _roles(root: int, notes: Sequence[int]) -> dict[str, list[int]]:
    """Group a chord's pitch classes (as semitones above the root, 0-11) by what they do."""
    out: dict[str, list[int]] = {"third": [], "fifth": [], "seventh": [], "colour": []}
    for m in sorted(set(notes)):
        st = (m - root) % 12
        if st == 0:
            continue
        if st in (3, 4):
            out["third"].append(st)
        elif st == 7:
            out["fifth"].append(st)
        elif st in (10, 11):
            out["seventh"].append(st)
        else:  # 1, 2 (b9, 9), 5 (11), 6 (#11/b5), 8 (b13/#5), 9 (13 or 6)
            out["colour"].append(st)
    return out


def is_rich(notes: Sequence[int]) -> bool:
    """A seventh chord or bigger: it gets the two-hand treatment."""
    return len({m % 12 for m in notes}) >= 4


def split_hands(notes: Sequence[int]) -> HandVoicing:
    """Assign hands to notes that are already placed (an authored voicing, a MIDI clip).

    Notes below middle C are the left hand. If a chord sits wholly above middle C, its lowest note
    is given to the left hand when there are three or more notes (the bass of the shape), and
    everything is the right hand when there are fewer.
    """
    ordered = tuple(sorted(set(notes)))
    left = tuple(n for n in ordered if n < 60)
    right = tuple(n for n in ordered if n >= 60)
    if not left and len(ordered) >= 3:
        left, right = ordered[:1], ordered[1:]
    return HandVoicing(left, right)


def _clash(rh: Sequence[int]) -> float:
    """How harsh a right-hand chord is. Semitones and their compounds are the worst; adjacent
    whole tones cost a little; wide, open spacing costs nothing."""
    cost = 0.0
    ordered = sorted(rh)
    for i, a in enumerate(ordered):
        for j in range(i + 1, len(ordered)):
            d = ordered[j] - a
            if d == 1:
                cost += 10
            elif d == 13:
                cost += 5
            elif d == 11:
                cost += 1.2  # 3rd under 9th (a maj7 sound) is a normal, pleasant stack
            elif d == 2:
                cost += 2.2 if j == i + 1 else 0.6
            elif d == 12 + 1 + 12:  # a minor 16th: still a clash, softer
                cost += 1
    # the bottom of the hand: a closed second or third down low sounds muddy
    if len(ordered) >= 2 and ordered[1] - ordered[0] <= 2:
        cost += 2
    return cost


def _fit(pcs: Sequence[int], low: int, high: int) -> list[list[int]]:
    """Every way to put each pitch class in an octave inside [low, high], within one hand's reach."""
    choices: list[list[int]] = []
    for pc in pcs:
        opts = [m for m in range(low, high + 1) if m % 12 == pc % 12]
        choices.append(opts)
    out = []
    for combo in product(*choices):
        if len(set(combo)) != len(combo):
            continue
        if max(combo) - min(combo) <= MAX_REACH:
            out.append(sorted(combo))
    return out


def voice_hands(
    chord: Sequence[int],
    previous: HandVoicing | None = None,
    *,
    keep_third: bool = True,
) -> HandVoicing:
    """One chord as a left-hand bass and a right-hand chord.

    `chord` is the chord in root position, lowest note first (the engine's own spelling order);
    only its pitch classes are used. `previous` is the voicing before it, so the right hand moves
    as little as it can.
    """
    root = chord[0]
    rootpc = root % 12
    roles = _roles(root, chord)
    rich = is_rich(chord)

    # left hand: the root low; with a seventh, the seventh a step or two above it
    bass = LH_ROOT_LOW + (rootpc - LH_ROOT_LOW) % 12
    if bass > LH_ROOT_HIGH:
        bass -= 12
    if previous is not None and previous.left:
        # keep the bass inside its own octave but nearest the last bass note
        near = min(
            (b for b in range(LH_ROOT_LOW, LH_ROOT_HIGH + 1) if b % 12 == rootpc),
            key=lambda b: abs(b - previous.left[0]),
            default=bass,
        )
        bass = near
    left: list[int] = [bass]
    if roles["seventh"]:
        left.append(bass + roles["seventh"][0])
    elif not rich:
        # a plain triad: an open fifth under the hand gives the bass body
        if roles["fifth"]:
            left.append(bass + 7)

    # right hand: the tones that are not already in the left hand
    rh_st: list[int] = []
    has_extension = bool(roles["colour"])
    has_eleven = 5 in roles["colour"]
    if roles["third"] and not (has_eleven and 4 in roles["third"] and rich):
        # a major third against a natural 11 is the classic clash: with an 11 on a major-third
        # chord the hand drops the third (the sus-like gospel sound) and lets the 11 lead
        if keep_third:
            rh_st.extend(roles["third"])
    # the fifth is left out only when two or more colour notes sit on top of the third
    # (9 + 13): it would just crowd them. With one extension, or no third, it stays.
    if roles["fifth"] and not (
        len(roles["colour"]) >= 2 and any(t in rh_st for t in (3, 4))
    ):
        rh_st.append(7)
    rh_st.extend(roles["colour"])
    if not roles["seventh"]:
        rh_st.insert(0, 0)  # a triad / 6 / add9: the right hand holds the root as well
    if not rh_st:
        rh_st = [0]
    pcs = [(rootpc + st) % 12 for st in rh_st]

    floor = max(RH_LOW, left[-1] + 4)
    cands = _fit(pcs, floor, RH_HIGH)
    if not cands:
        cands = _fit(pcs, max(floor - 5, 52), RH_HIGH + 4)
    if not cands:
        right = tuple(sorted(m for m in chord if m >= 60)) or tuple(sorted(chord))
        return HandVoicing(tuple(left), right)

    def cost(v: list[int]) -> tuple[float, float, int]:
        c = _clash(v)
        mid = abs(sum(v) / len(v) - RH_CENTRE)
        gap = v[0] - left[-1]
        c += 3 if gap < 5 else 0
        move = 0.0
        if previous is not None and previous.right:
            p = list(previous.right)
            move = abs(v[-1] - p[-1]) * 0.9 + abs(v[0] - p[0]) * 0.4
            if len(p) == len(v):
                move += sum(abs(a - b) for a, b in zip(v, p, strict=True)) * 0.25
            c += move * 0.5
        c += 0.12 * mid + 0.15 * (v[-1] - v[0])
        return (round(c, 4), mid, v[0])

    # Harshness comes first: only the least clashing spacings compete on smoothness, so a hand
    # never trades a semitone for a shorter move.
    lowest = min(_clash(v) for v in cands)
    pool = [v for v in cands if _clash(v) <= lowest + 1.0]
    best = min(pool, key=cost)
    return HandVoicing(tuple(left), tuple(best))


def voice_progression(chords: Sequence[Sequence[int]]) -> list[HandVoicing]:
    """A whole progression, each chord led smoothly from the one before."""
    out: list[HandVoicing] = []
    prev: HandVoicing | None = None
    for chord in chords:
        prev = voice_hands(chord, prev)
        out.append(prev)
    return out
