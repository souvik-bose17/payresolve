# How it was built

## The steps

| Step | What happened | Result |
|---|---|---|
| 1. Find the rule | Read RBI's circular on failed payments | One clear deadline for each payment type |
| 2. Map the process | Drew every step, including duplicates, outages and double refunds | [Flowchart](https://souvik-bose17.github.io/payresolve/#how) |
| 3. Write requirements | Nine requirements, each linked to a test | [PRD](prd.md) |
| 4. Build the case system | Cases, deadlines, retries and a staff screen | Python app with automatic tests |
| 5. Connect real tools | HubSpot, Jira and Brevo, from simulated failed payments | [Proof](../README.md#proof-from-real-accounts) |
| 6. Turn it round to the customer | Added the Get help guide | [Get help](https://souvik-bose17.github.io/payresolve/#help) |
| 7. Explain it | Added the tour, the chatbot and the demo email | [Live site](https://souvik-bose17.github.io/payresolve/) |

## What changed, and why

**The site opened on the wrong screen.**
The first version started with a staff list full of cases. A visitor couldn't tell who it was for, which app the payment came from, or what to do. It now starts with one question anyone can answer: which app did you use?

**Razorpay was left out.**
Connecting a payment gateway meant business verification. That was too much for a project that will never move real money. The system uses signed, simulated events in Razorpay's format instead, and says so wherever it matters.

**The chatbot follows rules, not an AI model.**
A wrong date about someone's money is worse than "I didn't understand". The cost is that it knows less.

**The demo email was hidden.**
It sat at the bottom of the last step, behind a second button. During a review of the live site, it couldn't be found. It now appears under the first question and below the answer, and has its own link.

## What was learned

- Start with the person who has the problem, not the screen that was hardest to build.
- A feature nobody can find isn't finished.
- "Failed" is not the same as "refund due". Much of the design follows from that difference.

## What is still missing

No user has tested it, and nobody who handles failed payments has reviewed it. That is the next step: [user test plan](user-test-plan.md).
