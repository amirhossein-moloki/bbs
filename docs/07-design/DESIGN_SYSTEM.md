# Design System

Status: Approved · Date: 2026-12-08 · Normative. Deviations require a design note in this
folder and, for structural changes, an ADR.

This is the entry point. It defines principles and delegates detail to the documents
below. When two design documents disagree, the more specific document wins; fix the
conflict in the same change.

## 1. Document Map

| Question | Document |
|---|---|
| Why this design, who is it for? | `DESIGN_BRIEF.md` |
| Personality, logo, voice, imagery | `BRAND_IDENTITY.md` |
| Which color, for what? | `COLOR_PALETTE.md` |
| Font, scale, numerals | `TYPOGRAPHY.md` |
| Spacing, containers, shell, z-index | `SPACING_AND_LAYOUT.md` |
| Every component's anatomy and states | `COMPONENTS.md` |
| Copy, money/dates, critical-action UX | `UI_GUIDELINES.md` |
| Breakpoints and per-surface layout | `RESPONSIVE_DESIGN.md` |
| WCAG AA requirements | `ACCESSIBILITY.md` |
| Every planned route and its layout | `PAGES.md` |

Implementation: `web/app/globals.css` (tokens, type utilities, base styles),
`web/components/ui/*` (primitives), `web/components/format/*` (Money, JalaliDate),
`web/lib/format.ts` (Persian/Jalali formatting), living reference at `/design`
(noindex, internal).

## 2. Design Direction — "کتابخانهٔ آرام" (A Quiet Library)

Retained from ADR-022; palette values per ADR-034; the editorial layout layer is
ADR-035. The interface should feel like a calm reading room: near-white neutral ground,
white surfaces, a single emerald brand hue used sparingly, generous Persian typography,
and no visual noise. Editorial structure — eyebrow labels, hairline section rules, a
deep forest surface for full-bleed bands — gives the calm a point of view without
becoming decorative. Users are lending personal property to strangers; the UI's job is
to feel trustworthy, orderly, and human — not clever or promotional.

Rejected alternatives (documented in DESIGN_BRIEF.md): generic Persian SaaS blue; a
colorful social-network look; a "startup gradient" style.

## 3. Identity at a Glance

- **Primary** emerald `#176B55` — actions, links, active state (single brand hue).
- **Accent** — same emerald family (no second accent); highlights/rating stars use the
  emerald tokens.
- **Ground** paper `#F7F8F7`; surfaces white; ink `#171C19`.
- **Forest** `#10241D` — deep ink-green neutral surface for full-bleed bands, the auth
  aside, and the admin rail; text `on-ink` `#F3F6F1`. Not a brand accent; emerald text
  is never placed on it.
- **Success** `#2C7549`, **warning text** `#8A5A12`, **danger** `#B4443A`, **info**
  `#2B5F9A`. (Success/warning values are accessibility-driven updates to the ADR-022
  draft; see COLOR_PALETTE.md §4.)
- **Typeface** Vazirmatn only, weights 400/500/700/800, scale 12–64.
- **Direction** RTL-first; Persian digits; Jalali dates; Toman display (IRR internally).
- **Motion** short fades/slides (150–200 ms); nothing decorative.
- **Theme** light only in MVP; semantic layer is dark-ready.

Full values: COLOR_PALETTE.md, TYPOGRAPHY.md.

## 4. Principles (enforceable)

1. **Clarity before cleverness.** Every screen answers: where am I, what is the state,
   what can I do next. The "next action" is always visible.
2. **Calm surfaces, decisive actions.** Quiet paper and borders; the primary action is
   the only saturated element in view.
3. **Trust is visible.** Status, custody stage, deadlines, and money are shown in plain
   Persian with dates and amounts; never hidden behind icons alone.
4. **One primary action per view.** Secondary actions are neutral buttons/links; danger
   appears once and never as the default.
5. **Persian-first typography.** 16 px body, 1.8 line height, generous line length caps;
   digits and dates localized via `Intl`.
6. **Tokens, not opinions.** No hardcoded color, size, spacing, radius, shadow, or
   z-index in feature code.
7. **Accessible by default.** Keyboard, contrast, labels, focus, and reduced motion are
   part of every component, not an afterthought.
8. **Mobile is the product.** Design at 360 px; desktop is a widening of the same layout
   (except admin, which is desktop-first).

## 5. Token Architecture

Two layers in `web/app/globals.css`:

1. **Primitives** (`--paper`, `--emerald`, `--ink`, …) — raw values, never used in
   components.
2. **Semantic** (`--background`, `--surface`, `--text-primary`, `--primary`, `--danger`,
   …) — exposed to Tailwind via `@theme inline` as utilities: `bg-surface`,
   `text-ink-muted`, `border-border`, `bg-primary-soft`, `text-danger`.

