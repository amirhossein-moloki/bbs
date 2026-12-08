# Page Specifications

Status: Approved analysis · Date: 2026-12-08 · Page IDs: `PAGE_INVENTORY.md` ·
Permissions: `ROLE_PAGE_ACCESS_MATRIX.md`.

Each specification uses the required structure: identity, purpose/value, users/access,
content/data, actions, business rules, states, navigation, dependencies, acceptance
criteria. Page behavior below is derived only from PRD/FEATURES/SRS/USER_FLOWS/API/
AUTHORIZATION; unresolved items are marked **TBD** and reference `OPEN_QUESTIONS.md` or the
gaps in `PAGE_INVENTORY.md`.

Global rules that apply to every page (not repeated):

- Persian RTL copy from the single copy module; Persian digits; Jalali dates; IRR stored,
  Toman displayed (`IRR / 10`).
- No phone numbers, codes, tokens, or provider payloads in public UI or logs.
- Mutations require `X-Requested-With: XMLHttpRequest`; 401 → one silent refresh → retry
  → redirect AUTH-01; 403 → in-place notice; 409 → refresh state; 429 → disable until
  `retry_after_seconds`; 5xx → retry + `request_id` in a collapsible «کد پیگیری».
- Pages use the design system only (AGENTS §2.B); no hardcoded tokens, no new UI library.

---

## Public Pages

### PUB-01 · Home

| Field | Value |
|---|---|
| Route | `/` |
| Group | Public |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public; session-aware header |

**Purpose / business value.** Entry point and trust builder for the Tehran pilot. Explains
the free-lending model, routes supply (owners listing books) and demand (borrowers
searching), and satisfies SEO entry needs. Without it, there is no public front door.

**Target users & access.** Guests (discover, understand, start login) and members
(shortcut to app). No ownership restrictions.

**Content & data.** Static SSR content: hero headline/subhead, primary CTA «ثبت کتاب»,
secondary search entry to PUB-02, three value props (free lending, custody codes,
compensation fund), four-step “list → request → pay → handover” explanation, short fund
and rules summary, links to PUB-04/05/06/07/08, footer. No live counters: no public
aggregate endpoint exists (G-04) and no numbers may be fabricated.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| «ثبت کتاب» | — | Route by session/profile state | Guest → AUTH-01?next=/books/new; incomplete → AUTH-02?next=/books/new; member → BOOK-02 | — |
| Search submit | — | Navigate with `q` | PUB-02?q= | — |
| «چطور کار می‌کند» | — | Navigate | PUB-04 | — |
| Rules / legal links | — | Navigate | PUB-07/08/05/06 | — |
| Login | guest | Navigate | AUTH-01 | — |

**Business rules.** No participation-fee claim other than 20,000 Toman / 200,000 IRR;
no “insurance” claim (fund is discretionary compensation); no phone display; no invented
stats; session state must not change public content.

**Page states.** Static success only. No loading/empty/error states beyond the global
shell. Header reflects guest/member state after hydration; SSR content must not flicker.

**Navigation.** Public header (logo, books, how-it-works, login/app), footer (rules,
legal, support placeholder OQ-17). Exits per actions above.

**Dependencies.** Optional session read only; design tokens/components; no API. Depends
on AUTH-01, BOOK-02, PUB-02/04/05/06/07/08.

**Acceptance criteria.** SSR HTML with `lang=fa dir=rtl`; indexable with canonical `/`;
CTAs route correctly for guest/incomplete/member; no phone or fabricated metrics; all
legal/rules links resolve; no client-side business logic.

---

### PUB-02 · Browse & Search

| Field | Value |
|---|---|
| Route | `/books` |
| Group | Public |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public |

**Purpose / business value.** The catalog is the marketplace's core discovery surface: it
lets a borrower find an available book by text, city, category, and condition, and it is
the main SEO landing surface for listings.

**Target users & access.** Guests and members. Owner self-query may include unavailable
own books (API rule); all other queries show only `active` books that are not on loan.

**Content & data.** Search input (`q`), filters: city, category, condition, sort
(`newest`), pagination; result count; book cards (cover, title, author, condition, city,
duration, owner public summary, rating if returned). Data: `GET /books?q=&city_id=&
category_id=&condition=&owner_id=&sort=newest&page=&limit=20`. City/category option lists
require reference endpoints that are missing (G-01); until added, filters cannot be
populated — do not hardcode production taxonomy.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Submit search | — | URL query updated, page 1 | Same route | BOOK_006 on invalid filter |
| Apply/clear filter | reference data available | URL query updated | Same route | BOOK_006 |
| Change sort | — | `sort=newest`; other sorts TBD | Same route | — |
| Open book | — | Navigate | PUB-03 | — |
| Pagination | `meta.has_next` | Next/prev page | Same route | — |
| Login to request | guest | Login with return path | AUTH-01?next=/books | — |

**Business rules.** Server performs search normalization; only available listings are
shown to non-owners; max `limit=50`, default 20; URL is the source of truth so results are
shareable and back/forward works; no phone in cards; no client-side filtering of a full
dataset.

**Page states.** Loading (card skeletons); empty (no matches — offer clear filters);
error (retry with `request_id`); invalid filter (`BOOK_006`, keep filters editable);
paginated success; owner self-query may show paused/on-loan badges.

**Navigation.** Header search and nav; cards → PUB-03; login link; footer. Back preserves
query via URL.

**Dependencies.** `GET /books`; `GET /cities`, `GET /categories` (G-01); session for
owner-self view; PUB-03, AUTH-01. Entities: books, book_images, users, cities, categories.

**Acceptance criteria.** Query params round-trip exactly; pagination matches `meta`;
unavailable books absent for non-owners; empty/error/invalid states render; no phone or
private data; results match API; filters keyboard-accessible; LCP target respected.

---

### PUB-03 · Book Detail

| Field | Value |
|---|---|
| Route | `/books/[id]` |
| Group | Public |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public; owner and requester get extra affordances |

**Purpose / business value.** Converts a listing into a request by showing condition,
owner trust, availability, duration, and the fixed participation fee, while enforcing
eligibility before the request is attempted.

**Target users & access.** Guests (inspect, then login), members (request), owner (manage
shortcut), existing requester (open request/chat). Public data only; no phone.

**Content & data.** Title, author, description, 1–3 images (cover first), condition, city,
`duration_days`, availability badge, owner public card (name, city, stats, rating),
participation fee note (20,000 Toman / 200,000 IRR, split/fund explained), similar books
(up to 4, F-05/C-03), `is_owner`, `my_pending_request`, request CTA. Data:
`GET /books/:id`; optional `GET /users/:id` for owner card if not embedded. JSON-LD/
metadata per F-05.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| «درخواست امانت» | Authenticated, profile complete, book available, not owner | Creates request + conversation | LOAN-02 (and MSG-02 available) | REQ_001/002/003/004; PROFILE_001; AUTH_007 |
| Open my pending request | `my_pending_request` exists | Navigate | LOAN-02 | — |
| Owner manage | `is_owner` | Navigate | BOOK-04 | — |
| Open similar book | — | Navigate | PUB-03 | — |
| Login to request | guest | Return to this book | AUTH-01?next=/books/[id] | — |

**Business rules.** Unavailable (`awaiting_payment`, `on_loan`, `paused`, `removed`) still
renders with the correct state, but exposes no request action (F-05); one pending request
per book/borrower; max 2 non-terminal loans; request expires in 48 h; fee is fixed by
settings; phone never shown; owner cannot request own book (UI hides + API REQ_002).

**Page states.** Loading; 404 `BOOK_007`/SYS-01; available; `awaiting_payment`; `on_loan`;
`paused`/`removed` (owner can still open own detail; others may 404); owner view; pending
request view; request success; request error (inline alert + code-based message);
suspended/incomplete profile gate.

**Navigation.** Header; owner → BOOK-04; requester → LOAN-02/MSG-02; similar → PUB-03;
back to PUB-02 preserving query; rules link PUB-07.

**Dependencies.** `GET /books/:id`; `POST /books/:id/requests`; `GET /users/:id`; session;
PUB-02, AUTH-01/02, BOOK-04, LOAN-02, MSG-02. Entities: books, images, users, requests,
conversations, settings (fee).

**Acceptance criteria.** All availability states distinct and non-requestable when
unavailable; request succeeds only under rules and lands on LOAN-02 with conversation;
owner/pending views correct; similar books max 4; SEO metadata and JSON-LD valid; no phone
in markup; guest CTA round-trips after login; error codes mapped to Persian messages.

---

### PUB-04 · How It Works

| Field | Value |
|---|---|
| Route | `/how-it-works` |
| Group | Public |
| Priority / Status | P1 / Confirmed |
| Auth / Access | Public |

**Purpose / business value.** Reduces support load and trust friction by explaining the
custody chain, the fixed fee, fund rules, and member obligations before signup.

**Target users & access.** Guests and members; no restrictions.

**Content & data.** Static structured content: model overview (free lending), four steps
with who does what (list, request/accept, pay, handover code, return code), fee and fund
split summary, deadlines (request 48 h, payment 24 h, codes 10 min), overdue/renewal and
dispute basics, FAQ section for evaluated FAQ topics, CTAs to PUB-02 and AUTH-01. Links to
PUB-07/08. All claims must match F-01…F-22; no new policy text.

**Actions.** CTA «کتاب پیدا کن» → PUB-02; «ثبت کتاب» → session-aware BOOK-02/AUTH-01;
rules links; login. No mutations on the page.

**Business rules.** Read-only; content is the single source shared with PUB-07/08 (avoid
contradictory summaries); no phone or fund-balance claims; FAQ is a section, not a route.

**Page states.** Static success; no data states. Anchor navigation for FAQ sections.

**Navigation.** Public header/footer; exits to catalog, auth, rules.

**Dependencies.** No API; copy module; links to PUB-02/05/06/07/08, AUTH-01, BOOK-02.

**Acceptance criteria.** Every rule stated matches product docs; no unresolved policy
asserted; accessible headings/anchors; indexable; CTAs route correctly; Persian/RTL.

---

### PUB-05 · Terms

| Field | Value |
|---|---|
| Route | `/terms` |
| Group | Public / Legal |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public (pre-launch legal gate, T-055) |

