"""Calls to HubSpot, Brevo and Jira.

Each call returns (id, detail). With no credentials, it returns a clearly
labelled simulated result, so the project runs without any accounts.
"""
from urllib.parse import quote

import httpx

from .config import Settings


class TemporaryError(Exception):
    """Worth trying again: network trouble, rate limits, or a server error."""


class PermanentError(Exception):
    """Trying again will not help: bad credentials or a rejected request."""


class Integrations:
    def __init__(self, settings: Settings, http: httpx.Client | None = None):
        self.s = settings
        self.http = http or httpx.Client(timeout=15)

    def _call(self, method: str, url: str, allow: tuple[int, ...] = (), **kwargs) -> httpx.Response:
        try:
            response = self.http.request(method, url, **kwargs)
        except httpx.TransportError as error:
            raise TemporaryError(f"Could not connect ({type(error).__name__})") from error
        if response.is_success or response.status_code in allow:
            return response
        message = f"{response.request.url.host} returned {response.status_code}: {response.text[:200]}"
        if response.status_code in (408, 425, 429) or response.status_code >= 500:
            raise TemporaryError(message)
        raise PermanentError(message)

    # HubSpot
    def _hubspot(self, method: str, path: str, allow: tuple[int, ...] = (), **kwargs) -> httpx.Response:
        url = f"https://api.hubapi.com/crm/objects/{self.s.hubspot_api_version}/{path}"
        return self._call(method, url, allow, headers={"Authorization": f"Bearer {self.s.hubspot_token}"}, **kwargs)

    def _contact_id(self, email: str) -> str:
        path = f"contacts/{quote(email, safe='')}"
        found = self._hubspot("GET", path, allow=(404,), params={"idProperty": "email"})
        if found.status_code == 404:
            found = self._hubspot("POST", "contacts", json={"properties": {"email": email}})
        return found.json()["id"]

    def create_ticket(self, subject: str, content: str, email: str | None) -> tuple[str | None, str]:
        if not self.s.hubspot_ready:
            return None, "Simulated: HubSpot is not connected"
        body: dict = {"properties": {
            "subject": subject, "content": content, "hs_pipeline": "0",
            "hs_pipeline_stage": self.s.hubspot_open_stage, "hs_ticket_priority": "HIGH"}}
        if email:
            body["associations"] = [{"to": {"id": self._contact_id(email)},
                "types": [{"associationCategory": "HUBSPOT_DEFINED", "associationTypeId": 16}]}]
        ticket = self._hubspot("POST", "tickets", json=body).json()["id"]
        return ticket, f"Ticket {ticket} created"

    def close_ticket(self, ticket_id: str) -> tuple[str | None, str]:
        self._hubspot("PATCH", f"tickets/{ticket_id}", json={"properties": {"hs_pipeline_stage": self.s.hubspot_closed_stage}})
        return ticket_id, f"Ticket {ticket_id} closed"

    # Brevo
    def send_email(self, to: str, subject: str, text: str) -> tuple[str | None, str]:
        if not self.s.brevo_ready:
            return None, "Simulated: Brevo is not connected"
        body: dict = {"sender": {"name": "PayResolve demo", "email": self.s.brevo_sender},
                      "to": [{"email": to}], "subject": subject, "textContent": text}
        if self.s.brevo_sandbox:
            body["headers"] = {"X-Sib-Sandbox": "drop"}
        response = self._call("POST", "https://api.brevo.com/v3/smtp/email", headers={"api-key": self.s.brevo_api_key}, json=body)
        return response.json().get("messageId"), "Checked in Brevo sandbox, not delivered" if self.s.brevo_sandbox else "Email sent"

    # Jira
    def create_issue(self, summary: str, lines: list[str]) -> tuple[str | None, str]:
        if not self.s.jira_ready:
            return None, "Simulated: Jira is not connected"
        description = {"type": "doc", "version": 1, "content": [
            {"type": "paragraph", "content": [{"type": "text", "text": line}]} for line in lines]}
        response = self._call("POST", f"{self.s.jira_url}/rest/api/3/issue", auth=(self.s.jira_email, self.s.jira_token),
            json={"fields": {"project": {"key": self.s.jira_project}, "issuetype": {"name": self.s.jira_issue_type},
                             "summary": summary, "description": description, "labels": ["payresolve", "escalation"]}})
        key = response.json()["key"]
        return key, f"Issue {key} created"

    # Razorpay, used only by the test checkout page
    def create_order(self, amount_paise: int, receipt: str) -> dict:
        return self._call("POST", "https://api.razorpay.com/v1/orders",
            auth=(self.s.razorpay_key_id, self.s.razorpay_key_secret),
            json={"amount": amount_paise, "currency": "INR", "receipt": receipt}).json()
