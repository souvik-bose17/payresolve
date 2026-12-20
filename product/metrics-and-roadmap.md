# Metrics, risks and roadmap

## How success would be measured

There are no users yet, so there are no results. These are the measures to set up first.

**Main measure:** failed payments resolved by the deadline.

| What moves it | Measure |
|---|---|
| Speed | Time from failure to the first customer message |
| Certainty | Cases where the debit is confirmed within 24 hours |
| Reliability | Tasks finished without staff help |

**For the Get help guide:** people who reach an answer after choosing an app, and people who copy the message.

**Must not get worse:** wrong messages sent, and possible double refunds.

## What has been checked

| Check | Result on 20 December 2026 |
|---|---|
| Automatic tests of the full version on PostgreSQL | All 35 passed |
| Every path through the Get help guide, in a browser | 180 paths, no errors |
| Chatbot on 30 messages not used while building it | Understood 25. The other five were fixed and added to the tests |
| Site and chatbot give the same date | 224 combinations, all matched |
| HubSpot, Jira and Brevo | Worked with real accounts, from simulated payments |

The chatbot messages are written examples, not messages from real customers.

## Risks

Score = likelihood × impact, each from 1 to 5.

| Risk | Score | Response |
|---|---|---|
| A secret key reaches GitHub | 3 × 5 = 15 | Git ignores the key file. Replace a leaked key at once |
| HubSpot trial features end | 4 × 3 = 12 | Use only contacts and tickets |
| Test events differ from real payments | 4 × 3 = 12 | State the difference in the README |
| A customer is refunded twice | 2 × 5 = 10 | Flag it and make a person check |
| The RBI rule changes | 2 × 4 = 8 | Keep the rule small and tested |

## Roadmap

| When | Goal | Work |
|---|---|---|
| **Now** | Learn from people | Test with two friends, then with someone in bank or payment support |
| **Next** | Fix what they find | Solve the top two problems. Add search by payment ID |
| **Later** | Make it easier to run | Put the full version online. Add a daily summary. Prevent a second ticket after a crash |

**Would change the plan:** if people can't tell a failed payment from an order problem, the "What went wrong?" question must be fixed before anything else.
