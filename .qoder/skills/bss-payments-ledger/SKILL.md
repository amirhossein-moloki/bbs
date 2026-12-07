---
name: bss-payments-ledger
description: Zibal payment integration, money split, and append-only ledgers for BSS. Use when implementing or reviewing payment creation/callback, verification, refunds, fee split, fund/platform ledger entries, reconciliation jobs, payout records, settings that affect money, or any IRR amount handling.
---

# BSS Payments & Ledgers

## Purpose
Protect the only money flow in the MVP: the mandatory 200,000 IRR participation payment,
split between the compensation fund and the platform, refundable only before handover.

## Activation Conditions
Activate for payment endpoints and callbacks, refund logic, ledger writes, reconciliation,
admin payout records, settings affecting amounts/shares, or any code that touches
`amount_irr`, `fund_share_irr`, `platform_share_irr`, or ledger tables.

## Required Inputs
- Payment/refund rules from `docs/03-product/FEATURES.md` (F-08, F-14, F-20)
- Provider contract in `docs/04-architecture/INTEGRATIONS.md`
- Error codes `PAY_*`, `REFUND_*`
- Current settings snapshot (`participation_amount_irr`, `fund_share_percent`)

## Execution Guidelines
1. Snapshot settings on the payment/loan row at creation; later setting changes do not
   alter existing payments.
2. Create a payment row (`pending`) before redirecting to Zibal; store provider intent id.
3. Callback: verify authenticity, then process idempotently by `track_id`; repeated
   callbacks must not create duplicate effects.
4. On success: mark payment `paid`, loan `awaiting_handover`, compute
   `fund = round(amount * percent / 100)` and `platform = amount - fund`, insert one
   `contribution_in` and one `commission_in` ledger row in the same transaction.
5. Refund only while `paid` and `handover_confirmed_at IS NULL`. Reverse exactly the two
   original entries (opposite sign) — never partial, never edit/delete originals.
6. Refund states: `pending → processing → completed|manual_required`; retries capped at 3,
   idempotent per payment.
7. Reconciliation job compares provider reports with local payments; discrepancies go to
   a manual queue, never auto-adjust ledgers.
8. Admin payout records create `compensation_out` entries within the global cap.
9. Use integer IRR (`i64`); format Toman only at display. No floats, no rounding drift.

## Expected Outputs
- Payment/refund/ledger code with transactional atomicity
- Tests for duplicate callbacks, failed payment, refund reversal, cap enforcement
- Ledger balance invariant check (`SUM(amount)` matches expectations)

## Quality Checklist
- [ ] Amount never accepted from client; always from settings snapshot
- [ ] Callback idempotent by `track_id`; no double credit
- [ ] Ledger rows only INSERTed; reversals reference originals
- [ ] Fund + platform split sums exactly to amount
- [ ] Refund blocked after handover confirmation
- [ ] No money path without a transaction

## BSS-Specific Rules
- Participation is mandatory and non-refundable by product messaging, but technically
  refundable only before handover per ADR-006.
- MVP has no paid lending, no owner payouts, no withdrawals.
- `mock` payment provider must exercise the full flow offline.
- Ledger and payment records are retained permanently for audit.

## References
- `docs/03-product/FEATURES.md` F-08, F-14, F-20
- `docs/04-architecture/INTEGRATIONS.md`, `ARCHITECTURE.md` (money design)
- `docs/05-database/DATABASE_SCHEMA.md` (payments, refunds, ledgers)
- `docs/06-api/API_SPECIFICATION.md` (payment endpoints)
