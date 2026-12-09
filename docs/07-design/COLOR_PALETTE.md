# Color Palette

Status: Approved · Date: 2026-12-09 · Palette v2 (ADR-034) supersedes the v1 warm
paper/olive/amber values (2026-12-08, recorded in ADR-034); ADR-035 adds the forest
ink-surface family. Direction and token architecture unchanged (ADR-022 still governs
light-only MVP).

## 1. Architecture

Two layers, one source of truth:

1. **Primitive tokens** — raw palette values on `:root` in `web/app/globals.css`
   (`--paper`, `--emerald`, `--ink`, …). Never used directly in components.
2. **Semantic tokens** — purpose-named CSS variables (`--background`, `--surface`,
   `--text-primary`, `--primary`, `--danger`, …) that map to primitives. Tailwind
   utilities are generated from them via `@theme inline`, so feature code uses classes
   such as `bg-surface`, `text-ink-muted`, `border-border`, `bg-primary`.

Rules:
- Components use **semantic utilities only**. No hex values, no `bg-[#…]`, no primitive
  variables directly.
- A new color requires a documented role, contrast verification, and an update to this
  file — not a one-off class.
- Light theme only in MVP (ADR-022). The approved dark values are documented in §7 but
  intentionally not applied; activating them requires an ADR (see ADR-034).
- Brand identity: a single emerald hue. **Never** use the retired mint `#58C5A0`, and
  never introduce yellow, gold, orange, copper, blue, or cyan as brand accents (blue
  exists only as the semantic info/focus color).

## 2. Primitives (Light theme — implemented)

| Token | Hex | Description |
|---|---|---|
| `--paper` | `#F7F8F7` | Cool green-tinted ground |
| `--paper-deep` | `#ECEFEC` | Raised/secondary surfaces, hover |
| `--surface-white` | `#FFFFFF` | Cards, inputs, sheets |
| `--ink` | `#171C19` | Near-black primary text |
| `--ink-muted` | `#343D37` | Secondary text |
| `--ink-subtle` | `#616E65` | Placeholders, tertiary text (AA on all surfaces) |
| `--border` | `#DDE3DE` | Hairline dividers, input borders |
| `--border-strong` | `#829287` | Emphasized boundaries (≥3:1 non-text) |
| `--emerald` | `#176B55` | Brand primary |
| `--emerald-hover` | `#12563F` | Primary hover/active, accent-strong text |
| `--emerald-soft` | `#E3F0EA` | Selected rows, soft badges, selection highlight |
| `--forest` | `#10241D` | Deep ink-green neutral: full-bleed bands, auth aside, admin rail (ADR-035) |
| `--forest-raised` | `#17332A` | Raised blocks on forest (reserved) |
| `--on-forest` | `#F3F6F1` | Text/icons on forest |
| `--on-forest-muted` | `rgb(243 246 241 / 0.68)` | Secondary text on forest |
| `--forest-border` | `rgb(243 246 241 / 0.16)` | Hairlines on forest |
| `--success` | `#2C7549` | Success text/icon |
| `--success-soft` | `#E4F0E7` | Success badge background |
| `--warning` | `#8A5A12` | Warning text/icon (semantic, not brand) |
| `--warning-soft` | `#F7E9CF` | Warning badge background |
| `--danger` | `#B4443A` | Errors, destructive actions, overdue |
| `--danger-strong` | `#9A342C` | Destructive hover/active |
| `--danger-soft` | `#F8E5E2` | Error badge/alert background |
| `--info` | `#2B5F9A` | Information, focus ring (semantic, not brand) |
| `--info-soft` | `#E4ECF6` | Info badge background |
| `--disabled-bg` | `#ECEFEC` | Disabled control background |
| `--disabled-text` | `#8A968D` | Disabled label/icon |
| `--hover-overlay` | `rgb(23 28 25 / 0.06)` | Generic hover overlay on images/tiles |
| `--overlay` | `rgb(23 28 25 / 0.45)` | Modal backdrop |

The v1 `--amber`/`--amber-strong`/`--amber-soft` accent primitives were **removed**;
the amber hue survives only as the semantic warning color. Shadows use
`rgb(23 28 25 / …)`.

