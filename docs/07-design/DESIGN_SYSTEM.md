# Design System

Visual direction: **minimal library** — paper-like warmth, olive primary, amber accent,
generous whitespace, calm typography. Persian RTL, mobile-first.

## 1. Brand

- Name: **BSS** (Persian wordmark: BSS). Domain TBD.
- Tone: warm, trustworthy, literary, non-commercial.
- Logo: monogram "B" formed like an open book page (design asset TBD).

## 2. Color Tokens

| Token | Hex | Use |
|---|---|---|
| `--paper` | `#F6F1E7` | app background |
| `--surface` | `#FFFFFF` | cards, inputs |
| `--surface-muted` | `#EFE8D8` | secondary panels, hover |
| `--ink` | `#23211C` | primary text |
| `--ink-muted` | `#6B6558` | secondary text |
| `--border` | `#E2DAC8` | dividers, input borders |
| `--olive` | `#4F6146` | primary actions, links |
| `--olive-hover` | `#3F4E38` | hover/active |
| `--olive-soft` | `#E7EBDF` | selected backgrounds, badges |
| `--amber` | `#C98A2E` | accent, highlights, “new” |
| `--success` | `#2F7D4F` | success states, on-time |
| `--warning` | `#B7791F` | warnings, due soon |
| `--danger` | `#B4443A` | errors, destructive, overdue |
| `--focus` | `#2B5F9A` | focus rings (contrast-safe) |

Contrast: body text on `--paper`/`--surface` ≥ 7:1; muted ≥ 4.5:1; never rely on color alone.

## 3. Typography

- Font: **Vazirmatn** (self-hosted, weights 400/500/700).
- Base: 16px, line-height 1.8 for Persian body.
- Scale: 12 (caption), 14 (small), 16 (body), 18 (lead), 24 (h3), 32 (h2), 40 (h1).
- Headings: weight 700, line-height 1.4, `letter-spacing: 0`.
- Numbers: Persian digits in UI (`fa-IR`); inputs accept Latin/Persian digits.
- Currency: `۲۰٬۰۰۰ تومان` (thin/regular space per `fa-IR` Intl formatting).
- Dates: Jalali `۱۴۰۵/۰۹/۱۶` long form `۱۶ آذر ۱۴۰۵`; relative time for chat (`۲ دقیقه پیش`).

## 4. Spacing, Radius, Elevation

- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64.
- Container max width: 1120px; content column 720px for reading pages.
- Radius: 8 (inputs), 12 (cards), 999 (pills).
- Shadow: `0 1px 2px rgba(35,33,28,.06)`, `0 8px 24px rgba(35,33,28,.08)` for modals.
- Borders: 1px `--border`; avoid heavy shadows.

## 5. Layout and RTL

- RTL layout: logical properties (`margin-inline-start`), no hard-coded left/right.
- Mobile grid: 4 px gutters 16; cards full width; bottom tab bar on app screens.
- Desktop: 12-column grid; sidebar for app nav (≥1024px); table views in admin.
- Tables in admin: sticky header, zebra rows, row actions aligned to start.

## 6. Iconography

- lucide-react, 20/24px, stroke 1.75; always paired with text for destructive actions.
- Use recognizable icons: search, book, message, bell, map-pin, calendar, shield.

## 7. Components (tokens-level)

| Component | States | Notes |
|---|---|---|
| Button | primary, secondary, ghost, danger; default/hover/active/disabled/loading | Min height 44px |
| Input / Textarea | default, focus, error, disabled, read-only | Label above, hint/error below |
| Select / Combobox | default, open, searchable | City/category |
| Card | base, interactive | Book cards with cover ratio 3:4 |
| Badge | neutral, success, warning, danger, olive-soft | Status labels |
| Tabs | underline (RTL aligned) | Loan detail sections |
| Modal / Sheet | confirm, form | Mobile sheet slides from bottom |
| Toast | success, error, info | Top-center, auto-dismiss 4s |
| Skeleton | text, card, table-row | No spinners for list loads |
| EmptyState | icon + title + hint + action | Every list defines one |
| Stepper | loan stages | Visual custody progress |
| CodeInput | 6 digits, RTL numeric | Paste-friendly, auto-submit |
| Avatar | initials fallback | Deterministic color from ID |
| Rating | display + input (stars) | Accessible radio group |
| DateBadge | normal, due-soon, overdue | Color + icon + text |
| Timeline | vertical events | Loan custody history |

## 8. Motion

- 150–200ms ease-out for hover/focus; 250ms for sheets/modals.
- Respect `prefers-reduced-motion`: disable transforms, keep opacity.
- No looping animations except subtle skeleton shimmer.

## 9. Accessibility

- WCAG 2.1 AA; keyboard navigable; visible `--focus` ring 2px offset 2px.
- Form labels always visible (no placeholder-only).
- Error text linked via `aria-describedby`; toasts `aria-live=polite`.
- Images have alt text (book title); decorative icons `aria-hidden`.
- Minimum touch target 44×44; body text ≥16px mobile.
- Color-blind safe status: icon + text, not color alone.

## 10. Illustration and Imagery

- Empty states use simple line illustrations (book, shelf, chat) in olive/amber.
- Book covers are user photos; maintain 3:4 with `object-fit: cover`, neutral placeholder.
- No stock photography in core flows; marketing pages may use community photos with consent.

## 11. Dark Mode

Not in MVP (ADR-022). Tokens structured to allow future dark theme.

## 12. Design File

Figma file TBD; this document is normative for implementation. Any deviation requires a
design note and an update here.
