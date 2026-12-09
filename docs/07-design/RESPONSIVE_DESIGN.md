# Responsive Design

Status: Approved · Date: 2026-12-08.

## 1. Strategy

BSS is **mobile-first**. The pilot audience uses phones; lending happens at a meeting
where the owner and borrower each hold a phone. Desktop is the primary surface only for
the admin console. Layouts are authored at 360 px, then expanded upward.

Breakpoints follow Tailwind defaults; no custom breakpoints:

| Name | Min width | Represents |
|---|---|---|
| base | 0 | Phones 360–639 |
| `sm` | 640 | Large phones landscape, small tablets |
| `md` | 768 | Tablets |
| `lg` | 1024 | Laptops |
| `xl` | 1280 | Desktops |

Supported minimum viewport: **360 × 640** (Android small). Test at 360, 768, 1024, 1280.
No horizontal scrolling at any width; minimum tap target 44 × 44 px.

## 2. Layout Behavior by Range

| Range | Navigation | Grids | Cards | Forms |
|---|---|---|---|---|
| < 768 | Bottom tab bar; header title + notifications; full width content | Book grid 2 col | Full-bleed list rows or stacked cards, 16 px padding | Single column, full-width controls |
| 768–1023 | Top nav bar; content in 1200 container with side padding | Book grid 3 col | Cards in grid, 24 px padding | Single column, max 560 |
| ≥ 1024 | Top nav bar (admin: forest rail) | Book grid 4 col | Two-column detail pages | Two-column field rows (md) |
| ≥ 1280 | Same as lg; content capped at 1200 | Book grid 5 col | Same | Same |

## 3. Per-Surface Rules

### Public pages

- Landing hero: stacked on mobile (headline → lead → CTA → illustration); at `lg`,
  text and illustration side by side (illustration 40%).
- Catalog: filters open in a bottom sheet on mobile (trigger button in the toolbar);
  at `md`+ filters become an inline filter bar above the grid.
- Book detail: single column on mobile (gallery → title/author → meta → owner card →
  request CTA fixed at the bottom); at `lg`, two columns (gallery 55%, info 45%).
- Legal/reading pages: 720 px reading container, `type-body`, 16 → 24 px padding; at
  `lg` a sticky 220 px contents rail sits beside the reading column and is hidden below.
- Auth: single column below `lg`; at `lg` a forest statement pane + 420 px form pane.
- Landing: shelf of covers 2–3 columns; forest trust band is full-bleed at every size.

### Authenticated app

- Primary action on detail/mobile screens is a **sticky bottom bar** (e.g., "درخواست
  امانت", "پرداخت", "تأیید تحویل") sitting above the tab bar; at `md`+ it moves into the
  page header.
- Lists (requests, loans, notifications): rows on mobile; at `md`+, table-like rows with
  aligned columns (status, counterparty, due date) but still card-styled, not a data
  table.
- Chat: full-height layout; on mobile the composer sits above the tab bar with safe-area
  padding; `md`+ shows the conversation list beside the thread.
- Loan detail: stepper collapses to a compact vertical tracker on mobile (labels under
  icons, 2 rows max); timeline stays vertical at all sizes.

### Admin console

- ≥768: forest rail 264 px (sticky, full height) + content, data tables.
- <768: rail collapses to a wrapped nav band under the logo (items wrap, no horizontal
  scroll, no drawer); tables become horizontally scrollable inside their card (wrap in
  `overflow-x-auto`); key columns (ID, status, amount, action) stay visible first in RTL
  order.
- Admin is not optimized below 768; usable, but operations assume desktop.

## 4. Images and Media

- Book covers: 3:4, `object-cover`; grid cells use `sizes` reflecting the column count
  so mobile does not download desktop images (`next/image`).
- Avatars: fixed box 32/40/56; never fluid.
- Illustration in hero: vector or lightweight raster; hide decorative illustration below
  `sm` if it crowds the headline.

## 5. Typography on Small Screens

- No text below 12 px. Body stays 16 px.
- Display headings step up once at `md` via the type utilities (see TYPOGRAPHY.md); do not
  shrink headings with per-screen overrides.
- Buttons show full labels on mobile; avoid icon-only for primary actions. Icon-only is
  permitted for secondary toolbar actions with `aria-label` and tooltip.

## 6. Touch and Interaction

- Tap targets ≥44 × 44; adjacent targets ≥8 px apart.
- Swipe is never the only way to do something (no swipe-to-delete without a visible
  action).
- Hover styles are additive; nothing is hover-only. All hover affordances have focus and
  active equivalents.
- Inputs use `inputmode`/`type` correctly: `tel` for phone, `numeric` for OTP and money,
  `text` for names; font size ≥16 px on inputs to avoid iOS zoom.

## 7. Orientation and Safe Areas

- Portrait is primary; landscape must remain usable (no clipping, sticky bars adapt).
- Use `env(safe-area-inset-bottom)` on the tab bar and sticky action bars.
- Modals: centered dialog at `md`+; bottom sheet on mobile with `max-h-[90vh]` and
  internal scroll. Sheets pull up from the bottom edge, rounded top corners only.

## 8. Testing Rules

- No horizontal scroll at 360/768/1024/1280 (check with DevTools responsive mode).
- Sticky bars never cover the last list item or the form submit (bottom padding ≥ bar
  height + 16).
- Persian text wraps without clipping in buttons and badges; long book titles clamp.
- Persian digits remain aligned in tables and countdowns.
- Keyboard + screen reader pass on at least the mobile breakpoint and one desktop width.

## 9. Open Items

- Exact tablet behavior for the loan stepper is TBD until the loan UI (T-032) is built;
  current rule: vertical tracker below `md`.
- Admin table column priority is TBD per screen (documented when each admin screen is
  implemented in T-042…T-046).
