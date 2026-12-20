# Pain points

**How to read this:** "Rule" means a published source supports it. "Hypothesis" means it is a reasonable guess that still needs interviews. No interviews have been done yet.

## The customer's journey today

```mermaid
flowchart LR
  A[Payment fails] --> B{Was money taken?}
  B -->|Not sure| C[Check bank and app]
  C --> D[Ask the app]
  D --> E[Ask the bank]
  E --> F[Wait, with no date]
  F --> D
```

The loop between the app and the bank is the main problem. PayResolve replaces it with a date and an order of who to ask.

## Customer pain points

| # | Pain point | Why it happens | Evidence | What PayResolve does |
|---|---|---|---|---|
| 1 | "I don't know when my money will be back" | The rule exists, but people must find it and count the days | Rule: [RBI circular](https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=11693) | Shows one date |
| 2 | "I don't know who to ask" | The app, the bank, NPCI and RBI each handle a different stage | Hypothesis | Lists who to contact, in order |
| 3 | "I didn't know I was owed extra" | The ₹100 a day isn't obvious at the moment of need | Rule exists; low awareness is a hypothesis | Adds up what is owed |
| 4 | "It says failed, but the order also went wrong" | Failed payments and order problems follow different rules | Follows from the RBI rule | Asks what went wrong before giving a date |
| 5 | "Writing a complaint is hard" | People don't know which details matter | Hypothesis | Writes the message |
| 6 | "Someone offered to help me get my refund" | People may not know that receiving money never needs a PIN | Hypothesis | Shows a safety note and never asks for one |

## Company pain points

| # | Pain point | Why it happens | Evidence | What PayResolve does |
|---|---|---|---|---|
| 7 | Deadlines pass unnoticed | Refunds are tracked by hand | Hypothesis | Raises a Jira issue on the deadline day |
| 8 | One failure creates two cases | Payment events can be sent more than once | Known behaviour of payment events | Ignores duplicates twice over |
| 9 | Customers are told the wrong thing | "Failed" doesn't prove that money was taken | Follows from how payments work | Keeps the case at "Checking" until confirmed |
| 10 | A refund is paid twice | A payment can succeed after the money was returned | Follows from how payments work | Stops and asks a person |

## Which matter most

Pain points 1 and 2 matter most. Every worried customer has them, and a date is useful even if nothing else on the site is.

The first version solved the company's problems instead (7 to 10). The Get help guide was added after that, and it is now the first thing a visitor sees. [How it was built](how-it-was-built.md) explains the change.
