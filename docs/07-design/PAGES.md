# Pages and Routes

Status: Approved · Date: 2026-12-08. Normative page specifications. Every route below
exists in `docs/07-design/PAGES.md` (this file) and in the product docs; routes not listed
here must not be built. Persian UI, English slugs.

Legend: **Auth** = public / user / admin. **Primary action** = the single emerald CTA on the
page. **States** = loading / empty / error beyond the happy path. Responsive rules follow
RESPONSIVE_DESIGN.md unless a page adds detail. “TBD” = not decided in product docs; do not
invent, record in OPEN_QUESTIONS.md when it blocks a task.

Implementation status (2026-12-08): every route listed in §2 is implemented under
`web/app/` against the sandbox mock layer; see `09-development/PROGRESS.md` for evidence
and `06-api/API_SPECIFICATION.md` §12 for mock limitations. `/design` and `/payment/mock`
are sandbox-only routes, not product pages.

## 1. Global Conventions

- Route groups: `(public)` SSR/indexable; `(auth)`; `(app)` authenticated; `(admin)`.
  Layouts as in SPACING_AND_LAYOUT §5.
- Metadata: title template `%s | BSS`; landing title «BSS — امانت کتاب در تهران»; book
  pages «{title} — {author} | BSS».
- `noindex` on auth, app, admin (including admin login), payment result, and `/design`.
  Indexable: `/`, `/books`, `/books/[id]` (available or not; detail view differs but the
  page remains valid), `/how-it-works`, legal pages. `/users/[id]` indexability is TBD
  (G-08); do not claim SEO for it until decided.
- Unauthenticated → `/auth?next=…`; incomplete profile entering app areas → `/onboarding`
  (public browsing remains); suspended → blocking screen with support contact (no app nav).
- Every data page: loading = skeletons shaped like content; error = ErrorState with
  retry and request_id; empty = EmptyState per UI_GUIDELINES §4.
- All money via `Money`, all dates via `JalaliDate`; statuses via `StatusBadge`.
- Page headers carry an optional `.eyebrow` label, the title, and a hairline rule;
  sections are separated by rules and whitespace, not by wrapping every block in a card
  (ADR-035). The one primary action per page sits in the header or a sticky bar.
- Public reading pages (rules, how-it-works) use a sticky contents rail at `lg` with
  anchored sections; anchors respect reduced motion.
- One H1 per page; one primary action.

## 2. Route Inventory

### Public (SSR, indexable)

| Route | Page | Auth |
|---|---|---|
| `/` | Landing | public |
| `/books` | Browse / search | public |
| `/books/[id]` | Book detail | public |
| `/how-it-works` | How it works | public |
| `/terms` | Terms | public |
| `/privacy` | Privacy | public |
| `/lending-rules` | Lending rules | public |
| `/fund-rules` | Fund rules | public |
| `/users/[id]` | Public profile | public |

### Auth

| Route | Page | Auth |
|---|---|---|
| `/auth` | Login (phone + OTP) | public |
| `/onboarding` | Complete profile | user (incomplete) |

### App (authenticated)

| Route | Page |
|---|---|
| `/dashboard` | Dashboard |
| `/my-books` | My books |
| `/books/new` | New book |
| `/books/[id]/edit` | Edit book |
| `/books/[id]/detail-owner` | Owner book detail |
| `/requests` | Requests (in/out) |
| `/requests/[id]` | Request detail |
| `/loans` | My loans |
| `/loans/[id]` | Loan detail |
| `/chats` | Conversations |
| `/chats/[id]` | Chat thread |
| `/notifications` | Notifications |
| `/profile` | My profile |
| `/payment/result` | Payment result |
| `/disputes` | My disputes |
| `/disputes/[id]` | Dispute detail |

### Admin (role-gated, desktop-first)

