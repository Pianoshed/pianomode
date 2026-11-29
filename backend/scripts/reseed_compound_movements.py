"""Rebuild the seeded movements whose chord lengths were corrected in progressions.json.

Published movements are frozen snapshots and `seed_default_movements` skips any template that
already has one, so a data fix never reaches rows that exist. This deletes the movement rows for
the given template ids and seeds them again from the fixed templates. The slug is derived from
the name and key, so it stays the same and learners' saved practice attempts (stored by slug)
keep pointing at the rebuilt movement.

Run from the backend folder:  python -m scripts.reseed_compound_movements
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_engine
from app.models.movement import Movement
from app.services.movement_service import seed_default_movements

# 6/8 and 12/8 templates whose chords used to be twice as long as they should be.
FIXED = (
    "six_eight_i_v_vi_iv",
    "six_eight_minor_i_vii_vi_v",
    "twelve_eight_slow_blues",
    "twelve_eight_doowop_i_vi_iv_v",
    "twelve_eight_worship_i_v_vi_iv",
)


def main() -> None:
    with Session(get_engine()) as session:
        rows = [
            r
            for r in session.scalars(select(Movement)).all()
            if (r.definition or {}).get("template_id") in FIXED
        ]
        for r in rows:
            session.delete(r)
        session.commit()
        print(f"deleted: {len(rows)}")
        result = seed_default_movements(session)  # also creates any brand-new templates
    for key in ("created", "skipped", "failed"):
        print(f"{key}: {len(result[key])}")
    for line in result["failed"]:
        print("  failed:", line)


if __name__ == "__main__":
    main()
