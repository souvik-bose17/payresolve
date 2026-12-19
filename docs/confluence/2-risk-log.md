# Risk log

Score = likelihood × impact, each from 1 to 5. Review it at the end of every sprint.

| ID | Risk | Score | Response |
|---|---|---|---|
| 1 | A customer is refunded twice | 2 × 5 = 10 | Flag it and make a person check |
| 2 | A secret key is pushed to GitHub | 3 × 5 = 15 | Git ignores `.env`. If a key leaks, replace it at once |
| 3 | HubSpot's trial features end after 90 days | 4 × 3 = 12 | Use only contacts and tickets. Record a demo early |
| 4 | Test mode behaves differently from real payments | 4 × 3 = 12 | List the differences in the README |
| 5 | The RBI rule changes | 2 × 4 = 8 | Keep the rule in one file, `rules.py` |
