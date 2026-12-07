---
name: bss-frontend-nextjs
description: Next.js App Router frontend for BSS. Use when building or reviewing web pages, components, data fetching, forms, authentication flows, SEO/SSR public pages, WebSocket chat client, API integration, Persian/RTL display, or frontend tests in the web app.
---

# BSS Frontend (Next.js + TypeScript)

## Purpose
Build the web client with server components for public/SEO pages, client components for
interactive app screens, and a single typed API client that honors BSS auth and error
contracts.

## Activation Conditions
Activate for any change in `web/`: routes, layouts, components, hooks, API client, forms,
styling, SEO metadata, chat UI, or frontend tests.

## Required Inputs
- Page behavior from `docs/07-design/PAGES.md` and `UI_GUIDELINES.md`
- Endpoint contract from `docs/06-api/API_SPECIFICATION.md`
- Error codes and Persian copy rules
- Design tokens from `DESIGN_SYSTEM.md`

## Execution Guidelines
1. Server Components by default for public catalog and SEO; Client Components only for
   interactivity (auth state, forms, chat, modals).
2. No business rules in the frontend; render server decisions and error codes.
3. One API client module: `credentials: 'include'`, `X-Requested-With: XMLHttpRequest`
   on mutations, JSON error parsing, 401 → refresh-once → logout.
4. Use TanStack Query for client-side server state; avoid ad-hoc global stores.
5. Forms via react-hook-form + zod; show field errors in Persian from the copy module.
6. Display money as Toman (`IRR / 10`), dates Jalali, digits Persian; keep Latin digits
   acceptable in inputs and normalize phone numbers.
7. Public pages must never expose phones, exact location, or private fields.
8. Chat: native WebSocket with backoff reconnect and REST catch-up via message ids.
9. Run `npm run lint`, `npm run typecheck`, `npm run test` before finishing.

## Expected Outputs
- App Router pages/layouts matching the PAGES inventory
- Typed client functions mirroring the API spec
- Component tests for critical flows and test IDs per COMPONENTS.md

## Quality Checklist
- [ ] Public pages SSR and indexable; app pages gated by session
- [ ] Every mutation sends CSRF headers and handles error codes
- [ ] No phone/PII leaks in HTML, metadata, or client logs
- [ ] RTL layout, Vazirmatn, Persian digits and Jalali dates
- [ ] Loading/empty/error states implemented
- [ ] lint, typecheck, tests clean

## BSS-Specific Rules
- Auth is cookie-based; never store tokens in localStorage.
- Critical actions (pay, handover, return, cancel) require explicit confirmation UX.
- Optimistic UI is not allowed on money or custody actions.
- Error copy lives in one module; never hardcode scattered Persian strings.

## References
- `docs/07-design/PAGES.md`, `COMPONENTS.md`, `UI_GUIDELINES.md`
- `docs/06-api/API_SPECIFICATION.md`
- `docs/09-development/CODING_STANDARDS.md` (frontend section)
