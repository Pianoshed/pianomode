"""What the free tier opens. An account with no trial and no plan can still use these; everything
else answers HTTP 402 ("subscription_required", reason "free_tier") so the app can invite the
person to subscribe. One place, so the API and the screens agree.

Free:  the Interactive Piano (notes, scales, chords, voicings), the first lessons and their
       practice questions, and a few starter progressions in their original key and meter.
Paid:  the rest of the lessons and progressions, changing a progression's key or time signature,
       the Practice Room, MIDI Studio, Audio Analyzer, key and harmony analysis, the Library.
"""

from collections.abc import Sequence
from typing import Any

from app.core.errors import PaymentRequiredError

FREE_TIER_REASON = "free_tier"


def locked_error(what: str) -> PaymentRequiredError:
    return PaymentRequiredError(
        f"{what} is part of the full version. Subscribe to unlock it.",
        details={"reason": FREE_TIER_REASON},
    )


def free_lesson_ids(ordered_ids: Sequence[str], count: int) -> set[str]:
    """The first `count` lessons in curriculum order."""
    return set(ordered_ids[: max(0, count)])


def free_movement_slugs(items: Sequence[dict[str, Any]], count: int) -> set[str]:
    """The first `count` beginner-friendly movements, in a fixed order, so the same ones are free
    for everybody."""
    starters = sorted(
        (i for i in items if "beginner" in i.get("levels", [])), key=lambda i: (i["name"], i["slug"])
    )
    return {i["slug"] for i in starters[: max(0, count)]}
