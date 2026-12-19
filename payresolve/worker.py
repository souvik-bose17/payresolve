"""Background worker: sends queued work to outside systems and checks deadlines."""
import logging
import threading
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from . import rules
from .cases import escalate_due_cases, log
from .config import Settings
from .db import Case, Job, make_sessions, utcnow
from .integrations import Integrations, PermanentError, TemporaryError

logger = logging.getLogger("payresolve.worker")
MAX_ATTEMPTS = 6


def rupees(paise: int) -> str:
    return f"Rs {paise / 100:,.2f}"


def retry_delay(attempts: int) -> timedelta:
    return timedelta(seconds=min(30 * 4 ** (attempts - 1), 6 * 3600))  # 30s, 2m, 8m, 32m, 2h


def run_job(case: Case, kind: str, api: Integrations) -> str:
    """Do one job and return what happened. Out-of-date messages are skipped."""
    amount = rupees(case.amount_paise)
    if kind == "ticket":
        if case.hubspot_ticket_id:
            return "Ticket already exists"
        case.hubspot_ticket_id, detail = api.create_ticket(
            f"{case.ref}: failed payment of {amount}",
            f"Payment {case.payment_id} failed.\nReason: {case.failure_reason}\nRefund deadline: {case.deadline:%d %b %Y}",
            case.customer_email)
        return detail
    if kind == "close_ticket":
        if not case.hubspot_ticket_id:
            opening = next((j for j in case.jobs if j.kind == "ticket"), None)
            if opening and opening.state in ("Waiting", "Failed"):
                raise TemporaryError("Waiting for the ticket to be created")
            return "Skipped: there is no HubSpot ticket"
        return api.close_ticket(case.hubspot_ticket_id)[1]
    if kind == "escalate":
        if case.jira_key:
            return "Issue already exists"
        if not case.is_open and not case.needs_review:
            return "Skipped: case was resolved first"
        reason = "Possible double refund" if case.needs_review else "Refund deadline reached"
        case.jira_key, detail = api.create_issue(f"{case.ref}: {reason.lower()} ({amount})", [
            reason, f"Payment: {case.payment_id}", f"Status: {case.status}", f"Deadline: {case.deadline:%d %b %Y}",
            f"HubSpot ticket: {case.hubspot_ticket_id or 'none'}"])
        return detail
    if kind.startswith("email_"):
        if not case.customer_email:
            return "Skipped: no email address"
        if kind != "email_resolved" and not case.is_open:
            return "Skipped: case was resolved first"
        if kind == "email_failed" and case.status == "Refund due":
            return "Skipped: refund email replaces it"
        subject, text = email_text(case, kind)
        return api.send_email(case.customer_email, subject, text)[1]
    raise PermanentError(f"Unknown job: {kind}")


def email_text(case: Case, kind: str) -> tuple[str, str]:
    amount, ref = rupees(case.amount_paise), case.ref
    if kind == "email_failed":
        return (f"Your payment of {amount} didn't go through",
                f"Your payment of {amount} failed. We're checking whether the money left your account.\n\nYou don't need to do anything. Your reference is {ref}.")
    if kind == "email_refund_due":
        return (f"Your {amount} will be returned by {case.deadline:%d %b %Y}",
                f"Your payment of {amount} failed after the money left your account. It should be back by {case.deadline:%d %b %Y}.\n\nYour reference is {ref}.")
    endings = {
        "Money returned": ("has been returned", f"Your {amount} was returned on {case.settled_on:%d %b %Y}." if case.settled_on else ""),
        "Not debited": ("wasn't taken", f"We checked your failed payment of {amount}. No money left your account, so it's safe to try again."),
        "Paid late": ("payment went through", f"Your payment of {amount} took longer than usual, but it has gone through. Please don't pay again."),
    }
    short, text = endings[case.resolution or ""]
    if case.settled_on and (owed := rules.compensation(case.deadline, case.settled_on)):
        text += f" It was late, so you're owed Rs {owed} in compensation."
    return f"Your {amount} {short}", f"{text}\n\nYour reference is {ref}."


def work_once(db: Session, api: Integrations, now: datetime | None = None) -> bool:
    """Run the next due job. Returns False when nothing is waiting."""
    now = now or utcnow()
    job = db.scalar(select(Job).where(Job.state == "Waiting", Job.run_at <= now)
                    .order_by(Job.id).limit(1).with_for_update(skip_locked=True))
    if job is None:
        db.rollback()
        return False
    case = db.scalar(select(Case).where(Case.id == job.case_id).with_for_update().execution_options(populate_existing=True))
    job.attempts += 1
    try:
        job.detail = run_job(case, job.kind, api)
        job.state = "Simulated" if job.detail.startswith("Simulated") else "Skipped" if job.detail.startswith("Skipped") else "Done"
    except TemporaryError as error:
        job.detail = str(error)
        if job.attempts >= MAX_ATTEMPTS:
            job.state = "Failed"
            log(case, f"Gave up on '{job.kind}' after {job.attempts} tries.")
        else:
            job.run_at = now + retry_delay(job.attempts)
    except PermanentError as error:
        job.detail, job.state = str(error), "Failed"
        log(case, f"'{job.kind}' failed and needs attention.")
    except Exception as error:  # A surprise must not block every other job.
        logger.exception("Unexpected error in job %s", job.id)
        job.detail, job.state = f"Unexpected error ({type(error).__name__})", "Failed"
        log(case, f"'{job.kind}' failed and needs attention.")
    db.commit()
    return True


def run_forever(sessions: sessionmaker, api: Integrations, stop: threading.Event) -> None:
    while not stop.is_set():
        try:
            with sessions() as db:
                escalate_due_cases(db, rules.indian_date(utcnow()))
                db.commit()
                while not stop.is_set() and work_once(db, api):
                    pass
        except Exception:
            logger.exception("Worker error. Trying again shortly.")
        stop.wait(3)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    config = Settings()
    run_forever(make_sessions(config.database_url), Integrations(config), threading.Event())
