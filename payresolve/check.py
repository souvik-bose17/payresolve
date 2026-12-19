"""Check each connection without creating anything. Run: python -m payresolve.check"""
import httpx

from .config import Settings


def main() -> None:
    s = Settings()
    tests = {
        "Razorpay": (s.checkout_ready, "https://api.razorpay.com/v1/orders?count=1", {"auth": (s.razorpay_key_id, s.razorpay_key_secret)}),
        "HubSpot contacts": (s.hubspot_ready, f"https://api.hubapi.com/crm/objects/{s.hubspot_api_version}/contacts?limit=1", {"headers": {"Authorization": f"Bearer {s.hubspot_token}"}}),
        "HubSpot tickets": (s.hubspot_ready, f"https://api.hubapi.com/crm/objects/{s.hubspot_api_version}/tickets?limit=1", {"headers": {"Authorization": f"Bearer {s.hubspot_token}"}}),
        "Brevo": (s.brevo_ready, "https://api.brevo.com/v3/account", {"headers": {"api-key": s.brevo_api_key}}),
        "Jira": (s.jira_ready, f"{s.jira_url}/rest/api/3/project/{s.jira_project}", {"auth": (s.jira_email, s.jira_token)}),
    }
    for name, (ready, url, options) in tests.items():
        if not ready:
            print(f"{name:18} not set up, will be simulated")
            continue
        try:
            code = httpx.get(url, timeout=15, **options).status_code
            print(f"{name:18} {'connected' if code == 200 else f'refused (status {code})'}")
        except httpx.HTTPError as error:
            print(f"{name:18} could not connect ({type(error).__name__})")
    print(f"{'Webhook secret':18} {'set' if s.razorpay_webhook_secret else 'missing'}")


if __name__ == "__main__":
    main()
