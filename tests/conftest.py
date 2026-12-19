import hashlib
import hmac
import json
import os
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from payresolve.app import create_app
from payresolve.config import Settings
from payresolve.db import Base

SECRET = "test-secret"


class FakeApi:
    """Records calls. Put exceptions in `errors` to make the next calls fail."""
    def __init__(self):
        self.calls, self.errors = [], []

    def _record(self, name, *args):
        if self.errors:
            raise self.errors.pop(0)
        self.calls.append((name, *args))

    def create_ticket(self, subject, content, email):
        self._record("ticket", subject, email)
        return "501", "Ticket 501 created"

    def close_ticket(self, ticket_id):
        self._record("close", ticket_id)
        return ticket_id, "closed"

    def send_email(self, to, subject, text):
        self._record("email", to, subject, text)
        return "m1", "Email sent"

    def create_issue(self, summary, lines):
        self._record("jira", summary)
        return "PAY-9", "Issue PAY-9 created"


@pytest.fixture
def api():
    return FakeApi()


@pytest.fixture
def client(api):
    url = os.getenv("TEST_DATABASE_URL", "sqlite:///:memory:")
    app = create_app(Settings(database_url=url, razorpay_webhook_secret=SECRET, ops_password="pw", run_worker=False), api)
    with app.state.sessions() as db:
        Base.metadata.drop_all(db.get_bind())
        Base.metadata.create_all(db.get_bind())
    with TestClient(app) as test_client:
        test_client.sessions = app.state.sessions
        yield test_client
    app.state.sessions.kw["bind"].dispose()


def at(day, hour=6, minute=0):
    return int(datetime(2026, 12, day, hour, minute, tzinfo=timezone.utc).timestamp())


def make_payment(payment_id="pay_1", created=None, **notes):
    return {"id": payment_id, "amount": 250000, "email": "a@example.com", "error_description": "Bank timed out",
            "notes": notes or [], "created_at": created or at(10)}


def send(client, event, entity, event_id="evt_1", secret=SECRET, kind="payment"):
    body = json.dumps({"event": event, "payload": {kind: {"entity": entity}}}).encode()
    signature = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return client.post("/webhooks/razorpay", content=body, headers={"X-Razorpay-Signature": signature, "x-razorpay-event-id": event_id})
