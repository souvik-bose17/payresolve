"""Case rules: what each payment event or staff action does to a case."""
from datetime import date, datetime, timezone

from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import rules
from .db import Case, Event, Job, Log, utcnow


class ActionError(ValueError):
    """A staff action that is not allowed. The message is shown on screen."""


def log(case: Case, message: str, actor: str = "System") -> None:
    case.logs.append(Log(actor=actor, message=message))


def queue(case: Case, kind: str) -> None:
    if all(job.kind != kind for job in case.jobs):
        case.jobs.append(Job(kind=kind))


def locked_case(db: Session, **where) -> Case | None:
    return db.scalar(select(Case).filter_by(**where).with_for_update())


def resolve(case: Case, resolution: str, settled_on: date | None, actor: str) -> None:
    case.status, case.resolution, case.settled_on = "Resolved", resolution, settled_on
    log(case, f"Case resolved: {resolution.lower()}.", actor)
    queue(case, "email_resolved")
    queue(case, "close_ticket")


def set_debited(case: Case, debited: bool, actor: str) -> None:
    if case.status != "Checking":
        raise ActionError("The debit has already been checked for this case.")
    case.debited = debited
    if debited:
        case.status = "Refund due"
        log(case, f"Bank confirmed the customer was debited. Refund due by {case.deadline:%d %b %Y}.", actor)
        queue(case, "email_refund_due")
    else:
        resolve(case, "Not debited", None, actor)


def mark_returned(case: Case, returned_on: date, today: date, actor: str) -> None:
    if case.status != "Refund due":
        raise ActionError("Only a case with a refund due can be marked as returned.")
    if returned_on < rules.indian_date(case.paid_at):
        raise ActionError("The return date is before the payment date.")
    if returned_on > today:
        raise ActionError("The return date is in the future.")
    resolve(case, "Money returned", returned_on, actor)
    owed = rules.compensation(case.deadline, returned_on)
    if owed:
        log(case, f"Returned {rules.days_late(case.deadline, returned_on)} day(s) late. Compensation due: Rs {owed}.")


def compensation_owed(case: Case, today: date) -> int:
    if not case.debited or case.resolution == "Paid late":
        return 0
    return rules.compensation(case.deadline, case.settled_on or today)


def handle_event(db: Session, event_id: str, body: dict) -> str:
    """Apply one verified webhook. Returns a short outcome. The caller commits."""
    kind = str(body.get("event", ""))
    payload = body.get("payload") or {}
    payment = (payload.get("payment") or {}).get("entity") or {}
    refund = (payload.get("refund") or {}).get("entity") or {}
    payment_id = payment.get("id") or refund.get("payment_id")

    # Two events for one payment can arrive at the same moment. Handle them one at a time.
    if payment_id and db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": payment_id})

    event = Event(id=event_id, type=kind, payment_id=payment_id)
    try:
        with db.begin_nested():
            db.add(event)
    except IntegrityError:
        return "duplicate"

    if kind == "payment.failed":
        event.outcome = _payment_failed(db, payment)
    elif kind == "payment.captured":
        event.outcome = _payment_captured(db, payment)
    elif kind == "refund.processed":
        event.outcome = _refund_processed(db, refund)
    else:
        event.outcome = "ignored"
    return event.outcome


def _payment_failed(db: Session, payment: dict) -> str:
    payment_id, amount, created = payment.get("id"), payment.get("amount"), payment.get("created_at")
    if not payment_id or not isinstance(amount, int) or not isinstance(created, int):
        return "ignored: payment details missing"
    # Events can arrive out of order, so a success may already be recorded.
    if db.scalar(select(Event.id).where(Event.payment_id == payment_id, Event.type == "payment.captured")):
        return "ignored: payment already succeeded"
    notes = payment.get("notes") if isinstance(payment.get("notes"), dict) else {}
    paid_at = datetime.fromtimestamp(created, timezone.utc)
    pay_kind = notes.get("payment_type") if notes.get("payment_type") in rules.DAYS_ALLOWED else "merchant"
    case = Case(
        payment_id=payment_id, order_id=payment.get("order_id"), amount_paise=amount, kind=pay_kind,
        customer_email=payment.get("email") or None,
        failure_reason=str(payment.get("error_description") or "No reason given")[:300],
        paid_at=paid_at, deadline=rules.deadline(pay_kind, paid_at), status="Checking",
    )
    try:
        with db.begin_nested():
            db.add(case)
    except IntegrityError:
        return "ignored: case exists"
    log(case, f"Payment failed: {case.failure_reason}")
    queue(case, "ticket")
    queue(case, "email_failed")
    # A test payment cannot debit anyone. This note stands in for the bank's answer.
    if notes.get("simulated_debit") in ("yes", "no"):
        set_debited(case, notes["simulated_debit"] == "yes", "Simulated bank")
    return "case opened"


def _payment_captured(db: Session, payment: dict) -> str:
    case = locked_case(db, payment_id=payment.get("id"))
    if case is None:
        return "ignored: no case"
    if case.is_open:
        resolve(case, "Paid late", None, "Razorpay")
        return "case resolved"
    if case.resolution == "Money returned":
        case.needs_review = True
        log(case, "Payment succeeded after the money was returned. A person must check for a double refund.", "Razorpay")
        queue(case, "escalate")
        return "sent for review"
    return "ignored: case already resolved"


def _refund_processed(db: Session, refund: dict) -> str:
    case = locked_case(db, payment_id=refund.get("payment_id"))
    if case is None:
        return "ignored: no case"
    if case.status != "Refund due" or refund.get("amount") != case.amount_paise:
        log(case, "Refund received, but the case was not waiting for this amount. No change made.", "Razorpay")
        return "noted"
    created = refund.get("created_at")
    moment = datetime.fromtimestamp(created, timezone.utc) if isinstance(created, int) else utcnow()
    resolve(case, "Money returned", rules.indian_date(moment), "Razorpay")
    return "case resolved"


def escalate_due_cases(db: Session, today: date) -> int:
    """Queue a Jira issue for every open case that has reached its deadline day."""
    cases = db.scalars(select(Case).where(Case.status != "Resolved", Case.deadline <= today).with_for_update(skip_locked=True)).all()
    count = 0
    for case in cases:
        if all(job.kind != "escalate" for job in case.jobs):
            queue(case, "escalate")
            log(case, "Deadline reached. Escalation queued.")
            count += 1
    return count
