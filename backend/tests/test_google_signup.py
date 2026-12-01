"""Sign-up details (age, sex, location, consent) and "Continue with Google"."""

from collections.abc import Callable, Iterator
from datetime import timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.models.base import utcnow
from app.models.user import User
from app.services import google_service
from app.services.email import InMemoryEmailSender
from app.services.google_service import GoogleIdentity, GoogleSignInError, get_google_verifier
from tests.conftest import ORIGIN, PASSWORD, PROFILE

REG = {"email": "new@example.com", "password": PASSWORD, "display_name": "Ada", **PROFILE}


class FakeGoogle:
    """Stands in for Google: 'credential' strings map to identities."""

    def __init__(self) -> None:
        self.people: dict[str, GoogleIdentity] = {}

    def verify(self, credential: str) -> GoogleIdentity:
        if credential not in self.people:
            raise GoogleSignInError("Google sign-in failed. Try again.")
        return self.people[credential]


@pytest.fixture
def google(app: FastAPI) -> FakeGoogle:
    fake = FakeGoogle()
    app.dependency_overrides[get_google_verifier] = lambda: fake
    return fake


def cred(google: FakeGoogle, email: str, sub: str = "g-1", name: str = "Grace Hopper") -> str:
    token = f"token-for-{sub}-{email}".ljust(24, "x")
    google.people[token] = GoogleIdentity(sub=sub, email=email, name=name)
    return token


# ---- sign-up details -------------------------------------------------------------------------


def test_register_stores_the_details(client: TestClient, session_factory: sessionmaker[Session]) -> None:
    assert client.post("/api/v1/auth/register", json=REG).status_code == 202
    with session_factory() as s:
        u = s.scalar(select(User))
        assert u is not None
        assert (u.gender, str(u.date_of_birth), u.country, u.region, u.city) == (
            "female", "1995-04-12", "NG", "Ondo", "Akure",
        )
        assert u.terms_accepted_at is not None and u.guardian_consent_at is None


@pytest.mark.parametrize("missing", ["date_of_birth", "gender", "country", "region", "accepted_terms"])
def test_register_needs_every_detail(client: TestClient, missing: str) -> None:
    body = {k: v for k, v in REG.items() if k != missing}
    assert client.post("/api/v1/auth/register", json=body).status_code == 422


def test_register_refuses_unaccepted_terms_and_bad_values(client: TestClient) -> None:
    r = client.post("/api/v1/auth/register", json={**REG, "accepted_terms": False})
    assert r.status_code == 422 and r.json()["error"]["code"] == "terms_required"
    assert client.post("/api/v1/auth/register", json={**REG, "gender": "robot"}).status_code == 422
    assert client.post("/api/v1/auth/register", json={**REG, "country": "Nigeria"}).status_code == 422
    r = client.post("/api/v1/auth/register", json={**REG, "date_of_birth": "1800-01-01"})
    assert r.json()["error"]["code"] == "invalid_birth_date"
    future = (utcnow() + timedelta(days=30)).date().isoformat()
    r = client.post("/api/v1/auth/register", json={**REG, "date_of_birth": future})
    assert r.json()["error"]["code"] == "invalid_birth_date"


def test_age_rules(client: TestClient, session_factory: sessionmaker[Session]) -> None:
    today = utcnow().date()
    def born(years: int) -> str:
        return today.replace(year=today.year - years, day=1).isoformat()

    r = client.post("/api/v1/auth/register", json={**REG, "date_of_birth": born(12)})
    assert r.status_code == 422 and r.json()["error"]["code"] == "under_age"

    r = client.post("/api/v1/auth/register", json={**REG, "date_of_birth": born(15)})
    assert r.status_code == 422 and r.json()["error"]["code"] == "guardian_consent_required"

    r = client.post(
        "/api/v1/auth/register",
        json={**REG, "date_of_birth": born(15), "guardian_consent": True},
    )
    assert r.status_code == 202
    with session_factory() as s:
        u = s.scalar(select(User))
        assert u is not None and u.guardian_consent_at is not None


# ---- Google ----------------------------------------------------------------------------------


def test_google_signs_in_a_registered_email(
    client: TestClient, google: FakeGoogle, make_user: Callable[..., User],
    session_factory: sessionmaker[Session],
) -> None:
    make_user("ada@example.com")
    r = client.post("/api/v1/auth/google", json={"credential": cred(google, "ada@example.com")})
    assert r.status_code == 200
    assert r.json()["status"] == "signed_in" and r.json()["user"]["email"] == "ada@example.com"
    assert client.get("/api/v1/auth/me").status_code == 200
    with session_factory() as s:
        u = s.scalar(select(User))
        assert u is not None and u.google_sub == "g-1"  # linked for next time


def test_google_with_an_unknown_email_creates_nothing_and_asks_to_finish(
    client: TestClient, google: FakeGoogle, session_factory: sessionmaker[Session]
) -> None:
    r = client.post("/api/v1/auth/google", json={"credential": cred(google, "fresh@example.com")})
    assert r.status_code == 200
    assert r.json()["status"] == "needs_registration" and r.json()["user"] is None
    assert client.get("/api/v1/auth/me").status_code == 401  # not signed in
    with session_factory() as s:
        assert s.scalar(select(User)) is None  # no account yet
    assert client.get("/api/v1/auth/google/pending").json()["email"] == "fresh@example.com"


