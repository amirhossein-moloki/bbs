# Components

Status: Approved · Date: 2026-12-08. Normative for component behavior. Visual values come
from tokens (COLOR_PALETTE, TYPOGRAPHY, SPACING_AND_LAYOUT); this file defines anatomy,
variants, sizes, states, interaction, and accessibility.

Implementation status:
- ✅ implemented in `web/components/ui/` (or `components/format/`)
- ◐ partially implemented (listed)
- ○ planned — spec here is binding for the task that builds it

## 1. Conventions

- Every component accepts `className`, merged with `cn()` (tailwind-merge). Screens may
  adjust layout, never identity.
- Server Components by default; interactive components start with `"use client"`.
- No data fetching inside components. No authorization decisions inside components.
- All copy from the Persian copy module; no inline strings for reusable components.
- No raw hex, no arbitrary spacing; semantic utilities + `.type-*` only.
- Sizes: `sm` 36 px, `md` 44 px, `lg` 52 px control height. Radius 8 (controls), 12
  (surfaces), pill (badges/avatars).
- States to cover: default, hover, active, focus-visible, disabled, loading (async),
  error/invalid (form controls). Nothing is hover-only.
- Logical properties only (`ps/pe/ms/me/start/end`); directional icons mirror in RTL.

## 2. Actions

### Button — ✅
| Aspect | Spec |
|---|---|
| Purpose | Trigger an action (submit, confirm, navigate-as-action). Navigation uses links. |
| Variants | `primary` (emerald fill, `on-primary` text, `shadow-card`), `secondary` (surface + strong-border/50, ink text), `ghost` (transparent, ink-muted → ink on hover), `danger` (danger fill for destructive confirm), `inverse` (light `on-ink` fill + ink text, for forest surfaces), `onDark` (transparent outline with `on-ink` text, for forest surfaces) |
| Sizes | `sm` h-9 px-3.5 `.type-label`; `md` h-11 px-5 `.type-label`; `lg` h-12 px-6 `.type-body` weight 500 |
| States | Hover darkens fill (primary → `primary-hover`, danger → `danger-strong`, secondary/ghost → surface-muted), active mirrors hover; focus ring; disabled `bg-disabled text-disabled-text`; loading keeps label + adds spinner |
| Interaction | One click = one action; loading sets `aria-busy` and blocks re-click; no press animation |
| A11y | Native `<button type>`; icon-only is not allowed (use IconButton); label names the action |
| Usage | Exactly one `primary` per view; `danger` at most once and never auto-focused. On forest bands use `inverse` (one) or `onDark`; never `primary`.

### IconButton / ButtonLink — ✅
| Aspect | Spec |
|---|---|
| Purpose | Icon-only action (toolbar, close) or a button-styled link. |
| Variants | Same visual variants as Button, square geometry (`size-9/11/13`) |
| States | Same as Button |
| A11y | `label` prop is required and becomes `aria-label` + `title`; icon is `aria-hidden` |
| Usage | Secondary actions only; primary actions always show text |

### Link — ✅ (plain `<a>`/`next/link`)
Body links use `text-primary hover:text-primary-hover underline underline-offset-4`.
Links inside paragraphs are underlined always (not color-only).

## 3. Form Controls

### Label — ✅
`.type-label`, ink; optional required marker with explanation; `htmlFor` bound by Input.

### Input — ✅
| Aspect | Spec |
|---|---|
| Purpose | Single-line text, phone, number, search |
| Anatomy | Label (above) → control (h-12, radius 8, surface, 1 px border) → hint/error (`.type-caption`) |
| States | Focus: focus ring + border-primary; invalid: border-danger + message (`role="alert"` when it appears after submit); disabled; read-only (surface-muted) |
| Interaction | `inputMode` per data type; Persian digits accepted for numeric, normalized server-side; never save on Enter except in search |
| A11y | `label for`, `aria-invalid`, `aria-describedby` → hint + error; error text includes the field name |
| Usage | Placeholder shows an example, not the label |

### Textarea — ✅
Counter appears when remaining ≤100 chars (`.type-caption`, end-aligned, `aria-live=polite`).
Auto-grow up to ~8 lines (chat composer separately). Max length enforced client + server.

