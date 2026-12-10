# Decisions (ADR Log)

Append-only. Every behavior-changing decision requires an ADR. Status values:
`Accepted` (binding), `Proposed` (needs confirmation), `Superseded` (replaced by a later ADR).

---

## ADR-001 — Product type and market
**Status:** Accepted (2026-12-07)
**Context:** Books sit unused; readers lack access; no organized matching channel.
**Decision:** Build a two-sided, local marketplace for lending physical books. No selling,
no inventory ownership, no logistics.
**Alternatives:** Bookstore; public-library partnership; shipping-based marketplace.
**Consequences:** Success depends on local density and trust, not logistics. Pilot in one
city; city filter is a first-class feature.

## ADR-002 — MVP is free-lending only
**Status:** Accepted
**Context:** Paid lending adds escrow, payouts, taxation and pricing complexity.
**Decision:** No rental fees, no owner payouts, no withdrawals in MVP.
**Alternatives:** Free + paid lending via escrow.
**Consequences:** Simpler finances and legal surface; "free" means no rent, not no cost.

## ADR-003 — Mandatory 20,000 T participation per loan
**Status:** Accepted
**Context:** Platform must fund itself and a compensation fund from day one.
**Decision:** Every accepted loan requires a non-refundable 20,000 T (200,000 IRR) payment
from the borrower, after owner acceptance and before handover.
**Alternatives:** Optional donation; value-based tiers; waiver for trusted users.
**Consequences:** Positions the fee as a symbolic participation, not rent. Messaging must be
explicit that lending itself is free. Benefit/waiver schemes are post-MVP.

## ADR-004 — Fee split configurable, default 75/25
**Status:** Accepted
**Context:** Fund needs reserves; platform needs operating revenue; ratio may need tuning.
**Decision:** Percentage split stored in settings, editable by admin, default 75% fund /
25% platform. Split snapshot is written to each payment at success.
**Alternatives:** Fixed 15/5 T; 50/50; all to fund.
**Consequences:** Ratio changes never retroactively affect past payments. Both ledgers stay
separate.

## ADR-005 — Payment before handover, 24h deadline
**Status:** Accepted (supersedes earlier "at handover" note)
**Context:** Fees collected at handover invite no-shows after acceptance; fees at request
time cause heavy refunds.
**Decision:** Payment window opens on acceptance, closes 24h later. No payment → loan
expires, book is released.
**Alternatives:** Pay at request; pay at handover confirmation.
**Consequences:** Requires auto-refund path (ADR-006). Payment success unlocks handover code.

## ADR-006 — Refund only before handover confirmation
**Status:** Accepted
**Context:** Taking money before delivery without a refund path is unfair and legally risky.
**Decision:** If a paid loan is cancelled/expired before the handover code is confirmed,
the full 20,000 T is refunded automatically and both ledger entries are reversed. After
handover confirmation the fee is non-refundable.
**Alternatives:** No refunds; admin-only manual refunds; partial refunds.
**Consequences:** Refund adapter must be idempotent; provider refund failures enter a retry
queue and, if still failing, `manual_required` state visible to admin.

## ADR-007 — Handover code direction
**Status:** Accepted
**Context:** Delivery must be provable and not self-confirmable by the receiving side.
**Decision:** 6-digit handover code is sent by SMS to the **borrower**; the **owner** opens
the "confirm handover" screen to request/refresh the code and enters it. Only the owner can
confirm delivery.
**Alternatives:** Code to owner, entered by borrower; two-sided double confirmation.
**Consequences:** Borrower must have the phone at the meeting. Owner cannot confirm without
the borrower's code, proving physical contact.

## ADR-008 — Return code direction
**Status:** Accepted
**Decision:** 6-digit return code is sent by SMS to the **owner**; the **borrower** initiates
return and enters the code obtained from the owner. Only the borrower can confirm return.
**Consequences:** Symmetric to handover; both events require the counterparty's device.

