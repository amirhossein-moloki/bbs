# Brand Identity

Status: Approved · Date: 2026-12-08 · Binding with ADR-022.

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
- Wordmark: typeset "BSS" in Vazirmatn Bold, letter-spacing `0.18em`, olive `--primary`
  on paper. No custom lettering until a real logo is commissioned.
- Monogram concept (asset TBD): a "B" whose counter suggests an open page. Listed as a
  concept only; the text wordmark is normative until an asset exists.
- Clear space: at least the height of the "B" on all sides. Minimum size: 20 px height.
- Never stretch, outline, add gradients, place on photography, or recolor outside the
  documented palette.

## 3. Logo States

| Context | Treatment |
|---|---|
| Public header | Wordmark, olive, 20 px tall |
| App sidebar (collapsed) | Monogram or "B" placeholder in olive |
| Favicon | "B" on paper square, olive |
| Loading / splash | Wordmark centered on paper background |
| Admin header | Wordmark with "پنل مدیریت" label beside it, not merged |

## 4. Color as Identity

The palette is the strongest brand asset (full values in `COLOR_PALETTE.md`):

- **Paper** (`#F6F1E7`): the app's ground; signals calm and print culture.
- **Olive** (`#4F6146`): primary actions and identity; mature, natural, not corporate.
- **Amber** (`#C98A2E`): accent for "new", highlights, and warmth; never a background for
  body text.
- **Ink** (`#23211C`): near-black warm text; never pure `#000`.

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
  in olive/amber on paper; no characters, no mascots, no 3D.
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
- Do not use amber as a large background behind text.
- Do not add a second font, script type, or Persian calligraphy in UI chrome.
- Do not use illustrations to fill space or replace missing content.
- Do not use the wordmark as a link target inside forms or dialogs.
- Any brand asset deviation requires a design note and an update to this document.