### Select — ✅ native
Native `<select>` with chevron at inline end; placeholder as disabled first option.
Used for city, category, condition, duration, dispute type, cancel reason. When a list
exceeds ~20 items and type-ahead is needed (city), a searchable combobox may replace it via
ADR-level design note; until then native select is normative.

### SuggestInput — ✅
| Aspect | Spec |
|---|---|
| Purpose | Free-text input that also offers suggestions from the in-system catalog (`/references/*`); selection is always optional |
| Anatomy | Label (above) → text input (same anatomy as Input) → suggestion listbox (surface, radius 8, border, shadow; items h-11, selected/hover `surface-muted`) |
| States | Default; loading (spinner at the inline end while a request is in flight; the list opens with results or with the no-results row); open; closed; invalid same as Input |
| Interaction | Suggestions fetch on typing (debounced ≥300 ms, query `q`, max 8) and immediately when the field is focused with an existing value; matches are ordered prefix-first, then alphabetically; the list scrolls (`max-h-64`) and shows «نتیجه‌ای پیدا نشد؛ می‌توانید متن را دستی وارد کنید.» when nothing matches; click or Enter selects → fills the input (works may prefill several fields; Enter picks the highlighted row, else the first row, and never submits the form while the list is open); arrows navigate, Escape closes, blur closes; typing anything not in the list is always accepted — the component never blocks free text |
| A11y | `role="combobox"` + `aria-expanded` + `aria-controls` on the input; listbox `role="listbox"`, items `role="option"` + `aria-selected`; arrow-key announcements via focus; error/hint wiring identical to Input |
| Usage | Book form: title (works, prefills title/author/translator/publisher/ISBN), author, translator, publisher. When the list is empty or the user ignores it, the plain text is submitted |
| Note | The list is a helper, not a constraint: it is never a validation source and never blocks submission |

### Checkbox — ✅
20 px box, `accent-primary`, label at 8 px gap, full row is the hit area (≥44 px).
Group uses `<fieldset>/<legend>`.

### RadioGroup — ✅
Vertical stack; `<fieldset>/<legend>`; native radios with `accent`; full row hit area.
Used for duration (15/30), dispute type, admin decision, filter chips where exclusive.

### CodeInput — ✅
| Aspect | Spec |
|---|---|
| Purpose | 6-digit handover/return/OTP entry |
| Anatomy | Six boxes in an LTR group, `tracking-[0.25em]`, one visible group label above |
| States | Default, focus (ring on the active box), filled, invalid (danger border, shake is not used), disabled while submitting, error message below |
| Interaction | Numeric keyboard; auto-advance; Backspace moves back; paste fills all; completion enables the confirm action (code dialogs submit on complete; OTP uses the explicit button); Persian/Arabic digits normalized |
| A11y | Each box has `aria-label="رقم n"`; group labelled “کد تأیید ۶ رقمی”; error announced; never echo the code in the message |
| Usage | Handover confirm (owner), return confirm (borrower), OTP login; never for non-numeric codes |

### Form feedback
- Inline error under the field (`.type-caption`, danger).
- Submit failure: an Alert (danger) at the top with a summary + focus moves to first invalid
  field.
- Success: toast, not an inline banner, except where the page's state changes (payment).

## 4. Surfaces and Status

### Card — ✅
`bg-surface border border-border rounded-md` (no default shadow, ADR-035); padding 20
(mobile) / 24 (desktop); optional header (title H3 + action), body, footer separated by a
hairline. Interactive cards (whole row clickable) get hover surface-muted and a visible
focus ring; never hover-only affordance — include a real link/button inside. Not every
section is a card: section headings above hairline rules are the default for app pages.

### Badge — ✅
Pill, `.type-caption` weight 500, padding 2/8, optional 14 px icon.
Tones: `neutral` (surface-muted/ink-muted), `primary` (primary-soft/primary-hover),
`accent` (accent-soft/accent-strong), `success` (success-soft/success), `warning`
(warning-soft/warning), `danger` (danger-soft/danger), `info` (info-soft/info).
Never color-only: text + icon where the badge is a status.

### Alert — ✅
Full-width block, radius 12, soft background per tone, 20 px icon, title (`.type-label`
weight 700) + body (`.type-body-sm`). Tones info/success/warning/danger.
`role="alert"` for danger/warning, `role="status"` otherwise. Not dismissible by default;
dismissible only for non-critical advisories.

