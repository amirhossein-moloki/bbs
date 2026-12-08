# Navigation Structure

Status: Approved analysis · Date: 2026-12-08 · Page IDs: `PAGE_INVENTORY.md`.

## 1. Navigation Zones

| Zone | Audience | Shell | Primary nav |
|---|---|---|---|
| Public | Guests + members | Marketing header + footer | Books, How it works, Rules, Login/Dashboard |
| Member | Authenticated users | App header + bottom nav (mobile) | Dashboard, Books (public), My books, Requests/Loans, Chats, Profile |
| Admin | Admin roles | Sidebar + top bar | Dashboard, Users, Books, Loans, Disputes, Settings, Ledgers, Audit, SMS |
| System | Any | Minimal shell | Recovery links only |

Admin is a separate shell with its own login and session. A member session never renders
admin navigation.

## 2. Public Header

```
[Logo]            کتاب‌ها   چطور کار می‌کند   قوانین        [ورود] / [داشبورد + avatar]
```

| Element | Target | Notes |
|---|---|---|
| Logo | PUB-01 | RTL start position |
| کتاب‌ها | PUB-02 | Active on `/books*` |
| چطور کار می‌کند | PUB-04 | Active |
| قوانین | Dropdown: PUB-07, PUB-08, PUB-05, PUB-06 | Or footer-only on mobile; no new pages |
| ورود | AUTH-01 | Guest only |
| داشبورد/avatar | USR-01 / USR-02 | Member only; avatar menu: dashboard, profile, notifications, chats, logout |
| Search | PUB-02?q= | Optional collapsed on mobile; no site-wide search |

Session-aware: SSR renders guest shell, hydrates to member shell without layout jump.

## 3. Public Footer

| Column | Links |
|---|---|
| Product | PUB-01, PUB-02, PUB-04 |
| Rules | PUB-07, PUB-08 |
| Legal | PUB-05, PUB-06 |
| Account | AUTH-01 / USR-01, USR-02, notifications |
| Support | Placeholder until OQ-17 resolved (no invented phone/email) |

Footer is the persistent home for legal/rules links and the only place a support channel
appears until ops provides one.

## 4. Member App Shell

### Desktop

```
[Logo] [Dashboard] [کتاب‌ها] [کتاب‌های من] [درخواست‌ها] [امانت‌ها] [گفتگوها]   [🔔] [avatar]
```

### Mobile bottom nav (max 5)

| Slot | Target | Badge |
|---|---|---|
| داشبورد | USR-01 | — |
| کتاب‌ها | PUB-02 | — |
| درخواست‌ها | LOAN-01 | Pending incoming count if API provides (TBD) |
| امانت‌ها | LOAN-03 | Urgent/overdue dot |
| پروفایل | USR-02 | — |

Chats and notifications are reachable from the header/avatar menu on mobile; no more than
five bottom slots to preserve touch targets and RTL order.

### Avatar menu

| Item | Target | Notes |
|---|---|---|
| داشبورد | USR-01 | — |
| پروفایل | USR-02 | — |
| گفتگوها | MSG-01 | Unread dot |
| اعلان‌ها | USR-03 | Unread count |
| کتاب‌های من | BOOK-01 | — |
| خروج | action | Clears session → AUTH-01 |

### Active-state rules

- Exact/prefix match on the route family: `/books` active for PUB-02 and PUB-03; `/loans`
  active for LOAN-03/04; `/requests` for LOAN-01/02; `/chats` for MSG-01/02.
- Public book detail opened from the app keeps the member shell; public legal pages may use
  the member shell when authenticated.
- No nested tab bar inside a page unless the page spec defines one (BOOK-01, LOAN-01,
  LOAN-03); tabs are URL-query state where shareable.

## 5. Admin Shell

```
[Admin badge: نقش]                                           [admin name] [logout]
──────────────────────────────────────────────────────────────────────────────
Sidebar: داشبورد | کاربران | کتاب‌ها | امانت‌ها | اختلاف‌ها | تنظیمات | دفتر صندوق |
         دفتر پلتفرم | گزارش رویدادها | پیامک‌ها
```

| Item | Target | Roles | Footer |
|---|---|---|---|
| داشبورد | ADM-02 | all | — |
| کاربران | ADM-03 | all (read) | — |
| کتاب‌ها | ADM-05 | all (read) | — |
| امانت‌ها | ADM-06 | all (read) | — |
| اختلاف‌ها | ADM-08 | support read, reviewer/admin | — |
| تنظیمات | ADM-10 | admin | «مالی» group |
| دفتر صندوق | ADM-11 | admin | «مالی» |
| دفتر پلتفرم | ADM-12 | admin | «مالی» |
| گزارش رویدادها | ADM-13 | admin | «نظارت» |
| پیامک‌ها | ADM-14 | support/admin | «نظارت» |
| خروج | action | all | — |

Items the role cannot access are hidden (not disabled) to avoid advertising capabilities;
direct URL still yields SYS-02. Role banner is always visible: پشتیبان / بازبین اختلاف /
مدیر.

Breadcrumbs: `پنل مدیریت / امانت‌ها / <short id>`; entity pages always link back to their
queue.

## 6. Page-Level Navigation

