"""Accounts, sessions and one-time tokens.

Design notes (see docs/adr/0003-authentication.md):
- Responses never reveal whether an email is registered (register, login, reset request).
- Session cookies and one-time tokens are random; only their SHA-256 hashes are stored.
- Changing or resetting a password revokes other sessions.
- With `single_session` on (the default), signing in revokes every other session of that account.
"""

import logging
import uuid
from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError, ForbiddenError, NotFoundError
from app.core.security import (
    burn_password_check,
    hash_password,
    hash_token,
    needs_rehash,
    new_token,
    verify_password,
)
from app.models.base import ensure_utc, utcnow
from app.models.user import OneTimeToken, Role, User, UserRole, UserSession
from app.schemas.auth import ProfileFields
from app.services import two_factor_service
from app.services.google_service import GoogleIdentity
from app.services.email import EmailMessage, EmailSender

logger = logging.getLogger("app.auth")

# Stored on a session ended because the account signed in somewhere else.
REASON_REPLACED = "signed_in_elsewhere"
PURPOSE_VERIFY = "verify_email"
PURPOSE_RESET = "password_reset"
PURPOSE_EMAIL_CHANGE = "email_change"
VERIFY_TTL = timedelta(hours=24)
RESET_TTL = timedelta(hours=1)
MIN_AGE = 13  # younger than this cannot sign up
ADULT_AGE = 18  # 13-17 need a parent or guardian's agreement
MAX_AGE = 120
MIN_PASSWORD = 10
MAX_PASSWORD = 128
_COMMON = {
    "password",
    "password1",
    "password123",
    "1234567890",
    "12345678910",
    "qwertyuiop",
    "iloveyou123",
    "letmein1234",
    "welcome1234",
    "pianopiano",
}


class InvalidCredentialsError(AppError):
    status_code = 401
    code = "invalid_credentials"


class EmailNotVerifiedError(AppError):
    status_code = 403
    code = "email_not_verified"


class InvalidTokenError(AppError):
    status_code = 400
    code = "invalid_token"


class WeakPasswordError(AppError):
    status_code = 422
    code = "weak_password"


class ProfileError(AppError):
    status_code = 422
    code = "invalid_profile"


@dataclass(frozen=True)
class AuthContext:
    user: User
    session_id: uuid.UUID


def normalize_email(email: str) -> str:
    return email.strip().lower()


def normalize_identifier(identifier: str) -> str:
    """Emails are lowercase; institution login IDs (no "@") are uppercase."""
    value = identifier.strip()
    return value.lower() if "@" in value else value.upper()


def validate_password(password: str, email: str | None) -> None:
    """Length-based policy (NIST 800-63B style). Does not check breached-password lists."""
    if len(password) < MIN_PASSWORD:
        raise WeakPasswordError(f"Use at least {MIN_PASSWORD} characters.")
    if len(password) > MAX_PASSWORD:
        raise WeakPasswordError(f"Use at most {MAX_PASSWORD} characters.")
    lowered = password.lower()
    if lowered == normalize_email(email or "") or lowered in _COMMON:
        raise WeakPasswordError("That password is too easy to guess. Choose a different one.")


def age_on(born: date, today: date) -> int:
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def check_profile(profile: ProfileFields) -> None:
    """Terms accepted, plausible birth date, old enough, guardian agreement for 13-17."""
    if not profile.accepted_terms:
        raise ProfileError(
            "Accept the Terms and Privacy page to create an account.", code="terms_required"
        )
    age = age_on(profile.date_of_birth, utcnow().date())
    if age < 0 or age > MAX_AGE:
        raise ProfileError("Check your date of birth.", code="invalid_birth_date")
    if age < MIN_AGE:
        raise ProfileError(
            f"You must be at least {MIN_AGE} to create an account.", code="under_age"
        )
    if age < ADULT_AGE and not profile.guardian_consent:
        raise ProfileError(
            "If you are under 18, a parent or guardian must agree to you using this service.",
            code="guardian_consent_required",
        )


def _apply_profile(user: User, profile: ProfileFields) -> None:
    now = utcnow()
    user.gender = profile.gender
    user.date_of_birth = profile.date_of_birth
    user.country = profile.country
    user.region = profile.region
    user.city = profile.city
    user.terms_accepted_at = now
    is_minor = age_on(profile.date_of_birth, now.date()) < ADULT_AGE
    user.guardian_consent_at = now if is_minor and profile.guardian_consent else None
    user.marketing_emails = profile.marketing_emails