### Avatar — ✅
Sizes 32/40/56, round. Image via `next/image`; initials fallback on a deterministic
emerald-soft tone. `role="img"` + `aria-label` = display name. Optional presence dot is not
used in MVP.

## 5. Overlays

### Dialog — ✅ (`center` and `sheet` variants)
| Aspect | Spec |
|---|---|
| Purpose | Focused decisions: confirm, code entry, reason capture |
| Anatomy | Overlay (`bg-overlay`) → panel (`bg-surface-elevated`, radius 12, `shadow-modal`) → title (H3) → description → content → actions row (secondary first, primary last, RTL order) |
| Variants | `center` (desktop/mobile centered, max-w-lg) and `sheet` (mobile bottom sheet, rounded top, max-h-90vh, drag handle visual only) |
| States | Enter animation (respects reduced motion); scroll locked; nested dialog allowed (confirm over form) |
| Interaction | Esc and overlay click close only when safe (never mid-payment); actions explicit |
| A11y | Radix Dialog: focus trap, `aria-labelledby/describedby`, focus returns to trigger, close button has label |

### DropdownMenu — ✅
Radix menu; surface-elevated, radius 12, shadow-modal, min-w-44; item height 36; danger
item uses danger text. Used for avatar menu, row actions (“⋮”), chat message report.
A11y: arrow keys, Enter, Esc, type-ahead; trigger labelled.

### Tooltip — ✅
Radix tooltip, 300 ms delay; dark ink background, white text, `.type-caption`, max 2 lines.
Only for supplementary hints; never for critical information or the only label of a
control (IconButton already has aria-label).

### Toast — ✅
Radix Toast via `toast({title, description, tone})`; top-center viewport; duration 4 s;
tone icon (success/warning/danger/info); `role="status"` (`alert` for error tone); close
button; stacks max 3. Use for async confirmations (“کد ارسال شد”, “ذخیره شد”). Never for
errors that need a decision.

## 6. Navigation

### Tabs — ✅
Radix Tabs; underline trigger (`.type-label`), active = primary text + 2 px primary
underline; RTL start alignment; scrollable when overflowing on mobile.
A11y: roving tabindex, arrow keys, `aria-controls`.

### App navigation (shell) — ✅
Top bar (≥768): wordmark, links (کتابها، درخواستها، امانتها، گفتگوها), notifications
IconButton with unread badge, avatar menu. Mobile: bottom tab bar (خانه، جستوجو،
درخواستها، امانتها، پروفایل) + centered “+” for listing a book. Active item =
primary text/icon + primary-soft pill. `aria-current="page"`; labels always visible (icon
+ text), height 56 + safe-area. Admin rail: forest surface, 264 px ≥768, wrapped nav
+below.

### Pagination — ✅
Catalog: “بیشتر” button on mobile, numbered pages ≥768 (prev/next with labels, current
page `aria-current="page"`). Admin tables: page size selector + range text (“۱–۲۰ از ۱۳۴”).

## 7. Feedback and States

### Spinner — ✅
Lucide `Loader2` spin, currentColor, sizes 16/20/24; always paired with text or
`aria-label`; `role="status"` with sr-only “در حال بارگذاری…”.

### Skeleton — ✅
`bg-surface-muted animate-pulse` (pulse disabled under reduced motion), radius per target
(text 4, card 12, avatar round). Shapes: text line, card, row, gallery. Skeletons mirror
final layout to avoid shift. `aria-hidden`; the region announces “در حال بارگذاری…”.

### EmptyState — ✅
Centered block: 56 px pill (`surface-muted`) holding a 24 px lucide icon in primary →
title (`.type-h3`) → hint (`.type-body`, ink-muted, max ~28 rem) → optional action.
Solid hairline border (no dashed), generous vertical padding (48/64). Copy per
UI_GUIDELINES §4. Disputes, chats, lists, and payment states all use this one component.

### StatePage — ✅
Full-page status shell for errors, 403/404, suspension, and payment outcomes: branded
header (logo) → eyebrow → giant ghost status code (`.type-display`, `border-strong`) →
title (`.type-h2`) + description → footer note → action row above a hairline. Replaces
one-off centered boxes; navigation actions use links, never dead buttons. The title is
the page's single H1.

