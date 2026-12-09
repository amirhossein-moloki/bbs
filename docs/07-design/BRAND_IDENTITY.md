# Brand Identity

Status: Approved · Date: 2026-12-09 · Binding with ADR-022; palette v2 per ADR-034
(supersedes the 2026-12-08 warm paper/olive/amber values).

## 1. Brand Core

**Promise:** "Your books keep working, and your neighbors can read them."
**Positioning:** The trusted local infrastructure for sharing physical books — not a shop,
not a social network, not a library replacement.
**Personality:** warm · trustworthy · literary · plain-spoken · quietly modern.
**Emotional target:** relief. The user should feel that the rules protect them, not that
the product is trying to impress them.

The brand never dramatizes money, never celebrates a payment, and never uses urgency
devices. The visual reward is clarity.

## 2. Name and Wordmark

- Name: **BSS** (Latin uppercase; no expansion or tagline lockup required). Domain TBD
  (OQ-01); never hardcode a hostname in visuals.
- Wordmark: typeset "BSS" in Vazirmatn Bold next to a 36 px forest tile holding a
  line-drawn open-book glyph (`on-ink`, stroke 1.6), plus the Persian tagline in caption
  size. The mark is a UI glyph, not a commissioned logo; no custom lettering.
- Monogram concept (asset TBD): a "B" whose counter suggests an open page. The current
  book glyph is the interim mark; replacing it with a real asset is a brand task, not a
  design-system change.
- Clear space: at least the height of the tile on all sides. Minimum size: 20 px height.
- Never stretch, outline, add gradients, place on photography, or recolor outside the
  documented palette.

## 3. Logo States

| Context | Treatment |
|---|---|
| Public header | Glyph tile + wordmark, ink on paper |
| Forest surfaces (footer, auth aside, admin rail) | `inverted`: translucent `on-ink` tile, `on-ink` wordmark |
| Favicon | Book glyph on paper square, forest/emerald |
| Loading / splash | Wordmark centered on paper background |
| Admin header | Inverted logo with "پنل مدیریت" label beside it, not merged |

## 4. Color as Identity

The palette is the strongest brand asset (full values in `COLOR_PALETTE.md`):

- **Paper** (`#F7F8F7`): the app's ground — a cool, near-white neutral with a faint
  green cast; neutrals dominate the interface (~60% background, ~30% surfaces).
- **Emerald** (`#176B55` light, `#28634F` dark): the single brand hue. Reserved for
  primary actions and meaningful emphasis (~10%); never large decorative fills.
- **Ink** (`#171C19`): near-black text; never pure `#000`.
- **Forest** (`#10241D`): the deep ink-green neutral used for full-bleed bands, the auth
  statement pane, and the admin rail. It is the brand's "evening reading room" surface —
  structural, not an accent; text on it is `on-ink`, never emerald.
- There is no second accent hue. The retired amber accent and the bright mint
  `#58C5A0` are both forbidden, as are yellow/gold/orange/copper/blue/cyan brand
  accents. Amber exists only as the semantic warning color, blue only as semantic
  info/focus.

Status colors (success/warning/danger/info) are functional, not decorative. They must
never be used to create brand moments.

## 5. Typography as Identity

Vazirmatn only (weights 400/500/700/900 available; use 400/500/700). It carries both
Persian and Latin, has a calm humanist tone, and renders numerals cleanly. No display
typeface for MVP; hierarchy is created by size, weight, and whitespace, not by a second
font family. Details in `TYPOGRAPHY.md`.

## 6. Iconography

- Library: `lucide-react`, 20 px default, 24 px for navigation/empty states, stroke 1.75.
- Icons are functional aids, never decoration; every icon-only control needs an
  `aria-label` and a tooltip on desktop.
- Directional icons (arrows, chevrons, "next") mirror in RTL. Non-directional icons
  (book, calendar, shield, message) never mirror.
- Status always pairs an icon with text; color alone is prohibited.
- Preferred metaphors: book, shelf, search, message, bell, calendar, shield, map-pin.

## 7. Imagery and Illustration

- **Book covers are user photos.** Present them at 3:4 with `object-fit: cover`, a neutral
  `--surface-muted` placeholder, and no decorative frames or rounded "polaroid" effects.
- **Illustration is rare.** Empty states use one-line illustrations (book, shelf, chat)
  in emerald/ink on paper; no characters, no mascots, no 3D.
- **No stock photography** in product flows. Marketing may use consented community photos
  with natural light; no handshakes, no fake diversity grids.
- **Screenshots** of the product are allowed on public pages but must show real UI, not
  mockups with invented features.

## 8. Voice and Tone

Persian, informal-but-polite ("شما"), short sentences, verbs first.

| Principle | Do | Don't |
|---|---|---|
| Consequences up front | «۲۰٬۰۰۰ تومان مشارکت؛ تا قبل از ثبت تحویل قابل استرداد است.» | «شرایط را مطالعه فرمایید.» |
| Plain words | «امانت», «صندوق جبران خسارت» | «اجاره», «بیمه», «خرید» |
| Calm errors | «کد صحیح نیست. ۲ تلاش باقی مانده است.» | «خطا! کد اشتباه است!» |
| No hype | «کتاب در امانت است» | «عالی! کتابت رسید!» |
| Respect privacy | «شمارهٔ شما فقط برای این امانت به اشتراک گذاشته می‌شود.» | «شماره تماس: ۰۹۱۲…» in chat |

All copy lives in `web/lib/copy.ts` once implemented; no user-facing literals in shared
components. Formatting rules (digits, dates, money) are in `TYPOGRAPHY.md` and
`UI_GUIDELINES.md`.

## 9. Brand in the Interface

- Header: wordmark + search + entry action. No tagline inside the app.
- Landing: one clear value sentence, search-first, then "how it works" in three steps.
- Admin: same palette, denser layout, explicit role banner. Admin is visibly the same
  product with more power, not a separate skin.
- Emails/SMS (future): plain text, brand name in first line, no marketing around
  custody codes. SMS templates are controlled by Melipayamak patterns (OQ-08).

## 10. Misuse

- Do not introduce purple/blue gradients, glassmorphism, neumorphism, or dark neon.
- Do not use emerald as a large background behind text, and never use the retired amber
  accent or mint `#58C5A0` anywhere.
- Do not add a second font, script type, or Persian calligraphy in UI chrome.
- Do not use illustrations to fill space or replace missing content.
- Do not use the wordmark as a link target inside forms or dialogs.
- Any brand asset deviation requires a design note and an update to this document.
