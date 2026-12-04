"""Give the built-in lesson examples some variety (run once; safe to run again).

Almost every chord-sequence example in `lessons.json` was a plain row of held root-position chords
at one tempo. This sets, for each such example that has no sound of its own yet, a feel chosen from
a rotation that depends only on the lesson id and the example's place, so the result is stable:

- a time signature, tempo and vamp figure that suit the lesson's level (4/4 figures for most,
  6/8 and 12/8 grooves for a few), looping when the example is short;
- or an arpeggio pattern;
- and `"lead": true` on most, so each chord is the nearest inversion to the one before.

Chord names, keys and captions are never touched, so the lesson text stays true. Examples that
already choose a vamp, pattern, time signature or octaves, or whose caption talks about rhythm,
voicing or inversions, are left alone.

    python -m scripts.diversify_lessons            # rewrite lessons.json
    python -m scripts.diversify_lessons --dry-run  # only print what would change
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

from music_theory.lessons import parse_lessons

DATA = Path(__file__).resolve().parent.parent / "music_theory" / "data" / "lessons.json"

# (vamp, tempo) by level for 4/4; gentler figures first for beginners.
FOUR_FOUR = {
    "beginner": [("pulse", 84), ("root_octave", 80), ("laidback", 76), ("bossa", 92), ("pad", 72)],
    "intermediate": [("drive", 104), ("bossa", 96), ("funk", 100), ("praise", 92), ("highlife", 108), ("highlife_carib", 108), ("laidback", 80)],
    "advanced": [("funk", 104), ("montuno", 100), ("afrobeats", 102), ("amapiano", 110), ("highlife", 112), ("salsa", 100), ("drive", 108)],
    "expert": [("montuno", 108), ("afrobeat_fela", 104), ("amapiano", 112), ("funk", 98), ("shout", 112), ("salsa", 104), ("afrobeats", 100)],
}
SIX_EIGHT = [("rolling", 66), ("lift68", 60)]
TWELVE_EIGHT = [("shuffle", 58), ("juju", 62), ("rolling12", 54)]
ARPEGGIOS = ["alberti", "up_down", "one_five_three", "up", "down_up"]
SKIP_CAPTION = re.compile(r"invers|voicing|octave|left hand|right hand|bass|rhythm|beat|bar|swing|groove|arpeggio|broken", re.I)


def pick(lesson_id: str, n: int, salt: str, size: int) -> int:
    digest = hashlib.sha256(f"{lesson_id}:{n}:{salt}".encode()).digest()
    return int.from_bytes(digest[:4], "big") % size


def diversify(raw: dict[str, Any]) -> Counter[str]:
    stats: Counter[str] = Counter()
    for lesson in raw["lessons"]:
        lid, level = lesson["id"], lesson["level"]
        n = 0
        for section in lesson["sections"]:
            for ex in section.get("examples", []):
                if ex["type"] != "sequence":
                    continue
                n += 1
                if any(k in ex for k in ("vamp", "pattern", "octaves", "comp", "bars", "lead")):
                    stats["kept (already set)"] += 1
                    continue
                if SKIP_CAPTION.search(ex["caption"]):
                    stats["kept (caption is about the sound)"] += 1
                    continue
                chords = ex["chords"]
                if "time_signature" in ex:  # a meter the author chose: keep it, give it a figure
                    ts = ex["time_signature"]
                    options = {(4, 4): FOUR_FOUR[level], (6, 8): SIX_EIGHT, (12, 8): TWELVE_EIGHT}.get(tuple(ts))
                    if options is None or len(chords) < 2:
                        stats["kept (meter has no figure)"] += 1
                        continue
                    vamp, tempo = options[pick(lid, n, "v", len(options))]
                    ex["vamp"] = vamp
                    ex.setdefault("tempo", tempo)
                    ex["lead"] = True
                    ex.setdefault("loop", len(chords) <= 4)
                    stats[f"vamp {vamp} (in the lesson's own meter)"] += 1
                    continue
                roll = pick(lid, n, "kind", 100)
                if len(chords) >= 2 and roll < 62:
                    kind = pick(lid, n, "meter", 100)
                    if kind < 78:
                        vamp, tempo = FOUR_FOUR[level][pick(lid, n, "v", len(FOUR_FOUR[level]))]
                        ts = [4, 4]
                    elif kind < 90:
                        vamp, tempo = SIX_EIGHT[pick(lid, n, "v", len(SIX_EIGHT))]
                        ts = [6, 8]
                    else:
                        vamp, tempo = TWELVE_EIGHT[pick(lid, n, "v", len(TWELVE_EIGHT))]
                        ts = [12, 8]
                    ex["time_signature"] = ts
                    ex["tempo"] = tempo
                    ex["vamp"] = vamp
                    ex["lead"] = True
                    if len(chords) <= 4:
                        ex["loop"] = True
                    stats[f"vamp {vamp}"] += 1
                elif len(chords) >= 2 and roll < 82:
                    ex["pattern"] = ARPEGGIOS[pick(lid, n, "p", len(ARPEGGIOS))]
                    ex["tempo"] = 64 + 4 * pick(lid, n, "t", 9)
                    ex["lead"] = True
                    stats[f"arpeggio {ex['pattern']}"] += 1
                else:
                    ex["tempo"] = 64 + 4 * pick(lid, n, "t", 9)
                    ex["lead"] = pick(lid, n, "l", 4) != 0
                    stats["held chords, new tempo/voicing"] += 1
    return stats


def main() -> None:
    raw = json.loads(DATA.read_text(encoding="utf-8"))
    stats = diversify(raw)
    parse_lessons(raw)  # the engine builds every example: nothing is written unless all of them build
    for k, v in sorted(stats.items()):
        print(f"{v:5d}  {k}")
    if "--dry-run" in sys.argv:
        return
    DATA.write_text(json.dumps(raw, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {DATA}")


if __name__ == "__main__":
    main()