### ErrorState — ✅
Same anatomy as EmptyState with a danger-tinted icon, friendly message, “تلاش دوباره”
button, and a collapsible “کد پیگیری” (request_id) for 5xx. Never shows stack traces or
codes alone.

## 8. Data Display

### Money — ✅
`<span dir="rtl" className="tabular-nums">` + `Intl.NumberFormat("fa-IR")` + `تومان`.
Props: `amountIrr`, optional `variant` (inline/large). Never renders IRR. No rounding
display beyond what `formatToman` defines.

### JalaliDate — ✅
`<time dateTime=ISO>`; styles: long (`شنبه ۱۴ آذر ۱۴۰۵`), short (`۱۴ آذر`), datetime
(short + `۱۴:۳۰`), relative (`۲ ساعت پیش`, with absolute date in `title`). Uses
`Asia/Tehran`. Future dates in counts use “تا ۳ روز دیگر”.

### Countdown — ○
Payment/send-cooldown: `mm:ss` (`.type-label`, tabular). Due date: “۳ روز و ۴ ساعت”.
Urgent (<24 h): warning tone; expired: danger tone + text “مهلت پایان یافت”. Pauses when
tab hidden only for display; server time is authoritative (re-sync on mount/focus).
Not a live region (no per-second announcements).

### DueDateBadge — ○
Normal (neutral), due-soon ≤2 days (warning + clock icon), overdue (danger + alert icon,
“۲ روز تأخیر”). Uses `StatusBadge` tones.

### Stat — ✅
Label (`.type-caption`, ink-muted) + value (`.type-h3`, tabular). Optional delta with
arrow and success/danger tint. Used on dashboard, profile, admin.

### RatingStars — ✅
Read-only: 5 stars, filled per value, `aria-label="۴ از ۵"`. Editable: RadioGroup of 5
stars with visible labels (“۱”…“۵”) for screen readers; hover preview; keyboard arrows.

### CopyButton — ✅
IconButton with `Copy` icon; copies value, shows toast “کپی شد”, 2 s check icon state.
Never used for secrets; codes are not copyable from logs (there are none).

### DataTable (admin) — ○
Dense: header `surface-muted`, `.type-label`, sortable headers are buttons with
`aria-sort`; rows 44 px, hairline dividers; numeric columns tabular + end-aligned; row
actions via DropdownMenu (labelled). States: loading skeleton rows, empty (EmptyState in
table body), error (ErrorState above table). Horizontal scroll inside card <1024. CSV
export is an action in the toolbar (admin ledger/report pages only).

## 9. Domain Components

### BookCard — ✅
Cover 3:4 (`next/image`, surface-muted placeholder), title 2 lines, author 1 line,
condition badge, city + duration meta, owner rating snippet, availability state
(“در دسترس” / “امانت رفته”). Whole card links to detail; hover lifts the cover
(`-translate-y-1` + `shadow-lift`, ~300 ms). Never shows owner phone.

### BookGallery — ✅
Main image (4:3 or 3:4 frame, surface-muted) + thumbnail strip (up to 3); arrows on
desktop, swipe + dots on mobile; lightbox with keyboard arrows and Esc. Alt text =
“جلد کتاب «عنوان»”.

### BookForm — ✅
Sections: مشخصات (title, author, category) → وضعیت و مدت (condition help text, duration
radio 15/30) → تصاویر (ImageUploader) → توضیحات (optional, counter) → ارزش تقریبی
(optional, help “سقف جبران ثابت است”). Submit bar sticky on mobile. Validation summary on
failure; preserve values. Edit mode shows a blocking banner when a non-terminal loan exists.

### ImageUploader — ✅
1–3 slots; first = cover; preview grid; remove (IconButton), reorder via move buttons (no
drag-only); progress per file; errors for type/size (≤5 MB, jpg/png/webp); camera capture
on mobile. Files are selected locally; upload happens on submit via the storage adapter.

### FeeNotice — ✅
Receipt-style panel: header row “۲۰٬۰۰۰ تومان مشارکت” (from settings, displayed value
snapshotted server-side) with shield icon, hairline below, then the explanation as a
body row. Refund rule (“تا پیش از ثبت تحویل قابل استرداد”). Never implies insurance.
The split lines (سهم صندوق / سهم پلتفرم) are shown on payment screens, not repeated in
every listing card.