**Purpose / business value.** Defines the contractual frame for participation, lending,
fees, refunds, suspension, and liability, and is a release prerequisite.

**Target users & access.** Guests and members; read-only.

**Content & data.** Static legal document: service description, eligibility, account
obligations, book listing rules, participation fee (200,000 IRR), refunds (pre-handover
only), custody code responsibilities, damage/loss dispute process, suspension, limitation
of liability, changes to terms, contact placeholder (OQ-17). TOC, effective date,
version. No dynamic data.

**Actions.** TOC anchors; links to PUB-06/07/08; back. No acceptance checkbox is defined
in product docs — **TBD** whether registration requires explicit terms acceptance (no
invented consent flow).

**Business rules.** Content must not contradict REFUND/loan rules; no claim of insurance;
no guaranteed compensation; versioned text; legal review is an operational prerequisite.

**Page states.** Static; print-friendly; no empty/error.

**Navigation.** Footer and legal cross-links; accessible from AUTH-01.

**Dependencies.** Copy/legal source (T-055); no API.

**Acceptance criteria.** Covers all product-defined obligations and money/refund rules;
effective date/version visible; accessible and indexable; no unresolved placeholder other
than support contact; approved before release.

---

### PUB-06 · Privacy

| Field | Value |
|---|---|
| Route | `/privacy` |
| Group | Public / Legal |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public |

**Purpose / business value.** Explains what personal data is collected (phone, profile,
loan/chat metadata, payment references, logs), why, retention, and user rights, supporting
trust and legal readiness.

**Target users & access.** Public, read-only.

**Content & data.** Data categories; purposes; phone privacy (never public); masked admin
access (OQ-12); cookies/JWT usage (HttpOnly); retention: audit 1 year, financial records
retained, chat retention TBD (OQ-15), deactivation/anonymization per OQ-09; third parties
(Zibal, Melipayamak) at a category level; security measures; contact placeholder. No
specific provider secrets.

**Actions.** TOC; links to PUB-05/07; no data export/delete action (not in MVP; OQ-09).

**Business rules.** Must match AUTHENTICATION/SECURITY retention; no promise of hard
deletion; no phone display; no analytics claims beyond documented events.

**Page states.** Static.

**Navigation.** Footer, auth screen, profile link.

**Dependencies.** Copy/legal source; no API.

**Acceptance criteria.** Data categories and retention consistent with schema/security
docs; no false deletion/export promise; accessible; approved before release.

---

### PUB-07 · Lending Rules

| Field | Value |
|---|---|
| Route | `/lending-rules` |
| Group | Public / Rules |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public |

**Purpose / business value.** Sets borrower/owner expectations for eligibility, limits,
deadlines, custody codes, overdue, renewal, cancellation, and disputes, reducing disputes
and support.

**Target users & access.** Public, read-only.

**Content & data.** One-book-one-loan rule; max 2 concurrent non-terminal loans per
borrower; max 30 active listings; request 48 h; payment 24 h; code TTL 10 min, 5 attempts,
resend 120 s / 3 per hour; handover/return code roles; due date = handover + duration;
overdue definition; one 15-day renewal (borrower request, owner approval, before due or
≤3 days after — OQ-03 timing fallback documented); cancel/refund pre-handover; dispute
window and evidence; prohibited conduct (bulk resale, delivery expectation per personas).
Links to PUB-08.

**Actions.** Links to PUB-08/05/04, catalog, auth. No mutations.

**Business rules.** Every numeric rule must match F-01…F-22/settings; no new penalty rules
(BR-12: no monetary penalty for new users); overdue handling is derived, not a separate
status.

**Page states.** Static.

**Navigation.** Footer, book detail, loan screens, how-it-works.

**Dependencies.** Copy source; links only.

**Acceptance criteria.** Numbers and roles match product docs; renewal timing explicitly
described with its fallback; no invented penalties; accessible/indexable.

---

### PUB-08 · Compensation Fund Rules

| Field | Value |
|---|---|
| Route | `/fund-rules` |
| Group | Public / Rules |
| Priority / Status | P0 / Confirmed |
| Auth | Public |

**Purpose / business value.** Explains how the participation fee is split, what the fund
covers, the compensation cap, and the manual payout process — the trust basis for owners.

**Target users & access.** Public, read-only.

**Content & data.** Fee 20,000 Toman (200,000 IRR); default split 75% fund / 25% platform,
snapshotted per payment; fund purpose (verified damage/loss only); cap default 10,000,000
IRR (OQ-04) per incident; reviewer/admin decision and admin-recorded manual payout; not
insurance, no guaranteed payout; refund rule pre-handover; no public balance (admin only);
settings may change values, page shows current documented defaults with “may change” note.
Links to PUB-07/05.

**Actions.** Links; no contribution/payout action for users.

**Business rules.** Percentages/cap come from settings; never promise coverage; fund and
platform ledgers are separate and append-only; no public financial figures beyond policy.

**Page states.** Static.

**Navigation.** Footer, book detail fee note, PUB-07.

**Dependencies.** Settings defaults (documentation); no API.

**Acceptance criteria.** Split/cap/fee values consistent with settings defaults; manual
payout and cap stated; “not insurance” clarity; accessible/indexable.

---

## Authentication Pages

### AUTH-01 · Login (Phone + OTP)

| Field | Value |
|---|---|
| Route | `/auth` |
| Group | Auth |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public; authenticated users are redirected away |

**Purpose / business value.** Passwordless entry for all users; creates the account on
first successful verification and establishes HttpOnly sessions. It is the only login
path for members (admins use ADM-01).

**Target users.** Guests; incomplete users (resume to onboarding); members with return
paths. Suspended users are rejected with AUTH_006.

**Content & data.** Two in-page states: (1) phone entry with country-format hint,
(2) 6-digit code entry with resend countdown and “edit phone”. Optional return target from
`next` (internal paths only). No password, no “register” distinction. Data:
`POST /auth/otp/request`, `POST /auth/otp/verify`; cookies set by server.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Request code | Valid normalized phone, not rate-limited | Challenge created, SMS sent, code step | Same route | AUTH_001, AUTH_005, AUTH_006, SMS_001 |
| Verify code | Active challenge, attempts < 5 | Session cookies; user loaded | `next` or AUTH-02/USR-01 | AUTH_002/003/004/006 |
| Resend | 60 s elapsed, hourly cap not hit | New challenge, timer resets | Same route | AUTH_005, SMS_001 |
| Edit phone | — | Back to phone state, challenge abandoned | Same route | — |

**Business rules.** Accept `09…`, `9…`, `+989…`, Persian/Arabic digits; normalize to
`09XXXXXXXXX`; one account per phone; OTP 120 s TTL, 5 attempts, 60 s resend, 5 sends/hour/
phone, 20 auth requests/min/IP; constant-time verification; response never reveals whether
the phone exists; never log code/phone; `next` must be an internal allowlisted path;
suspended accounts cannot log in.

**Page states.** Phone idle/submitting; code idle/submitting; wrong code (remaining
attempts); expired (AUTH_002 with resend); invalidated after 5 attempts (AUTH_004);
rate-limited (AUTH_005, countdown); SMS failure (SMS_001, retry); suspended (AUTH_006 →
SYS-03); network/5xx; success transition; already-authenticated redirect.

**Navigation.** From header/login CTAs; exits to USR-01/AUTH-02 or return path; link to
PUB-05/06; admin login link (ADM-01) may be footer-only/TBD.

**Dependencies.** Auth endpoints; session cookies; AUTH-02, USR-01, SYS-03; copy module.
Entities: otp_challenges, users, user_sessions, sms_logs.

**Acceptance criteria.** Both phone formats and Persian digits work; every auth error maps
to its code and Persian message; resend/attempts/TTL behavior honored; no enumeration; no
code/phone in logs; `next` cannot leave the app; successful new user → AUTH-02, existing
complete user → USR-01; suspended → SYS-03.

---

### AUTH-02 · Complete Profile (Onboarding)

| Field | Value |
|---|---|
| Route | `/onboarding` |
| Group | Auth |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated, `pending_profile`; complete users redirected to USR-01 |

**Purpose / business value.** Converts a new OTP account into a usable member by capturing
the display name (and city) required for trust and listings before any lending action.

**Target users.** New users after first verification; incomplete users routed from
protected app entry. Guests are redirected to AUTH-01.

**Content & data.** Display name (required, 2–40), city (default Tehran per PRD pilot
scope; selection needs G-01 endpoint), optional bio field (≤200; public display TBD, C-08),
avatar upload deferred to USR-02. Explainer that lending requires a complete profile. Data:
`GET /me`, `PATCH /me`; `GET /cities` (G-01).

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Save and continue | Valid name/city | Profile saved, status active | Return path or USR-01 | PROFILE_001; network |
| Logout | — | Session revoked | AUTH-01 | — |

**Business rules.** Name 2–40 after trim; no phone editing; city default Tehran but
changeable; bio optional and not publicly rendered until decided; profile completion is
required before lending actions (C-07); cannot skip into BOOK-02/request flows.

**Page states.** Loading profile; default form; validation errors; submitting; success
redirect; expired session (AUTH_007 → AUTH-01); suspended (SYS-03); reference-data failure
(G-01) disables city select with retry, not a free-text city.

**Navigation.** Entry from AUTH-01 or guard; exit to USR-01 or original target; logout.

**Dependencies.** `PATCH /me`; cities (G-01); session; USR-01, BOOK-02, PUB-03 return
targets. Entities: users, cities.

**Acceptance criteria.** 2–40 enforced with `PROFILE_001`; saved profile immediately
unblocks lending; return path preserved; no avatar/phone edit here; RTL/digits; accessible
labels and error announcements.

---

## User Pages

### USR-01 · Dashboard

| Field | Value |
|---|---|
| Route | `/dashboard` |
| Group | User |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated member (complete profile) |

**Purpose / business value.** A role-agnostic home for the logged-in member: surfaces
urgent actions across borrowing and lending, recent activity, and shortcuts, so deadlines
(payment, handover, overdue) are not missed.

**Target users.** Members acting as borrower and/or owner. New users see a guided empty
state.

