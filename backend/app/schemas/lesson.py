"""Schemas for the lessons API."""

from typing import Literal

from app.schemas.theory import Resp

Status = Literal["not_started", "in_progress", "practised"]


class ExampleItemOut(Resp):
    label: str
    notes: list[str]
    midi: list[int]
    detail: str | None
    # which hand plays what: `left` and `right` are subsets of `midi` (spelled in *_notes)
    left: list[int] = []
    right: list[int] = []
    left_notes: list[str] = []
    right_notes: list[str] = []
    two_hand: bool = False  # the engine voiced this chord for two hands


class PlayStepOut(Resp):
    notes: list[int]
    start: float
    duration: float
    item: int
    bar: int | None = None  # with a time signature: the bar it starts in, and the pulse of it
    count: float | None = None
    left: list[int] = []  # which of `notes` the left hand plays at this step
    right: list[int] = []  # ... and the right hand


class ClickMarkOut(Resp):
    at: float
    accent: bool


class CompEventOut(Resp):
    midi: int
    hand: Literal["L", "R"]
    start_beat: float
    duration_beats: float
    chord_index: int
    velocity: int = 78


class MeterOut(Resp):
    time_signature: list[int]
    bar_beats: float
    total_beats: float
    bars: float
    click: list[ClickMarkOut]
    counting: list[str]
    felt_beat: float
    felt_name: str
    compound: bool
    groups: list[int]
    loop: bool = False


class ExampleOut(Resp):
    type: Literal["chord", "scale", "interval", "sequence", "midi"]
    caption: str
    items: list[ExampleItemOut]
    play: list[PlayStepOut]
    tempo: int
    meter: MeterOut | None = None  # set when the lesson gives a time signature
    comping: list[CompEventOut] = []


class SectionOut(Resp):
    heading: str
    body: list[str]
    examples: list[ExampleOut]


class GoalOut(Resp):
    kind: str
    title: str
    difficulty: str
    goal: int
    correct: int  # distinct exercises answered correctly
    attempted: bool
    met: bool
    ear_training: bool


class LessonLinkOut(Resp):
    id: str
    title: str
    status: Status


class LessonSummaryOut(Resp):
    id: str
    title: str
    level: str
    summary: str
    tags: list[str]
    prerequisites: list[str]
    unmet_prerequisites: list[str]
    status: Status
    goals_met: int
    goals_total: int
    locked: bool = False  # free tier: listed, but only the first few open


class LessonListOut(Resp):
    items: list[LessonSummaryOut]
    note: str = (
        "Status counts practice answers only: 'practised' means every practice goal was met with "
        "distinct exercises answered correctly. It is not a measure of understanding."
    )


class LessonDetailOut(Resp):
    id: str
    title: str
    level: str
    summary: str
    revision: int
    tags: list[str]
    objectives: list[str]
    sections: list[SectionOut]
    practice: list[GoalOut]
    status: Status
    prerequisites: list[LessonLinkOut]
    next: list[LessonLinkOut]
    movement_slug: str | None
