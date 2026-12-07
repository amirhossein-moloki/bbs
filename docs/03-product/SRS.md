# Software Requirements Specification (SRS)

Derived from PRD and FEATURES. Requirement IDs are stable and referenced by tests.
`F-xx` = feature in `03-product/FEATURES.md`; `AC-xx` = acceptance in `10-testing/`.

## 1. Scope

Web application (Persian RTL) with a Rust REST/WebSocket API and PostgreSQL database.
Single-city pilot (Tehran), free lending, mandatory participation fee, custody codes,
ratings, disputes, admin operations, ledgering.

## 2. Definitions

See `01-project/GLOSSARY.md`. “Non-terminal loan” = status in
`awaiting_payment`, `awaiting_handover`, `active`.

## 3. Functional Requirements

### 3.1 Identity and Access

| ID | Requirement | Feature |
|---|---|---|
| FR-01 | The system shall authenticate users by phone number and a 6-digit OTP sent via SMS. | F-01 |
| FR-02 | OTP shall expire after 120 s, allow 5 attempts, and enforce a 60 s resend cooldown and 5 sends/hour/phone. | F-01 |
| FR-03 | A user record shall be created on first successful verification with status `pending_profile`. | F-01 |
| FR-04 | Sessions shall use 15-minute access and 14-day refresh JWTs in HttpOnly cookies with rotation and revocation. | F-01 |
| FR-05 | A user shall complete a profile (display name, city) before lending actions. | F-02 |
| FR-06 | Suspended accounts shall be denied login and all mutations. | F-01, F-19 |
| FR-07 | Admin panel access shall require an `admin_users` row and a role (`admin`, `support`, `dispute_reviewer`). | F-19 |

### 3.2 Books

| ID | Requirement | Feature |
|---|---|---|
| FR-08 | Owners shall create listings with title, author, category, condition, city, 15/30-day duration, description, optional value, and 1–3 images. | F-03 |
| FR-09 | Listing images shall be ≤5 MB, JPEG/PNG/WebP, validated by content, stored in the public bucket with unguessable keys. | F-03 |
| FR-10 | Owners shall pause, resume, edit, and soft-remove listings; any non-terminal loan blocks pause/removal. | F-03 |
| FR-11 | Public search shall filter by city, category, condition; sort newest; paginate 20 (max 50). | F-04 |
| FR-12 | Search shall be Persian-normalized and substring-matching on title and author. | F-04 |
| FR-13 | Book detail pages shall be server-rendered, indexable, and never expose phone numbers. | F-05 |

### 3.3 Requests and Loans

| ID | Requirement | Feature |
|---|---|---|
| FR-14 | A borrower shall create at most one pending request per book and hold at most 2 non-terminal loans. | F-06 |
| FR-15 | Pending requests shall expire 48 h after creation. | F-13 |
| FR-16 | An owner shall accept or reject a pending request; acceptance shall expire other pending requests for that book atomically. | F-07 |
| FR-17 | Acceptance shall create a loan in `awaiting_payment` with a 24 h payment deadline and a fee snapshot. | F-07 |
| FR-18 | A borrower shall cancel a request/loan before handover; a paid pre-handover cancellation shall refund automatically. | F-06, F-14 |
| FR-19 | Loan status transitions shall follow the state machine in `04-architecture/ARCHITECTURE.md` §5 only. | F-07–F-11 |
| FR-20 | A book shall have at most one non-terminal loan at any time. | F-07 |
| FR-21 | Active loans shall show due dates (Jalali) and be marked overdue automatically past due. | F-10, F-13 |
| FR-22 | A borrower shall request one 15-day renewal while active; the owner shall approve or reject; only one renewal per loan. | F-12 |

### 3.4 Payments and Fund

| ID | Requirement | Feature |
|---|---|---|
| FR-23 | The borrower shall pay a participation fee equal to the settings value (default 200,000 IRR) after acceptance and within 24 h. | F-08 |
| FR-24 | Payment success shall be confirmed server-side via the provider verify API; callbacks shall be idempotent by provider track ID. | F-08 |
| FR-25 | On success, the fee shall be split and appended to fund and platform ledgers using the configured percentage snapshot. | F-08, F-20 |
| FR-26 | Unpaid loans past deadline shall expire and release the book. | F-13 |
| FR-27 | Refunds shall be full, single per payment, only before handover confirmation, and idempotent. | F-14 |
| FR-28 | Refund failures shall be retried, then marked `manual_required` and surfaced to admins. | F-14 |
| FR-29 | Ledgers shall be append-only; corrections require an opposite signed entry referencing the original. | F-20 |
| FR-30 | Compensation payouts shall be capped by settings and recorded as fund outflows. | F-16, F-20 |

### 3.5 Custody Codes

| ID | Requirement | Feature |
|---|---|---|
| FR-31 | The handover code shall be sent to the borrower and entered only by the owner to confirm handover. | F-09 |
| FR-32 | The return code shall be sent to the owner and entered only by the borrower to confirm return. | F-11 |
| FR-33 | Codes shall be 6 digits, expire in 10 min, allow 5 attempts, and be stored only as HMAC hashes. | F-09, F-11 |
| FR-34 | Code resend shall be rate-limited (120 s cooldown, 3/hour/loan-purpose). | F-09, F-11 |
| FR-35 | Plaintext codes shall never be logged or returned by any API. | F-09 |

### 3.6 Trust and Community

