# Accessibility

Status: Approved · Date: 2026-12-08. Target: **WCAG 2.1 Level AA**.

## 1. Scope and Commitment

Accessibility is a Definition-of-Done item (`AGENTS.md` §5). Every screen, component, and
flow must meet AA. BSS users include parents, students, and older readers; SMS codes and
money steps must be operable without perfect vision or fine motor control.

Non-negotiables:
- Every interactive control is reachable and operable by keyboard.
- Every form field has a programmatic label.
- Every status/error is conveyed by text + icon, never color alone.
- Contrast meets the ratios in COLOR_PALETTE.md §4.
- No time limit is silently enforced in the UI (payment/handover deadlines are shown as
  countdowns with an explanation, and pressing needs are handled by admin/support).

## 2. Semantic Structure

- One `<h1>` per page; heading levels descend without skipping.
- Landmarks: `<header>`, `<nav>`, `<main>`, `<footer>`; app shell exposes exactly one
  `<main>`.
- Lists are lists (`ul/li`), tables are `<table>` with `<th scope>`; do not build tables
  from divs except for purely visual layouts.
- Buttons do things; links navigate. Never a `<div onClick>`; use `<button>`/`<a>`.
- Radix primitives provide dialog/dropdown/tabs/toast semantics; keep their roles intact.
- Language: `<html lang="fa" dir="rtl">`; English inline phrases wrapped with `lang="en"`
  only when needed (rare).

## 3. Keyboard

| Pattern | Expectation |
|---|---|
| Focus order | Follows visual RTL order; no positive `tabindex` |
| Focus visible | 2 px `--focus` outline, 2 px offset, on every focusable element |
| Skip link | "پرش به محتوای اصلی" as first tab stop on public pages |
| Dialog | Focus trapped; Esc closes; focus returns to trigger |
| Dropdown/menu | Arrow keys move, Enter selects, Esc closes, type-ahead where lists are long |
| Tabs | Arrow keys switch, Home/End jump |
| Code input | Six boxes behave as one field: Tab enters/exits the group; Backspace moves back; paste fills |
| Toast | Announced, not focused; dismissible by keyboard |

No keyboard trap may exist. Modals must not steal focus on page load.

## 4. Focus Management

- Opening a modal/sheet moves focus to its heading or first field; closing restores the
  trigger.
- Client-side navigation moves focus to the page `<h1>`/main container and announces the
  new title.
- Inline validation does not move focus; on submit failure, focus moves to the first
  invalid field and an error summary is announced.
- Route changes in the app do not reset scroll unexpectedly; back restores position.

## 5. Forms

- Label is always visible and programmatically associated (`<label for>` or `aria-label`
  for icon-only controls). Placeholders never replace labels.
- Required fields: marked with text or the required attribute plus a legend
  ("همهٔ فیلدها الزامیاند" where true); not color/asterisk alone without explanation.
- Errors: field-level message in `--danger`, `aria-invalid`, `aria-describedby` pointing
  to hint + error; plus a summary alert (`role="alert"`) on submit failure.
- Error text is specific and actionable in Persian (see UI_GUIDELINES.md §8), never a
  raw code.
- Autocomplete attributes on name/phone where the platform supports them
  (`autocomplete="tel"`, `"name"`).
- OTP/code inputs: `inputmode="numeric"`, `autocomplete="one-time-code"` for OTP, group
  labelled "کد تأیید ۶ رقمی".

## 6. Color and Contrast

- Text: ≥4.5:1 (normal), ≥3:1 (large ≥18.66 px bold / ≥24 px).
- UI components and graphical objects: ≥3:1 against adjacent colors.
- Borders used to delineate inputs are `--border`; because its ratio to white is below
  3:1, inputs additionally rely on a filled `surface` background and visible label —
  never a bare hairline. Where a boundary must self-identify (no other cue), use
  `--border-strong` (`#829287`, ≥3:1). Focus/error states use ≥3:1 colors.
- Links inside body text are underlined (not color-only).
- Status is never color-only: badge = soft background + icon + Persian label; timeline
  dots include icon/aria text.
- Disabled controls are exempt but keep readable text; do not convey required information
  only through disabled styling.

## 7. Motion and Animation

- `prefers-reduced-motion: reduce` disables overlay/dialog/sheet/toast entrance
  animations (global rule in `globals.css`) and in-page smooth scrolling. The book-card
  hover lift is transform/shadow only and never carries information.
- No auto-playing video or looping background motion.
- Loading uses skeletons/spinners, not flashing. Nothing flashes more than 3 times/second.
- Countdown text updates at most once per second and is not a live region (avoid
  announcement spam); critical deadline changes are announced via a status message.

## 8. Images and Media

- Decorative images: `alt=""` and `aria-hidden`.
- Book covers: `alt` = book title + author (`"جلد کتاب «…» نوشتهٔ …"`); if the title is
  adjacent text, cover may be decorative.
- Avatars: `role="img"` with `aria-label` (display name); initials are not read.
- Evidence photos in disputes: each has an alt describing context ("تصویر مدرک ۱") plus
  keyboard-openable lightbox.
- Icons beside text: `aria-hidden`; icon-only controls: `aria-label` + tooltip.

## 9. Touch and Motor

- Minimum target 44 × 44; spacing between targets ≥8 px.
- Sticky primary actions placed within thumb reach (bottom bar on mobile).
- Destructive/critical actions are not placed adjacent to frequent actions; require an
  explicit confirm dialog with the action name in the button ("بله، پرداخت را لغو کن").
- No drag-only interactions; pickers and uploads have button alternatives.

## 10. Screen Reader Notes

- Live regions: form errors (`role="alert"`), toast (`role="status"` for non-critical,
  `role="alert"` for errors), "کد ارسال شد" confirmation after SMS send.
- The 6-digit code input announces the group label and remaining boxes, not every
  keystroke.
- The loan stepper is an ordered list with `aria-current="step"` on the active step and a
  visually hidden "مرحله x از y".
- Relative times ("۲ ساعت پیش") include an absolute Jalali date in `title`/sr-only text.

## 11. Zoom and Reflow

- Layout remains usable at 200% zoom and at 320 px CSS width (reflow).
- Text-only zoom to 200% does not clip Persian labels; buttons wrap or grow, not truncate.
- No fixed-height text containers that clip when text grows.

## 12. Admin Accessibility

- Tables: sortable headers are buttons with `aria-sort`; row actions are labelled buttons,
  not unlabeled icons.
- Charts (if added in T-046) must have a data table alternative.
- Status filters use checkbox/radio groups with labels, not color swatches.

## 13. Verification Checklist (per screen)

- [ ] Keyboard-only pass: every action reachable/operable; visible focus.
- [ ] Screen reader pass (NVDA/VoiceOver) for forms, dialogs, status changes.
- [ ] Contrast checked for any new token/pair (add to COLOR_PALETTE table).
- [ ] Images have correct alt; decorative images hidden.
- [ ] Error paths announced and focus managed.
- [ ] 200% zoom and 320 px reflow without horizontal scroll.
- [ ] Reduced-motion respected.

Automated checks (axe via Playwright) are run in the E2E suite (T-049); they supplement,
not replace, manual checks.

## 14. Known Limitations / TBD

- Formal screen-reader matrix across browsers is TBD; MVP verifies NVDA (Windows/Chrome)
  and VoiceOver (Safari/iOS).
- No dedicated high-contrast theme in MVP; AA contrast is guaranteed by tokens. A
  high-contrast mode would need an ADR and a token remap.
- Sign-language or audio alternatives are out of scope.