## 3. Semantic Tokens

| Semantic token | CSS variable | Value | Tailwind utilities | Use |
|---|---|---|---|---|
| Background | `--background` | `--paper` | `bg-background` | Page ground |
| Surface | `--surface` | `#FFFFFF` | `bg-surface` | Cards, inputs, list rows |
| Surface elevated | `--surface-elevated` | `--surface-white` (pair with `shadow-modal`) | `bg-surface-elevated` | Modals, sheets, dropdowns, toasts |
| Surface muted | `--surface-muted` | `--paper-deep` | `bg-surface-muted` | Secondary panels, hover, skeleton |
| Text primary | `--text-primary` | `--ink` | `text-ink` | Body, headings |
| Text secondary | `--text-secondary` | `--ink-muted` | `text-ink-muted` | Hints, captions, metadata |
| Text muted | `--text-muted` | `--ink-subtle` | `text-ink-subtle` | Placeholders, tertiary |
| Border | `--border` | `#DDE3DE` | `border-border` | Inputs, dividers, cards |
| Border strong | `--border-strong` | `#829287` | `border-border-strong` | Emphasized rules, boundaries that must self-identify |
| Primary | `--primary` | `--emerald` | `bg-primary`, `text-primary`, `border-primary` | Primary buttons, links, active nav |
| Primary hover | `--primary-hover` | `--emerald-hover` | `bg-primary-hover`, `text-primary-hover` | Hover/active, text on primary-soft |
| Primary soft | `--primary-soft` | `--emerald-soft` | `bg-primary-soft` | Selected states, soft badges |
| On primary | `--on-primary` | `#FFFFFF` | `text-on-primary` | Text/icon on primary fills |
| Secondary | `--secondary` | `--ink` | `text-secondary`, `bg-secondary` | Secondary emphasis, neutral actions |
| Secondary soft | `--secondary-soft` | `--paper-deep` | `bg-secondary-soft` | Secondary surfaces |
| Accent | `--accent` | `--emerald` | `bg-accent`, `border-accent` | Brand emphasis (same hue as primary by design) |
| Accent strong | `--accent-strong` | `--emerald-hover` | `text-accent-strong` | Accent text (e.g. rating stars, avatar fallback) |
| Accent soft | `--accent-soft` | `--emerald-soft` | `bg-accent-soft` | Accent badges, avatar fallback |
| Surface ink | `--surface-ink` | `--forest` | `bg-surface-ink`, `text-on-ink` | Full-bleed bands, auth aside, admin rail |
| Surface ink raised | `--surface-ink-raised` | `--forest-raised` | `bg-surface-ink-raised` | Raised blocks on forest (reserved) |
| Text on ink | `--text-on-ink` | `--on-forest` | `text-on-ink` | Primary text on forest |
| Text on ink muted | `--text-on-ink-muted` | `--on-forest-muted` | `text-on-ink-muted` | Secondary text on forest |
| Border on ink | `--border-on-ink` | `--forest-border` | `border-on-ink-border` | Hairlines on forest |
| Success | `--success` | `#2C7549` | `text-success`, `bg-success` | Positive states, on-time |
| Success soft | `--success-soft` | `#E4F0E7` | `bg-success-soft` | Success badges |
| Warning | `--warning` | `#8A5A12` | `text-warning` | Due soon, pending payment |
| Warning soft | `--warning-soft` | `#F7E9CF` | `bg-warning-soft` | Warning badges |
| Danger / Error | `--danger` | `#B4443A` | `text-danger`, `bg-danger`, `border-danger` | Errors, overdue, destructive |
| Danger strong | `--danger-strong` | `#9A342C` | `bg-danger-strong` | Destructive hover |
| Danger soft | `--danger-soft` | `#F8E5E2` | `bg-danger-soft` | Error alerts/badges |
| Information | `--info` | `#2B5F9A` | `text-info` | Informational alerts |
| Info soft | `--info-soft` | `#E4ECF6` | `bg-info-soft` | Info badges/alerts |
| Focus | `--focus-ring` | `#2B5F9A` | `outline-focus` | Focus ring (2 px, offset 2 px) |
| Hover | `--hover-overlay` | `rgb(23 28 25 / .06)` | `bg-hover` | Overlay hover on media/tiles |
| Disabled | `--disabled-bg` / `--disabled-text` | `#ECEFEC` / `#8A968D` | `bg-disabled`, `text-disabled-text` | Disabled controls |
| Overlay | `--overlay` | `rgb(23 28 25 / .45)` | `bg-overlay` | Backdrop behind modals |

