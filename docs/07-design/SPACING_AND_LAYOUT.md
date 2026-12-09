# Spacing and Layout

Status: Approved · Date: 2026-12-08.

## 1. Spacing Scale

Base unit 4 px (Tailwind default). The allowed steps:

| Token | px | Tailwind | Typical use |
|---|---|---|---|
| `space-1` | 4 | `p-1`, `gap-1` | Icon-to-label gap |
| `space-2` | 8 | `p-2`, `gap-2` | Badge padding, tight stacks |
| `space-3` | 12 | `p-3`, `gap-3` | Input inner padding, list row gap |
| `space-4` | 16 | `p-4`, `gap-4` | Card padding (mobile), default gap |
| `space-5` | 20 | `p-5`, `gap-5` | Form field spacing |
| `space-6` | 24 | `p-6`, `gap-6` | Card padding (desktop), section gap |
| `space-8` | 32 | `p-8`, `gap-8` | Between content blocks |
| `space-10` | 40 | `py-10` | Section padding (app pages) |
| `space-12` | 48 | `py-12` | Section padding (public pages, mobile) |
| `space-16` | 64 | `py-16` | Section padding (public pages, desktop) |

Rules:
- Use the scale only. No `p-[18px]`, `mt-7`, `gap-[22px]`.
- Vertical rhythm inside a card: 4/8/12. Between blocks in a page: 24/32. Between page
  sections: 40–64.
- One-off optical adjustments (1–2 px) are allowed only inside a shared component, never
  in feature code.

Spacing is expressed with **logical properties** so RTL is automatic: use `ps-*`/`pe-*`,
`ms-*`/`me-*`, `start-*`/`end-*` (not `pl/pr/ml/mr/left/right`). This is enforced by
review; `left`/`right` in Tailwind appears only inside the UI primitives where mirroring
is intentional (e.g., select chevron at the inline end).

## 2. Layout Containers

| Container | Max width | Horizontal padding (mobile → desktop) | Used by |
|---|---|---|---|
| App shell | 1200 px | 16 → 32 | All authenticated pages, catalog, public bands |
| Reading | 720 px | 16 → 24 | Legal pages, long descriptions, dispute detail text |
| Form | 560 px | 16 → 24 | Onboarding, book form, settings forms |
| Auth | 420 px | 16 | OTP/login form (the aside is a separate forest pane ≥1024) |

The app shell centers the container and reserves the bottom tab bar (mobile) or the
sidebar (desktop) — see §5.

## 3. Vertical Page Structure

Every page follows the same skeleton:

1. **Page header** — eyebrow label (optional) above the title, title (H2), optional
   subtitle/`type-lead`, optional back control, primary action aligned to the inline
   end, closed by a hairline rule (`border-b`).
2. **Content** — 32–40 px below header.
3. **Sections** — 32–40 px between segments on app pages; 40–64 px on public pages.
   Section headings may sit above a hairline rule; do not wrap every section in a card.

