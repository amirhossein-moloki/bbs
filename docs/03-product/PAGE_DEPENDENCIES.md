# Page Dependencies

Status: Approved analysis · Date: 2026-12-08 · Page IDs: `PAGE_INVENTORY.md`.

This document maps pages to features, APIs, entities, and other pages, and defines safe
implementation waves. A page is buildable only when its contracts and upstream pages exist;
gaps are called out instead of being filled with invented behavior.

## 1. Feature → Page Map

| Feature | Primary pages | Supporting pages |
|---|---|---|
| F-01 Phone/OTP auth | AUTH-01 | ADM-01, SYS-03, SYS-02 |
| F-02 Profile | AUTH-02, USR-02 | TRUST-01, AUTH-01 |
| F-03 Book listing | BOOK-01…04 | PUB-02/03, USR-01 |
| F-04 Search/filter | PUB-02 | PUB-01, PUB-03 |
| F-05 Book detail/SEO | PUB-03 | PUB-02, TRUST-01 |
| F-06 Request creation | PUB-03 | LOAN-01/02, MSG-01/02 |
| F-07 Accept/reject/expiry | LOAN-01/02/04 | USR-01, MSG-02 |
| F-08 Payment | LOAN-04 | FIN-01, ADM-07/11/12 |
| F-09 Handover | LOAN-04 | LOAN-03, USR-03 |
| F-10 Active/overdue | LOAN-03/04 | USR-01, ADM-06/07 |
| F-11 Return | LOAN-04 | LOAN-03, TRUST-01 |
| F-12 Renewal | LOAN-04 | LOAN-03, USR-03 |
| F-13 Jobs/reminders | — (background) | USR-03, LOAN-03/04 states |
| F-14 Refunds | LOAN-04 | FIN-01, ADM-07/11 |
| F-15 Ratings | LOAN-04 | TRUST-01, ADM-04/ADM-P01 |
| F-16 Disputes | LOAN-04, TRUST-02/03 | ADM-08/09/11, USR-03 |
| F-17 Notifications | USR-03 | Global nav badge, targets |
| F-18 Chat | MSG-01/02 | LOAN-01/02/04 |
| F-19 Admin ops | ADM-01…14 | SYS-02 |
| F-20 Ledgers/settings | ADM-10/11/12 | ADM-09, PUB-08 |
| F-21 Phone sharing | LOAN-04 | MSG-02, TRUST-01 |
| F-22 Audit | ADM-13 | Every admin mutation |

Journeys and step ordering live in `USER_JOURNEYS.md`; operational flow text lives in
`USER_FLOWS.md`.

## 2. Page → API → Entity

### 2.1 Public / auth / user

| Page | APIs | Entities | Blockers |
|---|---|---|---|
| PUB-01 | none (session read) | — | G-04 for any live stats |
| PUB-02 | `GET /books` | books, images, users, cities, categories | G-01 filters |
| PUB-03 | `GET /books/:id`, `POST /books/:id/requests`, `GET /users/:id` | books, images, users, requests, conversations, settings | — |
| PUB-04/05/06/07/08 | none | — | T-055 content/legal |
| AUTH-01 | `POST /auth/otp/request|verify` | otp_challenges, users, sessions, sms_logs | — |
| AUTH-02 | `GET/PATCH /me` | users, cities | G-01 city list |
| USR-01 | `GET /me`, `/me/loans`, `/me/requests`, `/me/incoming-requests`, `/notifications/unread-count` | users, loans, requests, notifications | — |
| USR-02 | `GET/PATCH /me`, `POST /me/avatar` | users, sessions, storage | G-02 deactivation/sessions |
| USR-03 | notifications endpoints | notifications | G-06 deep-link contract |

### 2.2 Book / loan / messaging

| Page | APIs | Entities | Blockers |
|---|---|---|---|
| BOOK-01 | `GET /books?owner_id=`, `PATCH/DELETE /books/:id` | books, images, loans | per-book request counts TBD |
| BOOK-02 | `POST /books`, image endpoints | books, images, cities, categories, settings | G-01; draft/publish TBD |
| BOOK-03 | `GET/PATCH /books/:id`, image endpoints | books, images | G-01 |
| BOOK-04 | `GET /books/:id`, loans/requests reads | books, loans, requests | per-book loan lookup TBD |
| LOAN-01 | `/me/requests`, `/me/incoming-requests`, accept/reject/cancel | requests, loans, books, users | — |
| LOAN-02 | `GET /requests/:id`, accept/reject/cancel | requests, loans, conversations | — |
| LOAN-03 | `GET /me/loans` | loans, books, users | — |
| LOAN-04 | `GET /loans/:id`, payment/cancel/codes/renew/share/rating/dispute | loans, events, payments, refunds, codes, shares, ratings, disputes, settings | — |
| MSG-01 | `GET /conversations` | conversations, messages | unread filter TBD |
| MSG-02 | messages REST/WS/report | conversations, messages, requests, loans | — |
| TRUST-01 | `GET /users/:id`, `GET /books?owner_id=` | users, ratings, books | G-08 indexability |
| TRUST-02 | `GET /me/disputes` | disputes, loans | — |
| TRUST-03 | `GET /disputes/:id`, evidence upload | disputes, evidence, loans | — |
| FIN-01 | `GET /loans/:id` (verify) | loans, payments, refunds | — |