## ADR-009 — Code and OTP technical profile
**Status:** Accepted
**Decision:** 6 numeric digits. Handover/return codes: TTL 10 min, 5 attempts, resend
cooldown 120 s, max 3/hour, HMAC-SHA256(pepper) at rest. Login OTP: TTL 2 min, 5 attempts,
resend cooldown 60 s, max 5/hour.
**Alternatives:** 4 digits; 24h validity; TOTP.
**Consequences:** Short TTL requires on-site connectivity; resend is the recovery path.
Plaintext codes are never logged; SMS provider receives the only plaintext copy.

## ADR-010 — Authentication: phone OTP
**Status:** Accepted
**Context:** Phone is the trust anchor and coordination channel in Iran.
**Decision:** Registration and login are the same flow: request OTP → verify → session.
Profile completion (display name) is required before any lending action.
**Alternatives:** Email/password; Google OAuth.
**Consequences:** SMS cost per login; phone uniqueness = one account per number.

## ADR-011 — Sessions: JWT in HttpOnly cookies
**Status:** Accepted
**Decision:** Access JWT 15 min + refresh JWT 14 days, both HttpOnly, Secure (prod),
SameSite=Lax. Refresh rotation with reuse detection; `user_sessions` rows allow revocation.
Mutations require `X-Requested-With: XMLHttpRequest` and same-origin check (CSRF defense).
**Alternatives:** Server sessions in Redis; tokens in localStorage.
**Consequences:** No Redis needed for sessions; logout/revocation via sessions table.

## ADR-012 — Stack: Rust/Axum + Next.js/TypeScript
**Status:** Accepted
**Context:** User requires Rust backend and Next.js/TS frontend.
**Decision:** Axum (chosen over Actix Web for ecosystem fit and simplicity) + SeaORM.
REST `/api/v1` + WebSocket. Next.js App Router with SSR for public pages.
**Alternatives:** Actix Web; Django; Laravel.
**Consequences:** One frontend language; Rust services own all business rules.

## ADR-013 — PostgreSQL + SeaORM
**Status:** Accepted
**Decision:** PostgreSQL 16 with SeaORM entities and migrations; `pg_trgm` + normalized
`ILIKE` for Persian search in MVP.
**Alternatives:** SQLx; Diesel; MySQL.
**Consequences:** DB-level constraints (partial unique indexes) enforce invariants; no
float columns for money.

## ADR-014 — Money stored as integer IRR
**Status:** Accepted
**Decision:** All amounts are `BIGINT` IRR. Toman formatting is display-only (`/10`).
Settings example: participation 200,000 IRR = 20,000 T.
**Alternatives:** Toman integers; decimals.
**Consequences:** Eliminates rounding ambiguity; UI formatters centralized.

## ADR-015 — Geography: city only, Tehran pilot
**Status:** Accepted
**Decision:** City is a seeded reference table; MVP activates Tehran. No neighborhood,
map, coordinates or radius.
**Alternatives:** Neighborhood list; map + radius.
**Consequences:** Privacy-preserving and simple; matching quality depends on city density.
Neighborhood/map search is a post-MVP ADR.

## ADR-016 — Chat over WebSocket
**Status:** Accepted
**Decision:** One conversation per loan request, opened at request creation, participants
only. Real-time delivery via Axum WebSocket + in-process broadcast; REST endpoints for
history and fallback polling; text only (≤2000 chars), no attachments in MVP.
**Alternatives:** Polling; SSE.
**Consequences:** Single API instance in MVP; multi-instance requires a broker (post-MVP).

## ADR-017 — Ratings: stars + text
**Status:** Accepted
**Decision:** After completion, each participant may rate 1–5 + comment ≤500 chars once,
within 30 days. Public display: average, count, comments. Admin may hide content.
**Alternatives:** Stars only; automatic stats only.
**Consequences:** Requires moderation tooling; ratings do not auto-suspend accounts.