def _issue_token(
    session: Session, user: User, purpose: str, ttl: timedelta, payload: str | None = None
) -> str:
    raw = new_token()
    session.add(
        OneTimeToken(
            user_id=user.id,
            purpose=purpose,
            token_hash=hash_token(raw),
            expires_at=utcnow() + ttl,
            payload=payload,
        )
    )
    return raw


def _consume_token(session: Session, raw: str, purpose: str) -> OneTimeToken:
    row = session.scalar(
        select(OneTimeToken).where(
            OneTimeToken.token_hash == hash_token(raw), OneTimeToken.purpose == purpose
        )
    )
    if row is None or row.used_at is not None or ensure_utc(row.expires_at) <= utcnow():
        raise InvalidTokenError("This link is invalid or has expired. Request a new one.")
    row.used_at = utcnow()
    return row


def _web_link(settings: Settings, path: str, token: str) -> str:
    return f"{settings.public_web_url.rstrip('/')}{path}?token={token}"


def register(
    session: Session,
    *,
    email: str,
    password: str,
    display_name: str,
    profile: ProfileFields,
    sender: EmailSender,
    settings: Settings,
) -> None:
    """Always returns normally for a well-formed request, whether or not the email is taken."""
    email = normalize_email(email)
    validate_password(password, email)
    check_profile(profile)
    password_hash = hash_password(password)  # hashed first so both paths cost the same
    if session.scalar(select(User).where(User.email == email)) is not None:
        _notify_existing_account(sender, email, settings)
        return
    user = User(
        email=email,
        password_hash=password_hash,
        display_name=display_name,
        roles=[UserRole(role=Role.LEARNER)],
    )
    _apply_profile(user, profile)
    session.add(user)
    try:
        session.flush()
    except IntegrityError:  # concurrent registration with the same email
        session.rollback()
        _notify_existing_account(sender, email, settings)
        return
    raw = _issue_token(session, user, PURPOSE_VERIFY, VERIFY_TTL)
    session.commit()
    sender.send(
        EmailMessage(
            to=email,
            subject="Verify your email",
            body=(
                f"Hi {display_name},\n\nConfirm your email to activate your account:\n"
                f"{_web_link(settings, '/verify-email', raw)}\n\n"
                "The link works once and expires in 24 hours.\n"
                "If you did not sign up, ignore this email."
            ),
        )
    )


def _notify_existing_account(sender: EmailSender, email: str, settings: Settings) -> None:
    sender.send(
        EmailMessage(
            to=email,
            subject="Sign-up attempt for your account",
            body=(
                "Someone tried to create an account with this email, but one already exists.\n"
                "If it was you, sign in or reset your password at "
                f"{settings.public_web_url}/login.\n"
                "If not, you can ignore this email."
            ),
        )
    )


def verify_email(session: Session, raw_token: str) -> None:
    token = _consume_token(session, raw_token, PURPOSE_VERIFY)
    user = session.get(User, token.user_id)
    if user is None:
        raise InvalidTokenError("This link is invalid or has expired. Request a new one.")
    if user.email_verified_at is None:
        user.email_verified_at = utcnow()
    session.commit()


def login(
    session: Session,
    *,
    identifier: str,
    password: str,
    ip: str | None,
    user_agent: str | None,
    settings: Settings,
    otp: str | None = None,
) -> tuple[User, str]:
    """Sign in with an email or, for institution seats, a login ID. `otp` is the two-factor code."""
    identifier = normalize_identifier(identifier)
    column = User.email if "@" in identifier else User.login_id
    user = session.scalar(select(User).where(column == identifier))
    if user is None:
        burn_password_check(password)
        raise InvalidCredentialsError("Email or password is incorrect.")
    if not verify_password(user.password_hash, password) or not user.is_active:
        raise InvalidCredentialsError("Email or password is incorrect.")
    if user.email_verified_at is None:
        raise EmailNotVerifiedError("Verify your email before signing in. Check your inbox.")
    if two_factor_service.is_enabled(user):
        if not otp:
            raise two_factor_service.TwoFactorRequiredError(
                "Enter the 6-digit code from your authenticator app."
            )
        if not two_factor_service.check_code(session, user, otp):
            raise two_factor_service.InvalidCodeError("That code is not right or was already used.")
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    raw = _open_session(session, user, ip=ip, user_agent=user_agent, settings=settings)
    return user, raw


