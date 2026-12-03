import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


Period = Literal["day", "week", "month"]


class PlanOut(BaseModel):
    code: str
    name: str
    kind: Literal["individual", "institution"]
    seats: int | None
    monthly_kobo: int
    daily_kobo: int | None = None
    weekly_kobo: int | None = None
    # Prices in the other enabled currencies (minor units): {"USD": {"month": 1000, ...}}
    prices: dict[str, dict[str, int]] = {}


class PlansOut(BaseModel):
    currency: str  # the home currency; the *_kobo fields are in it
    currencies: list[str] = []  # everything a person may pay in
    max_months: int
    max_units: dict[str, int] = {}
    plans: list[PlanOut]


class EntitlementOut(BaseModel):
    has_access: bool
    source: Literal["staff", "individual", "trial", "institution", "none"]
    plan_code: str | None
    ends_at: datetime | None
    days_left: int | None
    institution_name: str | None
    reason: str
    # "full" with a plan, trial, seat or staff role; "free" otherwise (a limited taste of the app)
    tier: Literal["full", "free"] = "full"


class StatusOut(BaseModel):
    entitlement: EntitlementOut
    can_purchase: bool  # false for institution seat accounts
    institution_role: Literal["owner", "seat"] | None


class CheckoutIn(BaseModel):
    plan: str = Field(min_length=1, max_length=32)
    # How many `period`s to buy (days, weeks or months; the limit per period is checked later).
    months: int = Field(default=1, ge=1, le=30)
    period: Period = "month"
    currency: str = Field(default="NGN", min_length=3, max_length=3)
    institution_name: Name | None = None
    save_card: bool = False  # "Renew automatically": keep the card (only if the server allows it)


class CheckoutOut(BaseModel):
    reference: str
    authorization_url: str
    amount_kobo: int  # minor units of `currency`
    currency: str = "NGN"


class VerifyIn(BaseModel):
    reference: str = Field(min_length=5, max_length=64)


class PaymentOut(BaseModel):
    reference: str
    plan_code: str
    months: int
    period: Period = "month"
    amount_kobo: int
    currency: str
    status: str
    kind: str = "purchase"
    refunded_kobo: int = 0
    created_at: datetime
    paid_at: datetime | None


class VerifyOut(BaseModel):
    payment: PaymentOut
    entitlement: EntitlementOut


class PaymentsOut(BaseModel):
    payments: list[PaymentOut]


class AdminGrantIn(BaseModel):
    email: EmailStr
    plan: str = Field(min_length=1, max_length=32)
    months: int = Field(default=1, ge=1, le=30)
    period: Period = "month"
    currency: str = Field(default="NGN", min_length=3, max_length=3)
    institution_name: Name | None = None


class SeatOut(BaseModel):
    id: uuid.UUID
    login_id: str
    name: str
    active: bool
    last_login_at: datetime | None


class InstitutionOut(BaseModel):
    name: str
    code: str
    plan_code: str | None
    seats_allowed: int
    seats_used: int
    ends_at: datetime | None
    subscription_live: bool
    seats: list[SeatOut]


class CreateSeatsIn(BaseModel):
    names: list[Name] = Field(min_length=1, max_length=20)


class CredentialOut(BaseModel):
    id: uuid.UUID
    login_id: str
    name: str
    password: str  # shown once; only a hash is stored


class CredentialsOut(BaseModel):
    credentials: list[CredentialOut]


class AdminUserOut(BaseModel):
    name: str
    email: str
    roles: list[str]
    is_active: bool


class AdminInstitutionOut(BaseModel):
    name: str
    code: str
    plan_code: str | None
    seats_allowed: int
    seats_used: int
    ends_at: datetime | None


class AdminLookupOut(BaseModel):
    found: bool
    user: AdminUserOut | None = None
    entitlement: EntitlementOut | None = None
    institution: AdminInstitutionOut | None = None


class AdminPaymentOut(PaymentOut):
    email: str | None
    name: str


class AdminPaymentsOut(BaseModel):
    payments: list[AdminPaymentOut]


class ReminderRunOut(BaseModel):
    sent: int
    failed: int
    skipped: int


class UpgradeQuoteOut(BaseModel):
    plan: str
    currency: str = "NGN"
    amount_kobo: int
    days_left: int
    from_plan: str
    seats: int


class RefundIn(BaseModel):
    reason: str = Field(min_length=3, max_length=200)
    # Leave both out to refund everything that is left. For a partial refund give the amount
    # returned (in kobo); the days of access taken back default to the same share of the plan.
    amount_kobo: int | None = Field(default=None, gt=0)
    cut_days: int | None = Field(default=None, ge=0, le=3650)
    # Needed when the refund is late or the person has been refunded before (see RefundCheckOut).
    # The override is kept in the audit log.
    override: bool = False


class RefundCheckOut(BaseModel):
    days_since_paid: int
    window_days: int  # 0 = no limit
    outside_window: bool
    prior_refunds: int
    repeat: bool
    needs_override: bool


class CardOut(BaseModel):
    available: bool  # false when the server has automatic renewal switched off
    has_card: bool
    brand: str | None = None
    last4: str | None = None
    exp_month: str | None = None
    exp_year: str | None = None
    auto_renew: bool = False
    failures: int = 0


class AutoRenewIn(BaseModel):
    enabled: bool
