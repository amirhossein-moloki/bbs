# UI Guidelines

Status: Approved · Date: 2026-12-08. Normative for copy and interaction. Visual tokens:
DESIGN_SYSTEM.md; component behavior: COMPONENTS.md.

## 1. Voice and Copy

- Persian, polite and direct (“شما”), short sentences. No exclamation marks anywhere,
  including errors and success messages.
- Explain the consequence at the moment of action:
  - Before payment: «۲۰٬۰۰۰ تومان مشارکت؛ تا پیش از ثبت تحویل قابل استرداد است.»
  - Before code entry: «کد ۶ رقمی به [طرف مقابل] پیامک شده است.»
  - Before accept: «با پذیرش، سایر درخواستهای این کتاب بسته میشوند و پرداخت تا ۲۴ ساعت
    الزامی است.»
- Words we use: امانت، امانتدهنده، امانتگیرنده، صندوق جبران خسارت، مشارکت.
- Words we do not use: خرید/فروش/اجاره، بیمه، جریمه، کاربر (in copy use «شما»/«طرف مقابل»).
- Numbers: Persian digits everywhere; Toman for display; dates Jalali (with weekday where
  timing matters); countdowns in Persian digits.
- Buttons name the outcome, not “تأیید”: «ارسال کد تحویل»، «ثبت تحویل»، «پرداخت ۲۰٬۰۰۰
  تومان»، «لغو امانت».
- Empty states are helpful, never scolding. Errors say what happened and what to do next.

## 2. Form Patterns

- Label above the field; required fields marked and explained once per form. Hints under
  the label or the control, errors replace nothing — hint and error can coexist.
- Validate on blur; re-validate on change after first error; on submit, show a summary
  Alert and focus the first invalid field.
- Preserve user input on every failure, including network errors. Never clear a code input
  on failure — keep digits and show the attempt counter.
- Numeric inputs use `inputMode="numeric"`; accept Persian digits and normalize. Phone:
  prefix 09, 11 digits, single clear error message.
- OTP/code inputs: 6 boxes, auto-advance, paste fills, auto-submit for handover/return;
  resend button disabled with countdown (codes 120 s cooldown, OTP 60 s; 3 resends/hour for
  codes).
- Image upload: 1–3 slots, cover first, preview, remove, camera capture on mobile, 5 MB
  limit per image, jpg/png/webp; errors are specific («حجم تصویر بیش از ۵ مگابایت است»).
- Long forms are sectioned on one page (book form), not wizard-stepped; wizard only for
  onboarding (phone → OTP → profile).
- Autocomplete: `tel` for phone, `one-time-code` for OTP, `name` for display name.

## 3. Money and Dates

- Display Toman with the unit after the number: `۲۰٬۰۰۰ تومان`. Never show raw IRR, never
  show a bare number where money is meant.
- Fee presentation always lists: مبلغ کل، سهم صندوق، سهم پلتفرم، وضعیت بازپرداخت. The
  split shown is the payment's snapshot, not current settings.
- Refund state wording: «قابل استرداد تا پیش از تحویل»، «بازپرداخت در حال انجام»،
  «بازپرداخت شد»، «پس از تحویل، بازپرداخت ممکن نیست».
- Dates: Jalali, with weekday for due dates («دوشنبه ۲۴ آذر»), year shown when not current.
  Times `۱۴:۳۰`. Relative time only as a secondary hint (“۲ ساعت پیش”), with absolute date
  in `title`/sr-only.
- Overdue: «۲ روز تأخیر» with danger badge + icon; never just a red number.
- Deadlines: show countdown, the absolute deadline, and what happens if missed
  («اگر پرداخت انجام نشود، امانت لغو و کتاب آزاد میشود»).

## 4. Lists and Empty States

| Screen | Empty copy | CTA |
|---|---|---|
| Search | «کتابی با این مشخصات پیدا نشد» | پاککردن فیلترها |
| My books | «هنوز کتابی ثبت نکردهاید» | ثبت کتاب |
| My requests | «درخواستی ندارید» | جستوجوی کتاب |
| Incoming | «درخواستی برای کتابهای شما نیست» | مدیریت کتابها |
| Loans | «امانتی ندارید» | جستوجوی کتاب |
| Notifications | «اعلانی ندارید» | — |
| Chats | «گفتگویی ندارید» | — |
| Disputes | «پروندهای ندارید» | — |
| Admin queue | «موردی در انتظار بررسی نیست» | — |

Loading uses skeletons shaped like the final list; never a blank screen or a lone spinner
for lists. Pagination: “بیشتر” on mobile; numbered pages at ≥768; admin uses ranges.

## 5. Critical Action UX

- **Payment.** Dedicated page: fee breakdown, refund policy line, countdown to the 24 h
  deadline, one primary CTA («پرداخت ۲۰٬۰۰۰ تومان»). Gateway handoff shows a pending state;
  the result page never trusts the browser return alone and states “در حال بررسی پرداخت”
  until the server confirms.
- **Accept request.** Confirmation dialog lists the consequences: payment deadline, other
  requests auto-closed, borrower stats link. Primary «پذیرش درخواست».
- **Handover start (owner).** Dialog: «کد ۶ رقمی برای امانتگیرنده پیامک میشود؛ او کد را در
  دیدار به شما میگوید.» Masked borrower phone. Primary «ارسال کد تحویل».
- **Handover confirm (owner).** CodeInput, 5-attempt counter, resend per cooldown, error
  «کد صحیح نیست (۲ تلاش باقی)». Never reveals the code. Success → loan active + due date.
