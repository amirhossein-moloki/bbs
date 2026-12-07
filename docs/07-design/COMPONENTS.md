# Components

Shared UI built with Tailwind + Radix primitives. All components are RTL-first,
keyboard-accessible, and typed. This is the required inventory; extra primitives are fine
if they keep the same tokens.

## 1. Primitives

| Component | Props (essence) | Behavior |
|---|---|---|
| `Button` | `variant(primary|secondary|ghost|danger)`, `size`, `loading`, `icon` | 44px min height; disables + spinner while loading |
| `IconButton` | `label` (required), `icon`, `variant` | `aria-label` mandatory; tooltip on desktop |
| `Input` | `label`, `hint`, `error`, `inputMode`, `dir` | Error border + message; Persian digits accepted |
| `Textarea` | `maxLength`, `error` | Character counter when near limit |
| `Select` | `options`, `value`, `searchable` | Combobox for city/category |
| `Checkbox` / `Radio` | `label` | Large hit area; group accessible |
| `CodeInput` | `length=6`, `onComplete`, `error`, `resendIn` | Auto-advance, paste, numeric keyboard |
| `Badge` | `tone`, `icon` | Status labels; never color-only |
| `Avatar` | `src`, `name`, `size` | Initials fallback with deterministic background |
| `RatingStars` | `value`, `readonly`, `onChange`, `count` | Accessible radio group when editable |
| `Skeleton` | `variant(text|card|row)` | Shimmer disabled under reduced motion |
| `Toast` | `tone`, `title`, `description` | `aria-live=polite`, auto-dismiss 4s |
| `Modal` | `open`, `title`, `onClose`, `size` | Focus trap, ESC, scroll lock |
| `Sheet` | mobile variant of modal | Slides from bottom; drag handle |
| `Tabs` | `items`, `value`, `onChange` | Underline style, RTL start alignment |
| `Tooltip` | `content` | Hover/focus, not for critical info |
| `Pagination` | `page`, `totalPages`, `onChange` | Mobile “بیشتر” variant |
| `CopyButton` | `value` | Copies code/link; toast feedback |

## 2. Domain Components

| Component | Purpose | Notes |
|---|---|---|
| `BookCard` | Grid item | Cover 3:4, title, author, condition badge, city, owner rating snippet |
| `BookGallery` | Detail images | Thumbnails + main image, keyboard arrows |
| `BookForm` | Create/edit listing | react-hook-form + zod; image manager; condition help text |
| `ImageUploader` | 1–3 photos | Preview, remove, reorder (cover first), progress, size/type errors |
| `FeeNotice` | 20,000 T explanation | Amount, split, refund policy; used before payment and on listing |
| `StatusBadge` | Loan/request status | Maps status → tone/label (UI_GUIDELINES §6) |
| `LoanStepper` | Custody progress | pending → payment → handover → active → return → completed; error states |
| `LoanTimeline` | Events | Icon per event, Jalali timestamps, actor labels |
| `NextActionCard` | Loan page CTA | Role-aware primary action + explanation + countdown |
| `CodeConfirmDialog` | Handover/return | Starts code send, shows countdown, 5-attempt feedback, resend |
| `Countdown` | Deadlines | Days/hours for due date; mm:ss for codes |
| `DueDateBadge` | Due/overdue | Normal, due-soon (≤2 days), overdue with days |
| `RequestCard` | In/out request | Counterparty summary, book, expiry, actions |
| `CounterpartyCard` | Loan/request | Name, stats, rating, phone if shared, chat link |
| `RatingForm` | Post-completion | Stars + comment counter + submit-once state |
| `ChatMessage` | Message bubble | Own/other alignment, time, report action menu |
| `ChatComposer` | Input | Multiline, Enter to send, Shift+Enter newline, disabled when read-only |
| `NotificationItem` | List row | Icon by type, unread dot, deep link |
| `EmptyState` | Lists | Icon, title, hint, optional action |
| `ConfirmDialog` | Destructive actions | Consequence text, danger button, reason field variant |
| `PhoneShareToggle` | Loan | Shows current shared state; revoke action |
| `DisputeEvidenceGallery` | Case evidence | Signed URLs, lightbox, count limit |
| `Money` | Formatting | `Intl.NumberFormat('fa-IR')` + تومان |
| `JalaliDate` | Formatting | Date, date+time, relative variants |
| `Stat` | Profile/admin | Label + value + delta |
| `DataTable` (admin) | Tables | Sorting, filters, row actions, empty/loading, CSV hook |

## 3. Component Rules

1. No component fetches directly except page-level containers; components receive data +
   callbacks (server components pass data down).
2. All interactive components are client components; all pure display components can be
   server components.
3. Every async action has loading, success, and error presentation.
4. Never duplicate status labels; use `StatusBadge` + shared maps.
5. Money and dates always render through `Money`/`JalaliDate` — no ad-hoc formatting.
6. Components never decide authorization; they may hint, server enforces.
7. All strings from the shared Persian copy module (no inline literals in components that
   are reused across pages).

## 4. Form Validation (zod schemas shared with API types)

| Form | Key rules |
|---|---|
| Phone | `/^09\d{9}$/` after normalization |
| OTP/code | 6 digits |
| Book | title 1–200, author 1–120, description ≤1000, duration ∈ {15,30}, ≥1 image |
| Rating | stars 1–5, comment ≤500 |
| Dispute | type enum, description 20–1500, ≤5 images |
| Cancel | reason enum, note ≤300 |
| Settings | numeric ranges defined in FEATURES F-20 |

## 5. States Checklist (per data component)

- Loading (skeleton), empty (EmptyState), error (retry + request_id), partial (missing
  avatar/description), disabled (role/status), success.

## 6. Testing

- Unit: formatting (Money, Jalali), StatusBadge mapping, CodeInput behavior, validation.
- Component: form validation, image uploader errors, modal focus trap.
- E2E: full flows use stable `data-testid` on primary actions: `request-book`,
  `accept-request`, `pay`, `start-handover`, `confirm-handover`, `start-return`,
  `confirm-return`, `rate`, `open-dispute`.