## ADR-018 — Disputes: manual decision, manual payout, fixed cap
**Status:** Accepted
**Decision:** Either party can open a case on an active/overdue loan or within 7 days of
completion, with up to 5 evidence images. Dispute reviewer/admin decides; compensation is
capped at 1,000,000 T per incident (setting), paid manually outside the system and recorded
as a fund payout entry.
**Alternatives:** Automated payouts; no compensation.
**Consequences:** Admin workload; no automated money movement from the fund in MVP.

## ADR-019 — Admin roles: admin, support, dispute reviewer
**Status:** Accepted
**Decision:** `admin` (full, incl. settings/ledgers), `support` (read-only ops; no finance),
`dispute_reviewer` (dispute queue/decisions; no settings/ledgers). All admin mutations are
audited. Admins authenticate via phone OTP and must pre-exist in `admin_users`.
**Alternatives:** Single admin; fine-grained permissions.
**Consequences:** Role matrix must be enforced in middleware and tested.

## ADR-020 — Notifications: OTP + due reminders via SMS; rest in-app
**Status:** Accepted
**Decision:** SMS: login OTP, handover code, return code, due reminder (D-2), due today,
overdue (+3/+7 days). Everything else is in-app notifications.
**Alternatives:** SMS for all events.
**Consequences:** SMS cost bounded; critical custody events always reach the phone.

## ADR-021 — Deployment: Iranian VPS + Docker Compose
**Status:** Accepted
**Decision:** Single VPS (e.g., Arvan/ParsPack) running Nginx, Next.js, Axum, PostgreSQL,
MinIO via Docker Compose, TLS via Certbot. Daily `pg_dump` backups to private S3 storage,
14-day retention.
**Alternatives:** Managed cloud; foreign VPS.
**Consequences:** Simple, low cost, domestic access; single point of failure acceptable
for pilot; monitoring via `/healthz` + structured logs.

## ADR-022 — Brand, language, design
**Status:** Accepted
**Decision:** Brand "BSS", domain TBD. Persian-only UI, RTL, Jalali dates, Persian digits.
Minimal "library" visual language: paper/cream surfaces, olive primary, amber accent.
**Alternatives:** Bilingual; corporate blue.
**Consequences:** All copy and formatting are centralized for future i18n.

## ADR-023 — Book value optional, compensation cap global
**Status:** Accepted
**Decision:** Owners may optionally enter an estimated value (free text amount, informational
only). Compensation is capped by the global setting, not by the declared value.
**Alternatives:** Required exact value; value ranges with per-range caps.
**Consequences:** Less friction at listing; fund exposure is uniform and bounded.

## ADR-024 — Lending limits and renewal
**Status:** Accepted
**Decision:** Max 2 concurrent non-terminal loans per borrower. Pending requests expire in
48h. One renewal of 15 days, owner-approved, only while active and before due date.
**Alternatives:** 1 loan; no limit; multi-renewal.
**Consequences:** Prevents hoarding; renewal is a simple due-date shift.

## ADR-025 — Phone sharing optional after acceptance
**Status:** Accepted
**Decision:** Chat is always available. After acceptance, either participant may explicitly
share their phone with the counterparty for that loan only; default is not shared.
**Alternatives:** Always hide; show after acceptance automatically.
**Consequences:** Consent-based; sharing is logged per loan.

## ADR-026 — Single-instance realtime
**Status:** Accepted
**Decision:** One API process serves WebSocket; no Redis/broker in MVP.
**Consequences:** Horizontal scaling needs an ADR + broker; document this limit in ops docs.

## ADR-027 — Storage: S3-compatible MinIO, two buckets
**Status:** Accepted
**Decision:** `public` bucket (book images, avatars; unguessable UUID paths) and `private`
bucket (dispute evidence; 10-min signed URLs). Images ≤5 MB, JPEG/PNG/WebP, magic-byte
validation.
**Consequences:** No filesystem uploads; all access through API or signed URLs.

