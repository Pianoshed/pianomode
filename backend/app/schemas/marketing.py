import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Subject = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Body = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)]
AudienceName = Literal["subscribers", "lapsed", "free", "everyone"]


class AudienceOut(BaseModel):
    code: AudienceName
    label: str
    count: int


class AudiencesOut(BaseModel):
    audiences: list[AudienceOut]


class DraftIn(BaseModel):
    subject: Subject
    body: Body


class CampaignIn(DraftIn):
    audience: AudienceName


class CampaignOut(BaseModel):
    id: uuid.UUID
    subject: str
    body: str
    audience: str
    status: Literal["queued", "sending", "done", "failed"]
    total: int
    sent: int
    failed: int
    created_by_email: str
    created_at: datetime
    finished_at: datetime | None


class CampaignList(BaseModel):
    campaigns: list[CampaignOut]


class UnsubscribeOut(BaseModel):
    ok: bool = Field(default=True)
