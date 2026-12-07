# Pages and Routes

Next.js App Router. Persian routes are English slugs (no transliteration) for stability.
Auth column: `public`, `user`, `admin` (role-gated).

## 1. Route Inventory

### Public (SSR, indexable)

| Route | Page | Purpose | Key elements |
|---|---|---|---|
| `/` | Landing | Explain value, search entry | Hero + search bar, how-it-works steps, stats, CTA ثبت کتاب |
| `/books` | Browse/Search | Catalog discovery | Search input, filters (city/category/condition), grid, pagination |
| `/books/[id]` | Book detail | Decision + SEO | Gallery, meta, condition, duration, owner card, fee notice, request CTA |
| `/how-it-works` | How it works | Explain flow | Custody steps, fee/fund explanation, FAQ |
| `/terms` | Terms | Legal | Reading layout, last-updated |
| `/privacy` | Privacy | Legal | Data collected, phone visibility, retention |
| `/lending-rules` | Lending rules | Rules | Condition/delay/cancellation/dispute rules |
| `/fund-rules` | Fund rules | Fund transparency | Fee, split, cap, payout process |
| `/users/[id]` | Public profile | Trust card | Name, city, stats, ratings, active listings |

### Auth

| Route | Page | Notes |
|---|---|---|
| `/auth` | Login | Phone step + OTP step, single page with two states |
| `/onboarding` | Complete profile | Display name, city; required before app |

### App (authenticated)

| Route | Page | Purpose | Key elements |
|---|---|---|---|
| `/dashboard` | Dashboard | Landing for members | Active loans summary, unread, quick actions, recent requests |
| `/my-books` | My books | Manage listings | Tabs (active/paused/removed), status badges, actions |
| `/books/new` | New book | Create listing | Form, image upload, category/condition/duration, fee notice |
| `/books/[id]/edit` | Edit book | Update listing | Same form; blocked state if on loan |
| `/books/[id]/detail-owner` | Owner view | Own listing detail | Availability actions, requests shortcut |
| `/requests` | Requests | Incoming + outgoing | Tabs, status chips, actions (accept/reject/cancel), chat link |
| `/requests/[id]` | Request detail | Single request | Borrower card, accept/reject, prompt to chat |
| `/loans` | My loans | Ongoing + history | Filters (borrowing/lending, active/completed), due badges |
| `/loans/[id]` | Loan detail | Custody control center | Stepper, timeline, next-action card, code actions, fee/refund info, renew, dispute, share phone, rating |
| `/chats` | Conversations | All chats | List with last message, counterparty |
| `/chats/[id]` | Chat | Messaging | Messages, composer, read-only banner when closed, report |
| `/notifications` | Notifications | Activity | List, mark read, deep links |
| `/profile` | My profile | Account | Edit profile, avatar, deactivate, sessions/logout |
| `/payment/result` | Payment result | Post-gateway | Status, next step, retry if failed |
| `/disputes` | My disputes | Cases | List with status |
| `/disputes/[id]` | Dispute detail | Case view | Evidence, status, decision/note |

### Admin (role-gated, desktop-first)

| Route | Page | Roles | Purpose |
|---|---|---|---|
| `/admin/login` | Admin login | public | Phone OTP; rejects non-admins |
| `/admin` | Dashboard | all | KPIs, alerts (refund manual, disputes open) |
| `/admin/users` | Users | all | Search/filter, suspend actions (admin) |
| `/admin/users/[id]` | User detail | all | Profile, stats, loans, actions (role-gated) |
| `/admin/books` | Books | all | Browse/moderate (admin) |
| `/admin/loans` | Loans | all | Search by status/phone; detail |
| `/admin/loans/[id]` | Loan detail | all | Timeline, payments, refunds, force-cancel (admin) |
| `/admin/disputes` | Dispute queue | reviewer, admin | Filters, SLA badges |
| `/admin/disputes/[id]` | Dispute detail | reviewer, admin | Evidence, claim, decision; payout (admin) |
| `/admin/settings` | Settings | admin | Fee, split, cap, deadlines, limits; audit |
| `/admin/ledgers/fund` | Fund ledger | admin | Entries, balance, filters, export |
| `/admin/ledgers/platform` | Platform ledger | admin | Same |
| `/admin/audit-log` | Audit | admin | Filter by actor/action/target |
| `/admin/sms-logs` | SMS logs | support, admin | Delivery status |

## 2. Layouts

- **Public layout:** header (logo, search, login), footer (rules links, contact).
- **App layout:** desktop sidebar (dashboard, books, requests, loans, chats, profile) +
  top bar (notifications, avatar); mobile bottom nav (خانه، کتاب‌ها، درخواست‌ها، امانت‌ها،
  گفتگوها) and a “+” action.
- **Admin layout:** sidebar by role, role banner, global search, breadcrumbs.

## 3. Page Details (critical screens)

### `/loans/[id]` — Loan detail
Sections: header (book + counterparty), status stepper, alert banner (next action),
fee card (amount/split/refund state), custody codes card, timeline, actions
(handover/return/renew/cancel/share/dispute/rate), chat shortcut.
States: awaiting payment (deadline countdown), awaiting handover (owner: code input;
borrower: waiting), active (due countdown), overdue (danger), completed (ratings),
cancelled (refund status), disputed (banner + case link).

### `/books/new`
Fields with inline help: condition definitions, duration implications, optional value
(“فقط برای اطلاع؛ سقف جبران ثابت است”), photos with tips (cover, spine, damage).
Submit → success toast + redirect to listing.

### `/requests`
Tabs: «دریافتی» / «ارسالی». Incoming card: borrower name/stats, requested book, time left,
accept (primary) / reject. Accept opens confirmation explaining 24h payment deadline and
auto-closing other requests.

### `/payment/result`
Success: green check, “تحویل را با کد تأیید کنید”, CTA to loan.
Failure: reason, retry (if before deadline), countdown, support link.

### `/admin/disputes/[id]`
Left: loan facts (handover/return dates, condition photos at listing, payment).
Right: evidence gallery, description, decision form (outcome, amount ≤ cap, note),
fund balance context, payout record (admin).

## 4. URL and SEO Rules

- Canonical book URLs `/books/[id]`; no query params in canonical.
- Public pages: `noindex` for `/auth`, app pages, admin (except login which is noindex too).
- `sitemap.xml`: landing, books, active book pages (cap 10k), rules pages.
- Metadata: title “{book.title} — {author} | BSS”, description with condition/city.
- Open Graph image: book cover or brand card.

## 5. Navigation Rules

- Unauthenticated access to app routes → `/auth?next=...`.
- Incomplete profile → `/onboarding` (all app routes except profile/logout).
- Suspended → blocking screen with support contact (no app navigation).
- Admin routes require admin token; user token alone → `/admin/login`.
- 404 page with search and home links; 403 page explains permission.

## 6. Responsive Priority

Mobile-first for: search, book detail, request, payment, loan detail/codes, chat,
notifications. Desktop-optimized for: my books, admin all screens, ledgers.