## ADR-028 — Timeline: 4-week MVP
**Status:** Accepted
**Decision:** Target 4 weeks of AI-assisted implementation with one developer; scope fixed
by `IMPLEMENTATION_PLAN.md`. Any new feature requires removing something else or an ADR
that documents the schedule risk.
**Consequences:** Polish and non-critical features wait for v1.1.

## ADR-029 — Legal review of the fund before public launch
**Status:** Accepted (condition)
**Decision:** The participation/fund model must be reviewed by a lawyer before going
beyond pilot; the product labels it "compensation fund", never "insurance".
**Consequences:** Public launch is gated on legal sign-off; sandbox pilot can proceed.

## ADR-030 — Public SEO surface
**Status:** Accepted
**Decision:** Public pages: landing, browse/search, book detail, how-it-works, terms,
privacy, lending rules, fund rules. Book detail pages are server-rendered and indexable;
no phone numbers, no exact location.
**Consequences:** SSR required for catalog; sitemap for active listings.

## ADR-031 — Frontend design system implementation
**Status:** Accepted
**Date:** 2026-12-08
**Context:** The product docs defined a design direction (ADR-022: paper/olive/amber,
Vazirmatn, RTL, light-only) but no code. A frozen, tokenized foundation is needed before
any screen is built so AI agents and humans cannot drift on color, type, or spacing.
**Decision:**
- Implement the design system in the existing stack (ADR-012): Next.js App Router +
  TypeScript + Tailwind CSS v4 (CSS-first `@theme inline`), Radix primitives for
  interactive behavior, `cva` + `tailwind-merge` for variants, `lucide-react` for icons.
  No additional styling or component framework is introduced.
- Tokens are two-layer: primitive CSS variables on `:root`, semantic variables mapped to
  Tailwind utilities via `@theme`. Feature code uses semantic utilities and `.type-*`
  classes only; no hardcoded hex/px.
- Persian numbers and Jalali dates are formatted with the built-in `Intl` API
  (`fa-IR`, `persian` calendar, `Asia/Tehran`), not `date-fns-jalali` or similar, to
  avoid an extra dependency and keep timezone/calendar behavior consistent.
- Vazirmatn is self-hosted as a variable WOFF2 (OFL) from the official npm package;
  no external font CDN (unreliable in Iran).
- Light theme only for MVP (upheld from ADR-022); the semantic layer is structured so a
  dark theme is a variable remap later, requiring a new ADR.
- Accessibility-driven color updates to the ADR-022 draft: success `#2F7D4F` → `#2C7549`
  (paper contrast 4.48 → 4.98) and warning text `#8A5A12` (3.23 → 5.25); amber stays for
  surfaces/icons only. All pairs measured and recorded in `docs/07-design/COLOR_PALETTE.md`.
- A noindex `/design` route renders tokens and primitives as a living reference; it is
  internal, not linked from product navigation.
- AGENTS.md gains §2.B "Design System First Rule": design docs are read before UI work,
  tokens/patterns are mandatory, and missing patterns update docs + tokens before code.
**Alternatives:** plain CSS modules; shadcn/ui copy-in components; MUI/Chakra; a Figma-first
handoff. Rejected: extra dependency weight, RTL gaps, or no code-level enforcement.
**Consequences:** Every screen starts from the same primitives; review can reject
hardcoded values. Frontend work must keep `/design` and the docs in sync. Design tokens
are the contract; changing them is a documented change, not a per-screen tweak.

## ADR-032 — Bibliography fields on books (translator, publisher)
**Status:** Accepted
**Date:** 2026-12-08
**Context:** Books in a Persian lending marketplace are frequently translations; owners
want to record مترجم (translator) and ناشر (publisher) so listings are identifiable and
searchable. This changes the schema and the API contract, so it needs an ADR.
**Decision:**
- `books` gains two optional display columns `translator VARCHAR(120)` and
  `publisher VARCHAR(120)` plus normalized search columns `translator_norm` /
  `publisher_norm TEXT NOT NULL DEFAULT ''` with `gin_trgm_ops` indexes, matching the
  existing title/author normalize-on-write pattern (migration 000009, forward-only).