**Content & data.** Greeting/profile summary; next-action cards derived from loans
(`next_action`); active loans; pending incoming requests count/list; outgoing pending
requests; unread notifications count; quick links (PUB-02, BOOK-02, LOAN-03, MSG-01).
Data: `GET /me`, `GET /me/loans?status=…`, `GET /me/incoming-requests?status=pending`,
`GET /me/requests?status=pending`, `GET /notifications/unread-count`.

**Actions.** Open loan → LOAN-04; open request → LOAN-02; open notifications → USR-03;
quick links; no direct money/custody mutation here (deep-link to LOAN-04 dialogs).

**Business rules.** No client-side derivation of state beyond displaying server
`next_action`/counts; only own data; incomplete profile → AUTH-02; suspended → SYS-03;
counts must match API; no phone exposure.

**Page states.** Loading skeletons per widget; new-user empty (profile CTA, browse, list
book); active content; widget-level error with retry (others remain); session expiry;
suspended. Partial failures must not blank the whole page.

**Navigation.** Primary app nav; deep links to all own flows; notifications bell.

**Dependencies.** `/me`, `/me/loans`, `/me/requests`, `/me/incoming-requests`,
`/notifications/unread-count`; session. Depends on LOAN-01/03/04, USR-03, BOOK-01/02.

**Acceptance criteria.** Urgent deadlines visible with Jalali dates; counts match API;
empty state is actionable; no exposed phone/codes; incomplete/suspended guards work;
widget failure isolation; mobile layout keeps next actions above the fold.

---

### USR-02 · Profile & Account Settings

| Field | Value |
|---|---|
| Route | `/profile` |
| Group | User |
| Priority / Status | P0 / Confirmed (deactivation/sessions P1) |
| Auth / Access | Authenticated member; own profile only |

**Purpose / business value.** Lets members maintain the identity used in trust displays
and listings, manage their avatar, sign out, and (P1) deactivate or review sessions, while
enforcing the active-loan deactivation block.

**Target users.** Members (owner/borrower). No admin access to this route.

**Content & data.** Read-only: masked phone, member-since, status; editable: display name
(2–40), city, bio (≤200; public display TBD); avatar with upload; actions: logout,
deactivate (P1), session list (P1). Data: `GET /me`, `PATCH /me`, `POST /me/avatar`.
Deactivation and session endpoints are missing (G-02); those sections are disabled/flagged
until the API exists. Public preview link to TRUST-01 if indexable (TBD, G-08).

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Save profile | Valid fields | Profile updated | Same route + toast | PROFILE_001 |
| Upload avatar | JPEG/PNG/WebP, size per F-02 | Avatar updated | Same route | PROFILE_002, UPLOAD_001 |
| Logout | — | Session revoked, cookies cleared | AUTH-01 | AUTH_007 tolerable |
| Deactivate (P1) | No active/awaiting loans | Dialog → deactivated | AUTH-01 + SYS-03-style notice | PROFILE_003 |
| Revoke session (P1) | Session exists | Session revoked | Same route | — |

**Business rules.** Phone is read-only (change is manual admin, not MVP); name 2–40; bio
≤200; deactivation blocked while any non-terminal loan exists (`PROFILE_003`); no hard
delete (OQ-09); avatar served from storage; no secrets/PII in URLs; public bio display TBD.

**Page states.** Loading; view/edit; validation; saving; upload progress/error; success
toast; deactivation confirm/blocked; sessions unavailable (G-02); session expiry.

**Navigation.** App nav/avatar menu; logout → AUTH-01; public profile link; no nested
routes.

**Dependencies.** `/me`, avatar upload; deactivation/sessions gap G-02; storage adapter;
TRUST-01, AUTH-01. Entities: users, user_sessions, storage objects.

**Acceptance criteria.** Name/avatar validation and errors correct; save persists and is
reflected in nav/trust; deactivation blocked with `PROFILE_003` when obligations exist;
phone masked; logout clears session; P1 gaps clearly disabled, not faked; accessible forms.

---

### USR-03 · Notifications

| Field | Value |
|---|---|
| Route | `/notifications` |
| Group | User |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated member; own notifications only |

**Purpose / business value.** Central inbox for loan deadlines, request decisions, payment
and refund outcomes, handover/return events, renewals, ratings, disputes, and moderation,
so members act without polling.

**Target users.** Members. Admin roles have no notification page (admin notifications are
not in MVP).

**Content & data.** Paginated list with unread styling, type label, Persian relative/
Jalali timestamp, read state, target link; filter unread; mark one/all read. Data:
`GET /notifications?unread=1&page=`, `GET /notifications/unread-count`,
`POST /notifications/:id/read`, `POST /notifications/read-all`. Deep-link target keys are
unspecified (G-06); until defined, items may only mark read and show text, with navigation
TBD.

**Actions.** Open item → target page if contract defined; mark read; mark all read; load
more/paginate; open from bell.

**Business rules.** Only own rows; notifications are immutable except read flag; SMS is
separate and not shown here; hidden content never leaks moderation internals; unread count
drives the header badge; no marketing notifications.

**Page states.** Loading; empty (all caught up); unread filter empty; error retry;
pagination; per-item read failure; expired session.

**Navigation.** Bell/header; deep links to LOAN-02/04, TRUST-02/03, MSG-02, USR-02 as
contracts allow; back preserves filter.

**Dependencies.** Notification endpoints (G-06 for targets); session; target pages.

**Acceptance criteria.** Unread badge matches count; mark-one/all persists; pagination
correct; no PII beyond message copy; Jalali timestamps; deep links work only with defined
targets, otherwise no dead links.

---

## Book Pages

### BOOK-01 · My Books

| Field | Value |
|---|---|
| Route | `/my-books` |
| Group | Book |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated member; own listings only |

**Purpose / business value.** The owner's inventory: see every listing with availability,
manage pause/resume/removal, and jump into editing or loan requests. It protects the
one-loan-per-book invariant by showing why actions are blocked.

**Target users.** Members as owners. Only own books; admins moderate through ADM-05.

**Content & data.** Tabs: active, paused, removed (status from API self-query); cards with
cover, title, condition, city, duration, availability (available/awaiting_payment/on_loan),
pending request count if available; actions new/edit/pause/resume/remove/owner detail.
Data: `GET /books?owner_id=<self>&page=&limit=` (self query includes non-active per API
note); no dedicated owner-list endpoint. Pending-request counts require per-book data not
defined — **TBD**, show link without invented counts.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| New book | Active listings < 30 | Open form | BOOK-02 | BOOK_005 on submit |
| Edit | Book not on loan | Open editor | BOOK-03 | BOOK_004 |
| Pause / resume | Active/paused; no non-terminal loan for pause | Status updated | Same tab | BOOK_004 |
| Remove | No non-terminal loan | Soft-remove after confirm | Removed list | BOOK_004 |
| Owner detail | — | Open management view | BOOK-04 | — |
| View public page | — | Open public detail | PUB-03 | BOOK_007 |

**Business rules.** Max 30 active listings (`BOOK_005`); pause/remove blocked while a
non-terminal loan exists (`BOOK_004`); removal is soft; remove must keep ≥1 image overall
(API rule); no phone; owner cannot request own book from here; limit counts active only.

**Page states.** Loading; empty (CTA new book); active/paused/removed lists; on-loan row
with disabled pause/remove and reason; limit-reached banner; error retry; session expiry;
incomplete profile (guard).

**Navigation.** App nav; BOOK-02/03/04, PUB-03, LOAN-01. Back preserves tab.

**Dependencies.** `GET /books?owner_id=self`, `PATCH /books/:id`, `DELETE /books/:id`;
PUB-03, BOOK-02/03/04; entities books/images/loans.

**Acceptance criteria.** All statuses reachable; blocked actions disabled with visible
reason and correct code on forced attempt; limit enforced; removal confirmation; no phone;
pagination; empty state CTA works.

---

### BOOK-02 · New Book

| Field | Value |
|---|---|
| Route | `/books/new` |
| Group | Book |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated, profile complete |

**Purpose / business value.** Creates a physical-copy listing (one listing = one copy) with
the data needed for discovery, trust, and loan duration.

**Target users.** Members becoming owners. No admin creation on behalf of users in MVP.

**Content & data.** Fields: title (1–200), author (1–120), category (required; G-01),
condition (`new|good|fair|damaged`), city (default Tehran; G-01), description ≤1000,
estimated value 1,000–500,000,000 IRR, duration 15 or 30 days, images 1–3 (JPEG/PNG/WebP,
≤5 MB each, cover flag). Data: `POST /books`; then `POST /books/:id/images` (and delete).
Reference data from missing `GET /categories|/cities` (G-01). Fee explainer is
informational only (borrower pays; refundable pre-handover). Draft/publish semantics are
**TBD**: the API creates a book before images can be uploaded.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Save listing | Valid fields | Book created | Image step / BOOK-04 | BOOK_001/005, VALIDATION_001 |
| Upload image | Book exists; <3 images | Image attached | Same page | BOOK_002/003, UPLOAD_001 |
| Set cover / delete image | ≥1 image after delete | Image metadata updated | Same page | BOOK_001 |
| Cancel | — | If book created without images, draft handling TBD | BOOK-01 | — |

**Business rules.** One listing = one physical copy; max 30 active; estimated value is
private/loan-context only (OQ-20), never public; condition enum exact; duration 15/30;
images max 3; no phone in description; owner cannot request own listing; validation
collected once, not sequentially.

**Page states.** Loading reference data; empty form; validation summary; saving; created
awaiting image (TBD draft); upload progress/error; success → BOOK-04; limit error;
reference-data failure blocks category/city; session expiry.

**Navigation.** From BOOK-01/USR-01/PUB-01; exits BOOK-04, BOOK-01; cancel confirmation if
dirty.

**Dependencies.** `POST /books`, image endpoints; cities/categories (G-01); storage;
BOOK-01/04; entities books/book_images/categories/cities/settings.

**Acceptance criteria.** All field limits enforced client and server; image type/size/count
enforced; created listing appears in BOOK-01 and PUB-02/03 once image requirement is
satisfied; no public estimated value; blocked when 30 active; no phone/PII in description;
draft ambiguity resolved before implementation (TBD).

---

### BOOK-03 · Edit Book

| Field | Value |
|---|---|
| Route | `/books/[id]/edit` |
| Group | Book |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Owner only; blocked while a non-terminal loan exists |

