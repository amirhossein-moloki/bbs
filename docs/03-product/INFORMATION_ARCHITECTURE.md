# Information Architecture

Status: Approved analysis · Date: 2026-12-08 · Page IDs: `PAGE_INVENTORY.md`.

## 1. Principles

1. **One canonical route per concept.** Search results are `/books`, not a second page;
   requests and loans are separate lists because they represent different decisions.
2. **Lifecycle first.** The IA follows the custody chain: discover → list → request →
   accept → pay → handover → active → return → rate/dispute. Admin IA follows the same
   objects, not a separate model.
3. **Public before private.** Acquisition and trust content is public and indexable; all
   transactional surfaces require a session and are excluded from search.
4. **Context preserved.** Every transition keeps the user on the object (request, loan,
   dispute) and uses dialogs for short actions; no dead ends.
5. **No hidden business logic.** The IA exposes server state; it never invents a status,
   count, or next step.
6. **Persian-first, RTL-native.** Navigation labels, ordering, and direction are designed
   for RTL from the start; identifiers stay English.

## 2. Mental Model

```
Public trust zone        Member workspace             Exchange lifecycle
─────────────────        ─────────────────            ──────────────────
Home                     Dashboard                    Requests ─┐
Browse ── Book detail     My books / New / Edit         │       ├─ Loan detail
How it works / Rules      Notifications                 └───────┘    │
Public profile            Profile / Chats                           ├─ Payment result
                          Disputes                                ├─ Handover → Active → Return
                                                                  └─ Rating / Dispute
Admin (separate)         Admin dashboard → Users/Books/Loans/Disputes → Settings/Ledgers/Audit/SMS
```

A member has one workspace; owner/borrower is a role **inside** a request/loan, not a
separate area of the product.

## 3. Site Map

```
/                                Home (public)
/books                           Browse & search (public)
/books/[id]                      Book detail (public)
/how-it-works                    Explainer (public)
/terms /privacy                  Legal (public)
/lending-rules /fund-rules       Rules (public)

/auth                            Login
/onboarding                      Complete profile
/dashboard                       Dashboard
/profile                         Profile & account
/notifications                   Notifications

/my-books                        Owner inventory
/books/new                       Create listing
/books/[id]/edit                 Edit listing
/books/[id]/detail-owner         Owner management view

/requests                        Incoming/outgoing requests
/requests/[id]                   Request detail
/loans                           Active + history
/loans/[id]                      Loan detail

/chats                           Conversations
/chats/[id]                      Chat thread

/users/[id]                      Public profile
/disputes                        My disputes
/disputes/[id]                   Dispute detail

/payment/result                  Gateway return

/admin/login                     Admin login
/admin                           Admin dashboard
/admin/users[/id]                Users
/admin/books                     Books
/admin/loans[/id]                Loans
/admin/disputes[/id]             Disputes
/admin/settings                  Settings
/admin/ledgers/fund|platform     Ledgers
/admin/audit-log                 Audit
/admin/sms-logs                  SMS logs

404 / 403 / suspended            System states
```

## 4. URL and Route Conventions

| Convention | Rule | Example |
|---|---|---|
| Language | English route segments, no transliteration | `/lending-rules` not `/ghavanin` |
| IDs | Opaque UUID path segments | `/loans/7f2c…` |
| Collections | Plural nouns | `/books`, `/loans`, `/disputes` |
| Membership | `/me` only in API; UI uses owned collections | `/my-books`, `/loans` |
| Nested context | Only for true ownership | `/books/[id]/edit` |
| Query state | Filters/search/sort in query | `/books?q=…&city_id=1` |
| No locale prefix | Persian is the only UI language in MVP | `/books` |
| No verbs in routes | Actions are dialogs/endpoints | no `/books/[id]/request` |
| Admin namespace | `/admin/*` isolated with its own auth | `/admin/loans` |
| Result pages | Stable, refresh-safe | `/payment/result?loan=…` |

Trailing-slash and uppercase variants redirect to the canonical lowercase form.

## 5. Indexability and Access Zones