- Both fields are optional on create and PATCH. On PATCH the double-Option convention
  distinguishes missing (keep) from `null` (clear); implemented via a small
  `double_option` serde deserializer because plain serde collapses JSON `null` to
  `None`. The same fix applies to the existing `description` and
  `estimated_value_irr` clear-on-null behavior, which previously did not work.
- Detail responses include both fields; book cards do not. Free-text search `q` now
  matches normalized translator/publisher as well.
- Validation: trimmed length ≤ 120 characters, otherwise BOOK_001/VALIDATION_001.
**Alternatives:** separate `book_editions` table (rejected: over-modeled for MVP);
free-form text in description only (rejected: not searchable or structured).
**Consequences:** Card payloads stay small; search covers four text fields; PATCH
semantics for clearable optional fields are now explicit and tested.

## ADR-033 — In-system book catalog with optional ISBN
**Status:** Accepted
**Date:** 2026-12-09
**Context:** Members can list any book title, but the product wants selectable
نویسنده/مترجم/ناشر and an optional book-title list so listings stay identifiable —
without blocking books that exist nowhere. A global book code (ISBN) was requested.
**Decision:**
- Organic in-system catalog: new tables `authors`, `translators`, `publishers`
  (`name` + unique `name_norm` + `created_by`) and `works` (`title`/`title_norm`,
  FKs to the three reference tables, optional unique `isbn VARCHAR(13)`, unique
  `(title_norm, author_id)`), migration 000010, forward-only.
- `books` gains `author_id NOT NULL`, `translator_id`, `publisher_id`, and
  `isbn VARCHAR(13)` alongside the existing denormalized display/search columns,
  which remain the snapshot of what the owner typed. Reference rows are upserted
  (`ON CONFLICT (name_norm)`) and the `works` row inserted/refreshed in the same
  transaction as the book write; concurrent first mentions are safe.
- API stays string-based. New authenticated suggestion endpoints
  `GET /references/authors|translators|publishers|works?q=` (max 8, q ≤ 100).
  `POST/PATCH /books` accept optional `isbn`; Persian/Arabic digits are normalized,
  hyphens stripped, ISBN-10 converted to ISBN-13, checksum verified (else
  VALIDATION_001, `details.field="isbn"`); PATCH clear-on-null per ADR-032
  semantics. `q` search now also matches ISBN.
- Selection in the UI is always optional; free text is accepted so unknown books
  can still be listed (SuggestInput pattern documented in COMPONENTS.md §3).
**Alternatives:** closed seeded catalog (rejected: blocks unknown books); external
ISBN database integration (rejected: MVP scope, offline sandbox); free text only
(rejected: no dedupe or structured suggestions).
**Consequences:** Catalog quality grows with usage; duplicate author spellings still
possible via different `name_norm` (acceptable for MVP); `works` rows are best-effort
metadata, never a lending invariant; books.isbn unique-ness is not enforced across
copies (multiple owners may list the same edition).

## ADR-034 — Brand palette v2: emerald on neutral, dark tokens documented
**Status:** Accepted
**Date:** 2026-12-09
**Context:** The approved brand palette changed from the v1 warm system (paper
`#F6F1E7`, olive `#4F6146`, amber accent `#C98A2E`, ink `#23211C`) to an emerald-on-
neutral system: Light (background `#F7F8F7`, surface `#FFFFFF`, surface-raised
`#ECEFEC`, text `#171C19`/`#343D37`, accent `#176B55`, border `#DDE3DE`) and a
matching Dark set (background `#101512`, surface `#19221D`, raised `#26332B`, text
`#F5F7F5`/`#B8C2BB`, accent `#28634F`, border `#354239`). Rules: no mint `#58C5A0`,
no yellow/gold/orange/copper/blue/cyan brand accents; emerald is selective (~10%,
60-30-10). This supersedes only the color **values** of ADR-022's design system —
its light-only-MVP and token-architecture decisions stand.
**Decision:**
- Semantic-token architecture unchanged; only primitive values change in
  `web/app/globals.css`. Primitives `--amber*` are removed; `--olive*` renamed to
  `--emerald*`; the semantic `accent` family now maps to the emerald family (single
  brand hue). Semantic status colors (success/warning/danger/info/focus) keep their
  hues and are explicitly not brand accents.