**Purpose / business value.** Keeps listing data accurate (condition, description, images)
and lets the owner pause/resume without deleting history.

**Target users.** Book owner. Non-owner → SYS-02; missing → SYS-01.

**Content & data.** Prefilled form with the BOOK-02 fields plus status toggle
(`active|paused`), existing images with cover/sort, add/delete. Data: `GET /books/:id`,
`PATCH /books/:id`, image endpoints.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Save | Valid fields; not on loan | Updated | BOOK-04 + toast | BOOK_001/004, AUTHZ_001 |
| Pause/resume | status change allowed | Status updated | Same page | BOOK_004 |
| Add/delete image | constraints | Images updated | Same page | BOOK_002/003, UPLOAD_001 |
| Cancel | — | Discard changes after confirm | BOOK-04 | — |

**Business rules.** Editing is blocked when the book is on loan (design/API `BOOK_004`);
pause/removal also blocked by non-terminal loan; cannot drop below 1 image; status only
active/paused (removal is DELETE); estimated value stays private; owner-only server check.

**Page states.** Loading; not-found; forbidden; on-loan blocked banner (read-only);
validation; saving; image upload error; success; paused; session expiry.

**Navigation.** BOOK-04/BOOK-01; public view link; no deep nested routes.

**Dependencies.** `GET/PATCH /books/:id`, image endpoints; cities/categories (G-01);
BOOK-04, BOOK-01.

**Acceptance criteria.** Prefill accurate; blocked edit on loan with `BOOK_004`; image
rules enforced; status toggle works; owner-only enforced server-side; changes reflected in
public detail; no estimated value leak.

---

### BOOK-04 · Owner Book Detail

| Field | Value |
|---|---|
| Route | `/books/[id]/detail-owner` |
| Group | Book |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Owner only |

**Purpose / business value.** A management-oriented view of one listing: availability,
current loan/request context, and all owner actions in one place, without the public
request CTA.

**Target users.** Owner. Non-owner → SYS-02; hidden/missing → SYS-01.

**Content & data.** Public content (images, title, author, condition, city, duration,
description) plus owner panel: status/availability, active-loan summary and link, pending
request count/link (count TBD), edit/pause/remove, public-page link, history link. Data:
`GET /books/:id` (with `is_owner`), `GET /me/loans?role=owner` filtered client-side only
if necessary (no per-book loan endpoint defined; TBD).

**Actions.** Edit → BOOK-03; pause/resume/remove (confirm, `BOOK_004`); view requests →
LOAN-01; open current loan → LOAN-04; view public → PUB-03; new listing → BOOK-02.

**Business rules.** Owner-only; actions disabled with reasons while on loan; remove is
soft; no borrower phone until a loan is accepted and phone shared; estimated value visible
to owner only.

**Page states.** Loading; owner success; paused; on-loan; awaiting_payment; removed (read-
only with restore? restore not defined — removal has no unhide in API → **TBD**, no
invented restore); forbidden; 404; action errors.

**Navigation.** BOOK-01/03, PUB-03, LOAN-01/04, BOOK-02.

**Dependencies.** `GET/PATCH/DELETE /books/:id`; loans/requests endpoints; PUB-03;
BOOK-01/03; LOAN-01/04.

**Acceptance criteria.** Owner sees management panel, never the public request CTA; current
loan/request links correct; blocked actions explain why; removed state has no invented
restore action; no private data beyond owner's own.

---

## Loan Pages

### LOAN-01 · Requests

| Field | Value |
|---|---|
| Route | `/requests` |
| Group | Loan |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated member; own incoming/outgoing only |

**Purpose / business value.** The decision queue for owners and the status tracker for
borrowers. It is where acceptance begins the money/custody chain, so deadlines and
conflicts must be explicit.

**Target users.** Owners (incoming) and borrowers (outgoing). Admins do not use this page.

**Content & data.** Tabs incoming/outgoing with status filter; rows: book summary,
counterparty public summary, status, created/expires (Jalali), resulting loan link. Data:
`GET /me/incoming-requests`, `GET /me/requests` (paginated). Counts are not defined by the
API — do not fabricate badge counts beyond the current page.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Accept (owner) | Request pending, book available | Loan `awaiting_payment`; others auto-rejected | LOAN-04 | REQ_005/006, BOOK_004 |
| Reject (owner) | Request pending | `rejected` | Same list | REQ_005/006 |
| Cancel (borrower) | Pending or accepted-unpaid per flow | `cancelled`; refund path if paid | Same list | REQ_005, REFUND_001 |
| Open detail | — | Navigate | LOAN-02 | — |
| Open chat | Conversation exists | Navigate | MSG-02 | — |

**Business rules.** Only the book owner may accept/reject; acceptance is atomic and expires
other pending requests; 24 h payment deadline is created; borrowers max 2 non-terminal
loans; request expires 48 h; rejected/expired are terminal; no phone; no fee shown before
acceptance? Acceptance response includes amount/deadline (show after).

**Page states.** Loading; empty incoming (no requests yet); empty outgoing; pending with
countdown; accepted with loan link; rejected/expired/cancelled read-only; accept
confirmation modal (irreversible, warns about auto-reject); conflict refresh; error;
session expiry.

**Navigation.** USR-01, LOAN-02/04, MSG-02, PUB-03. Back preserves tab/status.

**Dependencies.** Accept/reject/cancel endpoints; incoming/outgoing lists; LOAN-02/04,
MSG-02; entities requests/loans/books/users.

**Acceptance criteria.** Accept requires confirmation and produces LOAN-04 with deadline;
concurrent accept conflicts surface `REQ_006` and refresh; owner/borrower capabilities
enforced; expiry shown; no phone; empty/error states.

---

### LOAN-02 · Request Detail

| Field | Value |
|---|---|
| Route | `/requests/[id]` |
| Group | Loan |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Participant only; others 404 |

**Purpose / business value.** Full context for one request: book, counterparty, status,
timestamps, chat, and the owner/borrower decision, especially when arriving from a
notification or chat.

**Target users.** Owner and borrower of the request.

**Content & data.** Book summary; counterparty public summary; status; created/expires;
conversation id; resulting `loan_id` if any; status timeline if returned; actions.
Data: `GET /requests/:id`, plus chat entry.

**Actions.** Owner: accept (confirm), reject (no reason; C-04). Borrower: cancel when
allowed. Either: open chat; open loan when `loan_id`; view book. Accept → LOAN-04.

**Business rules.** Participant-only (404 otherwise); accept only pending and only owner;
rejection is terminal and captures no reason; accepted request points to the loan; expiry
48 h; no phone; no payment here.

**Page states.** Loading; 404; pending owner/borrower; accepted; rejected; expired;
cancelled; action conflict; session expiry.

**Navigation.** LOAN-01, LOAN-04, MSG-02, PUB-03, notifications.

**Dependencies.** `GET /requests/:id`, accept/reject/cancel; LOAN-01/04, MSG-02.

**Acceptance criteria.** Non-participant sees 404; accept/reject availability role-correct;
accepted state links to the loan; expiry and conflicts surfaced; chat accessible; no reason
field fabricated.

---

### LOAN-03 · Loans

| Field | Value |
|---|---|
| Route | `/loans` |
| Group | Loan |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated member; own loans only |

**Purpose / business value.** One list for active and historical custody cycles, filtered
by role and status, surfacing due dates, overdue, and the next action so nothing rots.

**Target users.** Borrowers and owners. Admins use ADM-06/07.

**Content & data.** Filters: role (`borrower|owner`), status; rows: book cover/title,
counterparty public summary, status, due date (Jalali), overdue days, `next_action`, link.
Data: `GET /me/loans?role=&status=&page=`. Overdue is derived server-side (active + due
date passed) and must be labeled, not stored.

**Actions.** Open loan → LOAN-04; switch filters; pagination. No custody mutations here
(avoid duplicating critical dialogs); next-action CTA may deep-link to LOAN-04 with the
dialog targeted (TBD query contract).

**Business rules.** Own loans only; statuses from schema (exclude illegal transitions);
overdue display is derived; no phone; sorting/next action per API; history includes
completed/cancelled/expired.

**Page states.** Loading; empty per filter (CTA PUB-02 for borrowers, BOOK-02 for owners);
active list; history; overdue badge; error; session expiry.

**Navigation.** USR-01; LOAN-04; PUB-03; BOOK-01.

**Dependencies.** `GET /me/loans`; LOAN-04; entities loans/books/users.

**Acceptance criteria.** Role/status filters round-trip; overdue derived and correct;
next_action visible; pagination; empty states actionable; no phone/codes.

---

### LOAN-04 · Loan Detail

| Field | Value |
|---|---|
| Route | `/loans/[id]` |
| Group | Loan |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Participant only; non-participant 404 |

**Purpose / business value.** The custody command center. Every state transition, code
challenge, payment, refund, renewal, phone share, rating, and dispute is initiated here
under the server-computed action set. This page is the highest-risk UI in BSS.

**Target users.** Borrower and owner. Admins use ADM-07 (no plaintext codes).

**Content & data.** Header: status, role, book, counterparty public summary, shared phone
if any; payment summary (amount IRR, status, deadline; no provider internals); refund
status; timeline from `loan_events`; codes state (sent/waiting/attempts/expiry — never the
code); `due_date`, overdue days; rating eligibility; dispute references; server `actions`.
Data: `GET /loans/:id` (actions array authoritative).

**Actions.**

