import uuid
from collections.abc import Callable
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.core.errors import ServiceUnavailableError
from app.models.base import utcnow
from app.models.billing import Subscription
from app.models.marketing import MarketingCampaign, MarketingDelivery
from app.models.user import Role, User
from app.api.routes.marketing import get_dispatcher
from app.services import marketing_service
from app.services.email import EmailDeliveryError, EmailMessage, InMemoryEmailSender

SETTINGS = Settings(public_web_url="https://piano.example", marketing_send_per_second=0)


@pytest.fixture
def queued(app) -> list[uuid.UUID]:
    """Capture what would be handed to the background worker."""
    ids: list[uuid.UUID] = []
    app.dependency_overrides[get_dispatcher] = lambda: ids.append
    return ids


def opt_in(sf: sessionmaker[Session], email: str, on: bool = True) -> None:
    with sf() as s:
        u = s.scalar(select(User).where(User.email == email))
        u.marketing_emails = on
        s.commit()


def subscribe(sf: sessionmaker[Session], email: str, days: int) -> None:
    with sf() as s:
        u = s.scalar(select(User).where(User.email == email))
        s.add(
            Subscription(
                user_id=u.id, plan_code="individual", current_period_end=utcnow() + timedelta(days=days)
            )
        )
        s.commit()


@pytest.fixture
def people(make_user: Callable[..., User], session_factory: sessionmaker[Session]) -> None:
    make_user("paid@example.com", paid=False)
    make_user("lapsed@example.com", paid=False)
    make_user("free@example.com", paid=False)
    make_user("nooptin@example.com", paid=False)
    make_user("unverified@example.com", paid=False, verified=False)
    make_user("closed@example.com", paid=False, active=False)
    subscribe(session_factory, "paid@example.com", 10)
    subscribe(session_factory, "lapsed@example.com", -10)
    for e in ("paid", "lapsed", "free", "unverified", "closed"):
        opt_in(session_factory, f"{e}@example.com")


def run(sf, sender, campaign_id):
    with sf() as s:
        return marketing_service.send_campaign(s, sender, SETTINGS, campaign_id)


def test_audiences_only_count_people_who_opted_in(client, make_user, sign_in, people) -> None:
    make_user("admin@example.com", roles=(Role.ADMIN,))
    sign_in("admin@example.com")
    r = client.get("/api/v1/admin/marketing/audiences")
    assert r.status_code == 200
    counts = {a["code"]: a["count"] for a in r.json()["audiences"]}
    assert counts == {"subscribers": 1, "lapsed": 1, "free": 1, "everyone": 3}


def test_only_admins_can_use_it(client, make_user, sign_in) -> None:
    make_user("learner@example.com")
    sign_in("learner@example.com")
    assert client.get("/api/v1/admin/marketing/audiences").status_code == 403
    body = {"subject": "Hi", "body": "Hello", "audience": "everyone"}
    assert client.post("/api/v1/admin/marketing/campaigns", json=body).status_code == 403


def test_sending_queues_a_campaign_and_is_audited(
    client, make_user, sign_in, people, queued, session_factory
) -> None:
    make_user("admin@example.com", roles=(Role.ADMIN,))
    sign_in("admin@example.com")
    r = client.post(
        "/api/v1/admin/marketing/campaigns",
        json={"subject": "New lessons", "body": "Hi {name}", "audience": "subscribers"},
    )
    assert r.status_code == 202, r.text
    assert r.json()["total"] == 1 and r.json()["status"] == "queued"
    assert queued == [uuid.UUID(r.json()["id"])]
    audit = client.get("/api/v1/admin/audit").json()["actions"]
    assert audit[0]["action"] == "marketing_email_sent"


def test_nobody_to_send_to_is_refused(client, make_user, sign_in, queued) -> None:
    make_user("admin@example.com", roles=(Role.ADMIN,))
    sign_in("admin@example.com")
    r = client.post(
        "/api/v1/admin/marketing/campaigns",
        json={"subject": "x", "body": "y", "audience": "everyone"},
    )
    assert r.status_code == 409 and r.json()["error"]["code"] == "no_recipients"
    assert queued == []


def test_queue_down_marks_the_campaign_failed(
    app, client, make_user, sign_in, people, session_factory
) -> None:
    def broken() -> object:
        def dispatch(_: uuid.UUID) -> None:
            raise ConnectionError("redis down")

        return dispatch

    app.dependency_overrides[get_dispatcher] = broken
    make_user("admin@example.com", roles=(Role.ADMIN,))
    sign_in("admin@example.com")
    r = client.post(
        "/api/v1/admin/marketing/campaigns",
        json={"subject": "x", "body": "y", "audience": "everyone"},
    )
    assert r.status_code == 503
    with session_factory() as s:
        assert s.scalar(select(MarketingCampaign.status)) == "failed"