| ID | Requirement | Feature |
|---|---|---|
| FR-36 | Participants shall rate each other once per completed loan within 30 days (1–5 stars + ≤500-char comment). | F-15 |
| FR-37 | Ratings and comments shall be publicly viewable per profile and hideable by admins. | F-15 |
| FR-38 | Public profiles shall show display name, city, join month, lending stats, ratings — never phone. | F-02 |
| FR-39 | Participants shall open disputes on active/overdue loans or within 7 days after completion, with up to 5 private evidence images. | F-16 |
| FR-40 | Disputes shall be decided by a dispute reviewer or admin with a reason; compensation is manual and capped. | F-16 |
| FR-41 | Phone sharing shall be opt-in, per loan, post-acceptance, and reversible. | F-21 |

### 3.7 Communication

| ID | Requirement | Feature |
|---|---|---|
| FR-42 | Each request shall create one conversation visible only to the two participants. | F-18 |
| FR-43 | Chat messages shall be text ≤2000 chars, delivered in real time via WebSocket with REST history fallback. | F-18 |
| FR-44 | Users shall report messages; support shall review only reported context, with audit. | F-18 |
| FR-45 | In-app notifications shall cover all lifecycle events; SMS shall be limited to OTP, custody codes, and due/overdue reminders. | F-17 |

### 3.8 Administration

| ID | Requirement | Feature |
|---|---|---|
| FR-46 | Admins shall manage settings with validation and versioned audit entries. | F-19, F-20 |
| FR-47 | Admins shall suspend users, hide books/ratings, and force-cancel loans with reasons. | F-19 |
| FR-48 | Support shall be read-only for operations and have no ledger/settings access. | F-19 |
| FR-49 | Every admin mutation shall append an audit log entry with actor, target, before/after, reason, IP. | F-22 |
| FR-50 | Ledger and audit views shall support filtering and CSV export (admin only). | F-19, F-22 |

## 4. Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-01 | P95 latency: catalog/search <300 ms, detail <300 ms, mutations <500 ms at 100 RPS on pilot hardware. |
| NFR-02 | Uptime 99.5% monthly; health endpoints monitored every 60 s. |
| NFR-03 | All money mutations serializable/transactional; no negative-fund payout without explicit admin override + note. |
| NFR-04 | Secrets only via env; no secrets in repo; rotation documented. |
| NFR-05 | OWASP Top 10 mitigations per `08-security/SECURITY.md`. |
| NFR-06 | Accessibility WCAG 2.1 AA; keyboard navigable; visible focus; labels. |
| NFR-07 | Mobile-first 360–1440 px; no horizontal scroll at 320 px; touch targets ≥44 px. |
| NFR-08 | Persian formatting centralized: Jalali dates, Persian digits, Toman display. |
| NFR-09 | Logs structured JSON with request_id; no PII, phones, codes, tokens. |
| NFR-10 | Backup daily 03:00 Asia/Tehran; RPO 24 h; RTO 4 h; restore tested pre-launch. |
| NFR-11 | Deploy reproducible via Docker Compose; migrations idempotent on boot. |
| NFR-12 | External providers replaceable by `mock` via env; no provider calls in unit tests. |
| NFR-13 | Admin UI usable on desktop; core user flows fully usable on mobile. |
| NFR-14 | Data model preserves financial history; no destructive deletes of loans/payments/ledgers. |
| NFR-15 | Rate limits: 120 req/min/IP global, 20 auth/min/IP, 10 uploads/min/user. |

## 5. Data Requirements

See `05-database/DATABASE_SCHEMA.md`. Key rules: UTC timestamps; IRR bigints; soft states,
no hard deletes for financial entities; UUID primary keys; unique phone; partial unique
indexes enforce one non-terminal loan per book and one pending request per (book, borrower).

## 6. External Interface Requirements

| Interface | Detail |
|---|---|
| Payment | Zibal request/verify/refund via HTTPS; callback URL allow-listed; server-side verify. |
| SMS | Melipayamak patterns; delivery logs; retry on 5xx once. |
| Storage | S3-compatible API; public/private buckets; signed URLs 10 min. |
| Browser | Evergreen Chrome/Firefox/Safari/Edge; mobile Chrome/Safari. |

## 7. Constraints

- Rust + Axum + SeaORM backend; Next.js + TS frontend; PostgreSQL 16.
- Single VPS, Docker Compose; no Kubernetes, no message broker in MVP.
- No mobile app; no offline support.

## 8. Traceability

| Requirement group | Features | Acceptance | Tests |
|---|---|---|---|
| FR-01…07 | F-01, F-02, F-19 | AC-01…04, AC-27 | TC-01…06 |
| FR-08…13 | F-03…F-05 | AC-05…08 | TC-07…12 |
| FR-14…22 | F-06…F-13 | AC-09…19 | TC-13…24 |
| FR-23…30 | F-08, F-14, F-16, F-20 | AC-11, 12, 20, 22, 29, 30 | TC-15…20, 28…31 |
| FR-31…35 | F-09, F-11 | AC-13, 14, 16 | TC-18, 21 |
| FR-36…41 | F-02, F-15, F-16, F-21 | AC-21…23, 31 | TC-25…27, 33 |
| FR-42…45 | F-17, F-18 | AC-24…26 | TC-22, 23 |
| FR-46…50 | F-19, F-20, F-22 | AC-27…30, 32 | TC-29…34 |

## 9. Assumptions

- Zibal supports refunds via API; if not, manual queue is the documented fallback (OQ-07).
- Melipayamak pattern IDs are provided via env before production launch.
- Pilot traffic fits a single API instance (see ADR-026).