| Zone | Routes | Indexable | Auth |
|---|---|---|---|
| Public content | PUB-01…08, TRUST-01 (TBD G-08) | Yes, except TBD profile decision | No |
| Auth screens | `/auth`, `/onboarding` | No | Public/gated |
| Member workspace | `/dashboard`, `/profile`, `/notifications` | No | Yes |
| Listings management | `/my-books`, `/books/new`, `/books/[id]/edit|detail-owner` | No | Yes, owner |
| Exchange | `/requests*`, `/loans*`, `/chats*`, `/disputes*` | No | Yes, participant |
| Finance | `/payment/result` | No | Yes, participant |
| Admin | `/admin/*` | No | Admin session |
| Errors | 404/403/suspended | No | Varies |

Public book detail is indexable (F-05); private loan/chat URLs must never leak into search
results. `X-Robots-Tag: noindex` or meta noindex is required for all app/admin zones.

## 6. Content Hierarchy by Page Type

| Type | Primary object | Secondary content | Actions |
|---|---|---|---|
| Catalog list | Books | Filters, counts, pagination | Search, filter, open |
| Detail (public) | Book | Owner trust, availability, similar | Request/login |
| Workspace list | Requests/Loans/Disputes | Status, deadlines, counterparty | Open, filter |
| Command page | Loan | Timeline, money, codes, actions | State transitions |
| Conversation | Request/loan thread | Counterparty, context | Send/report |
| Admin queue | Object collection | Filters, counts, role banner | Open, filter |
| Admin case | Loan/dispute/user | Evidence, history, decisions | Claim/decide/payout/suspend |
| Legal | Policy | TOC, version/date | Read |

## 7. Cross-Linking Model

- Book detail ↔ owner public profile ↔ owner's active listings.
- Book detail → request → request detail ↔ chat ↔ loan detail.
- Loan detail ↔ payment result, disputes, ratings, counterparty profile.
- Dashboard links to every urgent object; notifications deep-link to the same targets.
- Admin queues link to the same entity detail used by other admin roles; no duplicate
  read-only pages for support vs reviewer.
- Legal/rules pages are linked from footer, auth, book detail fee note, and loan deadlines.

## 8. Search and Filtering

- Global public search is the catalog query (`PUB-02`), not a site-wide search.
- Admin search is scoped per object (users, books, loans) with explicit privileged fields.
- Filters are URL-encoded so links are shareable and back/forward works.
- No cross-object “global admin search” is specified; do not invent one.
- Reference option lists are currently missing (G-01); the IA assumes server-provided
  cities/categories and must not hardcode taxonomy.

## 9. Labels and Taxonomy

- UI labels come from the copy module and Glossary: امانت، درخواست، مشارکت، کد تحویل،
  کد بازگشت، صندوق جبران خسارت.
- “Delivery” is not used; the event is «تحویل» mapped to handover.
- Loan statuses have one Persian label each; `overdue` is a derived badge on `active`, not
  a status value. Dispute `closed` is labeled «بستهشده».
- Numeric policy values (fee, split, cap) are displayed from settings/defaults, never
  duplicated as copy constants.

## 10. Ownership of Content

| Content | Owner doc |
|---|---|
| Page existence/routes | This IA + `PAGE_INVENTORY` |
| Behavior/rules | PRD/FEATURES/SRS |
| Access | AUTHORIZATION + `ROLE_PAGE_ACCESS_MATRIX` |
| Visual/interaction | `07-design/PAGES.md`, `COMPONENTS.md`, `UI_GUIDELINES.md` |
| Contracts | `API_SPECIFICATION` |
| Data | `DATABASE_SCHEMA` |
| Tasks | `09-development/TASKS.md` |

If content conflicts, product docs win; the conflict is recorded in `PAGE_INVENTORY` §7.

## 11. Evolution

- FAQ/About/Contact may be added under the public zone only after product/ops decisions
  (OQ-17) and content ownership.
- A moderation console (ADM-P01) fits inside `/admin` next to disputes once its API exists.
- Reports/analytics would extend ADM-02, not create a parallel dashboard.
- New routes require: page ID, spec, API contract, role matrix update, and TASKS entry.
