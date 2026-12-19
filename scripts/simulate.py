"""Send signed sample webhooks to a running copy of PayResolve.

Use this when you don't have a Razorpay account yet.
Run: python scripts/simulate.py
"""
import hashlib
import hmac
import json
import os
import sys
import time
import uuid

import httpx
from dotenv import load_dotenv

load_dotenv()
URL = os.getenv("PAYRESOLVE_URL", "http://localhost:8000") + "/webhooks/razorpay"
SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")
DAY = 86400


def send(event: str, payment: dict, event_id: str | None = None) -> None:
    body = json.dumps({"entity": "event", "event": event, "payload": {"payment": {"entity": payment}}}).encode()
    signature = hmac.new(SECRET.encode(), body, hashlib.sha256).hexdigest()
    reply = httpx.post(URL, content=body, timeout=10, headers={
        "X-Razorpay-Signature": signature, "x-razorpay-event-id": event_id or uuid.uuid4().hex})
    print(f"  {event:17} {reply.status_code} {reply.text}")


def payment(amount: int, reason: str, days_ago: int = 0, **notes: str) -> dict:
    return {"id": "pay_sim" + uuid.uuid4().hex[:10], "amount": amount * 100, "currency": "INR", "method": "upi",
            "email": "customer@example.com", "error_description": reason, "notes": notes,
            "created_at": int(time.time()) - days_ago * DAY}


if not SECRET:
    sys.exit("Set RAZORPAY_WEBHOOK_SECRET to the same value the app uses.")

print("Customer was debited")
send("payment.failed", payment(2499, "Bank timed out", simulated_debit="yes", payment_type="transfer"))
print("Customer was not debited")
send("payment.failed", payment(749, "Wrong UPI PIN", simulated_debit="no"))
print("Nobody knows yet, so staff must check")
send("payment.failed", payment(12400, "Bank is not responding"))
print("Deadline already missed by 3 days")
send("payment.failed", payment(18000, "Beneficiary bank is offline", days_ago=4, simulated_debit="yes", payment_type="transfer"))
print("Same event sent twice")
same, key = payment(600, "Payment was cancelled"), uuid.uuid4().hex
send("payment.failed", same, key)
send("payment.failed", same, key)
print("Payment succeeds after it was reported as failed")
late = payment(3299, "Payment timed out")
send("payment.failed", late)
send("payment.captured", late)
