# Connect the real services

Connect one at a time. After each one, restart the app and run:

```bash
python -m payresolve.check
```

This only reads data. It doesn't create anything. Keep every key in `.env`, which Git ignores.

## 1. HubSpot
1. Create a free account that holds no real customer data.
2. Under Development > Keys > Service keys, create a key with only these scopes: `crm.objects.contacts.read`, `crm.objects.contacts.write`, `crm.objects.tickets.read` and `crm.objects.tickets.write`.
3. Put it in `HUBSPOT_TOKEN`.
4. If your ticket pipeline was changed, copy its stage IDs into `HUBSPOT_OPEN_STAGE` and `HUBSPOT_CLOSED_STAGE`.

## 2. Jira
1. Create a free Jira site and a project with the key `PAY`.
2. Create an API token in your Atlassian account's security settings. Don't use the "with scopes" kind. If the check says `refused (status 404)`, the token or email is usually wrong.
3. Fill in the `JIRA_` values.

## 3. Brevo
1. Verify a sender address you own. Create a restricted API key with **Transactional email: All** and **Account: Read**.
2. Fill in the `BREVO_` values. Keep `BREVO_SANDBOX=true` at first.
3. Run `python scripts/send_test_email.py`. It sends one sample failure for your own sender address.
4. To receive a real email, set `BREVO_SANDBOX=false`, restart and run it again. Then set it back to `true`. Don't run `simulate.py` while it is `false`, because that uses a made-up address.

## 4. Razorpay
1. Switch the dashboard to **Test Mode** and create test keys. Put them in `.env`.
2. Razorpay needs a public address to reach your computer. A tunnel such as ngrok or Cloudflare Tunnel gives you one for port 8000.
3. In Test Mode, add a webhook for `https://YOUR-ADDRESS/webhooks/razorpay`.
4. Use the same secret as `RAZORPAY_WEBHOOK_SECRET`.
5. Choose these events: `payment.failed`, `payment.captured`, `refund.processed`.
6. Open **Test payment** in PayResolve and choose a failure option. For UPI, use `failure@razorpay` if the option is offered.

Use a strong `OPS_PASSWORD` while the tunnel is open, and close it when you finish.