- Chosen support values (documented in COLOR_PALETTE.md §4 deviation log, contrast-
  verified): `--ink-subtle #616E65` (≥4.5:1 on all surfaces), `--border-strong
  #829287` (≥3:1 non-text), `--emerald-hover #12563F` (white text 8.65:1),
  `--disabled-text #8A968D` (exempt).
- Dark theme stays unimplemented (ADR-022). The approved dark values are documented
  in COLOR_PALETTE.md §7 as the target for a future `[data-theme="dark"]` remap;
  activating them requires a new ADR. Known caveat: dark-accent `#28634F` on dark
  background is 2.63:1, below the 3:1 non-text minimum — dark green UI must pair
  with white text or a border.
- Mock-only placeholder book-cover SVGs keep their mixed illustration colors
  (including an amber band); they are demo content, not UI tokens.
**Alternatives:** implementing dark mode now (rejected: scope change, ADR-022
governs); keeping amber as a rating-star color (rejected: violates the no-gold
brand rule); re-deriving semantic colors from emerald (rejected: semantic and brand
colors must stay separate).
**Consequences:** Single-hue, calm, premium identity; all AA text pairs verified
(table in COLOR_PALETTE.md §4); `/design` showcase and all screens pick up the new
values automatically via tokens; a future dark theme is a pure semantic remap.

## ADR-035 — Editorial interface layer on the emerald system
**Status:** Accepted
**Date:** 2026-12-09
**Context:** The M1–M3 frontend followed the token system but still read as a generic
card grid: every section was a rounded bordered box, headings competed with actions, and
public/auth/admin surfaces shared one white-on-paper treatment. The product needs to
feel like a specific, editorial lending library — trustworthy for strangers exchanging
personal property — without adding a UI library, a second font, or unverified colors.
**Decision:**
- **Forest surface family.** Add a deep ink-green neutral surface, separate from the
  emerald brand hue: primitives `--forest #10241D`, `--forest-raised #17332A`,
  `--on-forest #F3F6F1`, `--on-forest-muted rgb(243 246 241 / 0.68)`,
  `--forest-border rgb(243 246 241 / 0.16)`; semantic `surface-ink`,
  `surface-ink-raised`, `on-ink`, `on-ink-muted`, `on-ink-border`. It is a neutral
  ground for full-bleed bands (footer, landing trust band), the auth aside, and the
  admin rail — not a second brand accent. Emerald text is **not** used on forest
  (`#176B55` on `#10241D` = 2.53:1); on-forest text is `on-ink` (14.9:1) or
  `on-ink-muted` (7.55:1).
- **Type scale.** Add `.type-display` (2.5 rem → 3.5 at `md` → 4 at `lg`, weight 800)
  for landing/auth hero statements, `.type-kicker` and `.type-quote` for editorial
  sections; raise `.type-h1` to 2.125→2.75 rem and `.type-h2` to 1.75→2.125 rem with
  1.35 line height. Add `.eyebrow` (muted kicker with a leading hairline rule) and
  `.eyebrow-on-ink`. Body sizes are unchanged.
- **Layout language.** Section headings sit above hairline rules (`border-b`) instead
  of inside cards; cards drop the default shadow (hairline border remains) and gain
  20/24 px padding; list shortcuts and meta rows use dividers, not tiles. The app shell
  widens to 1200 px. Public legal/how-it-works pages get a sticky in-page contents rail
  at `lg`. Book cards lift only on hover (`shadow-lift`).
- **Distinct surfaces per context.** Auth is a split screen: forest aside ≥`lg`,
  single-column form below. Admin is a forest 264 px rail at `md`+ with a sticky
  workspace header; admin nav wraps on small screens instead of horizontal scrolling.
  Status/error pages share `StatePage` with a giant ghost status code and a branded
  header.