- **Return.** Symmetric, roles swapped: code to owner, entered by borrower.
- **Cancel.** Dialog with reason select (enumerated) + optional note; refund consequence
  spelled out based on payment/handover state; danger only when irreversible.
- **Suspend user (admin).** Reason required; shows effects (blocked actions, loans remain
  visible).
- **Force-cancel (admin).** Danger styling, reason required, refund outcome preview.
- **Dispute decision (reviewer).** Outcome selection, amount (≤ cap) with fund balance
  context, required note; irreversibility warning.

Rules: every destructive action uses ConfirmDialog; the confirm button names the action;
initial focus is on cancel; no destructive default; success and failure both produce a
clear state change (toast + page update). Secondary and destructive triggers are quiet
(`secondary`/`ghost` with danger text) — the danger fill belongs inside the confirmation
dialog, not on the list page. Closed or terminal surfaces remove dead controls entirely
(e.g. a finished chat has no composer) instead of rendering disabled forms.

## 6. Status Language

| Status | Label | Badge tone | Notes |
|---|---|---|---|
| pending | در انتظار پاسخ صاحب کتاب | neutral | request |
| awaiting_payment | در انتظار پرداخت (۲۴ ساعت) | warning | countdown shown |
| awaiting_handover | آماده تحویل | primary | emerald |
| active | در امانت | success | due date shown |
| overdue | تأخیر در بازگشت | danger | days count |
| completed | تکمیلشده | success muted | ratings open |
| rejected | رد شده | neutral | — |
| expired | منقضی | neutral | auto |
| cancelled | لغو شده | neutral | — |
| refund_pending | بازپرداخت در حال انجام | warning | — |
| refunded | بازپرداخت شد | primary soft | — |
| dispute_open | اختلاف باز | warning | link to case |
| under_review | در حال بررسی | info | — |
| resolved_no_action | بدون اقدام | neutral | — |
| resolved_compensated | جبران شد | success | payout recorded |
| closed | بسته‌شده | neutral | final/archived case |

Always pair color with icon and text. Labels live in the copy module and are consumed only
through `StatusBadge`. Admin may see the machine status alongside the Persian label in
tables; end users never do.

## 7. Admin UX

- Dense but readable: 14 px base, 36 px controls, 44 px rows. Forest rail ≥`md` with nav
  by role; a role banner («پشتیبان — دسترسی محدود») is always visible.
- Search and filters at the top of every list; filters persist in the URL.
- Local/test SMS copy must describe the actual mock: the code goes to the mock SMS
  provider and is read from the test tooling; never claim “the code is always 123456” or
  that no SMS is stored. Production copy stays provider-neutral.
- Phone is masked (`۰۹۱۲***۴۵۶۷`) with a reveal action that is audited and requires a
  reason where the capability requires it (admin).
- Ledger views: running balance, Jalali date range, type filter, CSV export. Ledger rows
  are never editable; adjustments are separate entries.
- Decision forms: required note, cap and current fund balance shown adjacent to the amount.
- Denied actions render an inline explanation and produce a 403 with audit; never hide the
  control silently — show it disabled with the reason, or hide per the authorization
  matrix when existence itself is sensitive.

## 8. Error and Recovery

- Map error codes to friendly Persian text (ERROR_HANDLING); never show a raw code alone.
- 5xx: «مشکلی پیش آمد؛ دوباره تلاش کنید» + collapsible «کد پیگیری» (`request_id`).
- Network loss: keep all inputs; show an inline retry; do not navigate away.
- Session expiry mid-flow: preserve a draft (sessionStorage) for forms, redirect to login,
  return to the same route and restore.
- Wrong/expired code: keep entered digits, state attempts remaining, keep resend rules.
- Payment provider failure/cancel: return to loan with countdown and «تلاش دوباره» while
  the deadline allows.
- Never expose: plaintext codes/OTP, full phone to non-participants, internal IDs in error
  copy, stack traces, SQL, or provider payloads.

## 9. Content and SEO Copy

- Page titles: «{book.title} — {author} | BSS» on book pages; «BSS — امانت کتاب در تهران» on
  landing.
- Landing explains: what BSS is, how custody works, the 20,000 T participation and fund
  split, and the primary CTA «ثبت کتاب» + search.
- Legal pages use the reading layout (720 px), “آخرین بهروزرسانی” in Jalali, table of
  contents, print-friendly.
- No superlatives, no urgency dark patterns («فقط امروز!» is prohibited), no fake
  scarcity; deadlines shown are real state, not marketing.

## 10. Accessibility (UI-level)

Per-screen checks are defined in ACCESSIBILITY.md §13; in copy and interaction specifically:
- Every error is announced (`role="alert"`) and referenced by the field.
- Status changes after async actions are announced via toast (`role="status"`) or inline
  live text.
- Codes and countdowns never rely on color; attempt counters are text.
- Buttons keep a full Persian label on mobile; icon-only is reserved for secondary toolbar
  actions with labels.
- Modal titles and close buttons are always present; focus returns to the trigger.

## 11. Responsive (UX-level)

Rules live in RESPONSIVE_DESIGN.md. Interaction implications: primary actions move to a
sticky bottom bar on mobile; filters become a bottom sheet; tables scroll horizontally in
admin; chat composer respects the tab bar and safe area.

## 12. Copy Checklist

- No exclamation marks; no shaming; no untranslated English in UI.
- Toman not IRR; Jalali not Gregorian; Persian digits.
- “امانت”, “مشارکت”, “صندوق جبران خسارت” used correctly.
- Every destructive action names its consequence.
- Every empty state offers a next step.
- No OTP/code/phone leakage in any string, log example, or test fixture copy.
