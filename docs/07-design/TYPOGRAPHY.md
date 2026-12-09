# Typography

Status: Approved · Date: 2026-12-08.

## 1. Typeface

**Vazirmatn** — the only typeface in the product.

| Property | Value |
|---|---|
| License | SIL Open Font License 1.1 (OFL) |
| Source | npm package `vazirmatn@33.0.3` (`fonts/webfonts/Vazirmatn[wght].woff2`) |
| Delivery | Self-hosted variable font, `web/public/fonts/Vazirmatn-Variable.woff2` (111 KB) |
| Weights shipped | 100–900 variable; UI uses 400, 500, 700 |
| Fallback stack | `Vazirmatn, "Vazirmatn FD", Tahoma, system-ui, -apple-system, "Segoe UI", sans-serif` |
| `font-display` | `swap` |
| Numerals | Persian digits by default via `Intl.NumberFormat("fa-IR")`; tabular for money |

Why Vazirmatn: designed for Persian reading on screen, complete Persian/Arabic/Latin
coverage, open license, variable weights keep the font payload to one file. Self-hosting
is a hard requirement — Google Fonts and most CDNs are unreliable inside Iran.

Rules:
- No second display face. No serif. No calligraphic or decorative Persian fonts.
- Latin brand copy ("BSS") uses the same family at weight 700 with `letter-spacing:
  0.18em`; do not load a Latin-only alternative.
- Never synthesize bold/italic. Italics are not used in Persian UI; emphasis is weight.
- Never set Persian text in uppercase; the casing concept does not apply.

## 2. Type Scale

Defined in `web/app/globals.css` as `.type-*` utilities. Sizes are rem based on a 16 px
root. Line heights are unitless multipliers.

| Token | Utility | Size (rem / px) | Weight | Line height | Letter spacing | Use |
|---|---|---|---|---|---|---|
| Caption | `.type-caption` | 0.75 / 12 | 400 | 1.6 | 0 | Timestamps, helper text, badges |
| Label | `.type-label` | 0.875 / 14 | 500 | 1.6 | 0 | Form labels, buttons, table headers |
| Kicker | `.type-kicker` | 0.8125 / 13 | 500 | 1.6 | 0 | Reserved for dense editorial labels |
| Body small | `.type-body-sm` | 0.875 / 14 | 400 | 1.8 | 0 | Secondary body, metadata, cards |
| Body | `.type-body` | 1 / 16 | 400 | 1.8 | 0 | Default paragraph text |
| Lead | `.type-lead` | 1.125 / 18 | 400 | 1.8 | 0 | Page intros, hero subtitle |
| Quote | `.type-quote` | 1.375 / 22 | 400 | 1.9 | 0 | Reserved for editorial pull quotes |
| H3 | `.type-h3` | 1.5 / 24 | 700 | 1.4 | 0 | Section and card-group titles |
| H2 | `.type-h2` | 1.75 → 2.125 / 28 → 34 (at ≥768) | 700 | 1.35 | 0 | Page titles |
| H1 | `.type-h1` | 2.125 → 2.75 / 34 → 44 (at ≥768) | 700 | 1.25 | 0 | Public page hero, section lead |
| Display | `.type-display` | 2.5 → 3.5 (≥768) → 4 / 40 → 56 → 64 (≥1024) | 800 | 1.18 (1.14 ≥1024) | 0 | Landing/auth statements, ghost status codes |

The display steps increase at `md` and `lg`; they do not use fluid `vw` sizing, so text
stays predictable at 200% zoom.

**Eyebrow label.** `.eyebrow` is the standard section kicker: 13 px, weight 500,
`ink-subtle`, with a 24 px hairline rule before the text (logical start, so it mirrors
in RTL). `.eyebrow-on-ink` is the forest-surface variant (`on-ink-muted` text and
`on-ink-border` rule). Use one eyebrow per section, never above a card, and never as a
replacement for the page H1. `.type-display` is reserved for one statement per screen.

## 3. Hierarchy Rules

- One `H1` per page, used for the page's primary subject. Cards and modals never use
  `H1`.
- Heading levels are semantic (`h1`…`h4`) and styled with `.type-h*` classes; never pick a
  heading tag for its size (WCAG 1.3.1).
- H4 and deeper: use `.type-label` or `.type-body` at weight 700; the scale stops at H3
  because the product's information depth is shallow.
- Body copy stays at 16 px on mobile. 14 px is never used for long-form reading (legal
  pages, descriptions use `.type-body` or `.type-lead`).
- Persian line height is generous (1.8 for body) because of diacritics and ascenders/
  descenders. Do not reduce below 1.6 anywhere text wraps.

## 4. Numerals and Mixed Scripts

- Use Persian digits (۰–۹) for all user-visible numbers: prices, dates, counts, phone
  numbers, codes, ratings, pagination. `web/lib/format.ts` provides `formatNumber`,
  `formatToman`, `formatJalaliDate`.
- Money and tabular data use `font-variant-numeric: tabular-nums` so digits align in
  columns and countdowns do not jitter. Utility: Tailwind `tabular-nums`.
- Latin identifiers that must stay Latin (e.g., "BSS", tracking codes shown to admins)
  are allowed; wrap in `dir="ltr"` inline if adjacent Persian text could reorder them.
- 6-digit verification codes are displayed LTR in monospace-like spacing
  (`tracking-[0.25em]`), digits may be Persian; input normalizes both digit sets.
- Phone numbers display grouped: `۰۹۱۲ ۳۴۵ ۶۷۸۹`. Input accepts `09…` or `+989…`; the
  backend stores E.164.

## 5. Weights

| Weight | Role |
|---|---|
| 400 | Body, captions, inputs |
| 500 | Labels, buttons, nav, table headers, secondary emphasis |
| 700 | Headings, brand wordmark, key numbers in stat cards |

No 600, 800, or 900 in UI. Two weights of emphasis is enough; more creates noise.

## 6. Alignment and Direction

- Everything is RTL by default (`<html lang="fa" dir="rtl">`). Text aligns right; inputs,
  selects, and labels start on the right.
- Numbers inside RTL paragraphs render correctly through Unicode bidi; do not wrap
  numbers in `dir="ltr"` unless mixing Latin letters.
- Money amounts: keep the unit after the number in RTL flow — `۲۰٬۰۰۰ تومان` — never
  `Toman 20,000`.
- Dates: Jalali long form `شنبه ۱۴ آذر ۱۴۰۵`; digit order is natural RTL reading.
- English strings that appear in UI (rare; e.g., "BSS") are embedded, not laid out as a
  separate LTR block.

## 7. Truncation and Wrapping

- Book titles: max 2 lines in cards (`line-clamp-2`), full title in detail pages.
- Author names: max 1 line in cards, truncate with ellipsis.
- Never truncate: monetary amounts, dates, status labels, error messages, button labels.
- Persian does not hyphenate; no `hyphens: auto`.

## 8. Where Typography Lives

| Concern | File |
|---|---|
| Font face + stack | `web/app/globals.css` (`@font-face`, `--font-sans`) |
| Scale utilities | `web/app/globals.css` (`.type-*`) |
| Number/date formatting | `web/lib/format.ts` |
| Component-level type | component classes in `web/components/ui/*` |

Feature code composes `.type-*` utilities; it must not set raw `text-[15px]`,
`leading-*` overrides, or font families. Adding a step to the scale requires updating the
table above and `globals.css` together.
