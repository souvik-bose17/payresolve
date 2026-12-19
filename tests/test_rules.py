from datetime import date, datetime, timezone

from payresolve import rules


def test_transfer_due_next_day_and_merchant_in_five():
    paid = datetime(2026, 12, 28, 6, tzinfo=timezone.utc)
    assert rules.deadline("transfer", paid) == date(2026, 12, 29)
    assert rules.deadline("merchant", paid) == date(2027, 1, 2)


def test_payment_date_uses_indian_time():
    # 20:00 UTC on the 10th is 01:30 on the 11th in India.
    assert rules.deadline("transfer", datetime(2026, 12, 10, 20, tzinfo=timezone.utc)) == date(2026, 12, 12)


def test_compensation_starts_the_day_after_the_deadline():
    due = date(2026, 12, 11)
    assert rules.compensation(due, date(2026, 12, 10)) == 0
    assert rules.compensation(due, due) == 0
    assert rules.compensation(due, date(2026, 12, 14)) == 300
