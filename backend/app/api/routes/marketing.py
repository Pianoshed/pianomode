"""Marketing emails: administrators write and send them; anyone can unsubscribe from one."""

import logging
import uuid
from collections.abc import Callable
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from app.api.deps import SessionDep, SettingsDep, require_roles
from app.core.errors import NotFoundError, ServiceUnavailableError
from app.core.rate_limit import rate_limited
from app.models.marketing import MarketingCampaign
from app.models.user import Role, User
from app.schemas import marketing as s
from app.schemas.errors import ErrorResponse
from app.services import marketing_service
from app.services.email import EmailSender, get_email_sender

logger = logging.getLogger("app.marketing")

AdminUser = Depends(require_roles(Role.ADMIN))
SenderDep = Annotated[EmailSender, Depends(get_email_sender)]
HOUR = 3600


def get_dispatcher() -> Callable[[uuid.UUID], None]:
    """Hands a campaign to the background worker. Replaced in tests."""

    def dispatch(campaign_id: uuid.UUID) -> None:
        from app.workers.tasks import send_marketing_campaign

        send_marketing_campaign.delay(str(campaign_id))

    return dispatch


DispatchDep = Annotated[Callable[[uuid.UUID], None], Depends(get_dispatcher)]

admin = APIRouter(
    prefix="/api/v1/admin/marketing",
    tags=["admin-marketing"],
    dependencies=[AdminUser, Depends(rate_limited("admin-marketing", 120, 60, by_session=True))],
    responses={403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)

public = APIRouter(prefix="/api/v1/marketing", tags=["marketing"])


def _out(c: MarketingCampaign) -> s.CampaignOut:
    return s.CampaignOut(
        id=c.id,
        subject=c.subject,
        body=c.body,
        audience=c.audience,
        status=c.status,  # type: ignore[arg-type]
        total=c.total,
        sent=c.sent,
        failed=c.failed,
        created_by_email=c.created_by_email,
        created_at=c.created_at,
        finished_at=c.finished_at,
    )


def _hand_over(session: SessionDep, dispatch: Callable[[uuid.UUID], None], c: MarketingCampaign) -> None:
    try:
        dispatch(c.id)
    except Exception as exc:  # the queue (Redis) is unreachable
        logger.error("Could not queue campaign %s: %s", c.id, type(exc).__name__)
        marketing_service.mark_failed(session, c.id)
        raise ServiceUnavailableError(
            "Could not start sending. Check that the background worker and Redis are running.",
            code="queue_unavailable",
        ) from exc


@admin.get("/audiences", response_model=s.AudiencesOut)
def audiences(session: SessionDep) -> s.AudiencesOut:
    counts = marketing_service.audience_counts(session)
    return s.AudiencesOut(
        audiences=[
            s.AudienceOut(code=code, label=label, count=counts[code])  # type: ignore[arg-type]
            for code, label in marketing_service.AUDIENCES.items()
        ]
    )


@admin.post(
    "/test",
    status_code=204,
    dependencies=[Depends(rate_limited("admin-marketing-test", 30, HOUR, by_session=True))],
)
def send_test(
    body: s.DraftIn,
    settings: SettingsDep,
    sender: SenderDep,
    actor: User = AdminUser,
) -> Response:
    """Email the draft to yourself only."""
    marketing_service.send_test(sender, actor, body.subject, body.body, settings)
    return Response(status_code=204)


@admin.post(
    "/campaigns",
    status_code=202,
    response_model=s.CampaignOut,
    dependencies=[Depends(rate_limited("admin-marketing-send", 10, HOUR, by_session=True))],
)
def send_campaign(
    body: s.CampaignIn,
    session: SessionDep,
    dispatch: DispatchDep,
    actor: User = AdminUser,
) -> s.CampaignOut:
    """Queue a campaign. People are emailed in the background; watch its status in the list."""
    campaign = marketing_service.create_campaign(
        session, actor, audience=body.audience, subject=body.subject, body=body.body
    )
    _hand_over(session, dispatch, campaign)
    return _out(campaign)


@admin.get("/campaigns", response_model=s.CampaignList)
def campaigns(session: SessionDep, limit: int = Query(25, ge=1, le=100)) -> s.CampaignList:
    return s.CampaignList(
        campaigns=[_out(c) for c in marketing_service.list_campaigns(session, limit)]
    )


@admin.post("/campaigns/{campaign_id}/retry", status_code=202, response_model=s.CampaignOut)
def retry(campaign_id: uuid.UUID, session: SessionDep, dispatch: DispatchDep) -> s.CampaignOut:
    """Try again for the people who did not get it. Nobody gets it twice."""
    campaign = marketing_service.prepare_retry(session, campaign_id)
    _hand_over(session, dispatch, campaign)
    return _out(campaign)


@public.post(
    "/unsubscribe",
    response_model=s.UnsubscribeOut,
    dependencies=[Depends(rate_limited("unsubscribe", 30, 60))],
    responses={404: {"model": ErrorResponse}},
)
def unsubscribe(
    session: SessionDep, settings: SettingsDep, token: str = Query(min_length=10, max_length=200)
) -> s.UnsubscribeOut:
    """Opened from the link in a marketing email. No sign-in needed. Also the target of the
    mail apps' one-click unsubscribe button, which POSTs here."""
    if not marketing_service.unsubscribe(session, token, settings):
        raise NotFoundError("This unsubscribe link is not valid.", code="invalid_token")
    return s.UnsubscribeOut()
