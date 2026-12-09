# Design Brief

Status: Approved for implementation · Owner: Design · Date: 2026-12-08
Related: ADR-022 (brand direction), ADR-031 (design foundation implementation).

## 1. What BSS Is

BSS is a Persian, RTL-first web marketplace where people in Tehran lend physical books
to each other for free. Trust is produced by structure, not by marketing: verified phones,
a message-reviewed request flow, two-sided SMS custody codes, deadlines, reminders, a
funded compensation mechanism, and public reputation. The 20,000 Toman participation fee
is the only money flow in the MVP and must never read as rent or purchase.

Design must make the custody chain feel simple and legible: who has the book, until when,
and what happens next. Every screen answers "what do I do now?" before "what else exists?".

## 2. Audiences and Intent

| Audience | Intent | Design consequence |
|---|---|---|
| Borrowers (students, young readers) | Find a book, borrow without friction, avoid scams | Fast search, honest photos, fee explained before payment, visible due date |
| Owners (collectors, families) | Lend with minimal effort and maximum safety | Three-photo listing, condition definitions, at-a-glance custody, code handover |
| Community partners | Vouch for the platform and explain it | Shareable public pages, clear rules, credible visual language |
| Support / reviewers / admins | Resolve cases quickly with audit trails | Dense but calm admin UI, timelines, role banners, masked data |

## 3. Brand Personality

- **Trustworthy, not bureaucratic.** Calm surfaces, explicit consequences, no alarmism.
- **Literary, not nostalgic.** Calm paper-like neutral ground and book metaphors used
  sparingly, no sepia kitsch, no faux leather, no script fonts.
- **Human, not cute.** Plain Persian, respectful "شما", no exclamation marks in errors.
- **Local, not provincial.** A modern Iranian product: Persian-first typography, Jalali
  dates, Persian digits, no Western e-commerce copy translated literally.
- **Quietly confident.** Emerald accents only where action or status truly matters.

## 4. Visual Direction

**Minimal library.** A near-white neutral background (`#F7F8F7`), white cards, a single
emerald brand hue (`#176B55`) for primary actions, generous whitespace, strong Persian
typography, and thin lines instead of heavy shadows or gradients. The interface should
feel like a well-organized reading room, not a storefront. (Palette v2, ADR-034.)

Rejected directions:
- Corporate blue SaaS: erases the cultural/reading identity and reads as generic fintech.
- Playful bookstore with saturated colors and illustrations everywhere: undermines trust
  around money and custody; competes with user photos.
- Dark editorial magazine: beautiful but fails mobile outdoor legibility and increases
  scope; not justified for MVP.

Dark mode is not part of the MVP (ADR-022). The semantic token layer is built so a future
dark theme can be added without touching component code; this is explicitly not scheduled.

## 5. Design Principles

1. **Custody first.** The loan's current state and next action are the loudest element on
   any loan-related screen. Status is always icon + text + color, never color alone.
2. **Explain at the moment of action.** Fee split, refund boundary, code direction, and
   cancellation consequences appear in the flow, not only in help pages.
3. **Money is boring.** No urgency tricks, no countdown animation, no celebratory
   confetti. Deadlines are facts with timestamps.
4. **One primary action per screen.** Secondary actions are visually quiet; destructive
   actions are separated and confirmed with typed consequences.
5. **Mobile is the product.** All critical flows (search, detail, request, payment, codes,
   chat) are designed at 360 px first; admin is desktop-first.
6. **RTL is structural.** Logical properties, mirrored icons where meaningful, bidi-safe
   codes and phone numbers. No "flip it later" styling.
7. **Accessible by default.** AA contrast, 44 px targets, visible focus, real labels,
   keyboard-complete flows.
8. **User content is the color.** Book photos and covers carry the visual richness; the
   chrome stays quiet and consistent.

## 6. Constraints

- Persian-only UI; Jalali dates; Persian digits; Toman display of integer IRR amounts.
- Single web app (no native), responsive 360–1440 px.
- Next.js App Router + TypeScript + Tailwind CSS (ADR-012); no additional UI framework.
- Vazirmatn self-hosted (OFL); no external font CDN dependencies.
- Performance: server-rendered public pages; skeletons instead of spinners for lists.
- Content authored by users: photos vary wildly in quality; the layout must survive ugly
  covers and missing avatars.
- Legal sensitivity: "صندوق جبران خسارت", never "بیمه"; "امانت", never "خرید/فروش".

## 7. Deliverables

| Document | Content |
|---|---|
| `BRAND_IDENTITY.md` | Personality, logo/wordmark, iconography, imagery, voice |
| `DESIGN_SYSTEM.md` | System architecture, token layers, governance, implementation map |
| `COLOR_PALETTE.md` | Primitive and semantic colors, contrast verification, state colors |
| `TYPOGRAPHY.md` | Vazirmatn setup, scale, RTL and numeric typography |
| `SPACING_AND_LAYOUT.md` | Spacing, containers, grids, radii, elevation, z-index |
| `COMPONENTS.md` | Component inventory with variants, states, behavior, accessibility |
| `UI_GUIDELINES.md` | Voice, forms, money/dates, empty states, critical actions, errors |
| `RESPONSIVE_DESIGN.md` | Breakpoints, navigation patterns, per-screen adaptation |
| `ACCESSIBILITY.md` | WCAG targets, keyboard, focus, live regions, testing |
| `PAGES.md` | Route inventory and per-page specification |
| `DESIGN_BRIEF.md` | This document |

Implementation: `web/app/globals.css` (tokens), `web/components/ui/*` (primitives),
`web/lib/format.ts` (money/date/digits), `web/app/design` (living reference, noindex).

## 8. Success Criteria

- A new page can be built using only documented tokens and components, with no new color,
  spacing, or type decisions.
- The loan detail screen communicates custody state and next action without explanation.
- All critical flows pass keyboard-only use and AA contrast.
- Visual QA at 360, 768, 1024, 1440 px shows no overflow, clipped RTL text, or broken
  bidi runs.
- No hardcoded hex colors, ad-hoc font sizes, or magic spacing values in feature code.
