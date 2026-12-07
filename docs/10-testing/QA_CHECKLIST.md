# QA Checklist

Use before each release. Check items manually unless marked (auto).

## 1. Functional Core

- [ ] OTP signup, resend, lockout, login on a second device, logout, refresh.
- [ ] Profile completion gate blocks lending actions with Persian message.
- [ ] Create book with 1, 2, 3 photos; cover selection; edit; pause; remove.
- [ ] Search by Persian title with Arabic characters; category/city/condition filters.
- [ ] Request from another account; duplicate/own-book/limit errors.
- [ ] Accept one of several requests → others disappear/expire correctly.
- [ ] Pay in sandbox → callback → result page → loan state correct.
- [ ] Handover code: wrong code, resend cooldown, correct code, due date shown.
- [ ] Return code: same checks from the opposite side.
- [ ] Cancel before handover with payment → refund state + reversal visible to admin.
- [ ] Renewal once, owner approval, due date update.
- [ ] Ratings after completion; cannot rate twice; profile shows average.
- [ ] Dispute with 5 images; outsider cannot access; decision + payout record.
- [ ] Phone share/revoke; counterparty sees number, public page does not.
- [ ] Chat realtime, fallback after network drop, read-only after cancel, report.
- [ ] Notifications: unread badge, mark read, deep links, SMS only for allowed events.

## 2. Money and Ledgers

- [ ] Fee shown as 20,000 T with split; refund rule explained before payment.
- [ ] Payment success creates both ledger entries equal to split; sum = amount.
- [ ] Duplicate callback has no effect.
- [ ] Refund reverses both entries exactly once.
- [ ] Admin ledger balance equals SUM; CSV opens correctly in Excel (UTF-8 BOM).
- [ ] Settings change affects only new payments.
- [ ] Compensation payout cannot exceed cap; entry recorded with note.

## 3. Roles and Permissions

- [ ] Support cannot open settings/ledgers (403, no menu).
- [ ] Reviewer can decide disputes but not record payout/settings.
- [ ] Admin can do all; every mutation visible in audit log.
- [ ] Suspended user cannot request/accept/pay; existing chat/loan visible.
- [ ] Outsider receives 404/403 on private resources.

## 4. Security

- [ ] Cookies: HttpOnly, Secure, SameSite=Lax in staging/prod.
- [ ] Mutation without `X-Requested-With` → 403.
- [ ] OTP/code brute force → lockout + 429.
- [ ] Uploads reject >5 MB, .gif, fake extensions.
- [ ] Logs contain no phones, OTPs, codes, tokens (grep sample).
- [ ] Security headers present (CSP, X-Frame-Options, Referrer-Policy, HSTS).
- [ ] Mock providers impossible in production (startup refuses).
- [ ] Admin denied attempts recorded.

## 5. RTL, Persian, Accessibility

- [ ] No layout overflow at 320/360/768/1280.
- [ ] Persian digits and ٬ separators; Jalali dates with weekday on due date.
- [ ] Keyboard navigation through forms, modals, code inputs.
- [ ] Focus visible; ESC closes modals; focus returns to trigger.
- [ ] Screen reader labels on icon buttons, images, code inputs.
- [ ] Contrast AA on badge/status colors; status not color-only.
- [ ] Copy tone consistent; no Latin-only buttons.

## 6. Admin Panel

- [ ] Search user by phone (masked), open profile, suspend with reason.
- [ ] Search loans by status; timeline shows all events.
- [ ] Force-cancel with refund preview; audit row created.
- [ ] Dispute queue filters; claim; decision validation; payout record.
- [ ] Settings ranges enforced; audit shows before/after.
- [ ] Dashboard counters match DB spot-checks.
- [ ] CSV exports download with correct headers.
- [ ] SMS logs show status for OTP/reminders.

## 7. Jobs and Time

- [ ] Request expires at 48h; unpaid loan at 24h.
- [ ] Reminders at D-2, D0, D+3, D+7 exactly once.
- [ ] Overdue badge appears the day after due date (Tehran timezone).
- [ ] Refund retry reaches manual queue after 3 failures.
- [ ] Payment reconciliation resolves stale pending payments.

## 8. Data and Recovery

- [ ] Seed categories/city present; settings values correct.
- [ ] Backup job runs; file exists in private bucket.
- [ ] Restore backup into clean DB; app boots; ledger reconciliation passes.
- [ ] No orphan images after replacing/deleting (spot check).
- [ ] Account deactivation anonymizes profile and blocks login.

## 9. SEO and Public Pages

- [ ] Landing, /books, book detail render server-side with title/description/OG.
- [ ] `sitemap.xml` includes active listings; `robots.txt` blocks app/admin.
- [ ] Book detail canonical URL correct; no phone in HTML source.
- [ ] Legal pages published and linked in footer.
- [ ] 404 page offers search/home.

## 10. Operations

- [ ] `.env` complete; no secrets in repo or image.
- [ ] `docker compose up -d` from clean checkout works.
- [ ] Migrations apply on boot; re-run is safe.
- [ ] `/healthz` and `/readyz` monitored; alert fires when DB stopped (tested).
- [ ] TLS certificate valid; HTTP redirects to HTTPS.
- [ ] Log rotation configured; disk usage stable.
- [ ] Rollback procedure documented and rehearsed (redeploy previous tag).

## 11. Legal / Launch Gate

- [ ] Terms, privacy, lending rules, fund rules published; last-updated date.
- [ ] Fund wording reviewed (no "insurance" claims).
- [ ] 18+ age statement and contact/support channel published.
- [ ] Zibal production merchant verified; callback URL exact.
- [ ] Melipayamak patterns approved and tested with a real number.
