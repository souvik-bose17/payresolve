# <img src="icon.svg" width="38" height="38" alt="" align="top"> PayResolve

When a UPI payment fails, PayResolve opens a case, tells the customer, tracks the refund deadline and escalates to Jira if time runs out.

[![Short preview of PayResolve. Click to watch the full demo video.](docs/demo-preview.gif)](https://souvik-bose17.github.io/payresolve/demo.mp4)

**[Open the live site](https://souvik-bose17.github.io/payresolve/)** · **[Watch the demo video](https://souvik-bose17.github.io/payresolve/demo.mp4)** (2 min 18 s, captions, no sound) · [Product documents](product/README.md)

## Start here

| If you have | Open |
|---|---|
| 30 seconds | [The live site](https://souvik-bose17.github.io/payresolve/) |
| 2 minutes | [The demo video](https://souvik-bose17.github.io/payresolve/demo.mp4) |
| 5 minutes | [The PRD](product/prd.md) and [pain points](product/pain-points.md) |
| 10 minutes | [User stories](product/user-stories.md), [metrics and roadmap](product/metrics-and-roadmap.md), and [how it was built](product/how-it-was-built.md) |
| More time | [Design decisions](docs/decisions.md), [visual case study](https://souvik-bose17.github.io/payresolve/#study) and the code below |

## What it is

**Start with [Get help](https://souvik-bose17.github.io/payresolve/#help).** Choose the app you paid in, say what went wrong, and you get your refund date, the next steps and a message to send. You can then follow the same case from the support team's side. New visitors get a one-minute tour, and a chatbot answers questions in English or Hinglish. It follows written rules instead of an AI model, so it works out refund dates and never guesses them.

The full version, in this repository, creates real HubSpot tickets, Jira issues and Brevo emails. The failed payments that start it are simulated: they are signed events in Razorpay's format. The website runs the same rules in your browser with every tool simulated. It isn't connected to the apps it names. The one real thing it can send is a fixed demo email, through a small [email helper](email-helper/README.md) that keeps the key private. This is a portfolio project: it uses test data and never moves real money.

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

To connect the real services, follow [docs/setup.md](docs/setup.md). To run the tests, use `pytest`. For the chatbot, use `node tests/chatbot.js`.

## Proof from real accounts

Each of these started from a simulated failed payment.

**HubSpot:** six tickets opened, and two closed when their cases were resolved.

![Six PayResolve tickets in HubSpot, four new and two closed](docs/proof-hubspot.png)

**Jira:** an issue raised because the refund deadline had passed, with the HubSpot ticket number.

![Jira issue PAY-1, refund deadline reached](docs/proof-jira.png)

**Brevo:** the email a customer receives. The sender's address is hidden.

![Email saying Rs 1,499 will be returned by 21 December 2026](docs/proof-email.png)

## Status

| Part | Status |
|---|---|
| Cases, deadlines, retries and staff screen | Working, with automatic tests |
| HubSpot tickets | Tested with a real account on 20 December 2026: opened and closed automatically |
| Jira issues | Tested with a real account on 20 December 2026: raised for an overdue refund |
| Brevo emails | Tested with a real account on 20 December 2026: one refund email delivered |
| Razorpay webhooks | Tested with simulated, signed events. Not connected to a Razorpay account |
| Docker setup | The image builds in GitHub Actions. Not yet run with Docker Compose |
| Feedback from people who handle failed payments | Not started |

## Limits

- A test payment can't debit anyone, so the bank's answer is entered by staff or simulated.
- Compensation is calculated, not paid.
- If the app stops between creating a ticket and saving its number, a second ticket can be created.
- Staff share one password. A real system would use single sign-on.

Released under the [MIT License](LICENSE).
