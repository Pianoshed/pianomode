"""The plans on sale. Prices are in kobo (1 naira = 100 kobo), the unit Paystack charges in.

Change a price here and nothing else. Past payments keep the amount that was actually paid.
"""

from dataclasses import dataclass
from typing import Literal

CURRENCY = "NGN"
MAX_MONTHS = 12
TRIAL_PLAN = "trial"

# How long people can pay for, per billing period. "month" is the settings' billing_period_days
# (30). `Payment.months` holds the NUMBER of periods bought, whatever the period is.
Period = Literal["day", "week", "month"]
PERIODS: tuple[Period, ...] = ("day", "week", "month")
FIXED_PERIOD_DAYS: dict[str, int] = {"day": 1, "week": 7}
MAX_UNITS: dict[str, int] = {"day": 30, "week": 12, "month": MAX_MONTHS}


@dataclass(frozen=True)
class Plan:
    code: str
    name: str
    kind: Literal["individual", "institution"]
    seats: int | None  # people who can have their own login; None for individual plans
    monthly_kobo: int
    # Short passes. None = not sold by the day / week (institution plans are monthly only).
    daily_kobo: int | None = None
    weekly_kobo: int | None = None

    def price(self, period: str) -> int | None:
        """Kobo for one `period`, or None if this plan is not sold that way."""
        if period == "month":
            return self.monthly_kobo
        if period == "week":
            return self.weekly_kobo
        if period == "day":
            return self.daily_kobo
        return None


PLANS: dict[str, Plan] = {
    p.code: p
    for p in (
        Plan(
            "individual",
            "Individual",
            "individual",
            None,
            15_000 * 100,
            daily_kobo=2_000 * 100,
            weekly_kobo=5_000 * 100,
        ),
        Plan("institution_10", "Institution, 10 people", "institution", 10, 80_000 * 100),
        Plan("institution_20", "Institution, 20 people", "institution", 20, 150_000 * 100),
    )
}


def get_plan(code: str) -> Plan | None:
    return PLANS.get(code)


def period_days(period: str, month_days: int) -> int:
    """Days of access one `period` buys. `month_days` is settings.billing_period_days."""
    return month_days if period == "month" else FIXED_PERIOD_DAYS[period]
