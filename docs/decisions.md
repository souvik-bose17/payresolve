# Design decisions

## 1. Reply to the webhook first, call other systems later
Razorpay treats a reply slower than 5 seconds as a failure and sends the event again. HubSpot or Jira could take longer than that. So the webhook only saves the case and its tasks, and a worker does the rest.

**Cost:** tickets and emails appear a few seconds later.

## 2. Save tasks in the same transaction as the case
If the case were saved and the app then stopped, the customer would never hear from us. Saving both together means either everything is recorded or nothing is, and Razorpay retries.

## 3. Use the database as the queue
RabbitMQ or Redis would be one more thing to run. PostgreSQL row locks are enough at this size, and two workers can't take the same task.

**Change this if:** tasks wait more than a minute at busy times.

## 4. Stop duplicates in two places
The event ID stops a repeated webhook. The unique payment ID stops two different events from opening two cases.

## 5. Don't assume a failed payment was debited
"Failed" only means the payment didn't complete. Telling every customer a refund is coming would be wrong for a mistyped PIN. Cases start as "Checking" until the bank's answer is known.

## 6. Never close a possible double refund automatically
If a payment succeeds after the money was returned, the bank may have paid twice. The case goes to a person.

## 7. Retry outages, not mistakes
Timeouts, rate limits and server errors are retried with longer gaps each time. A rejected key or a bad request stops at once, because repeating it won't help.

## 8. Hold the case lock while calling an outside system
This is simple and stops a case changing halfway through a task. The cost is that a webhook for the same case can wait up to 15 seconds and be sent again by Razorpay, which is safe because of decision 4.

## 9. Keep little personal data
Only the email address is stored. Phone numbers, UPI IDs and full webhook messages are not.
