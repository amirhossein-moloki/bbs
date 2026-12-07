# Project Overview — BSS

## 1. One-Line Description

A local, trust-based marketplace where people in Tehran lend their physical books
to each other for free, verified by SMS handover/return codes, funded by a small
participation fee split between a compensation fund and the platform.

## 2. What Problem It Solves

- Millions of books sit unused on personal shelves after being read once.
- Many readers cannot afford to buy every book they want, or cannot find niche titles locally.
- There is no organized, searchable channel connecting the two groups, and strangers
  lack a reason to trust each other with physical property.

BSS creates that channel: searchable inventory, structured requests, chat, and a
verifiable custody chain (who has the book, since when, due when).

## 3. What BSS Is / Is Not

| Is | Is Not |
|---|---|
| A two-sided marketplace (lender ↔ borrower) | A bookstore; no selling |
| A trust and workflow layer | A logistics company; no shipping |
| A community infrastructure for reading | A library replacing public libraries |
| A web app (responsive) | A native mobile app (MVP) |
| Free lending with a 20,000 T cash participation | A paid rental service |

A user can be both a lender and a borrower; this dual role is central to network health.

## 4. Business Model

- **Revenue:** a fixed 20,000 T participation payment per accepted, completed loan,
  paid by the borrower before handover, split between fund and platform by an
  admin-configurable percentage (default 75/25).
- **Sustainability goal, not profit maximization:** the project exists to increase
  book circulation and access to culture.
- **Fund:** a compensation fund, separate from platform operating money, ledgered
  independently, used for verified damage/loss compensation within a global cap.
- **Non-goals (MVP):** paid lending, commissions on rentals, advertising, subscriptions.

## 5. Target Market

- Final market: Iran. MVP and pilot: **Tehran**, city-level filtering only.
- Launch communities: university students, book clubs, families with children's books,
  owners of personal libraries, cultural cafés and bookstores (partner channels).

## 6. Core Experience (MVP)

1. Sign up with a phone number via SMS OTP; build a minimal profile.
2. List a book with up to 3 photos, condition, category, 15- or 30-day lending period.
3. Browse/search by title, author, category, city; send a lending request.
4. Owner accepts; other pending requests are closed automatically.
5. Borrower pays 20,000 T via Zibal within 24 hours.
6. At the meeting, the owner enters a code sent to the borrower → custody transfers.
7. Loan is active with a due date; reminders are sent by SMS.
8. At return, the borrower enters a code sent to the owner → loan completes.
9. Both sides rate each other; disputes can be filed with evidence; admins decide.

## 7. Trust Model

- Public stats: completed loans, on-time returns, late returns, confirmed damages,
  lost items, average rating, rating count.
- New users are never penalized for having no history ("no lending history yet").
- Only **verified** incidents (dispute decisions) affect trust data.
- Admin can suspend accounts; every admin action is audited.
- The custody chain is evidenced by two-sided codes, timestamps, and photos.

## 8. Financial Flows (MVP)

```
Borrower --20,000 T--> Zibal --> Platform account
                                   ├─ 75% (default) → Fund ledger
                                   └─ 25% (default) → Platform ledger

Before handover confirmed: cancellation → full automatic refund (reverse both entries)
After handover confirmed:  non-refundable under all circumstances

Damage/loss: admin decision → manual payout → recorded as fund payout entry
```

All amounts are stored as integer IRR. UI displays Toman.

## 9. Scope Summary

**In MVP:** OTP auth, profiles, book CRUD + images, search/filter, requests, accept/reject,
payment, handover/return codes, due-date tracking, SMS reminders, in-app notifications,
chat (WebSocket), ratings, disputes with admin decisions, admin panel (3 roles), fund and
platform ledgers, settings, audit log, SEO public pages, legal pages.

**Out of MVP:** paid lending, shipping, mobile apps, AI features, maps/radius search,
social feed/following, automated fund payouts, multi-city operations, recommendation engine.

## 10. Success Metrics (Pilot)

| Metric | Definition | Target (pilot hypothesis) |
|---|---|---|
| Supply activation | Books listed per active user | ≥ 1.5 |
| Request rate | Requests per listed book per 30 days | ≥ 0.5 |
| Acceptance rate | Accepted / total requests | ≥ 40% |
| Payment success | Paid / accepted | ≥ 85% |
| Handover completion | Handover confirmed / paid | ≥ 90% |
| On-time return | Returns by due date / returns | ≥ 80% |
| D30 return rate | Users active again within 30 days | ≥ 25% |
| Dispute rate | Disputes / completed loans | ≤ 8% |

## 11. Primary Risks

1. **Trust/supply:** people may not lend valuable books to strangers. Mitigation:
   verified custody chain, stats, ratings, fund, code-based handover.
2. **Density:** matching may fail geographically. Mitigation: city pilot, community
   seeding in one area, future neighborhood/map filters.
3. **Revenue:** free lending + modest fee may not cover costs. Mitigation: lean ops,
   fund/platform split review, organizational support later.
4. **Fund solvency:** payouts may exceed contributions. Mitigation: capped liability,
   manual decisions, reserves, legal review.
5. **Overbuilding:** scope creep. Mitigation: this doc set, MVP non-goals, ADR gate.

## 12. Document Map

| Question | Document |
|---|---|
| Why build it? | `02-business/BUSINESS_REQUIREMENTS.md` |
| What exactly does it do? | `03-product/PRD.md`, `FEATURES.md` |
| How do users move through it? | `03-product/USER_FLOWS.md`, `USE_CASES.md` |
| How is it built? | `04-architecture/*`, `05-database/*`, `06-api/*` |
| How does it look/feel? | `07-design/*` |
| How is it verified? | `10-testing/*` |
| How is it shipped? | `11-deployment/*` |
