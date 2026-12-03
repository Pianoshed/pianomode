"""Marketing emails an administrator sends to a group of people.

Rules this module keeps, because marketing mail is regulated (NDPA, GDPR, CAN-SPAM):
- Only people who opted in (`users.marketing_emails`), have a verified email and an open account.
- Every email carries a working unsubscribe link and the one-click `List-Unsubscribe` header.
- Each person is emailed at most once per campaign (`marketing_deliveries`), so a retry is safe.

Sending happens in a background job (`send_campaign`), not in the web request: a few thousand
emails take minutes.
"""

import hashlib
import hmac
import html
import logging
import re
import time
import uuid
from dataclasses import dataclass
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError, ConflictError, NotFoundError
from app.models.base import utcnow
from app.models.billing import Institution, Subscription
from app.models.marketing import MarketingCampaign, MarketingDelivery
from app.models.user import User
from app.services import admin_service
from app.services.email import EmailMessage, EmailSender
from app.services.plans import TRIAL_PLAN

logger = logging.getLogger("app.marketing")

Audience = Literal["subscribers", "lapsed", "free", "everyone"]
AUDIENCES: dict[str, str] = {
    "subscribers": "Subscribers: a plan that is running now",
    "lapsed": "Lapsed: had a plan that has ended",
    "free": "Free: never subscribed",
    "everyone": "Everyone who opted in",
}
MAX_SUBJECT = 200
MAX_BODY = 20_000


# ---------------------------------------------------------------- unsubscribe tokens


def _sign(user_id: uuid.UUID, settings: Settings) -> str:
    mac = hmac.new(settings.secret_key.encode(), f"unsub:{user_id}".encode(), hashlib.sha256)
    return mac.hexdigest()[:32]


def unsubscribe_token(user_id: uuid.UUID, settings: Settings) -> str:
    """Stateless and permanent: a link in an old email must keep working."""
    return f"{user_id.hex}.{_sign(user_id, settings)}"


def user_from_token(session: Session, token: str, settings: Settings) -> User | None:
    head, _, sig = token.partition(".")
    try:
        user_id = uuid.UUID(hex=head)
    except ValueError:
        return None
    if not hmac.compare_digest(sig, _sign(user_id, settings)):
        return None
    return session.get(User, user_id)


def unsubscribe(session: Session, token: str, settings: Settings) -> bool:
    """Turn marketing off for the person the token belongs to. False if the token is not valid."""
    user = user_from_token(session, token, settings)
    if user is None:
        return False
    if user.marketing_emails:
        user.marketing_emails = False
        session.commit()
    return True


# ---------------------------------------------------------------- who gets it


def _live_user_ids(now) -> object:  # type: ignore[no-untyped-def]
    """People whose own plan is running, plus owners of an institution whose plan is running."""
    own = select(Subscription.user_id).where(
        Subscription.user_id.is_not(None),
        Subscription.plan_code != TRIAL_PLAN,
        Subscription.current_period_end > now,
    )
    owners = (
        select(Institution.owner_id)
        .join(Subscription, Subscription.institution_id == Institution.id)
        .where(Subscription.current_period_end > now, Institution.is_active.is_(True))
    )
    return own.union(owners)


def _ever_paid_user_ids() -> object:  # type: ignore[no-untyped-def]
    own = select(Subscription.user_id).where(
        Subscription.user_id.is_not(None), Subscription.plan_code != TRIAL_PLAN
    )
    owners = (
        select(Institution.owner_id)
        .join(Subscription, Subscription.institution_id == Institution.id)
    )
    return own.union(owners)


def recipients_query(audience: str):  # type: ignore[no-untyped-def]
    if audience not in AUDIENCES:
        raise ConflictError("Choose who to send this to.", code="invalid_audience")
    now = utcnow()
    stmt = select(User).where(
        User.deleted_at.is_(None),
        User.is_active.is_(True),
        User.email.is_not(None),
        User.email_verified_at.is_not(None),
        User.marketing_emails.is_(True),
    )
    if audience == "subscribers":
        stmt = stmt.where(User.id.in_(_live_user_ids(now)))
    elif audience == "lapsed":
        stmt = stmt.where(User.id.in_(_ever_paid_user_ids()), User.id.not_in(_live_user_ids(now)))
    elif audience == "free":
        stmt = stmt.where(User.id.not_in(_ever_paid_user_ids()))
    return stmt


def audience_counts(session: Session) -> dict[str, int]:
    return {
        a: int(
            session.scalar(select(func.count()).select_from(recipients_query(a).subquery())) or 0
        )
        for a in AUDIENCES
    }


# ---------------------------------------------------------------- the message

_URL = re.compile(r"(https?://[^\s<]+)")


def _first_name(user: User) -> str:
    return (user.display_name or "").strip().split(" ")[0] or "there"


def _fill(text: str, user: User) -> str:
    return text.replace("{name}", _first_name(user))


def _html_paragraphs(text: str) -> str:
    out = []
    for block in re.split(r"\n\s*\n", text.strip()):
        safe = html.escape(block).replace("\n", "<br>")
        safe = _URL.sub(r'<a href="\1">\1</a>', safe)
        out.append(f'<p style="margin:0 0 16px">{safe}</p>')
    return "".join(out)