def test_finishing_google_sign_up(
    client: TestClient, google: FakeGoogle, session_factory: sessionmaker[Session]
) -> None:
    client.post("/api/v1/auth/google", json={"credential": cred(google, "fresh@example.com")})
    r = client.post(
        "/api/v1/auth/google/complete", json={**PROFILE, "display_name": "Grace"}
    )
    assert r.status_code == 200 and r.json()["email"] == "fresh@example.com"
    assert r.json()["email_verified"] is True
    assert client.get("/api/v1/auth/me").status_code == 200
    with session_factory() as s:
        u = s.scalar(select(User))
        assert u is not None and u.google_sub == "g-1" and u.country == "NG"
        assert u.terms_accepted_at is not None
    # the ticket is spent
    client.cookies.delete(get_settings().session_cookie_name)
    r = client.post("/api/v1/auth/google/complete", json={**PROFILE, "display_name": "Again"})
    assert r.status_code == 400


def test_complete_needs_a_ticket_and_the_same_rules(client: TestClient, google: FakeGoogle) -> None:
    r = client.post("/api/v1/auth/google/complete", json={**PROFILE, "display_name": "X"})
    assert r.status_code == 400 and r.json()["error"]["code"] == "google_ticket_expired"
    assert client.get("/api/v1/auth/google/pending").status_code == 400
    client.post("/api/v1/auth/google", json={"credential": cred(google, "fresh@example.com")})
    r = client.post(
        "/api/v1/auth/google/complete",
        json={**PROFILE, "display_name": "X", "accepted_terms": False},
    )
    assert r.status_code == 422 and r.json()["error"]["code"] == "terms_required"


def test_a_forged_or_old_ticket_is_refused(client: TestClient) -> None:
    ident = GoogleIdentity(sub="g-9", email="evil@example.com", name="Evil")
    good = google_service.make_ticket(ident)
    body, mac = good.split(".")
    forged = google_service.make_ticket(ident).replace(body, body[:-2] + "AA")
    assert google_service.read_ticket(forged) is None
    assert google_service.read_ticket(good) == ident
    assert google_service.read_ticket(good, now=utcnow().timestamp() + 3600) is None
    client.cookies.set(google_service.TICKET_COOKIE, forged, path="/api/v1/auth/google")
    assert client.get("/api/v1/auth/google/pending").status_code == 400


def test_a_bad_google_token_is_refused(client: TestClient, google: FakeGoogle) -> None:
    r = client.post("/api/v1/auth/google", json={"credential": "x" * 30})
    assert r.status_code == 401


def test_google_does_not_bypass_two_factor(
    client: TestClient, google: FakeGoogle, make_user: Callable[..., User],
    session_factory: sessionmaker[Session],
) -> None:
    make_user("secure@example.com")
    with session_factory() as s:
        u = s.scalar(select(User))
        assert u is not None
        u.totp_secret, u.totp_enabled_at = "x", utcnow()
        s.commit()
    r = client.post("/api/v1/auth/google", json={"credential": cred(google, "secure@example.com")})
    assert r.status_code == 403 and r.json()["error"]["code"] == "use_password_sign_in"
    assert client.get("/api/v1/auth/me").status_code == 401


def test_google_takes_over_an_unverified_signup_password(
    client: TestClient, google: FakeGoogle, make_user: Callable[..., User]
) -> None:
    """Someone signed up with this address and their own password but never verified it."""
    make_user("victim@example.com", verified=False, password="attackers password 1")
    r = client.post("/api/v1/auth/google", json={"credential": cred(google, "victim@example.com")})
    assert r.json()["status"] == "signed_in"
    client.post("/api/v1/auth/logout")
    r = client.post(
        "/api/v1/auth/login",
        json={"email": "victim@example.com", "password": "attackers password 1"},
    )
    assert r.status_code == 401  # the old password no longer works


def test_google_signs_out_the_other_device(
    app: FastAPI, client: TestClient, google: FakeGoogle, make_user: Callable[..., User]
) -> None:
    make_user("ada@example.com")
    other = TestClient(app, headers=ORIGIN)
    assert other.post(
        "/api/v1/auth/login", json={"email": "ada@example.com", "password": PASSWORD}
    ).status_code == 200
    client.post("/api/v1/auth/google", json={"credential": cred(google, "ada@example.com")})
    assert client.get("/api/v1/auth/me").status_code == 200
    assert other.get("/api/v1/auth/me").status_code == 401  # one device at a time


def test_google_is_off_until_configured(client: TestClient) -> None:
    r = client.post("/api/v1/auth/google", json={"credential": "x" * 30})
    assert r.status_code == 503 and r.json()["error"]["code"] == "google_not_configured"


def test_deleting_the_account_erases_the_new_details(
    client: TestClient, google: FakeGoogle, session_factory: sessionmaker[Session]
) -> None:
    client.post("/api/v1/auth/google", json={"credential": cred(google, "fresh@example.com")})
    client.post("/api/v1/auth/google/complete", json={**PROFILE, "display_name": "Grace"})
    with session_factory() as s:
        u = s.scalar(select(User))
        assert u is not None and u.date_of_birth is not None
