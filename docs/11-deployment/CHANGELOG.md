# Changelog

User-visible changes at release granularity. Internal-only changes live in git history and
`PROGRESS.md`.

Format: Keep a Changelog; versioning: 0.x during pilots.

## [Unreleased]

## [0.2.0] — 2026-12-08

First runnable frontend. Sandbox-only: all server behavior is an in-memory mock; there is
no Rust API, database, real payment, or real SMS yet.

### Added

- All 44 documented pages: public (landing, catalog, book detail, how-it-works, four legal
  pages, public profile), auth (login, onboarding), app (dashboard, profile, notifications,
  my books, new/edit/owner detail, requests, loans, chats, disputes, payment result), all
  14 admin pages, and 403/404/suspended states.
- Persian RTL UI on the «کتابخانهٔ آرام» design system: Vazirmatn, Jalali dates, Persian
  digits, semantic tokens, accessible primitives.
- Phone OTP login with HttpOnly cookie sessions, refresh, suspended-account handling.
- Loan journey UI: request → accept → mock payment → handover/return codes →
  renewal, phone share, ratings, disputes, cancellation with refund status.
- Admin operations: users, books, loans, disputes, settings, fund/platform ledgers with
  CSV, audit log, SMS logs, capability-based access.
- Mock payment gateway page (`/payment/mock`), polling chat fallback with WS-ready
  transport, deterministic seed data (OTP/codes `123456`).
- 42 automated tests (domain rules, auth, admin capabilities, formatting, auth form).

### Known limitations

- Backend, Zibal, Melipayamak, WebSocket server, uploads storage, and deployments are not
  implemented; integrations are adapter-ready only.
- Account deactivation/sessions and moderation console remain unavailable (G-02, G-03).

## [0.1.0] — 2026-12-07

Documentation baseline. No runnable application yet.

### Added

- Full specification set: product overview, business requirements, PRD, features, SRS, user
  flows, use cases.
- Architecture: system design, tech stack, authentication, authorization, integrations,
  error handling.
- Database schema with DDL, constraints, partial unique indexes, seeds, invariants.
- REST API specification with request/response examples and admin endpoints.
- Design system, UI guidelines, page inventory, component inventory.
- Security specification with threat model and pre-launch checklist.
- Development standards, implementation plan (4 weeks), task backlog (T-001…T-057).
- Testing strategy, acceptance criteria (AC-01…AC-32), test cases (TC-01…TC-60), QA
  checklist.
- Deployment and environment documentation.
- `AGENTS.md` operating guide, README, ADRs (ADR-001…ADR-030), open questions
  (OQ-01…OQ-20).