def _open_session(
    session: Session, user: User, *, ip: str | None, user_agent: str | None, settings: Settings
) -> str:
    """Start a session for a person who has proved who they are; returns the cookie value."""
    if settings.single_session or user.login_id is not None:
        # One device at a time: signing in here signs out every other device. Institution seats
        # always work this way, so a shared password cannot be used by two people at once.
        # The user row is locked first so two sign-ins at the same moment cannot both keep a
        # session; the second waits, then signs the first out.
        session.execute(select(User.id).where(User.id == user.id).with_for_update())
        revoke_all_sessions(session, user.id, reason=REASON_REPLACED)
    raw = new_token()
    now = utcnow()
    session.add(
        UserSession(
            user_id=user.id,
            token_hash=hash_token(raw),
            created_at=now,
            last_seen_at=now,
            expires_at=now + timedelta(days=settings.session_ttl_days),
            user_agent=(user_agent or "")[:255] or None,
            ip=ip,
        )
    )
    session.commit()
    return raw


def authenticate_session(
    session: Session, raw_token: str, settings: Settings
) -> AuthContext | None:
    row = session.scalar(select(UserSession).where(UserSession.token_hash == hash_token(raw_token)))
    if row is None or row.revoked_at is not None:
        return None
    now = utcnow()
    last_seen = ensure_utc(row.last_seen_at)
    if ensure_utc(row.expires_at) <= now:
        return None
    if now - last_seen > timedelta(days=settings.session_idle_days):
        return None
    user = session.get(User, row.user_id)
    if user is None or not user.is_active:
        return None
    if now - last_seen > timedelta(seconds=60):  # avoid a write on every request
        row.last_seen_at = now
        session.commit()
    return AuthContext(user=user, session_id=row.id)