### 2.3 Admin

| Page | APIs | Entities | Blockers |
|---|---|---|---|
| ADM-01 | admin auth endpoints | admin_users, sessions, otp, audit | — |
| ADM-02 | `GET /admin/dashboard` | aggregates | finance visibility for support (API should omit) |
| ADM-03 | `GET /admin/users` | users | — |
| ADM-04 | `GET /admin/users/:id`, suspend/unsuspend | users, loans, sessions, audit | G-03 ratings discovery |
| ADM-05 | `GET /admin/books`, hide/unhide, `GET /admin/books/:id` | books, loans, audit | — |
| ADM-06 | `GET /admin/loans` | loans | — |
| ADM-07 | `GET /admin/loans/:id`, force-cancel | loans, events, payments, refunds, disputes, audit | — |
| ADM-08 | `GET /admin/disputes` | disputes | OQ-11 SLA undefined |
| ADM-09 | dispute detail/claim/decision/payout, fund ledger read | disputes, evidence, settings, ledgers, audit | — |
| ADM-10 | settings endpoints | settings, audit | — |
| ADM-11/12 | ledger list/export/adjustment | fund/platform ledgers, payments, disputes, audit | — |
| ADM-13 | audit endpoint | audit | G-05 export |
| ADM-14 | SMS logs | sms_logs | — |
| ADM-P01 | missing queue APIs | reports/ratings/messages | G-03 |

## 3. Page-Level Dependency Graph

```mermaid
graph TD
  AUTH[AUTH-01] --> ONB[AUTH-02]
  ONB --> DASH[USR-01]
  PUB1[PUB-01] --> PUB2[PUB-02]
  PUB2 --> PUB3[PUB-03]
  PUB3 --> AUTH
  AUTH --> BOOK2[BOOK-02]
  BOOK2 --> BOOK1[BOOK-01]
  BOOK1 --> BOOK4[BOOK-04]
  BOOK4 --> BOOK3[BOOK-03]
  PUB3 --> REQ[LOAN-02]
  BOOK1 --> INBOX[LOAN-01]
  INBOX --> REQ
  REQ --> LOAN[LOAN-04]
  LOAN --> PAY[FIN-01]
  LOAN --> CHAT[MSG-02]
  CHAT --> CHATS[MSG-01]
  LOAN --> TRUST[TRUST-01]
  LOAN --> DISP[TRUST-03]
  DISP --> DISPS[TRUST-02]
  LOAN --> DASH
  LOAN --> NOTIF[USR-03]
  PUB3 --> TRUST
  ADMIN[ADM-01] --> ADASH[ADM-02]
  ADASH --> AUSERS[ADM-03]
  AUSERS --> AUSER[ADM-04]
  ADASH --> ABOOKS[ADM-05]
  ADASH --> ALOANS[ADM-06]
  ALOANS --> ALOAN[ADM-07]
  ADASH --> ADISP[ADM-08]
  ADISP --> ADISPD[ADM-09]
  AUSER --> ADISP
  ALOAN --> ADISP
  ADASH --> ASET[ADM-10]
  ADASH --> AFUND[ADM-11]
  ADASH --> APLAT[ADM-12]
  ADASH --> AAUD[ADM-13]
  ADASH --> ASMS[ADM-14]
  ADISPD --> AFUND
```

## 4. Implementation Waves

Waves are ordered by contract dependency, not by team preference. A page may be designed
earlier; it is not buildable before its wave entry criteria.

