"""Refund deadline and compensation rules. No database or network code here.

Source: RBI circular DPSS.CO.PD No.629/02.01.014/2019-20, 20 September 2019.
T is the calendar date of the payment, so dates are worked out in Indian time.
"""
from datetime import date, datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
DAYS_ALLOWED = {"transfer": 1, "merchant": 5}
COMPENSATION_PER_DAY = 100  # rupees


def indian_date(moment: datetime) -> date:
    if moment.tzinfo is None:  # SQLite drops the time zone; everything is stored in UTC.
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(IST).date()


def deadline(kind: str, paid_at: datetime) -> date:
    return indian_date(paid_at) + timedelta(days=DAYS_ALLOWED[kind])


def days_late(due: date, settled_on: date) -> int:
    return max(0, (settled_on - due).days)


def compensation(due: date, settled_on: date) -> int:
    return days_late(due, settled_on) * COMPENSATION_PER_DAY
