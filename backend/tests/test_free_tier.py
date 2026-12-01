"""The free tier: which pieces open without a plan, and which routes refuse it."""

from app.api.deps import require_access, require_account
from app.api.routes import lessons, movements, practice, theory
from app.services import free_tier


def _calls(dependant):
    for d in dependant.dependencies:
        yield d.call
        yield from _calls(d)


def _needs(route, dep) -> bool:
    return dep in set(_calls(route.dependant))


def test_free_lessons_are_the_first_in_curriculum_order():
    assert free_tier.free_lesson_ids(["a", "b", "c", "d"], 2) == {"a", "b"}
    assert free_tier.free_lesson_ids(["a"], 0) == set()


def test_free_movements_are_fixed_beginner_starters():
    items = [
        {"slug": "z", "name": "Z", "levels": ["beginner"]},
        {"slug": "m", "name": "M", "levels": ["advanced"]},
        {"slug": "a", "name": "A", "levels": ["beginner", "intermediate"]},
        {"slug": "b", "name": "B", "levels": ["beginner"]},
    ]
    assert free_tier.free_movement_slugs(items, 2) == {"a", "b"}
    assert free_tier.free_movement_slugs(list(reversed(items)), 2) == {"a", "b"}


def test_locked_error_is_a_402_the_app_can_recognise():
    err = free_tier.locked_error("This lesson")
    assert err.status_code == 402 and err.details == {"reason": "free_tier"}


def test_the_piano_tools_open_to_an_account_and_the_studios_do_not():
    by_path = {r.path: r for r in theory.router.routes}
    for open_path in ("/api/v1/theory/chords/construct", "/api/v1/theory/scales", "/api/v1/theory/voicings/generate"):
        assert not _needs(by_path[open_path], require_access)
    for paid in ("/api/v1/theory/midi/analyze", "/api/v1/theory/audio/interpret", "/api/v1/theory/harmony/analyze"):
        assert _needs(by_path[paid], require_access)
    assert not any(_needs(r, require_access) for r in lessons.router.routes)
    assert all(_needs(r, require_account) for r in movements.router.routes)


def test_practice_stays_on_the_full_version():
    assert all(_needs(r, require_access) for r in practice.router.routes)


# ---- who lands on the free tier ----------------------------------------------------------------
from datetime import timedelta
from types import SimpleNamespace

from app.core.config import Settings
from app.models.base import utcnow
from app.services import billing_service
from app.services.plans import TRIAL_PLAN


class _Session:
    """Answers the entitlement queries in order: a seat (none), then the person's subscription."""

    def __init__(self, sub):
        self.answers = [None, sub]

    def scalar(self, _stmt):
        return self.answers.pop(0)


def _user():
    return SimpleNamespace(id="u", role_names=set())


def _sub(plan, days):
    return SimpleNamespace(plan_code=plan, current_period_end=utcnow() + timedelta(days=days))


def test_new_accounts_start_on_the_free_tier_by_default():
    assert Settings().trial_days == 0


def test_a_running_trial_does_not_keep_full_access_once_trials_are_off():
    ent = billing_service.resolve_entitlement(_Session(_sub(TRIAL_PLAN, 5)), _user(), Settings(trial_days=0))
    assert ent.has_access is False


def test_a_leftover_trial_row_opens_nothing_even_if_trial_days_is_set():
    # Trials are retired: `trial_days` no longer grants access, so the free tier cannot be bypassed.
    ent = billing_service.resolve_entitlement(_Session(_sub(TRIAL_PLAN, 5)), _user(), Settings(trial_days=7))
    assert ent.has_access is False and ent.source == "none"


def test_a_paid_subscriber_keeps_full_access():
    ent = billing_service.resolve_entitlement(_Session(_sub("individual_monthly", 20)), _user(), Settings(trial_days=0))
    assert ent.has_access is True and ent.source == "individual"