| Action | Actor / precondition | Result | Errors |
|---|---|---|---|
| Pay | Borrower, `awaiting_payment`, before deadline | `POST /loans/:id/payment` → external `redirect_url` | PAY_001/002/005, PAY_003 |
| Cancel | Participant, pre-handover | Confirm + reason enum → `cancelled`; refund processing if paid | REFUND_001, AUTHZ_001 |
| Start handover | Owner, `awaiting_handover` | Sends code to borrower; `expires_in=600` | CODE_004/005 |
| Confirm handover | Owner enters borrower's code | → `active`; `due_date` set | CODE_001/002/003/005 |
| Start return | Borrower, `active` | Sends code to owner | CODE_004/005 |
| Confirm return | Borrower enters owner's code | → `completed` | CODE_001/002/003/005 |
| Request renewal | Borrower, `active`, before due or ≤3 days after, count 0 | `renewal_status=requested` | RENEW_001/002 |
| Approve/reject renewal | Owner, requested | Due date +15 days or rejected | RENEW_002, AUTHZ_001 |
| Share/revoke phone | Participant, after acceptance | Toggle per loan | AUTHZ_001 |
| Rate | Participant, `completed`, ≤30 days, once | 1–5 + ≤500 comment | RATE_001/002/003/004 |
| Create dispute | Participant, active/overdue or ≤7 days after completion, one open | Damage/loss/other, 20–1500 chars | DISP_001/002/003 |
| Upload evidence | Participant, dispute open/under_review | Max 5 files | DISP_005, UPLOAD_001 |

**Business rules (binding).** `awaiting_payment→awaiting_handover` only on verified
payment; handover `active` only via borrower's code entered by owner; return `completed`
only via owner's code entered by borrower; refund only while paid and
`handover_confirmed_at IS NULL`; after handover money is non-refundable (`REFUND_001`);
`due_date = handover_at + duration`; renewal +15 days once; codes 10 min, 5 attempts,
resend 120 s / 3 per hour; payment amount 200,000 IRR snapshotted; no plaintext code ever
rendered; only the designated recipient receives the SMS; phone sharing is per-loan and
revocable; dispute compensation is decided later by reviewer/admin.

**Page states.** Loading; 404; each loan status (`awaiting_payment`, `awaiting_handover`,
`active`, `overdue` derived, `completed`, `cancelled`, `expired`); payment processing/
failed/expired; refund processing/failed; code dialog sent/waiting/wrong (remaining
attempts)/expired/locked/cooldown; renewal requested/approved/rejected; dispute exists;
rating submitted; phone shared/not; action disabled reasons; session expiry; suspended.

**Navigation.** LOAN-01/03, MSG-02, TRUST-02/03, FIN-01 (return from gateway), PUB-03.
Dialogs stay on page; no data loss on refresh (server state).

**Dependencies.** `GET /loans/:id`; payment/cancel/code/renew/share/rating/dispute
endpoints; Zibal redirect; SMS provider; LOAN-01/03, MSG-02, FIN-01, TRUST-02/03; entities
loans/events/payments/refunds/codes/ratings/disputes/shares/settings.

**Acceptance criteria.** Actions render only when the server action set allows them; every
state transition requires the correct actor and code; wrong/expired/locked/cooldown code
errors map correctly; payment redirects and FIN-01 reconciliation; refund only pre-
handover; deadline/due date correct in Jalali; no plaintext code/phone leak; double-submit
idempotent; concurrent transition shows conflict and refreshes; phone toggle persists.

---

## Messaging Pages

### MSG-01 · Conversations

| Field | Value |
|---|---|
| Route | `/chats` |
| Group | Messaging |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated; participant conversations only |

**Purpose / business value.** A single inbox for request/loan coordination, keeping
conversation bound to the transaction rather than becoming a social network.

**Target users.** Members with at least one request. Admins do not read chats (unless
moderation action via ADM-P01/audit per policy).

**Content & data.** Rows: counterparty public summary, book/request context, last message
excerpt, unread count, updated time (Jalali). Data: `GET /conversations?page=`. An unread
filter is mentioned in design but not defined in API — **TBD**, default shows all.

**Actions.** Open conversation → MSG-02; paginate; open related request/loan. No send from
list; no delete.

**Business rules.** One conversation per request; participant-only; immutable messages;
unread counts server-side; closed-loan conversations remain visible read-only (C-06); no
phone in excerpts? Phone sharing is explicit via LOAN-04, but a user could type a phone in
chat — no automatic masking is specified; do not log message bodies.

**Page states.** Loading; empty (no conversations); list; unread badges; error; pagination;
session expiry.

**Navigation.** App nav; MSG-02; LOAN-02/04.

**Dependencies.** `GET /conversations`; MSG-02; entities conversations/messages/users/requests.

**Acceptance criteria.** Only participant conversations listed; unread counts correct;
context links resolve; empty state points to PUB-02; no attachment UI; no message bodies in
logs/URLs.

---

### MSG-02 · Chat Thread

| Field | Value |
|---|---|
| Route | `/chats/[id]` |
| Group | Messaging |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Participant only; others 404 |

**Purpose / business value.** Real-time coordination for pickup/return logistics within the
loan context, with moderation reporting and history.

**Target users.** Borrower and owner of one request/loan.

**Content & data.** Header with counterparty and book/request context; chronological
messages within page (ascending), own/other alignment, Jalali time, read/unread if API
supports, hidden messages as «پیام پنهان شده» without body; composer 1–2000 chars; report
action. Data: `GET /conversations/:id/messages?before_id=&limit=50`,
`POST /conversations/:id/messages`, WS `message.created`, `POST /messages/:id/report`.

**Actions.**

| Action | Preconditions | Result | Errors |
|---|---|---|---|
| Send | Conversation writable; 1–2000 chars | Message created (REST/WS echo) | AUTHZ_001, CONFLICT_001 (closed loan), LIMIT_001 |
| Load older | `has_more` | Older page prepended | — |
| Report message | Participant | Report recorded | — |
| Reconnect | socket dropped | Backoff; fetch missed via REST | — |

**Business rules.** One conversation per request; immutable messages; no attachments; send
disabled when loan/request is terminal (rejected/cancelled, completed, expired) — read-only
history (C-06); hidden messages show no body; no message content in logs; rate limited;
WS authenticated by cookie + origin; client sends only `ping`; no phone auto-sharing.

**Page states.** Loading; 404; empty; messages; sending; send error (retry); read-only
banner with reason; hidden messages; socket connecting/reconnecting/offline (show REST
fallback); report dialog success; rate limited; session expiry.

**Navigation.** MSG-01, LOAN-02/04, notifications; back preserves scroll.

**Dependencies.** Message REST + WS + report; MSG-01, LOAN-02/04; entities
conversations/messages/requests/loans.

**Acceptance criteria.** Participant-only; send rules enforced server-side; read-only matches
terminal states; WS reconnect fetches missed messages; hidden bodies never rendered;
reported message id correct; no attachments; RTL composer and keyboard behavior; no PII
logging.

---

## Trust and Dispute Pages

### TRUST-01 · Public Profile

| Field | Value |
|---|---|
| Route | `/users/[id]` |
| Group | Trust |
| Priority / Status | P1 / Confirmed |
| Auth / Access | Public |

**Purpose / business value.** Lets borrowers and owners assess each other through verified
trust stats and recent visible ratings, supporting safer lending decisions without exposing
private data.

**Target users.** Guests and members; the profile owner can view their own public view.
No phone.

**Content & data.** Display name, avatar, city, join month, stats (completed, on-time, late,
damages, lost, avg rating/count), recent 5 visible ratings (stars, comment, date, rater
display name), active listings (via `GET /books?owner_id=`), report/abuse action? Not
defined — omit. Data: `GET /users/:id`, optional books query. Bio display TBD (C-08).
Indexability TBD (G-08).

**Actions.** Open listing → PUB-03; back; pagination of ratings is not available (API
returns last 5 only) — do not add “all ratings” link.

**Business rules.** No phone/email/financials; only visible ratings (hidden excluded);
stats are aggregates (BR-10 new users not penalized); suspended users' public visibility
TBD; no editing from here; owner sees own profile via USR-02 or this view.

**Page states.** Loading; 404; new user with zero stats (neutral, no “bad” framing); ratings
empty; listings empty; error.

**Navigation.** From PUB-03 owner card, loan/chat counterparty, ratings; to PUB-03.

**Dependencies.** `GET /users/:id`, `GET /books?owner_id=`; PUB-03; entities users/ratings/books.

**Acceptance criteria.** Only public fields rendered; last 5 ratings max; hidden ratings
absent; stats match API; no phone; neutral empty state; accessible stars with text labels;
indexability follows decision G-08.

---

### TRUST-02 · My Disputes

| Field | Value |
|---|---|
| Route | `/disputes` |
| Group | Trust |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated; own disputes only |

**Purpose / business value.** Gives participants a durable view of damage/loss cases and
their outcomes, separate from the loan timeline.

**Target users.** Members who filed or are party to a dispute. Admins use ADM-08/09.

**Content & data.** List: book/loan context, type, status, created/decided dates (Jalali),
counterparty public summary, link. Data: `GET /me/disputes?page=`; statuses `open`,
`under_review`, `resolved_no_action`, `resolved_compensated`, `closed`.

**Actions.** Open detail → TRUST-03; open loan → LOAN-04; pagination. No creation here
(created from LOAN-04).

**Business rules.** Participant-only; one open dispute per loan; no deletion; status labels
Persian; compensation amount visibility TBD (do not invent); no phone.

**Page states.** Loading; empty (no cases); list by status; error; session expiry.

**Navigation.** USR-01, LOAN-04, TRUST-03; notifications.

**Dependencies.** `GET /me/disputes`; TRUST-03, LOAN-04; entities disputes/loans/books.

**Acceptance criteria.** Own disputes only; all statuses labeled; links resolve; empty state
explains disputes are created from a loan; no decision details beyond API.

---

### TRUST-03 · Dispute Detail

| Field | Value |
|---|---|
| Route | `/disputes/[id]` |
| Group | Trust |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Participant only; others 404 |

**Purpose / business value.** Shows the case record, evidence, and decision so both parties
understand the outcome; it is also where participants add evidence while the case is open.

**Target users.** Borrower/owner participants. Reviewer/admin operate ADM-09.

**Content & data.** Loan/book context; type; description; status; evidence thumbnails via
10-minute signed URLs; created/updated/decided timestamps; decision outcome/note if
returned; compensation reference if exposed (TBD); participant roles. Data:
`GET /disputes/:id`, `POST /disputes/:id/evidence` (multipart, max 5), links.

**Actions.** Upload evidence while `open`/`under_review` (JPEG/PNG/WebP per F-16); open
loan → LOAN-04; open evidence (signed URL); no edit/withdraw/delete; no messaging here.

**Business rules.** Participant-only; evidence max 5; types damage/loss/other; decision is
final and admin-mediated; no payout action for users; signed URLs expire in 10 min and must
not be cached/shared; description 20–1500 at creation (read-only here); no phone; hidden
evidence rules not defined.

