# Color Palette

Status: Approved · Date: 2026-12-08 · Supersedes color values in the earlier DESIGN_SYSTEM
draft; direction unchanged (ADR-022).

## 1. Architecture

Two layers, one source of truth:

1. **Primitive tokens** — raw palette values on `:root` in `web/app/globals.css`
   (`--paper`, `--olive`, `--ink`, …). Never used directly in components.
2. **Semantic tokens** — purpose-named CSS variables (`--background`, `--surface`,
   `--text-primary`, `--primary`, `--danger`, …) that map to primitives. Tailwind
   utilities are generated from them via `@theme inline`, so feature code uses classes
   such as `bg-surface`, `text-ink-muted`, `border-border`, `bg-primary`.

Rules:
- Components use **semantic utilities only**. No hex values, no `bg-[#…]`, no primitive
  variables directly.
- A new color requires a documented role, contrast verification, and an update to this
  file — not a one-off class.
- Light theme only in MVP (ADR-022). A dark theme would remap the semantic layer; adding
  one requires a new ADR.

## 2. Primitives

| Token | Hex | Description |
|---|---|---|
| `--paper` | `#F6F1E7` | Warm paper ground |
| `--paper-deep` | `#EFE8D8` | Muted panels, hover surfaces |
| `--surface-white` | `#FFFFFF` | Cards, inputs, sheets |
| `--ink` | `#23211C` | Warm near-black |
| `--ink-muted` | `#6B6558` | Secondary text |
| `--ink-subtle` | `#9C9587` | Placeholders, disabled text, tertiary |
| `--border` | `#E2DAC8` | Hairline dividers, input borders |
| `--border-strong` | `#CFC4AB` | Emphasized dividers (rare) |
| `--olive` | `#4F6146` | Brand primary |
| `--olive-hover` | `#3F4E38` | Primary hover/active, text on olive-soft |
| `--olive-soft` | `#E7EBDF` | Selected rows, soft badges |
| `--amber` | `#C98A2E` | Brand accent (surfaces/icons only) |
| `--amber-strong` | `#8A5A12` | Amber-family text on light surfaces |
| `--amber-soft` | `#F7E9CF` | Accent badge background |
| `--success` | `#2C7549` | Success text/icon, success button |
| `--success-soft` | `#E4F0E7` | Success badge background |
| `--warning` | `#8A5A12` | Warning text/icon |
| `--warning-soft` | `#F7E9CF` | Warning badge background |
| `--danger` | `#B4443A` | Errors, destructive actions, overdue |
| `--danger-strong` | `#9A342C` | Destructive hover/active |
| `--danger-soft` | `#F8E5E2` | Error badge/alert background |
| `--info` | `#2B5F9A` | Information, focus ring on light |
| `--info-soft` | `#E4ECF6` | Info badge background |
| `--disabled-bg` | `#E9E4D8` | Disabled control background |
| `--disabled-text` | `#9C9587` | Disabled label/icon |
| `--hover-overlay` | `rgb(35 33 28 / 0.06)` | Generic hover overlay on images/tiles |
| `--overlay` | `rgb(35 33 28 / 0.45)` | Modal backdrop |

## 3. Semantic Tokens

| Semantic token | CSS variable | Value | Tailwind utilities | Use |
|---|---|---|---|---|
| Background | `--background` | `--paper` | `bg-background` | Page ground |
| Surface | `--surface` | `#FFFFFF` | `bg-surface` | Cards, inputs, list rows |
| Surface elevated | `--surface-elevated` | `--surface-white` (pair with `shadow-modal`) | `bg-surface-elevated` | Modals, sheets, dropdowns, toasts |
| Surface muted | `--surface-muted` | `--paper-deep` | `bg-surface-muted` | Secondary panels, hover, skeleton |
| Text primary | `--text-primary` | `--ink` | `text-ink` | Body, headings |
| Text secondary | `--text-secondary` | `--ink-muted` | `text-ink-muted` | Hints, captions, metadata |
| Text muted | `--text-muted` | `--ink-subtle` | `text-ink-subtle` | Placeholders, disabled, tertiary |
| Border | `--border` | `#E2DAC8` | `border-border` | Inputs, dividers, cards |
| Border strong | `--border-strong` | `#CFC4AB` | `border-border-strong` | Table headers, emphasized rules |
| Primary | `--primary` | `--olive` | `bg-primary`, `text-primary`, `border-primary` | Primary buttons, links, active nav |
| Primary hover | `--primary-hover` | `--olive-hover` | `bg-primary-hover`, `text-primary-hover` | Hover/active, text on primary-soft |
| Primary soft | `--primary-soft` | `--olive-soft` | `bg-primary-soft` | Selected states, soft badges |
| On primary | `--on-primary` | `#FFFFFF` | `text-on-primary` | Text/icon on primary fills |
| Secondary | `--secondary` | `--ink` | `text-secondary`, `bg-secondary` | Secondary emphasis, neutral actions |
| Secondary soft | `--secondary-soft` | `--paper-deep` | `bg-secondary-soft` | Secondary surfaces |
| Accent | `--accent` | `--amber` | `bg-accent`, `border-accent` | Highlights, "new", decorative only |
| Accent strong | `--accent-strong` | `--amber-strong` | `text-accent-strong` | Accent text on light surfaces |
| Accent soft | `--accent-soft` | `--amber-soft` | `bg-accent-soft` | Accent badges |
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
| Hover | `--hover-overlay` | `rgb(35 33 28 / .06)` | `bg-hover` | Overlay hover on media/tiles |
| Disabled | `--disabled-bg` / `--disabled-text` | `#E9E4D8` / `#9C9587` | `bg-disabled`, `text-disabled-text` | Disabled controls |
| Overlay | `--overlay` | `rgb(35 33 28 / .45)` | `bg-overlay` | Backdrop behind modals |