### StatusBadge — ✅
Single source of truth mapping status → label/tone/icon (UI_GUIDELINES §6). Used for
requests, loans, payments, disputes, refunds. Never inline status strings elsewhere.

### Profile components — ✅
- `ProfileHeader`: avatar 56, display name (H2), city, member-since (Jalali), own-profile
  edit action.
- `TrustStats` (`Stat` grid): completed, on-time, late, damages, lost, rating avg + count;
  “بدون سابقه” state for new users.
- `RatingList`: rating rows (stars, comment, rater display name, Jalali date); the API
  exposes the last 5 visible ratings only (no older-ratings endpoint).
- `PublicProfileCard` (on book detail/loan): compact avatar, name, rating, stats, member
  since; no phone unless shared.

### Loan status components — ✅
- `LoanStepper`: ordered steps درخواست → پرداخت → تحویل → امانت → بازگشت → تکمیل; icons
  + short labels; completed = primary fill/check, current = ring + `aria-current="step"`,
  upcoming = muted; cancelled/expired collapse into a terminal state row with danger/neutral
  tone. Vertical compact tracker below `md`.
- `LoanTimeline`: event list, icon per event type, title, actor (شما/طرف مقابل), Jalali
  datetime; newest last (chronological), scrollable.
- `NextActionCard`: role-aware primary action + one-sentence explanation + countdown;
  owner vs borrower variants; hidden when terminal. The only `primary` button on loan
  detail.
- `FeeCard`: amount, split, refund status; on paid loans shows payment ref (masked) and
  refund state.
- `CodeConfirmDialog`: Dialog (sheet on mobile) that (owner handover / borrower return)
  starts the code send, shows masked recipient phone, send cooldown, 6-box CodeInput,
  attempt counter (“۲ تلاش باقی”), resend rules, and success transition.

### Request components — ✅
- `RequestCard`: book thumb + title, counterparty, status badge, expiry countdown, actions
  by role/state (accept primary, reject secondary; cancel for borrower), chat link.
- `RequestDetail` (page composition): borrower stats, book summary, accept/reject with
  confirmation explaining 24 h payment deadline and auto-expiry of other requests.

### CounterpartyCard — ✅
Avatar, name, rating, loan counts, “گفتگو” link; phone row only when shared for this
loan, with note that sharing is revocable.

### RatingForm — ✅
5-star RadioGroup + Textarea (≤500, counter) + submit; one submission per participant per
loan; shows “ثبت شد” state after submit.

### Chat components — ✅
- `ChatMessage`: own messages aligned to the inline start with primary-soft bubble, other
  to the inline end with surface + border; sender label for other; time (short Jalali
  time); long-press/“⋮” opens report (participants, own messages excluded).
- `ChatComposer`: Textarea auto-grow 1–4 lines, send IconButton (paper plane mirrored),
  Enter sends / Shift+Enter newline; disabled read-only bar when loan closed: “این گفتگو
  بسته شده است”.
- System messages (e.g., “درخواست پذیرفته شد”) are centered captions.

### NotificationItem — ✅
Icon by type in soft circle, title, short body, relative time, unread dot; whole row links
to target; mark-all-read action in header.

### ConfirmDialog — ✅
Generic: title, consequence paragraph, optional reason Select/Textarea (required for
admin/cancel), cancel (secondary) + confirm (danger or primary). Initial focus on cancel;
Esc/overlay cancel. Names the action in the confirm button.

### PhoneShareToggle — ✅
Card row: state (“شماره شما برای این امانت به اشتراک گذاشته شده”), switch/button to
share/revoke, explanation that revocation is immediate; audit note for admin only.

### DisputeEvidenceGallery — ✅
Grid of up to 5 thumbnails from signed URLs (short-lived), lightbox with keyboard nav,
alt “تصویر مدرک n”. Uploader shares ImageUploader constraints (jpg/png/webp, ≤5 MB each).

## 10. Component Rules

1. Data in, callbacks out; pages/containers fetch (server components pass serializable
   props).
2. Interactive = client; presentational = server where possible.
3. Every async action renders loading/success/error.
4. Status text/tone come from one map (`StatusBadge`); never duplicate labels.
5. Money/dates only through `Money`/`JalaliDate`/`Countdown`.
6. Components may hide unavailable actions but never authorize; server enforces.
7. One primary action per view; danger appears once.
8. Copy from the Persian module; error copy is specific and never exposes codes/PII.
9. New component → add its spec here + a `/design` showcase when it is a primitive.