| Wave | Contents | Entry criteria | Exit evidence |
|---|---|---|---|
| 0 | PUB-04…08 static/legal shells; SYS-01/02 | copy + design tokens | lint/typecheck/build; content draft |
| 1 | Admin/auth shell, AUTH-01, AUTH-02, USR-01/02, USR-03 shell, SYS-03 | auth + profile APIs; G-01 for city; G-02 for P1 actions | auth E2E incl. suspended |
| 2 | PUB-01/02/03, BOOK-01/02/03/04 | books/upload APIs; G-01 for taxonomy; image flow | listing + discovery E2E |
| 3 | LOAN-01/02, MSG-01/02 | request/conversation/WS APIs | request + chat E2E |
| 4 | LOAN-04 (payment + cancel), FIN-01 | Zibal mock + verify idempotency | paid/failed/expired/deadline |
| 5 | LOAN-04 (handover, active, return), LOAN-03 | code APIs + jobs | handover/return/overdue E2E |
| 6 | LOAN-04 (renewal, phone share), USR-03 targets | renewal/share/notification APIs; G-06 | renewal/revocation E2E |
| 7 | LOAN-04 ratings/disputes, TRUST-01/02/03 | rating/dispute/evidence APIs | rating/dispute E2E |
| 8 | ADM-01…08, ADM-14 | admin auth/ops APIs | role matrix tests |
| 9 | ADM-09, ADM-10/11/12 | decision/payout/settings/ledger APIs | money/audit E2E |
| 10 | ADM-13, ADM-02 | audit/dashboard APIs | audit retention check |
| 11 | ADM-P01 (proposed) | G-03 API contract first | moderation E2E |

Notes:

- PUB-04 (P1) can ship in wave 0/1; it has no data dependency and helps support.
- TRUST-01 (P1) can ship after wave 5 (needs ratings/loans data) but must not block launch.
- ADM-02/13/14 are P1; operational ability to suspend/hide/decide/pay (P0 pages) does not
  depend on them.
- Deactivation/sessions (USR-02 P1) are blocked on G-02 and must not be mocked.
- Admin moderation console (ADM-P01) is blocked on the reported-messages/rating API and an
  API-spec update; it is not part of the 44-page confirmed set.

## 5. Shared UI Dependencies

Page specs assume these patterns; if a pattern is missing, AGENTS §2.B requires updating
design docs + tokens + `/design` before implementation.

| Pattern | Used by |
|---|---|
| Book card / cover fallback | PUB-02/03, BOOK-01/04, LOAN-01/03/04, ADM-05 |
| Status badge (book/request/loan/dispute) | All lifecycle pages + admin |
| Money display (`formatToman`) | PUB-03, LOAN-04, FIN-01, ADM-07/09/11/12 |
| Jalali date/time | Every dated surface |
| Code input dialog + countdown/attempts | LOAN-04 |
| Confirm dialog with reason | LOAN-01/04, BOOK-01/04, ADM-04/05/07/09/11/12 |
| Empty state with next action | All lists |
| Error state with `request_id` | All data pages |
| Role banner / read-only badge | Admin pages |
| Signed-evidence gallery | TRUST-03, ADM-09 |
| Chat composer + read-only banner | MSG-02 |

## 6. Dependency Gaps That Block Pages

| Gap | Blocks | Required decision/contract |
|---|---|---|
| G-01 reference data endpoints | PUB-02 filters, BOOK-02/03, AUTH-02 city, ADM filters | Add `GET /cities`, `GET /categories` (or embed options in a documented endpoint) |
| G-02 deactivation/sessions APIs | USR-02 P1 sections | Define endpoints + audit/retention (T-057, OQ-09) |
| G-03 moderation queue + rating discovery | ADM-04 rating moderation, ADM-P01 | Add reported-message queue and per-user ratings; define report model (UC-20) |
| G-04 public stats | PUB-01 live counters | Endpoint or omit counters (current plan: omit) |
| G-05 audit CSV export | ADM-13 export | Add export endpoint or drop SRS FR-50 claim |
| G-06 notification targets | USR-03 deep links | Define `data` keys/allowed routes |
| G-07 admin ratings list | ADM-04 | Part of G-03 |
| G-08 profile indexability | TRUST-01 SEO | Product decision |
| G-09 support contact | SYS-03, footer, legal | OQ-17 resolution |

## 7. Dependency Rules

1. No page calls an endpoint that is not in `API_SPECIFICATION.md`; gaps are resolved by
   contract update first.
2. No page mutates money or custody state outside the documented endpoints; the UI action
   set comes from `GET /loans/:id.actions`.
3. Admin pages reuse the same domain state as user pages; they never implement a second
   state machine.
4. Pages never depend on client-only derived statuses for money, deadlines, or custody;
   server state is authoritative.
5. A dependent page may ship behind a disabled action with an explicit “not available yet”
   state, but may not simulate success.
