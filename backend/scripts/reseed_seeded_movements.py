"""Rebuild every built-in (seeded) movement so it picks up the new comping/click data.

Published movements are frozen snapshots, so existing rows never see engine changes. This deletes
the movements created by the seed (author "Keystudy") and seeds them again. Slugs are derived from
the name and key, so they stay the same and learners' saved practice attempts keep working.
Movements written by admins are not touched.

Run from the backend folder:  python -m scripts.reseed_seeded_movements
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_engine
from app.models.movement import Movement
from app.services.movement_service import SEED_AUTHOR, seed_default_movements


def main() -> None:
    with Session(get_engine()) as session:
        rows = [
            r
            for r in session.scalars(select(Movement)).all()
            if (r.definition or {}).get("author") == SEED_AUTHOR
        ]
        for r in rows:
            session.delete(r)
        session.commit()
        print(f"deleted: {len(rows)}")
        result = seed_default_movements(session)
    for key in ("created", "skipped", "failed"):
        print(f"{key}: {len(result[key])}")
    for line in result["failed"]:
        print("  failed:", line)


if __name__ == "__main__":
    main()
