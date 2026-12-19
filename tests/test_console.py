import httpx
import pytest
from conftest import make_payment, send
from sqlalchemy import select

from payresolve.config import Settings
from payresolve.db import Case
from payresolve.integrations import Integrations, PermanentError, TemporaryError

LOGIN, SAME_SITE = ("asha", "pw"), {"Origin": "http://testserver"}


def act(client, **data):
    return client.post("/cases/1", data=data, auth=LOGIN, headers=SAME_SITE)


def test_console_needs_the_password(client):
    assert client.get("/").status_code == 401
    assert client.get("/", auth=("asha", "wrong")).status_code == 401
    assert client.get("/", auth=LOGIN).status_code == 200


def test_forms_from_other_sites_are_blocked(client):
    send(client, "payment.failed", make_payment())
    assert client.post("/cases/1", data={"action": "debited"}, auth=LOGIN, headers={"Origin": "https://evil.example"}).status_code == 403
    assert client.post("/cases/1", data={"action": "debited"}, auth=LOGIN).status_code == 403


def test_staff_can_work_a_case_to_the_end(client):
    send(client, "payment.failed", make_payment(payment_type="transfer"))
    assert "Was the customer debited?" in client.get("/cases/1", auth=LOGIN).text
    act(client, action="debited")
    page = act(client, action="returned", returned_on="2026-12-14")
    assert "Compensation due: ₹300" in page.text and "asha" in page.text


@pytest.mark.parametrize("day,message", [("2026-12-01", "before the payment"), ("2999-01-01", "in the future"), ("", "Enter the date")])
def test_bad_return_dates_are_refused(client, day, message):
    send(client, "payment.failed", make_payment(simulated_debit="yes"))
    page = act(client, action="returned", returned_on=day)
    assert page.status_code == 409 and message in page.text
    with client.sessions() as db:
        assert db.scalars(select(Case)).one().status == "Refund due"


def test_payment_text_cannot_inject_html(client):
    send(client, "payment.failed", {**make_payment(), "error_description": "<script>alert(1)</script>"})
    assert "<script>alert(1)" not in client.get("/cases/1", auth=LOGIN).text


def connected(handler):
    settings = Settings(hubspot_token="t", jira_url="https://x.atlassian.net", jira_email="e", jira_token="t", jira_project="PAY",
                        brevo_api_key="k", brevo_sender="me@example.com")
    return Integrations(settings, httpx.Client(transport=httpx.MockTransport(handler)))


def test_new_contact_is_created_and_linked_to_the_ticket():
    seen = []

    def handler(request):
        seen.append((request.method, request.url.path, request.content.decode()))
        if request.method == "GET":
            return httpx.Response(404)
        return httpx.Response(201, json={"id": "77" if request.url.path.endswith("contacts") else "88"})

    assert connected(handler).create_ticket("s", "c", "a@example.com")[0] == "88"
    assert [(m, p.split("/")[-1]) for m, p, _ in seen] == [("GET", "a@example.com"), ("POST", "contacts"), ("POST", "tickets")]
    assert '"id":"77"' in seen[2][2].replace(" ", "")


@pytest.mark.parametrize("status,error", [(429, TemporaryError), (503, TemporaryError), (401, PermanentError), (400, PermanentError)])
def test_errors_are_sorted_into_retry_or_stop(status, error):
    with pytest.raises(error):
        connected(lambda request: httpx.Response(status)).create_issue("s", ["line"])


def test_network_failure_can_be_retried():
    def handler(request):
        raise httpx.ConnectError("no network")
    with pytest.raises(TemporaryError):
        connected(handler).send_email("a@example.com", "s", "t")


def test_live_razorpay_keys_are_refused():
    assert not Settings(razorpay_key_id="rzp_live_x", razorpay_key_secret="s").checkout_ready
    assert Settings(razorpay_key_id="rzp_test_x", razorpay_key_secret="s").checkout_ready