Also in the theme: `--font-sans` (Vazirmatn stack), `--radius-sm|md|lg|pill`,
`--shadow-card|lift|modal`, named z-index utilities (`z-sticky`, `z-dropdown`,
`z-overlay`, `z-modal`, `z-toast`), and motion utilities (`animate-overlay`,
`animate-dialog`, `animate-sheet`, `animate-toast`) which are disabled under
`prefers-reduced-motion`.

Semantic ink-surface utilities: `bg-surface-ink`, `bg-surface-ink-raised`, `text-on-ink`,
`text-on-ink-muted`, `border-on-ink-border`. Use them as a set; never mix `text-ink` on
forest or `text-on-ink` on paper.

Rules:
- Feature code uses **semantic utilities + `.type-*` classes** only.
- No `bg-[#…]`, `text-[15px]`, `p-[18px]`, custom `z-*`, or inline color styles.
- A missing pattern → update this doc set and tokens first, then build.

## 6. Global Base Styles

- `<html lang="fa" dir="rtl">`; `body` uses paper background, ink text, 1.8 line height,
  antialiased rendering.
- Focus: `:focus-visible` → 2 px `--focus` outline, 2 px offset, on all interactive
  elements; never `outline: none` without a replacement.
- Selection: emerald-soft background, ink text.
- Inputs render at ≥16 px to avoid iOS zoom; `font-family` inherits Vazirmatn.
- Scrollbars use default browser styling (no custom scrollbar art).
- Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`. Smooth scrolling
  applies only inside `prefers-reduced-motion: no-preference` (for in-page contents
  links).

## 7. Component Contract

Every component in `web/components/ui/`:

- Accepts `className` merged with `cn()` (tailwind-merge), so screens can adjust layout,
  not identity.
- Documents variants and sizes; defaults match this system.
- Handles: default, hover, active, focus-visible, disabled, loading (where async), and
  error/invalid (form controls) states.
- Is keyboard operable and screen-reader labelled; icon-only controls require a label.
- Has no business logic and no data fetching.

Domain components (`components/domain/*`, built in later tasks) compose primitives and
must use the same tokens; see COMPONENTS.md for the inventory and specs.

## 8. Content and Language Rules (design-facing)

- All UI copy is Persian, from the single copy module; no hardcoded strings in components.
- Tone: calm, direct, respectful; no exclamation marks; no marketing superlatives.
- Use "امانت" (lending), "صندوق جبران خسارت" (compensation fund), never "خرید" or
  "بیمه".
- Amounts: Toman up to display; fee is `۲۰٬۰۰۰ تومان` with the split explained on payment
  screens. Dates: Jalali with weekday where context matters. Countdowns show remaining
  time in Persian digits.
- Errors state what happened and what to do; never blame the user; never expose codes or
  PII.

Full copy rules and critical-action UX: UI_GUIDELINES.md.

## 9. Motion

| Token | Use | Duration/easing |
|---|---|---|
| `animate-overlay` | Backdrop fade | 150 ms ease-out |
| `animate-dialog` | Modal enter | 200 ms ease-out |
| `animate-sheet` | Bottom sheet enter | 250 ms ease-out (slides up 16 px) |
| `animate-toast` | Toast enter | 200 ms ease-out (slide from top 8 px) |
| Skeleton | Loading | Tailwind `animate-pulse` |

Rules: motion clarifies state change only; no bounce, parallax, or looping animation; all
entrance animations disabled under reduced motion; no animation longer than 250 ms except
skeletons and the book-card hover lift (~300 ms, transform + shadow only). In-page anchor
scrolling is smooth only when reduced motion is not requested.

## 10. Iconography

- `lucide-react` only, 20 px in controls, 24 px in navigation/empty states, stroke 1.75.
- Icons support text; they never replace a label for primary actions.
- Directional icons (chevrons, arrows, send) are mirrored for RTL; `arrow-left` points to
  the inline end in RTL.
- No filled/duotone icon sets, no emoji as UI icons, no custom SVG icons unless a needed
  glyph is absent (then add via lucide-style path and document it).

## 11. Elevation and Radii

- Cards: 1 px border, no default shadow (ADR-035); radius 12. Book covers and primary
  buttons carry `shadow-card`; only hover-lifted book cards use `shadow-lift`.
  Inputs/buttons: radius 8. Badges and avatars: pill/round.
- Modals/sheets/dropdowns/toasts: `shadow-modal` and the overlay backdrop.
- No gradients, no glassmorphism, no heavy drop shadows.

## 12. Theme

Light theme only (ADR-022). A dark theme is deferred; the semantic layer is structured so
`[data-theme="dark"]` remaps variables without touching components. Adding it requires an
ADR and a re-run of the contrast table.

## 13. Enforcement

- Review checks: tokens only, `.type-*` only, logical spacing, focus visible, labels,
  states covered, Persian copy from the module, money/date via formatters.
- `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` must pass.
- The living reference `/design` renders every primitive and must be updated when a
  primitive or token changes.
- Deviations are recorded in this folder; structural changes get an ADR (next: ADR-031).
