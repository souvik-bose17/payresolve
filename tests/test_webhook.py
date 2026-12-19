from concurrent.futures import ThreadPoolExecutor
import os

import pytest
from conftest import at, make_payment, send
from sqlalchemy import select

from payresolve.db import Case, Event


def only_case(client):
    with client.sessions() as db:
        return db.scalars(select(Case)).one()


def test_wrong_signature_is_rejected(client):
    assert send(client, "payment.failed", make_payment(), secret="wrong").status_code == 401
    with client.sessions() as db:
        assert db.scalars(select(Event)).all() == []


def test_failed_payment_opens_a_case(client):
    assert send(client, "payment.failed", make_payment()).json() == {"outcome": "case opened"}
    case = only_case(client)
    assert (case.status, case.kind, case.amount_paise, str(case.deadline)) == ("Checking", "merchant", 250000, "2026-12-15")


def test_same_event_twice_opens_one_case(client):
    send(client, "payment.failed", make_payment())
    assert send(client, "payment.failed", make_payment()).json()["outcome"] == "duplicate"
    only_case(client)


def test_different_event_for_same_payment_opens_one_case(client):
    send(client, "payment.failed", make_payment(), "evt_1")
    assert send(client, "payment.failed", make_payment(), "evt_2").json()["outcome"] == "ignored: case exists"
    only_case(client)


def test_success_after_failure_resolves_the_case(client):
    send(client, "payment.failed", make_payment(), "evt_1")
    send(client, "payment.captured", make_payment(), "evt_2")
    assert only_case(client).resolution == "Paid late"


def test_success_that_arrives_first_prevents_a_case(client):
    send(client, "payment.captured", make_payment(), "evt_1")
    assert send(client, "payment.failed", make_payment(), "evt_2").json()["outcome"] == "ignored: payment already succeeded"


def test_success_after_refund_needs_a_person(client):
    send(client, "payment.failed", make_payment(simulated_debit="yes"), "evt_1")
    refund = {"payment_id": "pay_1", "amount": 250000, "created_at": at(12)}
    assert send(client, "refund.processed", refund, "evt_2", kind="refund").json()["outcome"] == "case resolved"
    assert send(client, "payment.captured", make_payment(), "evt_3").json()["outcome"] == "sent for review"
    assert only_case(client).needs_review


def test_partial_refund_does_not_close_the_case(client):
    send(client, "payment.failed", make_payment(simulated_debit="yes"), "evt_1")
    send(client, "refund.processed", {"payment_id": "pay_1", "amount": 100, "created_at": at(12)}, "evt_2", kind="refund")
    assert only_case(client).status == "Refund due"


@pytest.mark.parametrize("body", [{"id": "pay_1"}, {}, {"id": "pay_1", "amount": "x", "created_at": 1}])
def test_incomplete_payment_is_ignored_safely(client, body):
    assert send(client, "payment.failed", body).status_code == 200


@pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL", "").startswith("postgresql"), reason="needs PostgreSQL")
def test_events_arriving_together_leave_one_consistent_case(client):
    jobs = [("payment.failed", f"f{i}") for i in range(8)] + [("payment.captured", f"c{i}") for i in range(8)]
    with ThreadPoolExecutor(16) as pool:
        replies = list(pool.map(lambda j: send(client, j[0], make_payment(), j[1]), jobs))
    assert {r.status_code for r in replies} == {200}
    with client.sessions() as db:
        cases = db.scalars(select(Case)).all()
        assert len(cases) <= 1 and all(c.resolution == "Paid late" for c in cases)