| Page | Breadcrumb / back | Primary exits |
|---|---|---|
| PUB-01 | — | PUB-02, PUB-04, AUTH-01, BOOK-02 |
| PUB-02 | خانه / کتاب‌ها | PUB-03, AUTH-01 |
| PUB-03 | کتاب‌ها / <title> | PUB-02, AUTH-01, LOAN-02, BOOK-04 |
| PUB-04/05…08 | خانه / <title> | PUB-02, AUTH-01, cross-rules |
| AUTH-01/02 | — | USR-01, return path, AUTH-01 logout |
| USR-01 | — | all own queues |
| USR-02/03 | — | USR-01 |
| BOOK-01 | — | BOOK-02/03/04, PUB-03 |
| LOAN-01 | — | LOAN-02/04, MSG-02 |
| LOAN-02 | درخواست‌ها / <book> | LOAN-01/04, MSG-02, PUB-03 |
| LOAN-03 | — | LOAN-04 |
| LOAN-04 | امانت‌ها / <book> | LOAN-03, MSG-02, PUB-03, TRUST-02, FIN-01 |
| MSG-01/02 | گفتگوها / <name> | LOAN-02/04, MSG-01 |
| TRUST-01 | — | PUB-03 |
| TRUST-02/03 | اختلاف‌ها / <type> | LOAN-04, TRUST-02 |
| FIN-01 | — | LOAN-04, LOAN-03 |
| ADM-* | پنل مدیریت / … | Queue → detail → parent queue |

Back behavior follows browser history; pages never trap the user in a modal. Closing a
dialog restores focus to the trigger.

## 7. Deep Links

| Source | Target | Rule |
|---|---|---|
| Notification | LOAN-02/04, TRUST-02/03, MSG-02, USR-02 | Only after G-06 defines target keys; otherwise no link |
| Chat context | LOAN-02/04 | Participant check server-side |
| Book card | PUB-03 | Public |
| Owner card | TRUST-01 | Public |
| Payment gateway | FIN-01 | Query hints only; verify via API |
| Dashboard next action | LOAN-04 (dialog targeted TBD) | Server `next_action` decides |
| Admin queue row | ADM-04/07/09 | Role check |

Deep links must not include phone numbers, codes, tokens, or full PII in query strings.
Return paths (`next`) are internal allowlisted routes only.

## 8. Guards and Redirects

```mermaid
flowchart TD
  A[Request a route] --> B{Public route?}
  B -- yes --> C[Render public page]
  B -- no --> D{Session valid?}
  D -- no --> E[Silent refresh once]
  E --> F{Still invalid?}
  F -- yes --> G[AUTH-01?next=internal]
  F -- no --> H{Profile complete?}
  D -- yes --> H
  H -- no, app area --> I[AUTH-02?next=…]
  H -- yes --> J{Route zone}
  J -- member --> K[Ownership/participation check]
  J -- admin --> L[Admin session + role check]
  K -- fail --> M[SYS-01/403]
  L -- fail --> N[SYS-02]
  K -- pass --> O[Render page]
  L -- pass --> O
  G --> P{Login succeeds}
  P --> H
```

- Guest on a protected page: redirect AUTH-01 with `next`; after login, AUTH-02 if needed,
  then resume.
- Complete member on AUTH-01/02: redirect USR-01.
- Suspended: SYS-03, cookies cleared; login denied with AUTH_006.
- Admin route with user session: SYS-02 (or ADM-01 if unauthenticated).
- Non-participant object routes: 404/SYS-01, not 403, to avoid existence leaks.

## 9. Badges and Urgency

| Signal | Source | Where |
|---|---|---|
| Unread notifications | `/notifications/unread-count` | Header bell/avatar menu |
| Unread messages | Conversations API if provided | Chats nav/avatar menu; count not specified — no fabricated totals |
| Pending incoming requests | No count endpoint | No numeric badge; show nav only (TBD) |
| Payment deadline | Loan API | LOAN-01/03/04, dashboard |
| Overdue | Derived server-side | LOAN-03/04, dashboard |
| Disputes open | `/me/disputes` | TRUST-02; no global badge specified |

## 10. Mobile Behavior

- Header collapses to logo + bell + avatar; primary navigation uses the bottom bar.
- Filters open in a bottom sheet; apply/clear actions are sticky.
- Loan actions and code dialogs become full-height sheets; code input keeps numeric keyboard
  and RTL digits.
- Tables in admin become stacked cards with the same actions; no horizontal scroll for
  critical controls.
- Dialogs/sheets respect safe areas; focus is trapped; back closes the sheet first.

## 11. No-Dead-End Rules

Every page defines at least one recovery/navigation path (see specs):

- Empty lists → actionable CTA (browse, create listing, clear filters).
- Errors → retry + support reference + safe exit.
- 404/403/suspended → home/search/dashboard/support/logout.
- Payment failure → LOAN-04 retry (if deadline allows) or support.
- Code failure → resend (when allowed) or cancel path per loan rules.
- Admin denied → queue/back, never a blank screen.

## 12. Navigation Acceptance Criteria

- Every page in `PAGE_INVENTORY.md` is reachable from at least one shell or deep link.
- Active nav state matches the route family; no two items claim the same page.
- Admin items are hidden per role; direct URLs denied.
- Mobile bottom nav has ≤5 items and meets 44 px touch targets.
- Back/refresh preserves filters via URL; dialogs do not create history entries unless
  deep-linked (TBD for targeted dialogs).
- No navigation element exposes phone/code/token data.
