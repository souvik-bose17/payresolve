# Connect the real services

Connect one at a time. After each one, restart the app and run:

```bash
python -m payresolve.check
```

This only reads data. It doesn't create anything. Keep every key in `.env`, which Git ignores.

## 1. HubSpot
1. Create a free account, then a **developer test account** under Development > Testing > Test Accounts.
2. In the test account, create a **service key** with read and write access to contacts and tickets.
3. Put it in `HUBSPOT_TOKEN`.
4. If your ticket pipeline was changed, copy its stage IDs into `HUBSPOT_OPEN_STAGE` and `HUBSPOT_CLOSED_STAGE`.

## 2. Jira
1. Create a free Jira site and a project with the key `PAY`.
2. Create an API token in your Atlassian account's security settings.
3. Fill in the `JIRA_` values.

## 3. Brevo
1. Create an API key and verify a sender address you own.
2. Fill in the `BREVO_` values. Keep `BREVO_SANDBOX=true` at first.
3. Set it to `false` only when you test with your own email address.

## 4. Razorpay
1. Switch the dashboard to **Test Mode** and create test keys. Put them in `.env`.
2. Razorpay needs a public address to reach your computer. A tunnel such as ngrok or Cloudflare Tunnel gives you one for port 8000.
3. In Test Mode, add a webhook for `https://YOUR-ADDRESS/webhooks/razorpay`.
4. Use the same secret as `RAZORPAY_WEBHOOK_SECRET`.
5. Choose these events: `payment.failed`, `payment.captured`, `refund.processed`.
6. Open **Test payment** in PayResolve and choose a failure option. For UPI, use `failure@razorpay` if the option is offered.

Use a strong `OPS_PASSWORD` while the tunnel is open, and close it when you finish.