| Route | Page | Roles |
|---|---|---|
| `/admin/login` | Admin login | public (rejects non-admins) |
| `/admin` | Dashboard | all admin roles |
| `/admin/users` | Users | all |
| `/admin/users/[id]` | User detail | all |
| `/admin/admins` | Admin accounts | admin |
| `/admin/books` | Books | all |
| `/admin/loans` | Loans | all |
| `/admin/loans/[id]` | Loan detail | all |
| `/admin/disputes` | Dispute queue | reviewer, admin |
| `/admin/disputes/[id]` | Dispute detail | reviewer, admin |
| `/admin/settings` | Settings | admin |
| `/admin/ledgers/fund` | Fund ledger | admin |
| `/admin/ledgers/platform` | Platform ledger | admin |
| `/admin/audit-log` | Audit log | admin |
| `/admin/sms-logs` | SMS logs | support, admin |

## 3. Public Pages

### `/` — Landing
- **Purpose:** explain the value and push first actions (search or list a book).
- **User:** visitor; also returning members (header shows app entry).
- **Layout:** editorial hero (eyebrow, `.type-display` statement, lead, inline search,
  CTAs) with a live shelf of up to three latest covers at `lg` → “چطور کار میکند” 3–4 steps → trust
  section (custody codes, fund) in a full-bleed forest band (ADR-035); no illustration,
  no fabricated counters. The process row numbers steps ۰۱–۰۳ in large tabular type.
  → footer CTA «ثبت کتاب». Illustration optional at `lg`, hidden below `sm` if crowding.
- **Components:** hero search, `BookCover` shelf, step list, forest trust band, footer.
- **Actions:** primary «ثبت کتاب» (→ auth/onboarding-aware), secondary «جستوجوی کتاب».
- **States:** shelf falls back to a single first-book cover when the catalog is empty;
  header reflects session. Stats omitted when no aggregate is available — never
  fabricate numbers.
- **Responsive:** stacked mobile; two-column hero ≥1024; search input full-width with
  button; shelf 2–3 columns.

### `/books` — Browse / Search
- **Purpose:** discover available books.
- **Layout:** H1 + result count → search input + filter bar (city, category, condition,
  duration) → grid → pagination. Filter sheet on mobile.
- **Components:** `BookSearchBar`, filter controls, `BookCard` grid, `Pagination`,
  `EmptyState`.
- **Actions:** open book (card link); clear filters in empty state.
- **States:** loading skeleton grid; empty per UI_GUIDELINES; error with retry; URL carries
  query so state is shareable.
- **Responsive:** 2/3/4/5 columns; filters as bottom sheet <768.

### `/books/[id]` — Book detail
- **Purpose:** decide to request; SEO entry point.
- **User:** visitor and borrower.
- **Layout:** gallery → title/author → meta (condition, category, duration, city) →
  description → similar books (up to 4, same category per F-05) → owner
  `PublicProfileCard` → `FeeNotice` → sticky request CTA. Unavailable books show the same
  page with a disabled CTA and the reason.
- **Components:** `BookGallery`, `StatusBadge` (availability), `PublicProfileCard`,
  `FeeNotice`, similar-books row (book cards), sticky action bar.
- **Actions:** primary «درخواست امانت» (auth-gated; disabled with reasons: own book, limit,
  unavailable, profile incomplete); secondary «گفتگو» only after a request exists.
- **States:** loading skeleton; not-found page; unavailable variant (loan active/paused/
  removed) — no request; error retry.
- **Responsive:** single column mobile with sticky CTA; two columns ≥1024.
- **SEO:** canonical, OG image = cover; no phone; description from title/author/city.

### `/how-it-works`
- **Purpose:** explain custody chain and money flow before signup.
- **Layout:** shared info layout — sticky contents rail (220 px) ≥`lg`, reading column
  720 px, hairline-separated sections, step diagram (codes, roles), fee/fund explanation,
  FAQ.
- **Actions:** CTAs to `/books` and auth/onboarding; session-aware (signed-in visitors
  get «داشبورد من» instead of «ورود / ثبت‌نام»). Static content; no data states.