**Page states.** Loading; 404; open; under_review; resolved_no_action; resolved_compensated;
closed; evidence uploading/error; no decision yet; expired session.

**Navigation.** TRUST-02, LOAN-04, notifications; back.

**Dependencies.** `GET /disputes/:id`, evidence upload, signed storage URLs; TRUST-02,
LOAN-04; entities disputes/evidence/loans.

**Acceptance criteria.** Participant-only 404; status and decision match API; upload stops
at 5 and hides when not allowed; signed URLs short-lived; no admin-only data; timestamps
Jalali; accessible evidence gallery.

---

## Financial Page

### FIN-01 · Payment Result

| Field | Value |
|---|---|
| Route | `/payment/result?status=paid|failed&loan=<id>` |
| Group | Financial |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Participant borrower; return from gateway |

**Purpose / business value.** A safe landing after the Zibal redirect that never trusts the
query string, verifies the loan/payment state server-side, and tells the borrower exactly
what to do next (handover pending, retry, or deadline expired).

**Target users.** Borrower returning from the gateway; owner may open the loan but not this
result page (borrower-only action result).

**Content & data.** Query `status` and `loan` are **hints only**. Fetch `GET /loans/:id`
(participant) and display the authoritative state: verifying → paid/`awaiting_handover`,
failed, cancelled, expired/deadline passed, already paid, refund-related if applicable.
Show amount (200,000 IRR), next step, retry CTA, support reference `request_id`. Data:
none directly from callback; no provider payload.

**Actions.**

| Action | Preconditions | Result | Destination | Errors |
|---|---|---|---|---|
| Continue to loan | Verified participant | Open loan state | LOAN-04 | 404/AUTH_007 |
| Retry payment | Loan awaiting_payment and deadline not passed | New payment init (from LOAN-04) | LOAN-04 | PAY_001 |
| Back to loans | — | Navigate | LOAN-03 | — |

**Business rules.** Never mark paid from `success=true` in the URL; server verification is
authoritative; callback/verify is idempotent; if not authenticated → AUTH-01 with return;
if loan missing/not participant → SYS-01; no provider error text; no card data; payment
status may be `processing` while reconciliation runs.

**Page states.** Verifying; paid (awaiting handover); failed (retry or support); cancelled;
expired/deadline passed (`PAY_001`); already paid; processing/reconciling; unauthorized;
404; network error with `request_id`.

**Navigation.** LOAN-04 (primary), LOAN-03, AUTH-01, support reference. No marketing CTA
competing with the next step.

**Dependencies.** `GET /loans/:id`; payment callback/verify server; LOAN-04/03, AUTH-01;
entities loans/payments/refunds.

**Acceptance criteria.** URL parameters cannot change displayed outcome; verified state
matches LOAN-04; every outcome has a next action; idempotent refresh safe; no provider
payload or PII; deadline message correct.

---

## Administrative Pages

Admin shell rules (apply to ADM-02…14):

- Separate admin session/token (`arole` claim); a normal user cookie never authorizes an
  admin route. Admin login is ADM-01 only.
- Role banner always visible; controls not permitted for the current role are hidden and
  server-denied (403 → SYS-02).
- Phones are masked in lists and for support/reviewer detail; full phone is admin-only
  (OQ-12). Codes, tokens, provider secrets, and message bodies are never displayed.
- Every mutating action requires a reason where specified and writes `admin_audit_log`.
- No admin page exposes plaintext handover/return codes or OTPs.
- Financial balances/ledgers/settings/audit are admin-only; support sees operational data
  only, reviewer sees disputes + read-only ops.

### ADM-01 · Admin Login

| Field | Value |
|---|---|
| Route | `/admin/login` |
| Group | Admin / Auth |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public; only phones present in `admin_users` |

**Purpose / business value.** Separate, auditable entry for operational roles using the same
OTP mechanism but issuing an admin session with a role claim.

**Target users.** Support, dispute reviewer, admin.

**Content & data.** Phone step + OTP step (same UX as AUTH-01); role-aware redirect to
ADM-02. Data: `POST /admin/auth/otp/request|verify`, `POST /admin/auth/refresh|logout`;
`GET /admin/me`. Non-admin phone → AUTH_008, no session.

**Actions.** Request/verify/resend/edit phone; success → ADM-02; logout. Failure does not
create a user session.

**Business rules.** Only `admin_users` rows may log in; role changes require re-login
(token version); every success/failure audited (`admin_login`); OTP limits identical to
member auth; no enumeration of admin phones; no user-session fallback.

**Page states.** Phone/code/idle/submitting; wrong/expired/locked; rate-limited; provider
failure; non-admin denial AUTH_008; suspended/inactive admin TBD (no schema flag beyond
active?) — do not invent; success; already-admin redirect.

**Navigation.** Admin link from site footer (TBD placement); success ADM-02; failure stays;
back to public site.

**Dependencies.** Admin auth endpoints; ADM-02; entities admin_users/admin_sessions/
otp_challenges/audit.

**Acceptance criteria.** Only admin phones succeed; denial leaves no session; audit rows
written; OTP limits/TTL honored; role claim reflected after login; no phone/code logging.

### ADM-02 · Admin Dashboard

| Field | Value |
|---|---|
| Route | `/admin` |
| Group | Admin |
| Priority / Status | P1 / Confirmed |
| Auth / Access | All admin roles; finance cards admin-only |

**Purpose / business value.** Operational overview: workload and health counts that tell
support/reviewer/admin where to act next. PRD classifies basic dashboards as P1.

**Target users.** All admin roles, with role-appropriate cards.

**Content & data.** Counts from `GET /admin/dashboard`: users, active listings, requests
today, loans by status, payments today, refunds pending, disputes open; fund/platform
balance only for admin (support/reviewer no finance per matrix; API should omit for them).
Alert links to queues. No custom date ranges/charts (not specified).

**Actions.** Open ADM-03/05/06/08; admin → ADM-10/11/12/13/14; refresh. No mutations.

**Business rules.** Counts server-computed; no fabricated trends; role-based visibility of
financial cards; no PII; dashboard is read-only; no CSV/report generation here.

**Page states.** Loading cards; success; partial failure per card; empty zeros; unauthorized
(normal user) → SYS-02; session expiry.

**Navigation.** Admin sidebar; all admin pages.

**Dependencies.** `GET /admin/dashboard`; admin session; ADM-03/05/06/08/10/11/12/13/14.

**Acceptance criteria.** Counts match API; finance hidden from support/reviewer; links
resolve; zero states clear; no mutation controls; responsive admin layout.

### ADM-03 · Users

| Field | Value |
|---|---|
| Route | `/admin/users` |
| Group | Admin |
| Priority / Status | P0 / Confirmed |
| Auth / Access | All admin roles (read-only for support/reviewer) |

**Purpose / business value.** Find a member by phone/name/id to investigate loans, disputes,
or abuse, and reach the suspension controls (admin only).

**Target users.** Support (lookup), reviewer (context), admin (full).

**Content & data.** Search `q` (phone/name/id), status filter, pagination; rows: masked
phone, display name, city, status, joined, active-loan count if returned. Data:
`GET /admin/users?q=&status=&page=`. No bulk operations.

**Actions.** Search/filter; open ADM-04; admin suspend shortcut only from detail (not list)
to force reason + audit.

**Business rules.** Phone masked in list for all roles (admin can reveal in detail);
no deletion/impersonation; server-side role check; queries logged without full phone;
suspended/pending statuses visible.

**Page states.** Loading; initial (recent?) — no default ordering specified, show first page;
empty results; error; pagination; session expiry.

**Navigation.** Admin sidebar; ADM-04; ADM-02.

**Dependencies.** `GET /admin/users`; ADM-04; entities users/loans.

**Acceptance criteria.** Search works by phone/name/id per API; phone masked; filters
round-trip; pagination; no mutations in list; role denials enforced.

### ADM-04 · Admin User Detail

| Field | Value |
|---|---|
| Route | `/admin/users/[id]` |
| Group | Admin |
| Priority / Status | P0 / Confirmed |
| Auth / Access | All admin roles; suspend/unsuspend admin only |

**Purpose / business value.** A single trust-and-safety view of a member: profile, stats,
loans, disputes, and suspension controls with audit trail.

**Target users.** Support/reviewer (read), admin (suspend/unsuspend).

**Content & data.** Profile, full/masked phone (admin full; support/reviewer masked),
city, joined, status; trust stats; loans; dispute references; ratings needed for moderation
are not in the endpoint (G-03/G-07). Data: `GET /admin/users/:id`, admin user endpoints.

**Actions.** Admin: suspend with reason (dialog), unsuspend; open ADM-06/07/08/09; open
public profile. Support/reviewer: view only. No edit profile, no delete, no impersonation,
no direct message.

**Business rules.** Suspension blocks lending/borrowing and revokes sessions (AUTH_006 on
next request); existing obligations remain visible to counterparty/admin (C-09); reason
required; audit before/after; support phone masked unless dispute assignment (OQ-12);
ratings moderation discovery blocked until G-03.

**Page states.** Loading; 404; active; pending_profile; suspended; loans empty; errors;
forbidden for admin roles? all allowed; session expiry; action success/error.

**Navigation.** ADM-03, ADM-06/08, TRUST-01, ADM-02.

**Dependencies.** `GET /admin/users/:id`, suspend/unsuspend; ADM-03/06/08; TRUST-01;
entities users/loans/disputes/sessions/audit.

**Acceptance criteria.** Role-based phone masking and controls; suspend requires reason and
audit; unsuspend restores access; no data mutation beyond suspension; loan/dispute context
links correct; no plaintext codes.

### ADM-05 · Admin Books

| Field | Value |
|---|---|
| Route | `/admin/books` |
| Group | Admin |
| Priority / Status | P0 / Confirmed |
| Auth / Access | All admin roles; hide/unhide admin only |

**Purpose / business value.** Moderate listings (prohibited content, fraud, abuse) without
destroying owner data, and inspect owner/loan context.

**Target users.** Support/reviewer (read), admin (hide/unhide).

