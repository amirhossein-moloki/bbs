# Open Questions and TBDs

Items here are **not** decided. Do not invent answers; pick the documented fallback if a
task is blocked, and record the choice in `DECISIONS.md` once confirmed.

| ID | Question | Impact | Current fallback | Owner |
|---|---|---|---|---|
| OQ-01 | Domain name (brand stays "BSS") | SEO, cookies, deploy | Use `localhost` + placeholders; domain configurable via env | Product owner |
| OQ-02 | Numeric criteria for trust levels (new / good / attention / high-risk / blocked) | Trust UX, automation | MVP shows stats + manual suspension only | Product owner |
| OQ-03 | Default loan durations beyond 15/30 days | Listing form | Only 15 and 30 in MVP | Product owner |
| OQ-04 | Compensation cap value (1,000,000 T assumed) | Fund exposure | Setting default 10,000,000 IRR, editable by admin | Business/legal |
| OQ-05 | Fee split ratio default (75/25 assumed) | Fund vs revenue | Editable setting | Business |
| OQ-06 | Legal form of the fund; insurance regulations applicability | Launch gate | Pilot only; "compensation fund" wording; legal review required | Legal |
| OQ-07 | Automatic provider refund support in Zibal | Refund flow UX | Attempt API refund; fall back to `manual_required` queue | Engineering |
| OQ-08 | SMS pattern IDs and exact template texts | SMS delivery | Approved patterns must exist in Melipayamak panel | Ops |
| OQ-09 | Account deletion policy details (retention period, phone reuse) | Compliance | Soft-deactivate, anonymize profile, keep financial records, block login | Legal |
| OQ-10 | Rating edit window / reply to rating | Ratings UX | No edit, no reply in MVP | Product |
| OQ-11 | Dispute SLA (hours to first response) | Support ops | Unspecified; admin queue only | Ops |
| OQ-12 | Whether support may see full phone numbers | Privacy vs ops | Support sees masked phone except in assigned disputes | Product/legal |
| OQ-13 | Tax treatment of platform share | Finance | Out of scope for pilot; consult accountant | Finance |
| OQ-14 | Pilot launch communities and seeding plan | Growth | Cross-university + book clubs | Marketing |
| OQ-15 | Data retention for chat messages after account deactivation | Privacy | Retain with loan records for 1 year, then purge (policy TBD) | Legal |
| OQ-16 | Need for neighborhood/map filtering post-pilot | Product roadmap | City only in MVP | Product |
| OQ-17 | Domain email / support contact channel | Trust pages | Placeholder support phone/email to be provided | Ops |
| OQ-18 | Monitoring/alerting channel (email/Telegram) | Ops | Structured logs + uptime check; alert channel TBD | DevOps |
| OQ-19 | Minimum content required at launch (books/users) | Launch criteria | 150 listings / 100 users hypothesis | Marketing |
| OQ-20 | Whether to display declared book value publicly | Trust vs privacy | Show only in loan context to counterparty | Product |
| OQ-21 | Final similarity threshold for catalog duplicate candidates (ADR-036) | Queue volume vs recall | 0.55 via `CATALOG_SIMILARITY_THRESHOLD`; tune on pilot data | Product/Eng |
| OQ-22 | Should merged catalog spellings still match search as aliases (ADR-036)? | Search UX vs dedupe clarity | Hidden from suggestions; typed variants resolve silently to the survivor on write | Product |

## Decision Log for Fallbacks

When a fallback above becomes permanent, append an ADR to `DECISIONS.md` and update this
table with a link.