def test_the_test_email_goes_to_the_admin_only(
    client, make_user, sign_in, people, outbox: InMemoryEmailSender
) -> None:
    make_user("admin@example.com", roles=(Role.ADMIN,))
    sign_in("admin@example.com")
    r = client.post("/api/v1/admin/marketing/test", json={"subject": "Hi", "body": "Hello {name}"})
    assert r.status_code == 204
    assert [m.to for m in outbox.messages] == ["admin@example.com"]
    assert outbox.messages[0].subject == "[Test] Hi"


def test_sending_reaches_each_person_once_with_an_unsubscribe_link(
    session_factory, make_user, people, outbox
) -> None:
    with session_factory() as s:
        c = marketing_service.create_campaign(
            s, make_user("admin@example.com", roles=(Role.ADMIN,)),
            audience="everyone", subject="Hello {name}", body="Try <b>this</b>\n\nhttps://x.example",
        )
        cid = c.id
    result = run(session_factory, outbox, cid)
    assert result.sent == 3
    assert sorted(m.to for m in outbox.messages) == [
        "free@example.com", "lapsed@example.com", "paid@example.com",
    ]
    m = outbox.messages[0]
    assert "Unsubscribe: https://piano.example/unsubscribe?token=" in m.body
    assert m.headers and m.headers["List-Unsubscribe-Post"] == "List-Unsubscribe=One-Click"
    assert m.html and "&lt;b&gt;this&lt;/b&gt;" in m.html  # the admin's text cannot inject HTML
    # A second run (a retry) emails nobody again.
    outbox.messages.clear()
    assert run(session_factory, outbox, cid).sent == 0
    assert outbox.messages == []
    with session_factory() as s:
        assert s.get(MarketingCampaign, cid).status == "done"
        assert s.get(MarketingCampaign, cid).sent == 3


class FlakySender:
    def __init__(self) -> None:
        self.sent: list[EmailMessage] = []
        self.fail_for = {"lapsed@example.com"}

    def send(self, message: EmailMessage) -> None:
        if message.to in self.fail_for:
            raise EmailDeliveryError("nope")
        self.sent.append(message)


def test_a_failure_is_retried_without_resending_to_the_others(
    session_factory, make_user, people
) -> None:
    with session_factory() as s:
        c = marketing_service.create_campaign(
            s, make_user("admin@example.com", roles=(Role.ADMIN,)),
            audience="everyone", subject="Hi", body="Hello",
        )
        cid = c.id
    sender = FlakySender()
    assert run(session_factory, sender, cid).failed == 1
    sender.fail_for.clear()
    sender.sent.clear()
    assert run(session_factory, sender, cid).sent == 1
    assert [m.to for m in sender.sent] == ["lapsed@example.com"]
    with session_factory() as s:
        assert len(list(s.scalars(select(MarketingDelivery)))) == 3


def test_people_who_unsubscribe_before_the_send_are_skipped(
    session_factory, make_user, people, outbox
) -> None:
    with session_factory() as s:
        c = marketing_service.create_campaign(
            s, make_user("admin@example.com", roles=(Role.ADMIN,)),
            audience="everyone", subject="Hi", body="Hello",
        )
        cid = c.id
    opt_in(session_factory, "free@example.com", on=False)
    run(session_factory, outbox, cid)
    assert "free@example.com" not in [m.to for m in outbox.messages]


def test_unsubscribe_link_turns_marketing_off(client, make_user, people, session_factory) -> None:
    with session_factory() as s:
        user = s.scalar(select(User).where(User.email == "free@example.com"))
        token = marketing_service.unsubscribe_token(user.id, get_settings())
    # The app's own settings (default secret in tests) sign the token.
    r = client.post(f"/api/v1/marketing/unsubscribe?token={token}")
    assert r.status_code == 200
    with session_factory() as s:
        assert s.scalar(select(User.marketing_emails).where(User.email == "free@example.com")) is False
    assert client.post("/api/v1/marketing/unsubscribe?token=" + "a" * 40).status_code == 404


def test_people_can_switch_marketing_on_and_off_in_settings(client, make_user, sign_in) -> None:
    make_user("learner@example.com")
    sign_in("learner@example.com")
    assert client.get("/api/v1/auth/me").json()["marketing_emails"] is False
    r = client.patch("/api/v1/auth/me/preferences", json={"marketing_emails": True})
    assert r.json()["marketing_emails"] is True and r.json()["reminder_emails"] is True
    r = client.patch("/api/v1/auth/me/preferences", json={"reminder_emails": False})
    assert r.json()["marketing_emails"] is True and r.json()["reminder_emails"] is False