**Content & data.** Filters `q`, `status`, `owner_id`; rows: title, owner, city, condition,
status, created; detail drawer from `GET /admin/books/:id` with owner and loan history.
Data: `GET /admin/books`.

**Actions.** Search/filter; open drawer; admin hide/unhide with reason; open owner detail;
view public page. No content editing on behalf of the owner, no delete.

**Business rules.** Hide is a moderation state, not deletion; reason + audit; hidden books
disappear from public browse but existing loans continue (per loan rules); no phone in
list; support/reviewer read-only.

**Page states.** Loading; empty; list; drawer loading/error; hidden; on-loan; action
success; session expiry.

**Navigation.** ADM-02, ADM-04, PUB-03; ADM-06/07 for loans.

**Dependencies.** `GET /admin/books`, hide/unhide, `GET /admin/books/:id`; ADM-04/06;
entities books/loans/users/audit.

**Acceptance criteria.** Filters work; hide requires reason and is audited; hidden book
excluded from public catalog but loan history intact; support cannot mutate; phone masked.

### ADM-06 · Admin Loans

| Field | Value |
|---|---|
| Route | `/admin/loans` |
| Group | Admin |
| Priority / Status | P0 / Confirmed |
| Auth / Access | All admin roles (read-only) |

**Purpose / business value.** Locate and inspect any custody cycle by status, phone, or id,
especially for support escalations and dispute context.

**Target users.** Support, reviewer, admin.

**Content & data.** Filters: status, phone (masked input/result), loan id; rows: id short,
book, borrower/owner public summaries, status, due/overdue, created; pagination. Data:
`GET /admin/loans?status=&phone=&loan_id=`.

**Actions.** Search/filter; open ADM-07; copy loan id. No mutations from list.

**Business rules.** Phone search is privileged and logged without full phone; no codes;
statuses include derived overdue display; read-only for every role at list level; force-
cancel only in detail by admin.

**Page states.** Loading; empty; list; overdue badges; error; pagination; session expiry.

**Navigation.** ADM-02, ADM-07, ADM-03/04/05.

**Dependencies.** `GET /admin/loans`; ADM-07; entities loans/books/users.

**Acceptance criteria.** Filters by status/phone/id work; phone masked; overdue correct;
no mutation controls; role access enforced.

### ADM-07 · Admin Loan Detail

| Field | Value |
|---|---|
| Route | `/admin/loans/[id]` |
| Group | Admin |
| Priority / Status | P0 / Confirmed |
| Auth / Access | All admin roles; force-cancel admin only |

**Purpose / business value.** Full forensic view of one loan: participants, timeline,
payment/refund, custody code state, disputes, and the exceptional force-cancel control.

**Target users.** Support/reviewer (read), admin (force-cancel).

**Content & data.** Loan header/status; borrower/owner (phone full admin, masked others);
book; timeline (`loan_events`); payment summary (amount, status, provider refs without
secrets); refund status; code state (sent/attempts/expiry only); disputes; ratings. Data:
`GET /admin/loans/:id`.

**Actions.** Admin force-cancel with reason (dialog shows refund consequence; refund rules
still apply); open user/book/dispute pages; copy references. No code viewing/entry, no
manual status edit, no payment retry from here (not specified).

**Business rules.** Force-cancel is audited and follows refund eligibility; after handover
non-refundable; no plaintext codes/OTP; no provider payloads; support/reviewer read-only;
suspension/lending invariants not bypassed.

**Page states.** Loading; 404; all loan statuses; overdue; payment/refund processing/failed;
dispute linked; action confirm/success/error (`REFUND_001`); session expiry.

**Navigation.** ADM-06, ADM-04, ADM-05, ADM-08/09; back.

**Dependencies.** `GET /admin/loans/:id`, force-cancel; ADM-04/05/06/08/09; entities
loans/events/payments/refunds/codes/disputes/audit.

**Acceptance criteria.** Complete timeline/payment/refund view; no secret leakage; force-
cancel reason + audit and refund gate; support/reviewer cannot mutate; cross-links correct;
Jalali dates.

### ADM-08 · Dispute Queue

| Field | Value |
|---|---|
| Route | `/admin/disputes` |
| Group | Admin |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Support read; reviewer/admin full queue actions |

**Purpose / business value.** The work queue for damage/loss cases, letting reviewers claim
and process disputes in order.

**Target users.** Support (monitor), reviewer (claim), admin (all).

**Content & data.** Filters status/type; pagination; rows: loan/book, type, status, filed
date, age, compensation requested (if exposed), assignee. Data:
`GET /admin/disputes?status=&type=&page=`. SLA is unspecified (OQ-11) — do not invent
targets.

**Actions.** Filter; open ADM-09; reviewer/admin claim from detail (not list, to keep audit
context). No bulk decisions.

**Business rules.** Support read-only; one open dispute per loan enforced at creation; no
PII beyond participants; no payout controls; no deletion.

**Page states.** Loading; empty; list; open/under_review/resolved/closed; error; pagination;
session expiry.

**Navigation.** ADM-02, ADM-09, ADM-07.

**Dependencies.** `GET /admin/disputes`; ADM-09; entities disputes/loans.

**Acceptance criteria.** Status/type filters; counts/rows match API; support cannot claim/
decide; queue links resolve; no invented SLA; role-based controls.

### ADM-09 · Admin Dispute Detail

| Field | Value |
|---|---|
| Route | `/admin/disputes/[id]` |
| Group | Admin |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Support read; reviewer claim/decide; admin claim/decide/payout |

**Purpose / business value.** The decision workspace: review evidence and loan context,
claim the case, issue a final outcome, and (admin) record the manual compensation payout
against the fund with cap enforcement.

**Target users.** Reviewer (decision), admin (decision + finance), support (read).

**Content & data.** Loan/book/participants; type; description; evidence gallery (signed
URLs 10 min); status/assignee; timeline; existing decisions; fund balance (admin); cap from
settings; payout history. Data: `GET /admin/disputes/:id`, claim, decision, payout-record;
`GET /admin/ledgers/fund` for admin balance.

**Actions.**

| Action | Actor | Preconditions | Result | Errors |
|---|---|---|---|---|
| Claim | Reviewer/admin | `open` | `under_review`, assignee set | 409 conflict |
| Decide `no_action` | Reviewer/admin | `open`/`under_review` | `resolved_no_action` + note | — |
| Decide `compensate` | Reviewer/admin | amount ≤ cap; note | `resolved_compensated` | DISP_004 (cap) |
| Record payout | Admin | decision compensate; amount ≤ cap | `compensation_out` fund entry + audit | cap/balance policy |
| Upload/remove evidence | — | Not an admin action | — | — |

**Business rules.** One open dispute per loan; decision is final; compensation only for
verified damage/loss within cap (default 10,000,000 IRR); payout is separate from decision
and only admin; fund/platform ledgers append-only; support cannot decide; reviewer cannot
payout; all actions audited with before/after; no plaintext codes/OTP; support phone access
only per assignment (OQ-12).

**Page states.** Loading; 404; open; under_review (assigned/unassigned); resolved
no_action/compensated; closed; evidence empty/expired URL; claim conflict; cap error;
payout recorded/pending; session expiry; forbidden controls per role.

**Navigation.** ADM-08, ADM-07, ADM-04, ADM-11 (fund), ADM-02.

**Dependencies.** Dispute detail/claim/decision/payout endpoints; settings cap; signed
storage; ADM-07/08/11; entities disputes/evidence/loans/settings/ledgers/audit.

**Acceptance criteria.** Evidence accessible only via short-lived URLs; claim is atomic;
decision strings and statuses correct; cap enforced with DISP_004; payout creates exactly
one fund entry and is admin-only; support/reviewer controls absent and server-denied; audit
written.

### ADM-10 · Settings

| Field | Value |
|---|---|
| Route | `/admin/settings` |
| Group | Admin / Finance |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Admin only |

**Purpose / business value.** Controls platform parameters that affect money and code
policy, with ranges and audit, so the fixed-fee model can be adjusted safely without code
changes.

**Target users.** Admin. Support/reviewer denied (SYS-02).

**Content & data.** Editable settings per F-20 (e.g., `fund_share_percent` within allowed
range, compensation cap, fee amount, code/OTP parameters where editable); read-only
parameters clearly marked; current values; last change. Data: `GET /admin/settings`,
`PATCH /admin/settings` with `{values}`; audit before/after.

**Actions.** Edit values; save with confirmation; reset to current; no direct ledger entry
here. Range violations show field errors (422/400).

**Business rules.** Values validated against documented ranges; fee/split/cap changes
affect future payments only (snapshot on payment); every change audited with before/after
and actor; no support/reviewer access; no secret values displayed.

**Page states.** Loading; form; dirty/confirm; validation error; saving; success toast;
forbidden; error; session expiry.

**Navigation.** ADM-02, ADM-11/12 (money context), sidebar.

**Dependencies.** Settings endpoints; ADM-11/12; entities settings/audit.

**Acceptance criteria.** Only admin; ranges enforced server-side; audit before/after
captured; snapshot implication stated; no finance mutation outside settings; clear Persian
labels for each key.

### ADM-11 · Fund Ledger

| Field | Value |
|---|---|
| Route | `/admin/ledgers/fund` |
| Group | Admin / Finance |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Admin only |

**Purpose / business value.** The auditable record of the compensation fund: per-payment
credits, compensation payouts, and corrections. It proves the fund is separate from
platform revenue.

**Target users.** Admin. Support/reviewer denied.

**Content & data.** Current balance; entries (date, type, amount IRR, related payment/
dispute, note, actor); filters `from`, `to`, `type`, pagination; CSV export. Types include
`fee_in`, `compensation_out`, `adjustment` (per F-20; exact enum from schema). Data:
`GET /admin/ledgers/fund`, export CSV, `POST /admin/ledgers/adjustment`.

**Actions.** Filter; export CSV; adjustment dialog (amount, note) admin; open related
loan/dispute. No edit/delete.

**Business rules.** Append-only; never edit/delete; corrections are opposite entries with a
note; amounts integer IRR; visible balance is server-computed; export audited; adjustments
require note and audit; no support/reviewer access.

**Page states.** Loading; empty; entries; filtered empty; export generating/error;
adjustment confirm/success/error; forbidden; session expiry.

