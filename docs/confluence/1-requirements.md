# Requirements

## Problem
When a UPI payment fails, customers don't know if their money was taken or when it will come back. Staff track refunds by hand and can miss the deadline.

## Goal
Every failed payment has one case, one owner and one deadline, and no deadline passes unnoticed.

## Users
- **Customer:** wants to know where the money is.
- **Support staff:** answer questions in HubSpot.
- **Operations staff:** check the bank statement and record refunds.
- **Manager:** steps in when a deadline arrives.

## Requirements
| ID | Requirement | Priority | Tested by |
|---|---|---|---|
| R1 | Open one case for each failed payment, even if the event is sent twice | Must | test_webhook.py |
| R2 | Set the deadline: T+1 for transfers, T+5 for merchants, by Indian date | Must | test_rules.py |
| R3 | Open a HubSpot ticket linked to the customer | Must | test_console.py |
| R4 | Tell the customer the refund date and the outcome | Must | test_worker.py |
| R5 | Send open cases to Jira on the deadline day, once | Must | test_worker.py |
| R6 | Calculate Rs 100 for each day late | Must | test_rules.py |
| R7 | Lose no task when an outside system is down | Must | test_worker.py |
| R8 | Flag possible double refunds | Must | test_webhook.py |
| R9 | Record who did what, and when | Should | test_console.py |

## Not included
Paying compensation, card and ATM failures, fraud, and real bank connections.

## Questions to ask someone who works in a bank
1. How do you find out whether the customer was debited?
2. Who decides when a late refund is escalated?
3. What do customers ask most often?