App pages: `py-6` top (after the shell's top bar) and `pb-24` on mobile to clear the
bottom tab bar. Public pages use `py-12` (mobile) / `py-16` (desktop); landing bands use
`py-14` / `py-20`.

## 4. Grid and Media

- Default content is a single column. Use two columns only where the design calls for it
  (book detail: gallery + info at `lg`; book form: fields at `md`).
- Grid gap: 16 px (cards on mobile), 24 px (desktop).
- Book grids: 2 columns ≥360, 3 ≥640, 4 ≥1024, 5 ≥1280. Card min width 150 px.
- Book covers keep a fixed 3:4 aspect ratio (`aspect-[3/4]`); never crop to other ratios
  in cards.
- Images: `object-cover` for covers and avatars; `object-contain` for dispute evidence
  and document-like photos.

## 5. App Shell

| Breakpoint | Navigation | Shell |
|---|---|---|
| < 768 | Bottom tab bar: خانه، جستوجو، درخواستها، امانتها، پروفایل. Top bar: page title + notifications. | Content full width, `pb-20` for tab bar |
| ≥ 768 | Top bar with logo, nav links, notifications, avatar menu | Content in 1200 container |
| ≥ 1024 | Optional fixed sidebar (admin console) | Sidebar 264 px + content; admin only |

- Admin console uses the forest rail at `md`+ (264 px, sticky, full height) with a
  sticky workspace header; below `md` the rail becomes a wrapped horizontal nav under
  the logo — no hidden horizontal scroll and no drawer state.
- Auth is a split screen: forest aside (brand statement) ≥`lg`, form pane 420 px;
  below `lg` the aside is hidden and the form is the whole page.
- Public legal/how-it-works pages use a sticky contents rail (220 px) at `lg`.
- Sticky elements: top bar (app), page-header action row on loan detail, contents rail.
  Max one sticky element per page region.
- The bottom tab bar is 56 px tall plus safe-area inset; content never hides behind it.

## 6. Component Internal Layout

- **Cards**: padding 20 (mobile) / 24 (desktop); title → 8 → body; footer separated by
  1 px `border-border` with 16 top padding.
- **Form fields**: label → 6 → control (48 px) → 4 → hint/error. Field-to-field gap 20.
- **Buttons**: height 36/44/48 (sm/md/lg); inner inline padding 14/20/24; icon gap 8.
- **List rows**: 12/16 vertical padding, 16 inline; leading avatar 40, trailing control
  aligned to inline end; hairline `border-border` between rows, none after the last.
  Shortcut/meta rows may use dividers instead of tiles (ADR-035).
- **Tables** (admin): row height 44; header `type-label` on `surface-muted`; cell padding
  12/16; numeric columns `tabular-nums` and end-aligned.

## 7. Radii, Borders, Elevation

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 8 px | Inputs, buttons, badges (rectangular ones), images thumbnails |
| `radius-md` | 12 px | Cards, alerts, modals, sheets, dropdowns |
| `radius-lg` | 18 px | Reserved for large media/hero frames; not used by default components |
| `radius-pill` | 999 px | Status badges, chips, avatars |
| `border` | 1 px `--border` | Cards, inputs, dividers |
| `shadow-card` | `0 1px 2px rgb(23 28 25 / .05)` | Primary buttons, book covers |
| `shadow-lift` | `0 22px 44px -28px rgb(23 28 25 / .35)` | Hover state of book cards only |
| `shadow-modal` | `0 18px 48px -24px rgb(23 28 25 / .28)` | Modals, sheets, dropdowns, toasts |

Elevation is quiet: cards sit on the neutral paper ground with a hairline border and no
default shadow; lift appears only as hover feedback on book cards. Modals are the only
strong overlay, paired with `--overlay` backdrop.

## 8. Z-Index Scale

| Layer | z | Utilities |
|---|---|---|
| Sticky page header, tab bar | 10 | `z-sticky` |
| Dropdown, tooltip, select popover | 40 | `z-dropdown` |
| Modal overlay | 50 | `z-overlay` |
| Modal/sheet content | 60 | `z-modal` |
| Toast | 70 | `z-toast` |

Never invent a z-index; use these named utilities. Nested overlays (dialog → confirm)
stack by rendering order within the same layer, not by larger numbers.

## 9. Density

- **User-facing app**: comfortable. 16 px body, 44 px controls, generous whitespace.
- **Admin console**: compact. 14 px base text, 36 px controls, 44 px table rows.
  Density is a property of the admin layout, not of individual components — components
  accept a size prop; screens choose the density.

## 10. Spacing Anti-Patterns

- Arbitrary values (`mt-[13px]`, `gap-[18px]`) outside primitives.
- Negative margins to fake overlap; use layout (grid/absolute within a relative parent).
- Padding used to create page-level spacing inside a component; spacing belongs to the
  page skeleton.
- Mixing physical (`ml/pr`) and logical (`ms/pe`) spacing in the same component.
- Variable card padding per screen; padding is a component contract.
