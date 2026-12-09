# Authorization

## 1. Roles

| Role | Scope | Where enforced |
|---|---|---|
| `visitor` | public read only | route classification |
| `user` | own resources; participant actions | auth middleware + service checks |
| `support` | read-only operational data; reported content review | admin role middleware |
| `dispute_reviewer` | dispute queue, decisions; read-only elsewhere | admin role middleware |
| `admin` | everything incl. settings, ledgers, payouts recording | admin role middleware |

A phone can be a normal user and an admin; admin abilities apply only inside `/admin` routes
with an admin token.

## 2. Role Capability Matrix (admin panel)

| Capability | Support | Dispute Reviewer | Admin |
|---|---|---|---|
| Search/view users, books, loans | ✅ | ✅ | ✅ |
| View phone (masked) | ✅ | ✅ (case context) | ✅ (full) |
| Suspend/unsuspend users | ❌ | ❌ | ✅ |
| Manage admins (create/promote/update/toggle) | ❌ | ❌ | ✅ |
| Hide/unhide/remove books | ❌ (report to admin) | ❌ | ✅ |
| Force-cancel loans | ❌ | ❌ | ✅ |
| View disputes | ✅ read | ✅ | ✅ |
| Decide disputes | ❌ | ✅ | ✅ |
| Record manual compensation payout | ❌ | ❌ | ✅ |
| Hide ratings / moderate messages | ✅ | ❌ | ✅ |
| Edit settings | ❌ | ❌ | ✅ |
| View/export ledgers | ❌ | ❌ | ✅ |
| View audit log | ❌ | ❌ | ✅ |
| View SMS logs | ✅ | ❌ | ✅ |
| Admin login audit | — | — | ✅ |

Denied access returns 403 `AUTHZ_001` and (for admins) is logged as a denied attempt.

## 3. Resource Rules (user-facing)

| Resource | Rule |
|---|---|
| Profile | User edits only own; public fields exposed to all |
| Book listing | Owner creates/edits/pauses/removes; edits blocked with non-terminal loan |
| Book images | Only owner; must remain 1–3 |
| Request | Borrower creates/cancels own; owner accepts/rejects only their incoming |
| Loan | Visible to owner + borrower only; transitions restricted by role in flow |
| Payment | Borrower initiates/retries; both parties can view status |
| Handover code | SMS to borrower; confirm endpoint owner-only |
| Return code | SMS to owner; confirm endpoint borrower-only |
| Dispute | Participants create/view; reviewers/admin decide; evidence via signed URLs |
| Rating | Participant submits for counterparty post-completion; public read; admin hide |
| Chat | Participants only (loan-scoped); read-only when loan closed |
| Phone sharing | Participant with accepted request; per-loan, opt-in, revocable |
| Notifications | Own only |
| Ledgers | Admin only |
| Settings | Admin only (read: admin) |
| Audit log | Admin only |
| SMS logs | Support/admin |

## 4. Endpoint Authorization Matrix

| Endpoint | Auth | Role/ownership check |
|---|---|---|
| `POST /auth/otp/request`, `/verify`, `/refresh` | public | rate-limited |
| `POST /auth/logout` | user | own session |
| `GET /me`, `PATCH /me`, `POST /me/avatar` | user | self |
| `GET /users/:id` | public | public fields only |
| `GET /books`, `GET /books/:id` | public | active listings; detail allowed for any state |
| `POST /books`, `PATCH /books/:id`, `DELETE /books/:id` | user | owner; state guard |
| `POST /books/:id/images`, `DELETE /books/:id/images/:img` | user | owner |
| `POST /books/:id/requests` | user | profile complete; limit; not owner; book active |
| `GET /me/requests`, `GET /me/incoming-requests` | user | self-scoped |
| `POST /requests/:id/accept`, `/reject` | user | owner of book; pending |
| `POST /requests/:id/cancel` | user | borrower; pending/awaiting_payment |
| `GET /loans/:id` | user | participant only |
| `POST /loans/:id/payment` | user | borrower; state |
| `GET /payments/callback` | public | provider verification; idempotent |
| `POST /loans/:id/handover/start`, `/confirm` | user | owner; state |
| `POST /loans/:id/return/start`, `/confirm` | user | borrower; state |
| `POST /loans/:id/renew`, `/renew/approve`, `/renew/reject` | user | borrower/owner respectively |
| `POST /loans/:id/cancel` | user | participant; pre-handover state |
| `POST /loans/:id/share-phone` | user | participant; accepted+ |
| `POST /loans/:id/ratings` | user | participant; completed; window |
| `POST /loans/:id/disputes` | user | participant; window |
| `GET /me/disputes`, `GET /disputes/:id` | user | participant; reviewer/admin via admin API |
| `GET /conversations/:id/messages` | user | participant |
| `POST /conversations/:id/messages` | user | participant; loan not closed |
| `WS /ws/conversations/:id` | user | participant; origin check |
| `POST /messages/:id/report` | user | participant |
| `GET /notifications`, mark read | user | self |
| `GET /admin/*` | admin token | matrix above |
| `GET/POST /admin/admins`, `PATCH /admin/admins/:id` | admin | admin only |
| `POST /admin/users/:id/suspend`, `/unsuspend` | admin | admin only |
| `POST /admin/settings` | admin | admin only |
| `GET /admin/ledgers/*` | admin | admin only |
| `GET /healthz`, `/readyz` | public | no PII |

## 5. Implementation Pattern

Rust extractors:
- `AuthUser` — validates access cookie, loads session, rejects revoked/suspended.
- `AdminUser<Role>` — validates admin token and asserts allowed roles per route.
- Services re-check ownership/state even after middleware (defense in depth): e.g.,
  `ensure_participant(loan, user_id)`, `ensure_owner(book, user_id)`.

Rules:
- Never trust IDs from the client for ownership; always compare against the authenticated
  principal.
- Return 404 for resources the caller should not know exist (where leaking existence is a
  privacy risk, e.g., loans); 403 otherwise.
- Admin denials are audited.

## 6. Data Visibility

| Data | Public | Participants | Support | Reviewer | Admin |
|---|---|---|---|---|---|
| Display name, city, avatar, stats | ✅ | ✅ | ✅ | ✅ | ✅ |
| Phone | ❌ | ✅ if shared | masked | masked (case) | full |
| Book images | ✅ | ✅ | ✅ | ✅ | ✅ |
| Dispute evidence | ❌ | ✅ | ❌ (unless reported) | ✅ | ✅ |
| Payment details | ❌ | ✅ own loan | ✅ | ✅ (case) | ✅ |
| Chat messages | ❌ | ✅ | reported context only | ✅ (case) | ✅ |
| Ledgers | ❌ | ❌ | ❌ | ❌ | ✅ |
| Audit log | ❌ | ❌ | ❌ | ❌ | ✅ |

## 7. Tests Required

- Every admin role × every admin endpoint (allowed/denied).
- Ownership tests for books, requests, loans, disputes, chat.
- Suspended user cannot mutate or create loans (existing loans untouched).
- Non-participant cannot read loan, chat, or dispute.
- Support cannot call ledger/settings endpoints (403 + audit).
