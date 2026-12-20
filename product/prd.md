# PRD: PayResolve

**Owner:** Souvik Bose · **Status:** first version live · **Last updated:** 20 December 2026

## Problem

When a UPI payment fails, customers don't know whether their money was taken or when it will come back. The company handling the payment has its own problem: refunds tracked by hand can pass their deadline without anyone noticing.

RBI already sets the rule. A failed payment to a person must be returned by the next day, and a failed payment to a business within five days. After that, the bank owes the customer ₹100 for each late day. ([RBI circular, 20 September 2019](https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=11693))

The rule exists, but a worried customer has to find it, understand it and count the days.

## Goal

Every failed payment has one case, one owner and one deadline, and no deadline passes unnoticed.

## Who it is for

| Person | What they ask | What PayResolve gives them |
|---|---|---|
| **Customer** (main user) | "Where is my money, and when will it be back?" | A date, the next step and a message to send |
| Support staff | "What do I tell the customer on the line?" | The ticket and its status in HubSpot |
| Operations staff | "Which refunds must I chase today?" | One list, sorted by deadline |
| Manager | "Tell me before a deadline is missed." | A Jira issue on the deadline day |

## What it does

1. **Get help:** the customer picks the app, what they paid for, what went wrong, the date and the amount. They get a refund date and their next steps.
2. **Case handling:** a failed payment opens a case, a HubSpot ticket and an email. An open case becomes a Jira issue on its deadline day.
3. **Chatbot:** the customer describes the problem in English or Hinglish and gets the same answer.
4. **Handover:** a chat can become a practice case in the support desk, with a summary.

## Requirements

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R1 | Open one case for each failed payment, even if the event arrives twice | Must | Done |
| R2 | Set the deadline by Indian date: next day for transfers, five days for merchants | Must | Done |
| R3 | Open a HubSpot ticket linked to the customer | Must | Done, real account |
| R4 | Tell the customer the refund date and the result | Must | Done, real account |
| R5 | Send open cases to Jira once, on the deadline day | Must | Done, real account |
| R6 | Count ₹100 for each late day | Must | Done |
| R7 | Lose no task when a connected tool is down | Must | Done |
| R8 | Flag possible double refunds for a person to check | Must | Done |
| R9 | Record who did what, and when | Should | Done |
| R10 | Give a customer an answer without signing in or sharing a transaction ID | Must | Done |
| R11 | Separate failed payments from order problems, double payments and fraud | Must | Done |
| R12 | Answer questions in English or Hinglish without guessing a date | Should | Done |
| R13 | Explain the site to a first-time visitor | Should | Done |

## Rules it must never break

- Never ask for a PIN, OTP, card number or transaction ID.
- Never promise a refund before the debit is confirmed.
- Never guess a date. If a message is unclear, ask.
- Never close a possible double refund automatically.

## Not included

Paying compensation, card and ATM failures, investigating fraud, and real bank connections. For fraud, it sends people straight to their bank, 1930 and cybercrime.gov.in.

## What we are assuming

| Assumption | How to check it |
|---|---|
| People want a date more than an explanation | [User test](user-test-plan.md), questions 1 and 2 |
| People know whether the payment failed or the order went wrong | Watch which problem they choose |
| Staff miss deadlines because they track them by hand | Interview someone in bank or payment support |

## Open questions

1. How do staff find out whether the customer was debited?
2. Who decides when a late refund is escalated?
3. Would a company use this beside its support tool, or want it inside the tool?
