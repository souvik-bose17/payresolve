from datetime import date, timedelta

from conftest import make_payment, send
from sqlalchemy import select

from payresolve.cases import escalate_due_cases
from payresolve.db import Case, Job, utcnow
from payresolve.integrations import PermanentError, TemporaryError
from payresolve.worker import MAX_ATTEMPTS, work_once


def run_all(client, api, now=None):
    with client.sessions() as db:
        while work_once(db, api, now):
            pass


def job(client, kind):
    with client.sessions() as db:
        return db.scalars(select(Job).where(Job.kind == kind)).one()


def test_ticket_and_refund_email_are_sent_once(client, api):
    send(client, "payment.failed", make_payment(simulated_debit="yes"))
    run_all(client, api)
    run_all(client, api)
    assert [c[0] for c in api.calls] == ["ticket", "email"]
    assert "will be returned by 15 Dec 2026" in api.calls[1][2]


def test_outage_is_retried_later(client, api):
    send(client, "payment.failed", make_payment())
    api.errors = [TemporaryError("down")]
    run_all(client, api)
    assert (job(client, "ticket").state, job(client, "ticket").attempts) == ("Waiting", 1)
    run_all(client, api, utcnow() + timedelta(minutes=1))
    assert job(client, "ticket").state == "Done"


def test_gives_up_after_the_last_attempt(client, api):
    send(client, "payment.failed", make_payment())
    api.errors = [TemporaryError("down")] * 50
    for day in range(MAX_ATTEMPTS):
        run_all(client, api, utcnow() + timedelta(days=day))
    assert (job(client, "ticket").state, job(client, "ticket").attempts) == ("Failed", MAX_ATTEMPTS)


def test_rejected_request_is_not_retried_but_staff_can_retry(client, api):
    send(client, "payment.failed", make_payment())
    api.errors = [PermanentError("bad token")]
    run_all(client, api)
    failed = job(client, "ticket")
    assert (failed.state, failed.attempts) == ("Failed", 1)
    reply = client.post(f"/cases/{failed.case_id}", data={"action": "retry", "job_id": failed.id},
                        auth=("asha", "pw"), headers={"Origin": "http://testserver"})
    assert reply.status_code == 200
    run_all(client, api)
    assert job(client, "ticket").state == "Done"


def test_old_emails_are_skipped_when_the_case_closes_first(client, api):
    send(client, "payment.failed", make_payment(), "evt_1")
    send(client, "payment.captured", make_payment(), "evt_2")
    run_all(client, api)
    emails = [c for c in api.calls if c[0] == "email"]
    assert len(emails) == 1 and "gone through" in emails[0][3]
    assert ("close", "501") in api.calls


def test_deadline_creates_one_jira_issue(client, api):
    send(client, "payment.failed", make_payment(simulated_debit="yes"))
    with client.sessions() as db:
        assert escalate_due_cases(db, date(2026, 12, 14)) == 0
        assert escalate_due_cases(db, date(2026, 12, 15)) == 1
        assert escalate_due_cases(db, date(2026, 12, 16)) == 0
        db.commit()
    run_all(client, api)
    assert len([c for c in api.calls if c[0] == "jira"]) == 1
    with client.sessions() as db:
        assert db.scalars(select(Case)).one().jira_key == "PAY-9"
