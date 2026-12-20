"""Send one sample failure so PayResolve emails your own address.

The address is BREVO_SENDER from .env. With BREVO_SANDBOX=true, Brevo checks
the email but doesn't deliver it. PayResolve must already be running.
Run: python scripts/send_test_email.py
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
SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
EMAIL = os.getenv("BREVO_SENDER", "").strip()

if not SECRET or not EMAIL:
    sys.exit("Set RAZORPAY_WEBHOOK_SECRET and BREVO_SENDER in .env first.")

payment = {"id": "pay_sim" + uuid.uuid4().hex[:10], "amount": 149900, "currency": "INR", "method": "upi",
           "email": EMAIL, "error_description": "Bank timed out", "created_at": int(time.time()),
           "notes": {"simulated_debit": "yes", "payment_type": "transfer"}}
body = json.dumps({"entity": "event", "event": "payment.failed", "payload": {"payment": {"entity": payment}}}).encode()
try:
    reply = httpx.post(URL, content=body, timeout=10, headers={
        "X-Razorpay-Signature": hmac.new(SECRET.encode(), body, hashlib.sha256).hexdigest(),
        "x-razorpay-event-id": uuid.uuid4().hex})
except httpx.HTTPError:
    sys.exit("PayResolve isn't running. Start it in another window: py scripts\\start.py")
print(f"Sent one failed payment of Rs 1,499 for {EMAIL}: {reply.status_code} {reply.text}")
sandbox = os.getenv("BREVO_SANDBOX", "true").strip().lower() == "true"
print("Sandbox is ON, so no email will arrive." if sandbox else "Sandbox is OFF, so check your inbox and spam folder in a minute.")
