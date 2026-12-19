# PayResolve

When a UPI payment fails, PayResolve opens a case, tells the customer, tracks the refund deadline and escalates to Jira if time runs out.

**[Try the live demo](https://souvik-bose17.github.io/payresolve/)** · [Case study](https://souvik-bose17.github.io/payresolve/#study) · [Flowchart](https://souvik-bose17.github.io/payresolve/#how)

The full version, in this repository, is built to connect Razorpay (test mode), HubSpot, Brevo and Jira. The live demo runs the same rules in your browser with those tools simulated. This is a portfolio project: it uses test data and never moves real money.

![Case list](docs/cases.png)

## How it works

```mermaid
flowchart LR
  R[Razorpay webhook] --> C[Check signature and save]
  C --> D[(PostgreSQL: case and tasks)]
  D --> W[Worker]
  W --> H[HubSpot ticket]
  W --> B[Brevo email]
  W --> J[Jira issue at the deadline]
  S[Staff console] --> D
```

1. Razorpay sends `payment.failed`. The app checks the signature, saves the case and replies straight away.
2. A worker opens the HubSpot ticket and emails the customer.
3. Staff record whether the customer was debited, and later when the money was returned.
4. On the deadline day, open cases go to Jira.

| Payment | Return by | If late |
|---|---|---|
| Transfer | T+1 day | ₹100 per day |
| Merchant | T+5 days | ₹100 per day |

Source: [RBI circular, 20 September 2019](https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=11693). T is the payment date in India.

## Problems it handles

| Problem | What happens |
|---|---|
| Razorpay sends the same event twice | The second one is ignored |
| "Payment succeeded" arrives before "payment failed" | No case is opened |
| HubSpot, Brevo or Jira is down | The task is retried for about 3 hours, then shown to staff |
| A payment succeeds after the money was returned | The case is flagged as a possible double refund |
| A fake webhook or a form from another site | Rejected |

The reasons behind each choice are in [docs/decisions.md](docs/decisions.md).

## Try it

You need Python 3.11 or later. No accounts are needed: unconnected systems are simulated and labelled that way.

**Quick start:** on Windows, double-click `start.bat`. On Mac or Linux, run `python3 scripts/start.py`. It sets everything up, adds six sample cases and shows your password.

**Step by step:**

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env             # Windows: copy .env.example .env
uvicorn payresolve.app:create_app --factory
```

In a second terminal, with the same environment active:

```bash
python scripts/simulate.py
```

Open http://localhost:8000. Use any name, and the `OPS_PASSWORD` from `.env`.

With Docker and PostgreSQL instead: `docker compose up --build`

To connect the real services, follow [docs/setup.md](docs/setup.md). To run the tests, use `pytest`.

## Status

| Part | Status |
|---|---|
| Cases, deadlines, retries and staff screen | Working, with automatic tests |
| Razorpay, HubSpot, Brevo and Jira connections | Written. Not yet tested with real accounts |
| Docker setup | Written. Not yet tested |
| Feedback from people who handle failed payments | Not started |

## Limits

- A test payment can't debit anyone, so the bank's answer is entered by staff or simulated.
- Compensation is calculated, not paid.
- If the app stops between creating a ticket and saving its number, a second ticket can be created.
- Staff share one password. A real system would use single sign-on.

Built by [Souvik Bose](https://github.com/souvik-bose17). Released under the [MIT License](LICENSE).
