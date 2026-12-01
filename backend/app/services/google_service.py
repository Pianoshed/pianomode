"""Google sign-in: check the ID token Google gave the browser, and carry a verified Google
identity from "this email has no account yet" to "finish creating it" without trusting the browser.

The browser only ever sends Google's signed ID token. The server verifies it (signature, issuer,
audience = our client ID, expiry) and requires `email_verified`. A person with no account gets a
short-lived signed ticket in an HttpOnly cookie; the "complete" step reads the identity from that
ticket, never from the request body.
"""

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from typing import Protocol

from app.core.config import get_settings
from app.core.errors import AppError, ServiceUnavailableError

TICKET_TTL_SECONDS = 900
TICKET_COOKIE = "piano_google_signup"


class GoogleSignInError(AppError):
    status_code = 401
    code = "google_sign_in_failed"


@dataclass(frozen=True)
class GoogleIdentity:
    sub: str
    email: str  # lowercase, verified by Google
    name: str


class GoogleVerifier(Protocol):
    def verify(self, credential: str) -> GoogleIdentity: ...


class GoogleIdTokenVerifier:
    def __init__(self, client_id: str) -> None:
        self._client_id = client_id

    def verify(self, credential: str) -> GoogleIdentity:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token

        try:
            info = id_token.verify_oauth2_token(
                credential,
                google_requests.Request(),
                self._client_id,
                clock_skew_in_seconds=10,
            )
        except Exception as exc:  # bad signature, wrong audience, expired, network...
            raise GoogleSignInError("Google sign-in failed. Try again.") from exc
        email = str(info.get("email") or "").strip().lower()
        sub = str(info.get("sub") or "")
        if not email or not sub or info.get("email_verified") is not True:
            raise GoogleSignInError("Your Google email is not verified.")
        name = str(info.get("name") or "").strip() or email.split("@")[0]
        return GoogleIdentity(sub=sub, email=email, name=name[:100])


def get_google_verifier() -> GoogleVerifier:
    client_id = get_settings().google_client_id
    if not client_id:
        raise ServiceUnavailableError(
            "Google sign-in is not set up on this site.", code="google_not_configured"
        )
    return GoogleIdTokenVerifier(client_id)


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _mac(body: str) -> str:
    key = get_settings().secret_key.encode()
    return _b64(hmac.new(key, b"google-signup." + body.encode(), hashlib.sha256).digest())


def make_ticket(identity: GoogleIdentity, *, now: float | None = None) -> str:
    payload = {
        "sub": identity.sub,
        "email": identity.email,
        "name": identity.name,
        "exp": int((now if now is not None else time.time()) + TICKET_TTL_SECONDS),
    }
    body = _b64(json.dumps(payload, separators=(",", ":")).encode())
    return f"{body}.{_mac(body)}"


def read_ticket(raw: str | None, *, now: float | None = None) -> GoogleIdentity | None:
    """The identity in a ticket, or None when it is missing, altered or older than 15 minutes."""
    if not raw or len(raw) > 2000 or raw.count(".") != 1:
        return None
    body, mac = raw.split(".")
    if not hmac.compare_digest(mac, _mac(body)):
        return None
    try:
        data = json.loads(_unb64(body))
        if data["exp"] < (now if now is not None else time.time()):
            return None
        return GoogleIdentity(sub=data["sub"], email=data["email"], name=data["name"])
    except (ValueError, KeyError, TypeError):
        return None
