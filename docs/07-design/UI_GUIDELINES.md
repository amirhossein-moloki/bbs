# UI Guidelines

## 1. Voice and Copy

- Persian, informal-but-polite (“شما”), short sentences.
- Explain consequences at the moment of action, not in help pages only:
  - Before payment: “۲۰٬۰۰۰ تومان مشارکت؛ تا قبل از ثبت تحویل قابل استرداد است.”
  - Before code entry: “کد ۶ رقمی به [طرف مقابل] پیامک شده است.”
- Never say “insurance”; say “صندوق جبران خسارت”.
- Never say “خرید/فروش”; say “امانت”.
- Avoid all-caps Latin; no exclamation marks in errors.

## 2. Form Patterns

- Labels above fields; required marked with “*” and explained once.
- Inline validation on blur; summary errors on submit; preserve values.
- Numeric inputs: `inputMode="numeric"`, accept Persian digits, normalize server-side.
- Phone input: prefix “۰۹”, 11 digits, clear error.
- OTP/code inputs: 6 boxes, auto-advance, paste fills all, submit on complete, countdown
  and “ارسال مجدد” enabled per cooldown.
- Image upload: 1–3 slots, preview thumbnails, remove button, camera capture on mobile,
  progress bar, 5 MB limit message.
- Long forms split into sections, not wizard steps unless necessary (book form is one page).

## 3. Money and Dates

- Always show Toman with `تومان` label; never raw IRR.
- Show fee breakdown for payment: مبلغ کل، سهم صندوق، سهم پلتفرم.
- Dates as Jalali; due dates include weekday (“دوشنبه ۲۴ آذر”).
- Countdowns for payment deadline and code validity.
- Overdue: “۲ روز تأخیر” badge in danger color + icon.

## 4. Lists and Empty States

| Screen | Empty state copy | CTA |
|---|---|---|
| Search | «کتابی با این مشخصات پیدا نشد» + reset filters | پاک‌کردن فیلترها |
| My books | «هنوز کتابی ثبت نکرده‌اید» | ثبت کتاب |
| My requests | «درخواستی ندارید» | جست‌وجوی کتاب |
| Incoming requests | «درخواستی برای کتاب‌های شما نیست» | مدیریت کتاب‌ها |
| My loans | «امانتی ندارید» | جست‌وجوی کتاب |
| Notifications | «اعلانی ندارید» | — |
| Chats | «گفتگویی ندارید» | — |
| Disputes | «پرونده‌ای ندارید» | — |

Use skeletons for loading; never blank screens. Pagination via “بیشتر” button on mobile,
numbered pages in admin.

## 5. Critical Action UX

- **Payment:** dedicated page, fee breakdown, refund policy line, one primary CTA.
- **Handover start:** modal explains “کد به امانت‌گیرنده پیامک می‌شود؛ او باید کد را به شما بگوید.”
  Show masked borrower phone.
- **Handover confirm:** 6-box code input, 5-attempt counter, resend countdown.
- **Return:** symmetric copy with roles swapped.
- **Cancel:** modal with reason select and refund consequence spelled out.
- **Suspend (admin):** requires reason; shows effects.
- **Force cancel (admin):** danger styling, reason required, refund outcome preview.

Every destructive action: confirm modal, plain-language consequence, no accidental default
focus on destructive button.

## 6. Status Language

| Status | Label (fa) | Badge |
|---|---|---|
| pending | در انتظار پاسخ صاحب کتاب | neutral |
| awaiting_payment | در انتظار پرداخت (۲۴ ساعت) | warning |
| awaiting_handover | آماده تحویل | olive |
| active | در امانت | success |
| overdue | تأخیر در بازگشت | danger |
| completed | تکمیل‌شده | success (muted) |
| rejected | رد شده | neutral |
| expired | منقضی | neutral |
| cancelled | لغو شده | neutral |
| refunded | بازپرداخت شد | olive-soft |
| open dispute | اختلاف باز | warning |
| resolved_compensated | جبران شد | success |

Always pair color with icon and text.

## 7. Admin UX

- Dense but readable tables; search and filters at top; row click opens detail drawer.
- Masked phone (`0912***4567`) with a reveal action that is audited.
- Role banner in header (“پشتیبان — دسترسی محدود”) to prevent confusion.
- Ledger views show running balance, date range, type filter, export button.
- Decision forms require a note; show cap and current fund balance next to the amount input.

## 8. Error and Recovery

- Map error codes to friendly Persian copy (see ERROR_HANDLING).
- 5xx: “مشکلی پیش آمد؛ دوباره تلاش کنید” + collapsible “کد پیگیری”.
- Network loss on code entry: keep inputs, show retry, do not clear.
- Session expiry mid-flow: preserve form draft in sessionStorage, redirect to login, return.

## 9. Responsive Behavior

- 360px: single column, sticky bottom CTA on detail/payment, bottom nav.
- 768px: two-column book grid; sidebar hidden behind menu.
- 1024px+: fixed sidebar for app, multi-column admin.
- Tables scroll horizontally with sticky first column; never break layout.

## 10. Accessibility Checks per Screen

- One `h1` per page; logical heading order.
- Focus trap in modals; ESC closes; return focus to trigger.
- `aria-current` on nav; `aria-live` for async status (code sent, payment result).
- Alt text for book images = title + condition.
- No auto-playing media.

## 11. Content Pages (Legal)

Terms, privacy, lending rules and fund rules use a shared reading layout: max 720px,
table of contents, “آخرین به‌روزرسانی” Jalali date, print-friendly.
