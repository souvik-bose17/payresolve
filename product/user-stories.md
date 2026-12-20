# User stories

Each story says who needs something, why, and how to check that it works.

## Customer

**US1. Find my refund date**
As a customer whose payment failed, I want to know when my money should be back, so that I can stop worrying or act.
- Given a ₹450 food order that failed yesterday, when I finish the questions, then I see a date five days after the payment.
- Given a payment to a person, then the date is the next day.
- Given the date has passed, then I see how late it is and the ₹100 a day I should get.
- Check it: [a filled-in example](https://souvik-bose17.github.io/payresolve/#help/zomato/food/failed/2026-12-19/450) · `tests/test_rules.py`

**US2. Know who to contact**
As a customer, I want to know who to ask and in what order, so that I'm not sent back and forth.
- The steps run from the app, to my bank, to NPCI, to the RBI Ombudsman.
- I can copy a ready message. It leaves a gap for the transaction ID, which the site never asks for.
- Check it: the "What to do, in order" section of any answer

**US3. Get the right answer when it isn't a failed payment**
As a customer with an order problem, I want different advice, so that I don't wait for a refund date that doesn't apply.
- Order problems, double payments, wrong transfers and fraud each get their own advice.
- Fraud shows the bank, 1930 and cybercrime.gov.in first, with no date and no demo.
- Check it: choose a different answer to "What went wrong?" in [Get help](https://souvik-bose17.github.io/payresolve/#help)

**US4. Ask in my own words**
As a customer who doesn't want a form, I want to type what happened in English or Hinglish, so that I get help faster.
- The chatbot shows what it understood before it answers.
- If a message could mean two things, it asks.
- PINs, OTPs and long numbers are hidden as soon as they are sent.
- Check it: **Ask a question** on the site · `tests/chatbot.js`

**US5. See the email a customer gets**
As a visitor, I want a real example in my inbox, so that I can judge the message.
- It is marked as a demo. Each address can have one a day.
- Check it: [the email form](https://souvik-bose17.github.io/payresolve/#email)

## Support and operations staff

**US6. Work from one list**
As operations staff, I want every open case sorted by deadline, so that I chase the right refund first.
- Check it: [Support desk](https://souvik-bose17.github.io/payresolve/#demo) · `tests/test_console.py`

**US7. Never open two cases for one payment**
As operations staff, I want repeated events ignored, so that customers get one reference number.
- Check it: `test_same_event_twice_opens_one_case` in `tests/test_webhook.py`

**US8. Lose nothing when a tool is down**
As support staff, I want failed tasks retried, so that a HubSpot outage doesn't hide a customer.
- Outages are retried with longer gaps. After six tries, staff see the task.
- Check it: `test_outage_is_retried_later` in `tests/test_worker.py`

**US9. Stop a double refund**
As operations staff, I want a late success flagged, so that the customer isn't paid twice.
- Check it: `test_success_after_refund_needs_a_person` in `tests/test_webhook.py`

**US10. Pick up a chat without starting again**
As support staff, I want a summary of the chat, so that the customer doesn't have to repeat it.
- Check it: in the chatbot, choose **Talk to a person**

## Manager

**US11. Hear about a deadline in time**
As a manager, I want one Jira issue on the deadline day, so that I can still act.
- Check it: `test_deadline_creates_one_jira_issue` in `tests/test_worker.py` · [a real Jira issue](../docs/proof-jira.png)

## Not started

- **US12.** As support staff, I want to search by payment ID in the full version, so that I can find a case during a call.
- **US13.** As a manager, I want a daily summary of late cases, so that I don't have to open the list.

The full backlog is in [`jira/backlog.csv`](../jira/backlog.csv).
