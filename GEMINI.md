# GEMINI.md

This repository uses a single agent protocol. Read and follow **AGENTS.md** before
doing anything else. This file intentionally contains no independent rules.

Essentials:

1. Read the docs listed in AGENTS.md §1 in order.
2. Never change loan/payment/refund rules without an accepted ADR.
3. Amounts are integer IRR; Toman is display-only.
4. OTP/handover/return codes are stored hashed and never logged.
5. Follow the role matrix; enforce authorization server-side.
6. Update tests, docs, `PROGRESS.md`, and `DECISIONS.md` with every meaningful change.
