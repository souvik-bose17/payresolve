"""Web app: the Razorpay webhook, the staff console and a test checkout page."""
import hashlib
import hmac
import json
import secrets
import threading
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, Form, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy import func, select, text

from . import rules
from .cases import ActionError, compensation_owed, handle_event, locked_case, log, mark_returned, set_debited
from .config import Settings
from .db import Case, Job, make_sessions, utcnow
from .integrations import Integrations, PermanentError, TemporaryError
from .worker import run_forever

HERE = Path(__file__).parent
MAX_BODY = 256 * 1024
JOB_NAMES = {"ticket": "Open HubSpot ticket", "close_ticket": "Close HubSpot ticket", "escalate": "Create Jira issue",
             "email_failed": "Email: payment failed", "email_refund_due": "Email: refund date", "email_resolved": "Email: outcome"}


def valid_signature(body: bytes, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), signature.encode())


def create_app(settings: Settings | None = None, api: Integrations | None = None) -> FastAPI:
    settings = settings or Settings()
    api = api or Integrations(settings)
    sessions = make_sessions(settings.database_url)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        stop = threading.Event()
        worker = threading.Thread(target=run_forever, args=(sessions, api, stop), daemon=True)
        if settings.run_worker:
            worker.start()
        yield
        stop.set()

    app = FastAPI(title="PayResolve", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.sessions = sessions
    app.mount("/static", StaticFiles(directory=HERE / "static"), name="static")
    templates = Jinja2Templates(directory=HERE / "templates")
    templates.env.filters["rupees"] = lambda paise: f"₹{paise / 100:,.2f}"
    templates.env.filters["day"] = lambda d: f"{d.day} {d:%b %Y}"
    templates.env.filters["when"] = lambda d: (d if d.tzinfo else d.replace(tzinfo=utcnow().tzinfo)).astimezone(rules.IST).strftime("%d %b, %H:%M")
    basic = HTTPBasic()

    def staff(request: Request, login: HTTPBasicCredentials = Depends(basic)) -> str:
        if not settings.ops_password:
            raise HTTPException(503, "Set OPS_PASSWORD to open the console.")
        if not secrets.compare_digest(login.password.encode(), settings.ops_password.encode()):
            raise HTTPException(401, "Wrong password", {"WWW-Authenticate": "Basic"})
        if request.method == "POST":  # Stops other websites submitting forms with a saved login.
            if urlsplit(request.headers.get("origin", "")).netloc != request.headers.get("host"):
                raise HTTPException(403, "This request came from another site.")
        return login.username[:40] or "staff"

    @app.get("/health")
    def health():
        with sessions() as db:
            db.execute(text("SELECT 1"))
        return {"status": "ok"}

    def save_event(event_id: str, body: dict) -> str:
        with sessions() as db:
            outcome = handle_event(db, event_id, body)
            db.commit()
            return outcome

    @app.post("/webhooks/razorpay")
    async def razorpay_webhook(request: Request):
        if not settings.razorpay_webhook_secret:
            raise HTTPException(503, "Webhook secret is not set")
        body = b""
        async for chunk in request.stream():
            body += chunk
            if len(body) > MAX_BODY:
                raise HTTPException(413, "Too large")
        if not valid_signature(body, request.headers.get("x-razorpay-signature", ""), settings.razorpay_webhook_secret):
            raise HTTPException(401, "Bad signature")
        event_id = request.headers.get("x-razorpay-event-id", "")
        if not event_id or len(event_id) > 100:
            raise HTTPException(400, "Missing event ID")
        try:
            data = json.loads(body)
        except ValueError:
            raise HTTPException(400, "Not valid JSON") from None
        if not isinstance(data, dict):
            raise HTTPException(400, "Not valid JSON")
        # Only save here. The worker calls other systems, so the reply stays under Razorpay's 5 seconds.
        return {"outcome": await run_in_threadpool(save_event, event_id, data)}

    @app.get("/", response_class=HTMLResponse)
    def case_list(request: Request, show: str = "open", _: str = Depends(staff)):
        today = rules.indian_date(utcnow())
        with sessions() as db:
            query = select(Case)
            if show == "open":
                query = query.where((Case.status != "Resolved") | Case.needs_review).order_by(Case.deadline, Case.id)
            else:
                show, query = "all", query.order_by(Case.id.desc())
            cases = db.scalars(query.limit(200)).all()
            open_cases = db.scalars(select(Case).where(Case.status != "Resolved")).all()
            failed = db.scalar(select(func.count()).select_from(Job).where(Job.state == "Failed"))
            facts = {"open": len(open_cases), "late": sum(c.deadline < today for c in open_cases),
                     "due": sum(c.deadline == today for c in open_cases), "failed": failed,
                     "owed": sum(compensation_owed(c, today) for c in open_cases)}
            return templates.TemplateResponse(request, "cases.html", {
                "cases": cases, "facts": facts, "today": today, "show": show, "checkout": settings.checkout_ready,
                "systems": {"HubSpot": settings.hubspot_ready, "Brevo": settings.brevo_ready, "Jira": settings.jira_ready}})

    def case_page(request: Request, case_id: int, error: str = "", status: int = 200):
        today = rules.indian_date(utcnow())
        with sessions() as db:
            case = db.get(Case, case_id)
            if case is None:
                raise HTTPException(404, "Case not found")
            return templates.TemplateResponse(request, "case.html", {
                "case": case, "today": today, "owed": compensation_owed(case, today), "error": error,
                "late": rules.days_late(case.deadline, case.settled_on or today), "job_names": JOB_NAMES,
                "jira_url": settings.jira_url}, status_code=status)

    @app.get("/cases/{case_id}", response_class=HTMLResponse)
    def show_case(request: Request, case_id: int, _: str = Depends(staff)):
        return case_page(request, case_id)

    @app.post("/cases/{case_id}")
    def update_case(request: Request, case_id: int, action: str = Form(), returned_on: str = Form(""),
                    job_id: int = Form(0), user: str = Depends(staff)):
        with sessions() as db:
            case = locked_case(db, id=case_id)
            if case is None:
                raise HTTPException(404, "Case not found")
            try:
                if action in ("debited", "not_debited"):
                    set_debited(case, action == "debited", user)
                elif action == "returned":
                    try:
                        when = date.fromisoformat(returned_on)
                    except ValueError:
                        raise ActionError("Enter the date the money was returned.") from None
                    mark_returned(case, when, rules.indian_date(utcnow()), user)
                elif action == "reviewed" and case.needs_review:
                    case.needs_review = False
                    log(case, "Possible double refund checked.", user)
                elif action == "retry":
                    job = next((j for j in case.jobs if j.id == job_id and j.state == "Failed"), None)
                    if job is None:
                        raise ActionError("That task is no longer waiting for a retry.")
                    job.state, job.attempts, job.run_at = "Waiting", 0, utcnow()
                    log(case, f"Retried: {JOB_NAMES.get(job.kind, job.kind)}.", user)
                else:
                    raise ActionError("That action isn't available.")
                db.commit()
            except ActionError as error:
                db.rollback()
                return case_page(request, case_id, str(error), 409)
        return RedirectResponse(f"/cases/{case_id}", 303)

    @app.get("/checkout", response_class=HTMLResponse)
    def checkout(request: Request, _: str = Depends(staff)):
        return templates.TemplateResponse(request, "checkout.html", {"ready": settings.checkout_ready, "key": settings.razorpay_key_id})

    @app.post("/checkout/order")
    def checkout_order(amount: int = Form(ge=1, le=50000), _: str = Depends(staff)):
        if not settings.checkout_ready:
            raise HTTPException(503, "Add Razorpay test keys first.")
        try:
            order = api.create_order(amount * 100, "demo-" + secrets.token_hex(6))
        except (TemporaryError, PermanentError):
            return JSONResponse({"error": "Razorpay didn't accept the order. Check the test keys."}, 502)
        return {"id": order["id"], "amount": order["amount"]}

    return app