## 11. Validation Schemas (client-side, mirrored server-side)

| Form | Rules |
|---|---|
| Phone | normalize to `09…` (11 digits); accept `+98`/Persian digits |
| OTP/code | 6 digits |
| Profile | display name 2–40; city required |
| Book | title 1–200, author 1–120, description ≤1000, duration ∈ {15,30}, 1–3 images, category required |
| Rating | 1–5 stars; comment ≤500 |
| Dispute | type enum; description 20–1500; ≤5 images |
| Cancel | reason enum; note ≤300 |
| Settings (admin) | numeric ranges per FEATURES F-20; inline validation, no save on invalid |

## 12. States Checklist (per data surface)

Loading (skeleton matching layout) · empty (EmptyState with CTA) · error (ErrorState +
retry + request_id) · partial data (missing avatar/cover → fallback, never blank) ·
disabled (role/status explained in text) · success.

## 13. Testing

- Unit: formatting, StatusBadge mapping, CodeInput behavior, date/countdown logic,
  validation schemas.
- Component: form errors and focus, dialog focus trap/return, uploader errors, toast
  tone roles.
- E2E hooks (`data-testid` on primary actions): `request-book`, `accept-request`,
  `reject-request`, `pay`, `start-handover`, `confirm-handover`, `start-return`,
  `confirm-return`, `renew`, `cancel-loan`, `share-phone`, `rate`, `open-dispute`.
- A11y: axe scan on `/design` and key flows (T-049).

## 14. Implementation Map (2026-12-08)

| Spec | Implemented in |
|---|---|
| App shell, nav, account menu | `web/components/layout/site-header.tsx`, `mobile-menu.tsx`, `account-menu.tsx`, `nav-links.tsx`; admin `components/admin/admin-nav.tsx` |
| Pagination | `web/components/common/pagination.tsx` |
| ErrorState | `web/components/common/error-state.tsx` (+ route `error.tsx`, `not-found.tsx`) |
| Stat | `web/components/common/stat.tsx` |
| RatingStars | `web/components/common/stars.tsx` (read-only) + RadioGroup in `loan-actions-panel.tsx` |
| CopyButton | `web/components/common/copy-button.tsx` |
| BookCard / Gallery / Form / Filters | `web/components/domain/book-card.tsx`, `book-gallery.tsx`, `book-form.tsx`, `book-filters.tsx` |
| FeeNotice | `web/components/domain/fee-notice.tsx` |
| StatusBadge | `web/components/domain/status-badge.tsx` (`lib/status.ts` maps) |
| Loan stepper, timeline, actions, fee/code/share | `components/domain/loan-stepper.tsx`, `loan-timeline.tsx`, `loan-actions-panel.tsx`, `payment-retry-button.tsx` |
| Request card/actions | `components/domain/request-card.tsx`, `request-actions.tsx`, `request-loan-button.tsx` |
| Chat | `components/domain/chat-thread.tsx`; transport in `lib/chat-transport.ts` |
| Notifications | `components/domain/notifications-list.tsx` |
| ConfirmDialog / CodeInput / Toast | `components/common/confirm-dialog.tsx`, `components/ui/code-input.tsx`, `components/ui/toast.tsx` |
| Dispute evidence | `components/domain/evidence-uploader.tsx` |
| Profile | `components/domain/profile-form.tsx`; pages `app/(app)/profile`, `app/(public)/users/[id]` |
| Admin actions | `components/admin/admin-*.tsx`, `ledger-view.tsx` |

Deviations (deliberate, documented):
- No shared `DataTable` primitive; admin tables are page-local semantic `<table>` markup.
- `Countdown`/`DueDateBadge` are inline: OTP resend timer in `auth-form.tsx`, overdue/due
  labels through `lib/status.ts`; no separate component yet.
- Uploads are embedded in `BookForm`/`EvidenceUploader`; the sandbox sends base64 data
  URLs (real backend should accept multipart, see API_SPECIFICATION §12).
- `CodeConfirmDialog`, `RatingForm`, `PhoneShareToggle`, `CounterpartyCard` are composed
  inside `LoanActionsPanel`/loan page rather than standalone files.
