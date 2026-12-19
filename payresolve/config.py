"""Settings, read once from environment variables. See .env.example."""
import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()  # Reads .env if there is one. Real environment variables win.


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: _env("DATABASE_URL", "sqlite:///payresolve.db"))
    ops_password: str = field(default_factory=lambda: _env("OPS_PASSWORD"))
    run_worker: bool = field(default_factory=lambda: _env("RUN_WORKER", "true").lower() == "true")

    razorpay_webhook_secret: str = field(default_factory=lambda: _env("RAZORPAY_WEBHOOK_SECRET"))
    razorpay_key_id: str = field(default_factory=lambda: _env("RAZORPAY_KEY_ID"))
    razorpay_key_secret: str = field(default_factory=lambda: _env("RAZORPAY_KEY_SECRET"))

    hubspot_token: str = field(default_factory=lambda: _env("HUBSPOT_TOKEN"))
    hubspot_api_version: str = field(default_factory=lambda: _env("HUBSPOT_API_VERSION", "2026-03"))
    hubspot_open_stage: str = field(default_factory=lambda: _env("HUBSPOT_OPEN_STAGE", "1"))
    hubspot_closed_stage: str = field(default_factory=lambda: _env("HUBSPOT_CLOSED_STAGE", "4"))

    brevo_api_key: str = field(default_factory=lambda: _env("BREVO_API_KEY"))
    brevo_sender: str = field(default_factory=lambda: _env("BREVO_SENDER"))
    brevo_sandbox: bool = field(default_factory=lambda: _env("BREVO_SANDBOX", "true").lower() == "true")

    jira_url: str = field(default_factory=lambda: _env("JIRA_URL").rstrip("/"))
    jira_email: str = field(default_factory=lambda: _env("JIRA_EMAIL"))
    jira_token: str = field(default_factory=lambda: _env("JIRA_API_TOKEN"))
    jira_project: str = field(default_factory=lambda: _env("JIRA_PROJECT_KEY"))
    jira_issue_type: str = field(default_factory=lambda: _env("JIRA_ISSUE_TYPE", "Task"))

    @property
    def hubspot_ready(self) -> bool:
        return bool(self.hubspot_token)

    @property
    def brevo_ready(self) -> bool:
        return bool(self.brevo_api_key and self.brevo_sender)

    @property
    def jira_ready(self) -> bool:
        return bool(self.jira_url and self.jira_email and self.jira_token and self.jira_project)

    @property
    def checkout_ready(self) -> bool:
        # Live keys are refused on purpose: this project must never move real money.
        return self.razorpay_key_id.startswith("rzp_test_") and bool(self.razorpay_key_secret)