### `/terms`, `/privacy`, `/lending-rules`, `/fund-rules`
- **Purpose:** legal and rules transparency.
- **Layout:** shared reading layout: 720 px, TOC, sections, “آخرین بهروزرسانی” Jalali,
  print-friendly. Content owned by T-055; pages may ship as placeholders until then.
- **States:** static; no personalization.

### `/users/[id]` — Public profile
- **Purpose:** trust card before requesting/accepting.
- **Layout:** `ProfileHeader` (public fields) → `TrustStats` → ratings list → active
  listings grid.
- **Components:** `PublicProfileCard`, `TrustStats`, `RatingList`, `BookCard`.
- **Actions:** open a listed book. No phone, no email; chat only within a loan.
- **States:** new user → «بدون سابقهٔ امانت» instead of zeros; loading/error/not-found.
- **SEO:** indexable with public fields; ratings paginated.

## 4. Auth Pages

### `/auth` — Login
- **Purpose:** phone OTP login and signup entry.
- **Layout:** split screen — forest aside with brand statement ≥`lg`, form pane 420 px;
  single column below `lg`. Two states in one route: phone → OTP. The form opens with an
  eyebrow and a short title, not a marketing card.
- **Components:** `Input` (phone), `CodeInput` (OTP), resend control, error Alert.
- **Actions:** primary «دریافت کد» → «ورود»; secondary «ویرایش شماره».
- **States:** sending (button loading), OTP sent (toast + countdown 60 s, max 5 attempts,
  3 resends/hour), wrong code (attempts remaining), expired (resend), suspended (blocking
  message + support), rate-limited (friendly message). Verification submits the complete
  six digits on the final input (no stale-code submission).
- **Responsive:** full-width form with 16 px margins; keyboard numeric; the forest aside
  is hidden below `lg`.
- **Security UX:** never echo codes; no phone in logs; `next` param honored after login.

### `/onboarding` — Complete profile
- **Purpose:** display name + city (required before app).
- **Layout:** form container 560; short explainer; primary submit.
- **Components:** `Input` (name), `Select` (city), submit Button.
- **Actions:** primary «ادامه»; logout link.
- **States:** validation inline; save error retry; success → `next` or `/dashboard`.

## 5. App Pages

### `/dashboard`
- **Purpose:** member home: current obligations and quick entry points.
- **Layout:** greeting + primary «ثبت کتاب» → active loans summary (borrowing/lending) →
  unread notifications → incoming requests preview → quick links.
- **Components:** `NextActionCard` (if an urgent loan exists), `LoanCard` summaries,
  `RequestCard` preview, `EmptyState`.
- **Actions:** primary depends on state: urgent loan action > «ثبت کتاب». Secondary links
  to lists.
- **States:** new user → empty dashboard with «ثبت کتاب» and search CTAs; loading
  skeletons; error retry. Exact widget priority beyond this is TBD (T-042+ may refine
  admin-side metrics only).

### `/my-books`
- **Purpose:** manage listings.
- **Layout:** header + «ثبت کتاب» → Tabs (فعال / متوقف / حذفشده) → list rows with cover,
  title, status, requests count, actions.
- **Components:** `Tabs`, `BookCard` (row variant), `Badge`, row menu.
- **Actions:** primary «ثبت کتاب»; per row: ویرایش، توقف/ادامه، حذف (confirm), مشاهده
  درخواستها، صفحهٔ عمومی.
- **States:** empty per table; edit blocked banner when non-terminal loan (link to loan);
  delete confirm explains removal from search; loading/error.
- **Responsive:** rows full-width; actions in DropdownMenu on mobile.

### `/books/new`
- **Purpose:** create a listing.
- **Layout:** form 560–720 with sections: مشخصات → وضعیت و مدت → تصاویر → توضیحات →
  ارزش تقریبی (optional) → `FeeNotice` context → sticky submit.
- **Components:** `BookForm`, `ImageUploader`, `RadioGroup` (duration), `Select`
  (category/condition), `Input`, `Textarea`.