`--secondary` exists for completeness (neutral emphasis). BSS has exactly one brand
hue (emerald `#176B55` light / `#28634F` dark). Do not add a second brand hue.

## 4. Contrast Verification

Measured WCAG 2.2 ratios (sRGB, relative luminance). Thresholds: normal text 4.5,
large text 3.0, non-text UI 3.0.

### Light theme (implemented)

| Pair | Ratio | Verdict |
|---|---|---|
| ink `#171C19` on paper `#F7F8F7` | 16.21 | AAA |
| ink on surface `#FFFFFF` | 17.26 | AAA |
| ink on raised `#ECEFEC` | 14.90 | AAA |
| ink-muted `#343D37` on paper | 10.56 | AAA |
| ink-muted on surface | 11.24 | AAA |
| ink-muted on raised | 9.70 | AAA |
| ink-subtle `#616E65` on paper | 5.02 | AA |
| ink-subtle on surface | 5.35 | AA |
| ink-subtle on raised | 4.62 | AA |
| white on emerald `#176B55` (primary buttons) | 6.42 | AA |
| emerald text on paper (links) | 6.03 | AA |
| emerald text on surface | 6.42 | AA |
| emerald text on raised | 5.54 | AA |
| white on emerald-hover `#12563F` | 8.65 | AAA |
| emerald-hover on emerald-soft | 7.38 | AAA |
| emerald on emerald-soft `#E3F0EA` (badges/avatar) | 5.48 | AA |
| ink on emerald-soft | 14.73 | AAA |
| success on paper | 5.26 | AA |
| success on surface | 5.60 | AA |
| white on success | 5.60 | AA |
| ink on success-soft | 13.72 | AAA |
| warning on paper | 5.55 | AA |
| warning on warning-soft | 4.93 | AA |
| danger on paper | 5.15 | AA |
| danger on surface | 5.49 | AA |
| white on danger | 5.49 | AA |
| white on danger-strong | 7.24 | AAA |
| ink on danger-soft | 13.25 | AAA |
| info on paper | 6.15 | AA |
| info on surface | 6.55 | AA |
| white on info | 6.55 | AA |
| focus ring on paper (non-text) | 6.15 | Pass 3.0 |
| border-strong `#829287` on paper (non-text) | 3.08 | Pass 3.0 |
| border-strong on surface (non-text) | 3.28 | Pass 3.0 |
| border `#DDE3DE` on paper / surface | 1.22 / 1.30 | Decorative only — cards also separate via surface vs background; do not rely on `--border` alone to identify a control |
| disabled-text on disabled-bg | 2.65 | Exempt (disabled), kept recognizable |
| on-forest `#F3F6F1` on forest `#10241D` | 14.91 | AAA |
| on-forest-muted (effective `#AAB3AD`) on forest | 7.55 | AAA |
| white on forest | 16.25 | AAA |
| emerald `#176B55` on forest | 2.53 | **Fail — never place emerald text/icons on forest** |

**Deviation log (v2):** `--ink-subtle` was set to `#616E65` (not a value from the
approved table, which lists only seven roles) so placeholders/tertiary text clear AA;
`--border-strong` `#829287` likewise extends the approved set to reach the 3:1 non-text
minimum. `--emerald-hover` `#12563F` is the darkest in-family step that keeps white
button text ≥4.5 on hover. All other values are verbatim from the approved palette.

### Dark theme (documented, NOT applied — ADR-022/ADR-034)

