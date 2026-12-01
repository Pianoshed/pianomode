"""Theory lessons. Content is authored data; examples are built by the theory engine."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.deps import CurrentUser, FullAccess, SessionDep, SettingsDep, require_account
from app.core.rate_limit import rate_limited
from app.schemas import lesson as s
from app.schemas.errors import ErrorResponse
from app.services import free_tier, lesson_service

router = APIRouter(
    prefix="/api/v1/lessons",
    tags=["lessons"],
    dependencies=[
        Depends(require_account),
        Depends(rate_limited("lessons", 300, 60, by_session=True)),
    ],
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)


@router.get("", response_model=s.LessonListOut)
def list_lessons(
    user: CurrentUser, session: SessionDep, full: FullAccess, settings: SettingsDep
) -> s.LessonListOut:
    """Every lesson in curriculum order, with the signed-in learner's practice status. On the free
    tier only the first few are open; the rest are listed as `locked`."""
    items = lesson_service.list_lessons(session, user)
    if not full:
        open_ids = free_tier.free_lesson_ids([i["id"] for i in items], settings.free_lessons)
        items = [{**i, "locked": i["id"] not in open_ids} for i in items]
    return s.LessonListOut(items=[s.LessonSummaryOut(**i) for i in items])


@router.get("/{lesson_id}", response_model=s.LessonDetailOut)
def read_lesson(
    lesson_id: Annotated[str, Path(max_length=64)],
    user: CurrentUser,
    session: SessionDep,
    full: FullAccess,
    settings: SettingsDep,
) -> s.LessonDetailOut:
    """One lesson: objectives, explanation, engine-built examples and practice progress."""
    if not full:
        ids = [i["id"] for i in lesson_service.list_lessons(session, user)]
        if lesson_id[:64] in ids and lesson_id[:64] not in free_tier.free_lesson_ids(
            ids, settings.free_lessons
        ):
            raise free_tier.locked_error("This lesson")
    return s.LessonDetailOut(**lesson_service.lesson_detail(session, user, lesson_id))
