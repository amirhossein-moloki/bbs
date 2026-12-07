# Tests

Top-level home for cross-stack tests (primarily E2E and shared fixtures). Unit and
integration tests live beside the code they test.

## Layout (planned)

```
tests/
├── e2e/                 # Playwright end-to-end (web + api)
│   ├── fixtures/        # users, books, seeded state
│   ├── auth.spec.ts
│   ├── loan-happy-path.spec.ts
│   ├── payment-failure.spec.ts
│   ├── code-expiry.spec.ts
│   ├── refund-before-handover.spec.ts
│   └── admin.spec.ts
├── api/                 # cross-module integration (Rust, invoked from api crate)
└── fixtures/            # sql seeds, sample images
```

## Where things run

| Layer | Location | Tool |
|---|---|---|
| Rust unit | `api/src/**` `#[cfg(test)]` | cargo test |
| API integration | `api/tests/` | cargo test (real Postgres) |
| Frontend unit | `web/**/*.test.tsx` | Vitest |
| E2E | `tests/e2e` | Playwright |

## Rules

- E2E runs against a real stack with mock providers (`APP_ENV=test`).
- Never hit real Zibal/Melipayamak in tests.
- Each E2E spec creates its own data via API, never relies on order.
- Critical-path E2E: happy path, payment failure, code expiry, refund, admin actions.
- See `docs/10-testing/` for strategy, acceptance criteria, test cases, and QA checklist.