- **Actions:** primary «ثبت کتاب»; cancel → back.
- **States:** validation summary + focus; upload errors; submit loading; success toast →
  owner detail. No draft autosave (TBD).

### `/books/[id]/edit`
- **Purpose:** update a listing.
- **Layout:** same as new, prefilled; images editable (1–3 maintained).
- **Actions:** primary «ذخیره تغییرات»; secondary «انصراف».
- **States:** blocked (non-terminal loan) → page-level banner, form disabled, link to loan;
  not-found/403; save loading/error. Changing images during an active dispute is closed
  server-side (per rules); UI shows the block.

### `/books/[id]/detail-owner`
- **Purpose:** owner's view of their listing with management context.
- **Layout:** public detail layout + owner panel (status, requests count, edit/pause
  actions, link to requests).
- **Actions:** primary depends on state: «مشاهده درخواستها» when pending requests exist,
  otherwise «ویرایش»; pause/resume secondary.
- **States:** paused/removed variants; loan-active variant disables edit; loading/error.

### `/requests`
- **Purpose:** manage incoming and outgoing requests.
- **Layout:** Tabs «دریافتی» / «ارسالی»; rows grouped by book (incoming) or status
  (outgoing); each row = `RequestCard`.
- **Components:** `Tabs`, `RequestCard`, `StatusBadge`, `Countdown`.
- **Actions:** incoming pending: primary «پذیرش» (confirm dialog with consequences),
  secondary «رد»; outgoing pending: «لغو درخواست»; rows link to detail/chat.
- **States:** empty per tab; expired/locked states explain next step; loading/error;
  tab counts are TBD because no per-tab count endpoint exists (do not fabricate them).

### `/requests/[id]`
- **Purpose:** single request decision and context.
- **Layout:** book summary → borrower `CounterpartyCard` + trust stats → request meta
  (created, expires) → actions → chat shortcut.
- **Actions:** same as list; accept opens the confirmation; reject closes the request with
  no reason field (the API takes no body; reason capture would require an API change).
- **States:** accepted → shows loan link (request becomes read-only); rejected/expired/
  cancelled read-only; non-participant → 404.

### `/loans`
- **Purpose:** all loans with status and due dates.
- **Layout:** filters (قرضگرفته / قرضداده / همه; active/completed; status), rows with book,
  counterparty, `StatusBadge`, `DueDateBadge`, next-action hint.
- **Actions:** open loan; primary only if a loan requires action (deep-links to it).
- **States:** empty; overdue rows sorted first within active; loading/error; pagination
  “بیشتر”.

### `/loans/[id]`
- **Purpose:** custody control center for one loan.
- **Layout (all states):** header (book + counterparty) → `LoanStepper` → `NextActionCard`
  (alert banner) → fee/refund card → custody codes card (when relevant) → actions →
  timeline → chat shortcut.
- **Actions by state/role:**
  - awaiting_payment (borrower): primary «پرداخت»; cancel secondary with refund note.
  - awaiting_payment (owner): waiting notice; cancel possible with consequence.
  - awaiting_handover (owner): primary «ثبت تحویل» → `CodeConfirmDialog`; borrower sees
    waiting + instructions.
  - active (both): primary «ثبت بازگشت» for borrower → code dialog; renew request for
    borrower (once), share phone, dispute, cancel (pre-handover only — not active), chat.
  - overdue: danger banner, same return action, dispute link.
  - completed: ratings CTA within window; read-only summary.
  - cancelled/refunded/disputed: status banner + case/refund info; no custody actions.
- **Components:** `LoanStepper`, `LoanTimeline`, `NextActionCard`, `FeeCard`,
  `CodeConfirmDialog`, `CounterpartyCard`, `PhoneShareToggle`, `ConfirmDialog`,
  `RatingForm`, `Countdown`, `DueDateBadge`.
- **States:** all above as distinct presentations; loading skeleton; error retry; non-
  participant 404; write actions disabled while another action is in flight.