- **Components.** Button gains `inverse` (light fill on forest) and `onDark` (outline
  on forest) variants, primary gains `shadow-card`, secondary uses the strong border,
  and ghost text starts at `ink-muted`; controls are 48 px tall (inputs) / 36–48 px
  (buttons). `FeeNotice` becomes a receipt-style two-row panel. All values remain
  tokens/utilities in `globals.css`.
- **Behavior/UX corrections shipped with the layer.** OTP verification submits the
  completed six digits (no stale state); onboarding seeds a valid `city_id`; closed
  chats render no composer; `/how-it-works` CTA reflects the session; destructive loan
  actions are quiet buttons with danger text in the confirm dialog; financial copy
  and dev-SMS instructions are accurate.
**Alternatives:** keeping the uniform card grid and only polishing spacing (rejected:
does not fix hierarchy or distinctiveness); a dark editorial theme for all public
surfaces (rejected: fails mobile outdoor legibility and the light-only MVP, ADR-022);
introducing a display typeface or gradient/graphic identity (rejected: no second
font/UI library; single-hue calm identity).
**Consequences:** Screens read as one editorial system with clear primary actions and
context-specific surfaces; the forest family adds exactly one neutral surface, not a
brand hue. `/design` is the living reference. This ADR changes presentation and the
listed UX corrections only — routes, API contracts, money/loan rules, and
authorization are untouched.

## ADR-036 — Catalog review queue and duplicate-entity merging
**Status:** Proposed
**Date:** 2026-12-10
**Context:** The organic catalog (ADR-033) accumulates duplicate identities
(`authors`/`translators`/`publishers`/`works`) from spelling variants, splitting
suggestions and author pages. There is no cleanup path today. Design:
`docs/04-architecture/CATALOG_REVIEW.md`.
**Decision:**
- Mergeable entities are the catalog reference rows only. Books are physical copies
  owned by members and are never merged; only their `*_id` FKs are re-pointed.
- Merge is a soft merge with one-hop redirect: `merged_into_id`/`merged_at` on
  `authors`, `translators`, `publishers`, `works`. Only live rows can be survivors, a
  merged row can never be a survivor, so redirect chains/cycles cannot form. Merged
  rows keep their unique `name_norm`/`title_norm` slot so a re-typed old spelling
  resolves to the survivor on write (`find_or_create_named` returns
  `COALESCE(merged_into_id, id)`); all suggestions filter merged rows out.
- Duplicates are surfaced through `catalog_duplicate_candidates` (pending/merged/
  dismissed, one pending row per pair via a partial unique index), filled by a periodic
  trigram-similarity job (`pg_trgm`, default threshold 0.55) and by member reports
  (rate limited). `admin` and `support` review via a new `ManageCatalog` capability;
  every merge/dismiss/run is audited in `admin_audit_log`.
- Merge cascades run in one transaction with `FOR UPDATE` locks in id order and handle
  `works_title_author_unique` collisions coalescing metadata into the survivor work;
  `works.isbn` moves to the survivor only when the survivor has none. Physical book
  display strings (owner-typed snapshot per ADR-033) are not rewritten.
- Migration 000011 (forward-only) adds the redirect columns, trgm/GIN and FK indexes,
  and the candidates table.
**Alternatives:** editing rows in place with no redirect (rejected: old spellings would
resurrect duplicates and history is lost); hard-deleting losers (rejected: breaks the
unique-slot trick and audits); automatic merging without human review (rejected:
similarity is advisory, identity is a judgement); merging book listings (rejected:
each is a distinct physical copy); two-step four-eyes approval (deferred — support is
allowed with audit; revisit if misuse appears).
**Consequences:** Catalog identity converges over time without blocking unknown books;
dedupe never touches money, loans or custody invariants. Cost: one new admin surface,
a daily job, and a redirect hop in reference upserts.