def render(
    user: User, subject: str, body: str, settings: Settings, *, test: bool = False
) -> EmailMessage:
    """The email for one person: their name filled in, and their own unsubscribe link."""
    assert user.email is not None
    token = unsubscribe_token(user.id, settings)
    web = settings.public_web_url.rstrip("/")
    page = f"{web}/unsubscribe?token={token}"
    one_click = f"{web}/api/v1/marketing/unsubscribe?token={token}"
    text = _fill(body, user).strip()
    footer_text = (
        "\n\n--\nYou get this because you chose to hear from Piano Platform.\n"
        f"Unsubscribe: {page}"
    )
    footer_html = (
        '<p style="margin:24px 0 0;font-size:12px;color:#666">'
        "You get this because you chose to hear from Piano Platform. "
        f'<a href="{html.escape(page)}">Unsubscribe</a></p>'
    )
    html_body = (
        '<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;'
        'font-size:16px;line-height:1.5;color:#111;max-width:560px">'
        f"{_html_paragraphs(text)}{footer_html}</div>"
    )
    return EmailMessage(
        to=user.email,
        subject=("[Test] " if test else "") + _fill(subject, user).strip(),
        body=text + footer_text,
        html=html_body,
        headers={
            "List-Unsubscribe": f"<{one_click}>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
    )


def send_test(
    sender: EmailSender, actor: User, subject: str, body: str, settings: Settings
) -> None:
    """Send the draft to the administrator only, to see it as a reader would."""
    if actor.email is None:
        raise ConflictError("Your account has no email to send a test to.", code="no_email")
    sender.send(render(actor, subject, body, settings, test=True))


# ---------------------------------------------------------------- campaigns


def create_campaign(
    session: Session, actor: User, *, audience: str, subject: str, body: str
) -> MarketingCampaign:
    subject, body = subject.strip(), body.strip()
    if not subject or not body:
        raise ConflictError("Write a subject and a message first.", code="empty_message")
    total = int(
        session.scalar(select(func.count()).select_from(recipients_query(audience).subquery()))
        or 0
    )
    if total == 0:
        raise ConflictError(
            "Nobody in that group has opted in to marketing emails.", code="no_recipients"
        )
    campaign = MarketingCampaign(
        subject=subject,
        body=body,
        audience=audience,
        status="queued",
        total=total,
        created_by_id=actor.id,
        created_by_email=actor.email or actor.display_name,
    )
    session.add(campaign)
    admin_service.record(
        session, actor, "marketing_email_sent", None, subject=subject[:120],
        audience=audience, recipients=total,
    )
    session.commit()
    return campaign


def get_campaign(session: Session, campaign_id: uuid.UUID) -> MarketingCampaign:
    campaign = session.get(MarketingCampaign, campaign_id)
    if campaign is None:
        raise NotFoundError("No such campaign.", code="campaign_not_found")
    return campaign


def list_campaigns(session: Session, limit: int = 25) -> list[MarketingCampaign]:
    return list(
        session.scalars(
            select(MarketingCampaign)
            .order_by(MarketingCampaign.created_at.desc())
            .limit(max(1, min(limit, 100)))
        )
    )


def prepare_retry(session: Session, campaign_id: uuid.UUID) -> MarketingCampaign:
    campaign = get_campaign(session, campaign_id)
    if campaign.status in {"queued", "sending"}:
        raise ConflictError("This campaign is still being sent.", code="campaign_running")
    campaign.status = "queued"
    session.commit()
    return campaign


def mark_failed(session: Session, campaign_id: uuid.UUID) -> None:
    campaign = session.get(MarketingCampaign, campaign_id)
    if campaign is not None:
        campaign.status = "failed"
        campaign.finished_at = utcnow()
        session.commit()


@dataclass(frozen=True)
class RunResult:
    sent: int
    failed: int
    skipped: int


def send_campaign(
    session: Session,
    sender: EmailSender,
    settings: Settings,
    campaign_id: uuid.UUID,
    *,
    sleep=time.sleep,  # type: ignore[no-untyped-def]  # tests pass a no-op
) -> RunResult:
    """Email everyone in the campaign's group who has not had it yet.

    Safe to run again: people already in `marketing_deliveries` are skipped, so a retry only
    picks up those who failed (or who opted in since, which is not sent: the group is fixed to
    who was eligible now, and anyone who has since unsubscribed is skipped).
    """
    campaign = session.get(MarketingCampaign, campaign_id)
    if campaign is None:
        return RunResult(0, 0, 0)
    campaign.status = "sending"
    campaign.started_at = campaign.started_at or utcnow()
    session.commit()

    done = set(
        session.scalars(
            select(MarketingDelivery.user_id).where(MarketingDelivery.campaign_id == campaign.id)
        )
    )
    users = list(session.scalars(recipients_query(campaign.audience).order_by(User.created_at)))
    pause = 1.0 / settings.marketing_send_per_second if settings.marketing_send_per_second > 0 else 0
    sent = failed = skipped = 0
    for user in users:
        if user.id in done:
            skipped += 1
            continue
        try:
            sender.send(render(user, campaign.subject, campaign.body, settings))
        except AppError:
            failed += 1  # no delivery row, so a retry tries this person again
            continue
        session.add(MarketingDelivery(campaign_id=campaign.id, user_id=user.id))
        try:
            session.commit()
            sent += 1
        except IntegrityError:  # another worker sent it a moment ago
            session.rollback()
            skipped += 1
        if pause:
            sleep(pause)

    delivered = int(
        session.scalar(
            select(func.count())
            .select_from(MarketingDelivery)
            .where(MarketingDelivery.campaign_id == campaign.id)
        )
        or 0
    )
    campaign = session.get(MarketingCampaign, campaign_id)
    assert campaign is not None
    campaign.sent = delivered
    campaign.failed = failed
    campaign.status = "done"
    campaign.finished_at = utcnow()
    session.commit()
    logger.info("Marketing campaign %s: sent=%s failed=%s skipped=%s", campaign.id, sent, failed, skipped)
    return RunResult(sent, failed, skipped)