**Navigation.** ADM-02, ADM-09, ADM-12, ADM-10.

**Dependencies.** Fund ledger endpoints, export, adjustment; ADM-09/10/12; entities
fund_ledger/payments/disputes/audit.

**Acceptance criteria.** Balance matches sum; entries immutable in UI; CSV matches filters;
adjustment adds (never edits) with note/audit; admin-only; IRR/Toman display correct.

### ADM-12 · Platform Ledger

| Field | Value |
|---|---|
| Route | `/admin/ledgers/platform` |
| Group | Admin / Finance |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Admin only |

**Purpose / business value.** Shows platform operating revenue from the fee remainder,
separate from the fund, supporting reconciliation and financial reporting.

**Target users.** Admin.

**Content & data.** Balance; entries (`fee_in`, `adjustment`, etc. per schema); filters
date/type/pagination; CSV export. Data: `GET /admin/ledgers/platform`, export,
`POST /admin/ledgers/adjustment` with `ledger=platform`.

**Actions.** Filter/export; adjustment (note required); open related payment. No
edit/delete.

**Business rules.** Append-only and separate from fund; split remainder exactly
`amount - fund_share`; no transfers between ledgers except documented adjustment semantics
(not specified — **TBD** if transfers are allowed); admin-only; audit.

**Page states.** Loading/empty/entries/filtered empty/export error/adjustment success/
forbidden/session expiry.

**Navigation.** ADM-02, ADM-11, ADM-10.

**Dependencies.** Platform ledger endpoints/export/adjustment; ADM-10/11; entities
platform_ledger/payments/audit.

**Acceptance criteria.** Balance correct; fund and platform never mixed; filters/export
consistent; adjustment append-only with note/audit; admin-only; no edit/delete UI.

### ADM-13 · Audit Log

| Field | Value |
|---|---|
| Route | `/admin/audit-log` |
| Group | Admin / Ops |
| Priority / Status | P1 / Confirmed |
| Auth / Access | Admin only |

**Purpose / business value.** Accountability for privileged actions (suspension, hide,
decision, payout, settings, login) with filterable evidence for investigations.

**Target users.** Admin. Support/reviewer denied.

**Content & data.** Rows: timestamp (Jalali + UTC detail), actor, action, target, before/
after summary, request id; filters actor/action/target/date; pagination. Data:
`GET /admin/audit-log?actor=&action=&target=&from=&to=`. CSV export is promised by SRS
FR-50 but missing from API (G-05) — no export control until endpoint exists.

**Actions.** Filter/paginate; open related entity where a route exists. Read-only.

**Business rules.** 1-year retention; immutable; no secrets/OTP/codes; admin-only; audit
rows themselves cannot be deleted; timestamps UTC stored, Jalali displayed.

**Page states.** Loading; empty; list; filtered empty; error; session expiry; forbidden.

**Navigation.** ADM-02; related ADM-04/05/07/09/10.

**Dependencies.** Audit endpoint; G-05 for export; entities audit/loans/users.

**Acceptance criteria.** Filters work; before/after readable; no secret leakage; retention
documented; export absent (not faked) until G-05 resolved; admin-only.

### ADM-14 · SMS Logs

| Field | Value |
|---|---|
| Route | `/admin/sms-logs` |
| Group | Admin / Ops |
| Priority / Status | P1 / Confirmed |
| Auth / Access | Support and admin; reviewer denied |

**Purpose / business value.** Diagnose delivery failures for OTP and custody codes without
exposing message contents, so support can advise users and ops can spot provider issues.

**Target users.** Support (read), admin.

**Content & data.** Rows: timestamp, type (OTP/handover/return/other), status
(sent/failed), masked phone, provider reference/error category; filters status/date;
pagination. Data: `GET /admin/sms-logs?status=&from=&to=`. Never the code/body.

**Actions.** Filter/paginate; inspect status; no resend action (not specified); no export
(not specified).

**Business rules.** No message bodies/OTP/codes; phone masked; failed rows reviewed by
support/admin; immutable logs; reviewer denied; support read-only.

**Page states.** Loading; empty; list; failed filter; error; session expiry; forbidden.

**Navigation.** ADM-02, ADM-04 (user context) where phone search allowed.

**Dependencies.** SMS log endpoint; entities sms_logs; ADM-04.

**Acceptance criteria.** No code/body fields displayed or fetchable via UI; masking;
filters/pagination; support read-only; reviewer 403; timestamps Jalali.

---

## System State Screens

### SYS-01 · Not Found

| Field | Value |
|---|---|
| Route | `not-found` segment; also hidden-resource responses |
| Group | System |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Public |

**Purpose / business value.** A safe dead-end recovery screen that never confirms whether a
hidden/private resource exists.

**Content & data.** Persian message, search entry to PUB-02, home link, app/dashboard link
when authenticated. No entity data, no ids echoed, no stack traces.

**Actions.** Search → PUB-02; home → PUB-01; dashboard → USR-01; back. No retry loop.

**Business rules.** Used for non-participant request/loan/chat/dispute and missing books
(`NOT_FOUND_001`); must not distinguish “private” from “missing”; noindex; no PII; logs keep
request id only.

**Page states.** Static. Server 404 status preserved for SEO.

**Navigation.** Global; header/footer minimal; no admin nav.

**Dependencies.** Global error boundary; PUB-01/02; session for dashboard link.

**Acceptance criteria.** 404 status; no existence leak; recovery links work; noindex; RTL/
Persian; no error internals.

### SYS-02 · Forbidden

| Field | Value |
|---|---|
| Route | 403 state rendered in place or as a screen |
| Group | System |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Authenticated (or public for CSRF failures) |

**Purpose / business value.** Explains a permission denial without revealing protected
data, and gives a non-looping path forward.

**Content & data.** Persian message («اجازه انجام این عملیات را ندارید»), reason category
(role, ownership, admin panel), back/home/dashboard links, support reference. No target
data.

**Actions.** Back (safe), home, dashboard, switch admin login where relevant. Never
auto-retry the denied request.

**Business rules.** Normal user on admin route, support on settings/ledgers/audit, non-owner
on BOOK-03/04, and CSRF failures (`AUTH_009`) map here or to an inline notice; admin login
attempts audited where applicable; no data fetched for denied views.

**Page states.** Static; inline alert variant for section-level denial; no loading.

**Navigation.** Global; header/footer; safe exits.

**Dependencies.** Authorization middleware; AUTH-01/ADM-01; SYS-01.

**Acceptance criteria.** 403 status; no protected payload in HTML/network; recovery paths;
no retry loop; admin denials audited; Persian/RTL.

### SYS-03 · Account Suspended

| Field | Value |
|---|---|
| Route | Blocking state after `AUTH_006` / suspended session |
| Group | System |
| Priority / Status | P0 / Confirmed |
| Auth / Access | Suspended member only |

**Purpose / business value.** Communicates a moderation block, clears the session, and
provides a support path without exposing admin reasoning or other data.

**Content & data.** Persian explanation that the account is suspended and lending actions
are blocked; support contact placeholder (OQ-17); logout/clear session; no loan data, no
admin note. If accessed mid-session, server revokes sessions and clears cookies.

**Actions.** Logout; open support channel (when defined); back to public PUB-01. No retry
into app; no re-login (login remains denied with AUTH_006).

**Business rules.** Suspension blocks login and mutations (BR-13); existing obligations
remain visible to counterparty/admin, not to the suspended user in this blocked state
(C-09); admin note and reason are never shown; no bypass via public pages beyond normal
browsing? Public catalog access while suspended is TBD — default: public read-only pages
remain accessible as guest after logout.

**Page states.** Blocking success only (no loading/empty); handles direct access by
non-suspended users by redirecting to USR-01.

**Navigation.** No app nav; logout/public/support only.

**Dependencies.** Auth/session middleware; AUTH-01; PUB-01; support channel OQ-17.

**Acceptance criteria.** Cookies cleared; no app data rendered; login remains denied;
support path visible (placeholder allowed); non-suspended users redirected; no admin
reason leak.

---

## Specification QA Notes

- Every page above maps to at least one API contract or is explicitly static.
- Every mutation (except static pages and read-only admin screens) has a defined actor,
  precondition, result, destination, and error codes.
- Pages that depend on unresolved contracts are marked TBD or gap-blocked rather than
  implemented with invented behavior: filters (G-01), deactivation/sessions (G-02),
  moderation discovery (G-03), notification targets (G-06), audit export (G-05).
- Payment, refund, handover, return, renewal, rating, dispute, suspension, and finance
  rules are restated only where the page must enforce or display them.

## Final Cross-Document QA (2026-12-08)

| Check | Result |
|---|---|
| Inventory IDs vs spec headings | 44 / 44, no duplicates |
| Required spec sections per page | Present for all 44 (identity, purpose, users/access, content, actions, rules, states, navigation, dependencies, acceptance) |
| Features F-01…F-22 mapped to pages | Yes (`PAGE_DEPENDENCIES` §1) |
| Operational flows 1…12 mapped to pages | Yes (`USER_FLOWS` §13) |
| Journeys with branches/failures | 15 journeys; auth, payment, refund, codes, overdue, renewal, disputes, messaging, roles |
| Payment / refund / custody / dispute rules represented | Yes (LOAN-04, FIN-01, ADM-07/09/11/12, PUB-07/08) |
| Admin role separation | Yes (matrix + ADM specs; support/reviewer/admin actions distinguished) |
| Route uniqueness / canonical search route | Yes (no duplicate routes; search merged into PUB-02) |
| Empty/loading/error/unauthorized/read-only states | Defined globally and per page |
| Priority distribution | 39 P0, 5 P1, 0 P2 confirmed; P2 candidates documented, not hidden |
| Conflicts silently resolved | None; C-01…C-12 recorded with authority and doc corrections |
| Missing contracts invented | None; G-01…G-09 marked as blockers/TBD |
| Existing code changed | No; documentation only |

Remaining known open items are the gaps/TBDs listed in `PAGE_INVENTORY.md` §8 and the
decisions referenced by `OPEN_QUESTIONS.md` (OQ-03, OQ-04, OQ-09, OQ-11, OQ-12, OQ-15,
OQ-17, OQ-20). They require product/ops decisions or API-contract updates before the
affected pages are implemented.
