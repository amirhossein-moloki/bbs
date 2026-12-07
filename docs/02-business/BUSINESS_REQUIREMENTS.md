# Business Requirements

## 1. Vision

Make access to books cheaper and more social by turning private shelves into a shared,
trusted, local library — starting in Tehran.

## 2. Objectives (ranked)

1. **Social:** increase book circulation and reading access.
2. **Trust:** make lending to strangers safe and verifiable.
3. **Sustainability:** cover platform operating costs without turning lending into commerce.
4. **Learning:** validate whether strangers will lend/borrow at sufficient volume.

## 3. Constraints

- No inventory ownership, warehousing, or logistics in MVP.
- No paid lending, no owner payouts, no withdrawals.
- Web-only, Persian RTL, Jalali dates.
- One city (Tehran); city-level geography only.
- 4-week implementation window; AI-assisted development.
- Legal review required before public launch (fund model).

## 4. Stakeholders

| Stakeholder | Interest |
|---|---|
| Borrowers | Cheap/free access, nearby books, simple handover |
| Owners | Trust that books return; visibility of custody |
| Platform operator | Sustainability, low ops burden, legal safety |
| Fund contributors | Transparent, capped compensation process |
| Cultural partners (future) | Community programs, space/donation partnerships |
| Regulators (indirect) | Consumer protection, payments, fund legality |

## 5. Value Proposition

| Segment | Value |
|---|---|
| Owner | Reuse books, help readers, contribute to a cultural cause, capped protection |
| Borrower | No rental fee; only symbolic 20,000 T participation; local pickup |
| Both | Searchable local catalog, structured requests, chat, custody records, ratings |
| Society | More circulation, less waste, community ties |

## 6. Operating Model

1. Supply: owners list books (photos, condition, 15/30-day period, optional value).
2. Demand: borrowers search by title/author/category/city and request.
3. Match: owner accepts one request; others close automatically.
4. Commitment: borrower pays 20,000 T within 24h.
5. Custody transfer: two-sided SMS code verifies physical handover.
6. Custody return: two-sided SMS code verifies return; statistics update.
7. Exceptions: no-show, delay, damage, loss → reminders, disputes, admin decisions.
8. Money: participation fee split into fund and platform ledgers; refunds only before
   handover.

## 7. Business Rules (binding)

- BR-01 A loan must be free of rental charge.
- BR-02 The borrower pays exactly one participation fee per loan, equal to the current
  setting (default 20,000 T), non-refundable after handover.
- BR-03 Fee split percentage is configured by admin and snapshotted per payment.
- BR-04 The fund and platform ledger never mix; fund money is not revenue.
- BR-05 A book has at most one non-terminal loan.
- BR-06 A borrower holds at most 2 non-terminal loans.
- BR-07 Pending requests expire after 48h; unpaid accepted loans expire after 24h.
- BR-08 Accepting one request expires all other pending requests for that book.
- BR-09 Cancellation before handover triggers a full refund if paid.
- BR-10 Compensation is verified, capped, manual, and recorded.
- BR-11 New users are not penalized for absence of history.
- BR-12 Phone numbers are private; sharing is per-loan, opt-in, post-acceptance.
- BR-13 Only verified incidents affect trust statistics.
- BR-14 Suspension blocks creating/accepting loans and sending new requests; existing
  obligations remain visible.
- BR-15 Admin actions are audited; ledger entries are immutable.

## 8. Revenue and Costs

Revenue (MVP):
- Platform share of the participation fee (default 25% of 20,000 T = 5,000 T per completed
  payment; refunds reverse it).

Future revenue (not MVP): organizational support, publisher/bookstore partnerships,
optional services, controlled cultural advertising.

Costs: VPS, SMS, domain/TLS, development/maintenance, support, legal, marketing, accounting.

Unit economics placeholder:
```
Contribution per paid loan = 0.25 × 200,000 IRR = 50,000 IRR
Breakeven paid loans/month = monthly operating cost / 50,000 IRR
```
Exact break-even requires real SMS/ops numbers (OQ).

## 9. Key Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Low supply (trust) | High | Fatal | Custody chain, fund, stats, community seeding |
| Low density | Medium | High | City pilot, universities, book clubs, future geo |
| Low repeat usage | Medium | High | Reminders, community content, ratings |
| Refund/payment failures | Medium | Medium | Idempotent adapter, retry queue, manual queue |
| Fund deficit | Medium | High | Cap, manual decisions, reserve tracking, legal review |
| Scope creep | High | High | MVP non-goals, ADR gate, 4-week plan |
| Legal/payment compliance | Medium | High | Legal review before launch, sandbox pilot first |

## 10. Pilot Definition of Success

Within 90 days of pilot start:
- ≥ 150 active listings seeded, ≥ 100 registered users.
- ≥ 50 completed loans; ≥ 85% payment success; ≥ 80% on-time returns.
- ≥ 25% D30 return rate; ≤ 8% dispute rate.
- No unresolved payment/fund reconciliation discrepancy.

## 11. Go/No-Go Criteria (pilot end)

Proceed if: supply growth is organic (≥30% listings from non-seeded users), and handover
completion + return behavior meet targets. Otherwise iterate on supply incentives or
geography before scaling.

## 12. Non-Goals (explicit)

- Paid rental marketplace.
- Courier/postal integration.
- Native apps.
- Recommendation AI.
- Multi-city operations before pilot validation.
- Branch/library center operations.

## 13. Dependencies

- Legal counsel for fund/T&C (before public launch).
- Zibal merchant account (confirmed available).
- Melipayamak account and approved patterns.
- VPS + domain/DNS control.
- Initial community partners for seeding.