`--secondary` exists for completeness (neutral emphasis); BSS has one hue-led brand
(olive) and a functional accent (amber). Do not add a second brand hue.

## 4. Contrast Verification

Measured WCAG 2.x ratios (sRGB). Thresholds: normal text 4.5, large text 3.0,
non-text UI 3.0.

| Pair | Ratio | Verdict |
|---|---|---|
| ink on paper | 14.29 | AAA |
| ink on surface | 16.08 | AAA |
| ink-muted on paper | 5.14 | AA |
| ink-muted on surface | 5.79 | AA |
| ink-muted on surface-muted | 4.74 | AA |
| white on olive (buttons) | 6.71 | AA |
| olive text on paper | 5.96 | AA |
| olive text on surface | 6.71 | AA |
| olive-hover on olive-soft | 7.36 | AAA |
| ink on olive-soft | 13.28 | AAA |
| ink on amber (badge text) | 5.48 | AA |
| white on amber | 2.93 | **Fail — never use** |
| amber-strong on paper | 5.25 | AA |
| ink on amber-soft | 13.41 | AAA |
| success on paper | 4.98 | AA |
| success on surface | 5.60 | AA |
| white on success | 5.60 | AA |
| ink on success-soft | 13.72 | AAA |
| warning on paper | 5.25 | AA |
| ink on warning-soft | 13.41 | AAA |
| danger on paper | 4.87 | AA |
| danger on surface | 5.49 | AA |
| white on danger | 5.49 | AA |
| white on danger-strong | 7.24 | AAA |
| ink on danger-soft | 13.25 | AAA |
| info on paper | 5.82 | AA |
| info on surface | 6.55 | AA |
| white on info | 6.55 | AA |
| ink on info-soft | 13.50 | AAA |
| focus ring on paper | 5.82 | AA (non-text 3.0) |
| border on surface | 1.39 | Decorative only — do not rely on it as a control boundary |
| disabled-text on disabled-bg | 2.34 | Exempt (disabled controls), kept legible |

**Deviation log:** the earlier draft used success `#2F7D4F` (4.48 on paper — below AA) and
warning text `#B7791F` (3.23 on paper). Success was darkened to `#2C7549`; warning text
uses `#8A5A12`. Amber `#C98A2E` is retained for surfaces/icons only.

## 5. Usage Rules

- **Primary olive** is for actionable elements only: primary button, links, active tab,
  selected nav. Do not use it for headings or large fills.
- **Amber** marks "new/attention" and illustration; never body text, never a page
  background, never an error state.
- **Status colors** follow the mapping in `UI_GUIDELINES.md` §6. Never invent a status
  color. Always combine color with icon and Persian label.
- **Danger** is reserved for destructive actions, errors, and overdue. A danger button
  appears once per view; it never receives initial focus.
- **Borders** are 1 px and quiet. Do not simulate elevation with heavy borders.
- **Disabled** controls keep readable text and `not-allowed` cursor; they are exempt from
  contrast minimums but must remain recognizable.
- **Images**: place book covers on `surface-muted`; never tint user photos; use
  `hover-overlay` instead of filters.
- **Charts/admin**: use olive for primary series, amber for secondary, ink-muted grid
  lines; status colors only for semantic states.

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

Not in MVP (ADR-022). Reasons: mobile outdoor legibility is the primary context, admin
and public pages would double visual QA scope, and no user research justifies it. The
semantic layer is dark-ready: adding `[data-theme="dark"]` with remapped semantic
variables must not require component changes. A dark theme requires an ADR and contrast
re-verification.

## 8. Adding or Changing Colors

1. Propose a semantic role and usage.
2. Pick a primitive and verify contrast against `--background` and `--surface`.
3. Add the primitive and semantic mapping in `web/app/globals.css` (`:root` + `@theme`).
4. Update this document with values and measured ratios.
5. Run `npm run build` and visually check the living reference at `/design`.