- **Responsive:** sticky bottom action bar for the current primary action on mobile; sticky
  action row in header ≥768; stepper compact vertical <768.

### `/chats`
- **Purpose:** conversation list.
- **Layout:** rows: avatar, counterparty, book title, last message preview, relative time,
  unread dot; filter tab (همه / خواندهنشده) only if product supports — otherwise no tabs
  (TBD).
- **Actions:** open thread. Empty state per table.
- **States:** loading skeleton rows; error retry.

### `/chats/[id]`
- **Purpose:** loan-scoped messaging.
- **Layout:** header (counterparty, book, link to loan) → messages (system events centered,
  own/other bubbles) → composer. When the loan is closed/terminal the composer is removed
  entirely and a static read-only note explains why; no dead form is rendered.
- **Components:** `ChatMessage`, `ChatComposer`, report action.
- **Actions:** send; report a message (confirm + reason); open loan.
- **States:** connecting/reconnecting indicator (polling fallback), send failure keeps text
  with retry, empty conversation hint, non-participant 404.
- **Responsive:** full height, composer above tab bar + safe-area; ≥768 list + thread.

### `/notifications`
- **Purpose:** activity feed.
- **Layout:** list of `NotificationItem`; header action «همه را خوانده کن».
- **Actions:** open item (deep link); mark read on open.
- **States:** empty; unread styling with dot + weight; loading/error; pagination.

### `/profile`
- **Purpose:** account management (self).
- **Layout:** avatar + name + city edit form → account section (phone shown masked, session
  logout, deactivate with confirm + consequences).
- **Components:** `Avatar`, `Input`, `Select` (city), `ConfirmDialog`.
- **Actions:** primary «ذخیره تغییرات»; logout; deactivate (danger, requires typing
  confirmation only if product docs require — otherwise confirm dialog only).
- **States:** validation; save success toast; deactivation blocked when active obligations
  exist (explained); suspended → blocking screen.

### `/payment/result`
- **Purpose:** post-gateway outcome with server verification.
- **Layout:** centered state card: verifying → success | failure | cancelled.
- **Actions:** success: primary «مشاهده امانت»; failure: «تلاش دوباره» (while deadline)
  + countdown; cancelled: back to loan.
- **States:** “در حال بررسی پرداخت” until server verify completes; duplicate callback → same
  success; expired deadline → cannot retry, loan expired explanation. Never trusts URL
  params for success.
- **Responsive:** single card, mobile-first.

### `/disputes`
- **Purpose:** list user's cases.
- **Layout:** rows: case type, counterparty/book, status badge, opened date, decision link.
- **States:** empty; loading/error.

### `/disputes/[id]`
- **Purpose:** case detail for participants.
- **Layout:** reading 720: status + decision banner → description → `DisputeEvidenceGallery`
  → timeline (opened, under_review, resolved, payout) → case meta. Reviewer/admin actions
  live in admin app, not here.
- **Actions:** participants view only (creation happens from loan detail); open evidence
  lightbox.
- **States:** open/under_review/resolved variants; non-participant 404; loading/error.

## 6. Admin Pages

Admin layout: forest rail 264 px ≥`md` (logo, role, nav, user) + content with a sticky
workspace header; role banner for non-admin roles; breadcrumbs; keyboard-first tables.
On small screens the rail collapses to a wrapped nav band under the logo (no drawer).
All admin pages are `noindex`, require admin token, and audit denials. Phone masked by
default; reveal audited.

### `/admin/login`
- OTP login for staff; on success reject non-admin roles with a clear message (no hint
  about who is an admin). Same OTP rules as user auth; separate admin session cookie.

### `/admin`
- **Purpose:** operational overview.
- KPI cards from `GET /admin/dashboard`: users, active listings, requests today, loans by
  status, payments today, refunds pending, disputes open; fund/platform balance for admin
  only. Alert links open the matching queue. No invented metrics or SLA targets.
- Exact visual order TBD (T-046), but only documented counts may be rendered.

