"""The plans on sale. Prices are in the currency's minor unit (kobo for naira, cents for dollars),
the unit Paystack charges in. The field names say "kobo" for historical reasons; for USD read cents.

Change a price here and nothing else. Past payments keep the amount that was actually paid.

Each currency has its own fixed price list (not a live exchange rate), so a price never moves
under the customer. Which currencies are OFFERED is the PIANO_PAYSTACK_CURRENCIES setting: your
Paystack account must have a currency enabled before you list it there.
"""

from dataclasses import dataclass, field
from typing import Literal

CURRENCY = "NGN"  # the home currency: what every price below is written in, and the default
SUPPORTED_CURRENCIES: tuple[str, ...] = ("NGN", "USD", "GHS", "ZAR", "KES")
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
    # Prices in other currencies, in that currency's minor unit: {"USD": {"month": 1000, ...}}.
    # A period missing here is not sold in that currency.
    foreign: dict[str, dict[str, int]] = field(default_factory=dict)

    def price(self, period: str, currency: str = CURRENCY) -> int | None:
        """Minor units for one `period` in `currency`, or None if not sold that way."""
        if currency != CURRENCY:
            return self.foreign.get(currency, {}).get(period)
        if period == "month":
            return self.monthly_kobo
        if period == "week":
            return self.weekly_kobo
        if period == "day":
            return self.daily_kobo
        return None

    def currencies(self) -> list[str]:
        return [CURRENCY, *self.foreign]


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
            foreign={
                "USD": {"month": 10_00, "week": 3_50, "day": 1_50},
                "GHS": {"month": 120_00, "week": 40_00, "day": 18_00},
                "ZAR": {"month": 190_00, "week": 65_00, "day": 28_00},
                "KES": {"month": 1_300_00, "week": 450_00, "day": 200_00},
            },
        ),
        Plan(
            "institution_10",
            "Institution, 10 people",
            "institution",
            10,
            80_000 * 100,
            foreign={
                "USD": {"month": 55_00},
                "GHS": {"month": 650_00},
                "ZAR": {"month": 1_000_00},
                "KES": {"month": 7_000_00},
            },
        ),
        Plan(
            "institution_20",
            "Institution, 20 people",
            "institution",
            20,
            150_000 * 100,
            foreign={
                "USD": {"month": 100_00},
                "GHS": {"month": 1_200_00},
                "ZAR": {"month": 1_800_00},
                "KES": {"month": 13_000_00},
            },
        ),
    )
}


def get_plan(code: str) -> Plan | None:
    return PLANS.get(code)


def period_days(period: str, month_days: int) -> int:
    """Days of access one `period` buys. `month_days` is settings.billing_period_days."""
    return month_days if period == "month" else FIXED_PERIOD_DAYS[period]


SYMBOLS = {"NGN": "NGN ", "USD": "$", "GHS": "GHS ", "ZAR": "R", "KES": "KES "}


def format_money(minor: int, currency: str) -> str:
    """12345, "USD" -> "$123.45"; 1500000, "NGN" -> "NGN 15,000"."""
    whole, rest = divmod(minor, 100)
    return f"{SYMBOLS.get(currency, currency + ' ')}{whole:,}" + (f".{rest:02d}" if rest else "")