def revoke_session(session: Session, raw_token: str) -> None:
    session.execute(
        update(UserSession)
        .where(UserSession.token_hash == hash_token(raw_token), UserSession.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )
    session.commit()


def session_revoked_reason(session: Session, raw_token: str) -> str | None:
    """Why this cookie's session was ended, if it was ended with a reason worth telling."""
    return session.scalar(
        select(UserSession.revoked_reason).where(
            UserSession.token_hash == hash_token(raw_token), UserSession.revoked_at.is_not(None)
        )
    )


def revoke_all_sessions(
    session: Session,
    user_id: uuid.UUID,
    *,
    except_session_id: uuid.UUID | None = None,
    reason: str | None = None,
) -> None:
    stmt = update(UserSession).where(
        UserSession.user_id == user_id, UserSession.revoked_at.is_(None)
    )
    if except_session_id is not None:
        stmt = stmt.where(UserSession.id != except_session_id)
    session.execute(stmt.values(revoked_at=utcnow(), revoked_reason=reason))


def request_password_reset(
    session: Session, *, email: str, sender: EmailSender, settings: Settings
) -> None:
    """Silent when the account does not exist or is inactive."""
    user = session.scalar(select(User).where(User.email == normalize_email(email)))
    if user is None or not user.is_active:
        return
    assert user.email is not None  # looked up by email
    session.execute(
        update(OneTimeToken)
        .where(
            OneTimeToken.user_id == user.id,
            OneTimeToken.purpose == PURPOSE_RESET,
            OneTimeToken.used_at.is_(None),
        )
        .values(used_at=utcnow())
    )
    raw = _issue_token(session, user, PURPOSE_RESET, RESET_TTL)
    session.commit()
    sender.send(
        EmailMessage(
            to=user.email,
            subject="Reset your password",
            body=(
                "Use this link to choose a new password:\n"
                f"{_web_link(settings, '/reset-password', raw)}\n\n"
                "It works once and expires in 1 hour.\n"
                "If you did not ask for this, ignore this email."
            ),
        )
    )


def confirm_password_reset(session: Session, *, raw_token: str, new_password: str) -> None:
    token = _consume_token(session, raw_token, PURPOSE_RESET)
    user = session.get(User, token.user_id)
    if user is None or not user.is_active:
        raise InvalidTokenError("This link is invalid or has expired. Request a new one.")
    validate_password(new_password, user.email)
    user.password_hash = hash_password(new_password)
    if user.email_verified_at is None:  # receiving the email proves ownership
        user.email_verified_at = utcnow()
    revoke_all_sessions(session, user.id)
    session.commit()


def change_password(
    session: Session,
    *,
    ctx: AuthContext,
    current_password: str,
    new_password: str,
    otp: str | None = None,
) -> None:
    user = ctx.user
    if not verify_password(user.password_hash, current_password):
        raise InvalidCredentialsError("Current password is incorrect.", code="wrong_password")
    two_factor_service.require_code(session, user, otp)
    validate_password(new_password, user.email)
    user.password_hash = hash_password(new_password)
    revoke_all_sessions(session, user.id, except_session_id=ctx.session_id)
    session.commit()


def update_display_name(session: Session, user: User, display_name: str) -> User:
    user.display_name = display_name
    session.commit()
    return user


def deactivate_account(
    session: Session, *, user: User, password: str, otp: str | None = None
) -> None:
    if user.login_id is not None:
        raise ForbiddenError(
            "Your institution manages this login. Ask them to close it.", code="seat_managed"
        )
    if not verify_password(user.password_hash, password):
        raise InvalidCredentialsError("Password is incorrect.", code="wrong_password")
    two_factor_service.require_code(session, user, otp)
    user.is_active = False
    revoke_all_sessions(session, user.id)
    session.commit()


def get_user(session: Session, user_id: uuid.UUID) -> User:
    user = session.get(User, user_id)
    if user is None:
        raise NotFoundError("User not found", code="user_not_found")
    return user


def _find_google_user(session: Session, identity: GoogleIdentity) -> User | None:
    user = session.scalar(select(User).where(User.google_sub == identity.sub))
    if user is None:
        user = session.scalar(select(User).where(User.email == identity.email))
    return user


def google_sign_in(
    session: Session,
    *,
    identity: GoogleIdentity,
    ip: str | None,
    user_agent: str | None,
    settings: Settings,
) -> tuple[User, str] | None:
    """Sign in a verified Google identity. None when that email has no account yet."""
    user = _find_google_user(session, identity)
    if user is None:
        return None
    if not user.is_active or user.deleted_at is not None:
        raise InvalidCredentialsError("Google sign-in failed. Try again.")
    if user.google_sub is not None and user.google_sub != identity.sub:
        raise InvalidCredentialsError("Google sign-in failed. Try again.")
    if two_factor_service.is_enabled(user):
        # Google would skip the second step this account asked for.
        raise ForbiddenError(
            "This account uses two-factor sign-in. Sign in with your email, password and code.",
            code="use_password_sign_in",
        )
    if user.email_verified_at is None:
        # Someone may have signed up with this address and a password of their own without ever
        # proving it is theirs. Google proves it is this person, so the password goes.
        user.email_verified_at = utcnow()
        user.password_hash = hash_password(new_token())
        revoke_all_sessions(session, user.id)
    if user.google_sub is None:
        user.google_sub = identity.sub
    raw = _open_session(session, user, ip=ip, user_agent=user_agent, settings=settings)
    return user, raw


def google_complete(
    session: Session,
    *,
    identity: GoogleIdentity,
    display_name: str,
    profile: ProfileFields,
    ip: str | None,
    user_agent: str | None,
    settings: Settings,
) -> tuple[User, str]:
    """Create the account for a verified Google identity that had none, and sign it in."""
    check_profile(profile)
    password_hash = hash_password(new_token())  # nobody knows it; they can reset it later
    user = User(
        email=identity.email,
        password_hash=password_hash,
        display_name=display_name,
        email_verified_at=utcnow(),  # Google already verified the address
        google_sub=identity.sub,
        roles=[UserRole(role=Role.LEARNER)],
    )
    _apply_profile(user, profile)
    session.add(user)
    try:
        session.flush()
        session.commit()
    except IntegrityError:  # registered in the meantime: just sign them in
        session.rollback()
        signed_in = google_sign_in(
            session, identity=identity, ip=ip, user_agent=user_agent, settings=settings
        )
        if signed_in is None:
            raise
        return signed_in
    raw = _open_session(session, user, ip=ip, user_agent=user_agent, settings=settings)
    return user, raw