### `/admin/users`, `/admin/users/[id]`
- Search by phone/name/ID; status filter (API supports `q`/`status`; role/city/date-range
  filters are not defined). Table columns: user, phone (masked), city, joined (Jalali),
  loans, status (plus admin role badge when the member also has an admin account).
- Detail: profile, trust stats, loans, disputes, actions by role (suspend/unsuspend and
  promote/manage admin access are admin-only; support/reviewer read-only). Rating moderation
  discovery is blocked on G-03.
- States: loading skeleton rows; empty; error; 403 → denied view with explanation.

### `/admin/admins`
- Admin-only page to search/filter admin accounts by name/phone/UUID, role, and active state,
  promote an existing member or add an admin by phone via modal, edit name/role, and
  activate/deactivate accounts (self-lockout and last-admin removal are prevented).

### `/admin/books`
- Search/filter by title, owner, status; actions: hide/unhide (admin only; no delete),
  report context. Table + detail drawer. Support sees read-only.

### `/admin/loans`, `/admin/loans/[id]`
- Search by status/phone/loan ID (API supports these three; no date-range filter). Detail:
  participants, timeline, payment, refund state, ledger rows for the payment, force-cancel
  (admin; reason + refund preview), link to dispute. No custody code display (codes are
  never visible to anyone but the recipient’s SMS).

### `/admin/disputes`, `/admin/disputes/[id]`
- Queue with status/type filters (SLA targets are not defined, OQ-11); support read-only,
  reviewer/admin claim and decide.
- Detail: left = loan facts (dates, condition photos at listing, payment, prior incidents);
  right = evidence gallery, description, claim, decision form (outcome, amount ≤ cap with
  fund balance, required note), payout record (admin only). Decisions are final; UI states
  irreversibility.
- States: unclaimed/claimed; resolved; denied access for non-authorized roles → 403 + audit.

### `/admin/settings`
- Form for fee, split %, cap, deadlines, limits (ranges per FEATURES F-20). Before/after
  preview; save writes audit with diff. Invalid → inline errors, no save. Admin only
  (support/reviewer get 403).
- Note that new values affect new payments only.

### `/admin/ledgers/fund`, `/admin/ledgers/platform`
- Filters: Jalali date range, type, reference. Columns: date, type, amount (signed,
  tabular), balance, ref. Export CSV. Manual adjustment (admin) opens a form requiring a
  note; creates a new opposite/adjustment entry — never edits rows.

### `/admin/audit-log`
- Filter by actor, action, target, date. Rows immutable; read-only. Denied attempts appear
  with actor + action + reason. CSV export is not offered until an endpoint exists (G-05).

### `/admin/sms-logs`
- Delivery log: template, recipient (masked), status, provider ref, time. Support + admin.
  No message bodies containing codes (only template names/masked content).

## 7. Navigation Guards and Errors

- 404: friendly page with search + home; used for non-participant loans/chats/disputes to
  avoid existence leaks.
- 403: explains missing permission; admin denials audited; never reveals resource data.
- Session expiry: redirect to `/auth?next=…`; admin to `/admin/login`.
- Suspended: blocking screen, no navigation, support contact.
- Profile incomplete: member entering the authenticated app is routed to `/onboarding`;
  public pages remain browsable and lending APIs return `PROFILE_001` (C-07).

## 8. Responsive Priority

Mobile-first: `/`, `/books`, `/books/[id]`, `/auth`, `/requests*`, `/loans/[id]`,
`/payment/result`, `/chats*`, `/notifications`.
Desktop-first: `/my-books`, `/profile`, all `/admin/*`.
Shared: reading pages 720 px at all sizes.

## 9. TBD (do not invent)

- Exact dashboard widget order and which counters appear (depends on what the API exposes
  by T-031/T-042).
- Request rejection reason list — not captured in the MVP API (C-04).
- Chat list unread-only filter — not specified.
- Admin dashboard KPI set — defined during T-046.
- Landing stats section — only if real aggregates exist; otherwise omit.
- Book form draft autosave — not specified.
