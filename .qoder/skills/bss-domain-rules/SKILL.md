---
name: bss-domain-rules
description: BSS book-lending domain invariants. Use when implementing or changing loan or request state transitions, verification codes, deadlines, limits, renewals, ratings, disputes, phone sharing, cancellation, expiry, or any behavior that could break custody or money correctness in the BSS marketplace.
---

# BSS Domain Rules

## Purpose
Keep the loan lifecycle, custody codes, limits, and money-adjacent behavior identical to
the binding specification. This skill is the guardrail; the authoritative text is in the
reference docs below.

## Activation Conditions
Activate before writing code, tests, migrations, or copy for:
- loan_requests or loans status changes, accept/reject/cancel, expiry jobs
- payment, refund, renewal, handover/return code flows
- ratings, disputes, phone sharing, notifications tied to lifecycle events
- any change that could create an impossible state or double-count money

## Required Inputs
- The affected task ID from `docs/09-development/TASKS.md`
- Relevant section of `docs/03-product/FEATURES.md` and `docs/03-product/USER_FLOWS.md`
- Current status of related rows (request, loan, payment) when debugging

## Execution Guidelines
1. Restate the transition as `from → to`, the actor, the guard, and side effects.
2. Enforce guards server-side in the service layer inside one DB transaction; take row
   locks before state reads that gate transitions.
3. Write a `loan_events` row for every transition with an idempotency `event_key`.
4. Map each new failure to an existing error code; add a doc/test if none fits.
5. Update `FEATURES.md` / `API_SPECIFICATION.md` in the same change if behavior shifts.

## Invariants (must not drift)
- One non-terminal loan per book. Accepting one request atomically expires/rejects all
  other pending requests for that book.
- Request `pending` expires 48h after creation. `awaiting_payment` expires 24h after
  acceptance; the loan becomes `expired`, the book is released, unpaid payments cancel.
- `awaiting_payment → awaiting_handover` only on verified payment success.
- `awaiting_handover → active` only when the owner enters the borrower's handover code.
- `active → completed` only when the borrower enters the owner's return code.
- Refund allowed only while payment is `paid` and `handover_confirmed_at IS NULL`; after
  handover confirmation money is non-refundable.
- `due_date = handover_at + book.default_loan_days` (15 or 30). Renewal adds 15 days,
  owner-approved, once, only while active and before due date.
- A borrower may hold at most 2 active/awaiting loans at once.
- Codes: handover code goes to borrower, entered by owner; return code goes to owner,
  entered by borrower. 6 digits, TTL 10 min, max 5 attempts, resend cooldown 120 s,
  3 resends/hour, stored as HMAC-SHA256 only.
- OTP: 6 digits, TTL 2 min, 5 attempts, 60 s resend, 5/hour/phone.
- Ratings: 1–5 stars + optional text ≤500 chars, once per side, within 30 days of
  completion.
- Disputes: within 7 days after completion, ≤5 private evidence images, admin decision,
  payouts recorded manually, global cap 10,000,000 IRR.
- Phone sharing is per-loan, opt-in, only after acceptance.

## Expected Outputs
- State change implemented with guard + transaction + event row
- Updated tests covering the happy path and every failure branch
- Doc updates when behavior or wording changed

## Quality Checklist
- [ ] No path can reach an impossible status
- [ ] No money path can double-count or lose IRR
- [ ] All transitions emit exactly one idempotent event
- [ ] Expiry, wrong-code, refund, and race cases have tests

## BSS-Specific Rules
- Never invent product behavior; use `OPEN_QUESTIONS.md` fallbacks and flag decisions.
- Persian user-facing text lives in the single copy module; code stays English.
- Money is integer IRR; Toman is display only (IRR / 10).

## References
- `docs/03-product/FEATURES.md`, `USER_FLOWS.md`, `USE_CASES.md`
- `docs/04-architecture/ARCHITECTURE.md` (state machine, jobs)
- `docs/05-database/DATABASE_SCHEMA.md` (constraints, indexes)
- `AGENTS.md` §6