| Pair | Ratio | Verdict |
|---|---|---|
| d-ink `#F5F7F5` on d-bg `#101512` | 17.14 | AAA |
| d-ink on d-surface `#19221D` | 15.15 | AAA |
| d-ink on d-raised `#26332B` | 12.26 | AAA |
| d-ink-muted `#B8C2BB` on d-bg | 10.08 | AAA |
| d-ink-muted on d-surface | 8.91 | AAA |
| d-ink-muted on d-raised | 7.21 | AAA |
| white on d-emerald `#28634F` (buttons) | 7.03 | AAA |
| d-ink on d-emerald | 6.53 | AA |
| white on d-emerald-hover `#1E5140` | 9.11 | AAA |
| d-emerald on d-bg (non-text) | 2.63 | **Below 3.0 — dark-accent fills must carry white text or a border; never rely on the green alone** |
| d-border `#354239` on d-bg | 1.75 | Decorative only |

## 5. Usage Rules

- 60-30-10 distribution: neutrals dominate (background + surfaces), cards/containers
  structure the page, and emerald is reserved for primary actions and meaningful brand
  emphasis (~10%). Never use green as a large decorative fill.
- **Forest** (`--surface-ink`) is a neutral ground, not brand color: it may cover whole
  bands (footer, trust section, auth aside, admin rail) and carries `on-ink` text only.
  Do not place emerald text, links, or status colors directly on forest — use
  `on-ink` / `on-ink-muted`, and the `inverse`/`onDark` button variants.
- **Primary emerald** is for actionable elements only: primary button, links, active
  tab, selected nav. Do not use it for headings or large fills.
- The accent family is the **same emerald** (by design); there is no second brand hue.
  Amber/gold/orange/copper/blue/cyan are forbidden as brand accents; blue appears only
  as semantic info/focus.
- **Status colors** follow the mapping in `UI_GUIDELINES.md` §6. Never invent a status
  color. Always combine color with icon and Persian label.
- **Danger** is reserved for destructive actions, errors, and overdue. A danger button
  appears once per view; it never receives initial focus.
- **Borders** are 1 px and quiet. Do not simulate elevation with heavy borders.
- **Disabled** controls keep readable text and `not-allowed` cursor; they are exempt
  from contrast minimums but must remain recognizable.
- **Images**: place book covers on `surface-muted`; never tint user photos; use
  `hover-overlay` instead of filters.
- **Charts/admin**: use emerald for the primary series, `--ink-muted` for secondary,
  quiet grid lines; status colors only for semantic states.

## 6. State Tokens

| State | Treatment |
|---|---|
| Hover (filled primary) | `--primary-hover` background; no transform |
| Hover (surface) | `--surface-muted` background |
| Active/pressed | Same as hover; no scale |
| Focus visible | 2 px `--focus` outline, 2 px offset, always visible |
| Selected (nav/tab/row) | `--primary-soft` background + `--primary-hover` text |
| Disabled | `--disabled-bg` + `--disabled-text`, pointer-events none |
| Loading | Label retained + spinner; control stays disabled, no layout shift |
| Invalid | `--danger` border + message; focus ring remains `--focus` |

## 7. Dark Mode

Not in MVP (ADR-022). The approved dark tokens below are the **documented target** so a
future dark theme only remaps the semantic layer — no component changes (ADR-034).
Activating them (`[data-theme="dark"]` or media query, plus a toggle decision) requires
a new ADR and visual re-verification.

| Role | Dark token | Hex |
|---|---|---|
| Background | d-background | `#101512` |
| Surface | d-surface | `#19221D` |
| Surface raised / muted | d-surface-raised | `#26332B` |
| Text primary | d-text-primary | `#F5F7F5` |
| Text secondary | d-text-secondary | `#B8C2BB` |
| Brand accent | d-accent | `#28634F` |
| Border | d-border | `#354239` |

Derived (proposed at activation time): hover `#1E5140`, soft tint `#22352B`,
focus ring — keep a high-contrast ring (e.g. `#7FC0A8`) pending verification.
Caveat: `#28634F` on `#101512` is 2.63:1 — below the 3:1 non-text minimum — so on dark,
green UI must always pair with white text or a visible border.

## 8. Adding or Changing Colors

1. Propose a semantic role and usage.
2. Pick a primitive and verify contrast against `--background` and `--surface`.
3. Add the primitive and semantic mapping in `web/app/globals.css` (`:root` + `@theme`).
4. Update this document with values and measured ratios.
5. Run `npm run build` and visually check the living reference at `/design`.
