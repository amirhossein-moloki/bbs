# Integrations

Every integration is defined behind a provider interface with a `mock` implementation
selected by env (`PAYMENT_PROVIDER`, `SMS_PROVIDER`). No unit test calls a real provider.

## 1. Zibal (payments)

### Interface

```rust
trait PaymentProvider {
    async fn request(&self, p: CreatePayment) -> Result<RedirectInfo>; // merchant ref = loan/payment id
    async fn verify(&self, track_id: &str) -> Result<VerifyOutcome>;
    async fn refund(&self, track_id: &str, amount_irr: i64) -> Result<RefundOutcome>;
}
```

`CreatePayment { amount_irr, order_id, callback_url, description, mobile? }`.
Amount converted per Zibal API expectations (IRR; verify at integration time — Zibal
historically uses Rial; confirm before production, OQ-07).

### Flow

1. `POST /loans/:id/payment` → service creates `payments` (pending) → provider request →
   store `track_id`, return `redirect_url` to client.
2. Client redirects to Zibal gateway.
3. Zibal redirects to `ZIBAL_CALLBACK_URL?trackId=...&success=...` (query params **not**
   trusted).
4. API `GET /payments/callback` → provider `verify(trackId)` server-side → apply state:
   - success + amount matches + not already applied → payment `paid`, ledgers, loan state.
   - already paid → return stored success page (idempotent).
   - failure → payment `failed` (retryable until deadline).
5. Client is redirected to a result page (`/payment/result?status=...`).

### Error handling

| Case | Behavior |
|---|---|
| Request timeout / 5xx | Mark attempt failed; return `PAY_003`; user can retry |
| Verify timeout | Keep pending; reconciliation job retries verify ×3 |
| Verify says not paid but callback says success | Trust verify → `failed` |
| Duplicate callbacks | Idempotent by `track_id` unique index |
| Amount mismatch | Log critical, do not mark paid, alert admin |
| Refund unsupported/failed | Retry ×3 → `manual_required`, admin notified |

### Sandbox

`ZIBAL_SANDBOX=true`, `ZIBAL_MERCHANT=zibal`; callback must be reachable (use ngrok or a
staging domain). The `mock` provider simulates success/failure deterministically for tests
(e.g., `provider=pay` query param).

### Security

- Never accept success from the browser.
- Verify amount and order id.
- Store only provider IDs needed for reconciliation; no card data ever touches BSS.

## 2. Melipayamak (SMS)

### Interface

```rust
trait SmsProvider {
    async fn send_pattern(&self, body_id: i64, to: &str, tokens: &[(&str, &str)]) -> Result<SmsReceipt>;
}
```

### Templates (patterns must be created/approved in the Melipayamak panel)

| Key | Purpose | Variables |
|---|---|---|
| OTP | Login code | `code` |
| HANDOVER | Handover code to borrower | `code`, `book_title` |
| RETURN | Return code to owner | `code`, `book_title` |
| DUE | Due reminder (D-2, D0) | `book_title`, `due_date` |
| OVERDUE | Overdue notice | `book_title`, `days_late` |

### Behavior

- All sends written to `sms_logs` (status, provider message id, template, target masked).
- 5xx/timeout: retry once after 5 s, then mark failed; in-app notification remains.
- OTP send failure returns `SMS_001` and the challenge is invalidated (user retries).
- Codes: plaintext exists only in the SMS payload and the user's message; never persisted.

### Rate/cost controls

- OTP: 5/hour/phone.
- Codes: 3/hour/loan-purpose.
- Reminders: once per marker (`loan_events`).

## 3. Object Storage (S3 / MinIO)

| Operation | Detail |
|---|---|
| Upload | Server-side upload; validate magic bytes, size, MIME; key = `{prefix}/{uuid}.{ext}` |
| Public read | Book images/avatars served from `S3_PUBLIC_BASE_URL` via Nginx/MinIO |
| Private read | Dispute evidence via presigned GET, TTL 10 min, issued after authorization check |
| Delete | On image removal/replace and book removal (best-effort; orphan job post-MVP) |
| Buckets | `bss-public`, `bss-private` (created at bootstrap) |

Failure handling: upload errors return `UPLOAD_001` (502) and do not create partial DB rows
(upload first, then attach; or attach then upload with retry — implementer must keep
consistency and document the chosen order in code comments/ADR if changed).

## 4. Persian Text Normalization (internal utility)

Not an external integration, but central to search/identity:
- Convert Arabic ی/ك to Persian, strip diacritics (U+064B–U+065F), normalize ZWNJ handling
  for indexing, trim, collapse whitespace, casefold Latin.
- Used at write (stored `*_norm` columns) and query time.

## 5. Mock Providers (test/offline)

| Provider | Behavior |
|---|---|
| `mock` payment | `PAYMENT_PROVIDER=mock`: request returns internal URL `/mock/pay/:id`; simulate success/failure via endpoint or query; verify returns deterministic result; refund always succeeds unless `simulate=refund_fail` |
| `mock` SMS | Logs to stdout + `sms_logs`; stores last code in a test-only table/endpoint (`/test/last-code`) enabled only in `APP_ENV=test/local` with a secret header |
| `mock` storage | Local directory volume mapped into the container; same URL shape |

Mocks must never be enabled in production (`APP_ENV=production` startup check refuses).

## 6. Future Integrations (not MVP)

- Maps/geocoding for neighborhood/radius search.
- Email notifications.
- Accounting export (CSV is MVP; API later).
- CDN for assets.
- Push notifications (PWA).
