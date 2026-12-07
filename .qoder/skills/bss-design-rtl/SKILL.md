---
name: bss-design-rtl
description: BSS design system, Persian RTL UI, accessibility, and UX review. Use when designing or reviewing pages, layouts, components, copy, typography, Jalali dates, dashboards, forms, critical action screens, or accessibility in the BSS web app.
---

# BSS Design System & RTL UI

## Purpose
Keep every screen consistent with the BSS "library" visual language, Persian RTL
conventions, and safe UX for money and custody actions.

## Activation Conditions
Activate for new pages/components, visual or copy changes, layout/RTL issues,
accessibility work, admin dashboard design, empty/loading/error states, or design review
before shipping UI.

## Required Inputs
- Page inventory and purpose from `docs/07-design/PAGES.md`
- Tokens and component specs from `DESIGN_SYSTEM.md` / `COMPONENTS.md`
- Copy and interaction rules from `UI_GUIDELINES.md`
- Screenshot or running app for review

## Execution Guidelines
1. Use only defined tokens: paper `#F6F1E7`, olive `#4F6146`, amber `#C98A2E`, plus the
   documented neutrals; no dark mode.
2. Type: Vazirmatn; Persian digits for display; Jalali dates; RTL layout with logical
   properties (`ms-*`, `me-*`, `start/end`), never hardcoded left/right spacing.
3. Money display: Toman with thousands separators; raw IRR only in admin/debug contexts.
4. Critical actions (payment, handover, return, cancel, admin decision) require explicit
   confirmation dialogs stating consequences; never auto-confirm or optimistic-update.
5. Forms: labels above fields, inline Persian errors, disabled submit until valid, clear
   next step after success.
6. Accessibility: keyboard reachable, visible focus, labels tied to inputs, contrast AA,
   status not conveyed by color alone, `dir="rtl"` and `lang="fa"` on the document.
7. Status labels follow the table in UI_GUIDELINES; do not invent synonyms.
8. Admin screens: dense tables, filters, confirmed destructive actions, audited changes.

## Expected Outputs
- UI matching tokens, components, and copy guidelines
- Design review notes with concrete gaps and fixes
- Responsive behavior verified at mobile/tablet/desktop breakpoints

## Quality Checklist
- [ ] No off-token colors, spacing, or fonts
- [ ] RTL-correct spacing, icons, and alignment
- [ ] Persian copy, Jalali dates, Persian digits
- [ ] Loading, empty, error, and success states present
- [ ] Critical actions confirmed and reversible where specified
- [ ] Keyboard + screen-reader sanity check

## BSS-Specific Rules
- Public pages never show phone numbers, exact address, or private fields.
- Trust signals (ratings, completed loans) shown without shaming language.
- Legal pages (terms, privacy, lending rules, fund rules) use the legal layout.
- Figma source is TBD; treat the docs as the source of truth.

## References
- `docs/07-design/DESIGN_SYSTEM.md`, `UI_GUIDELINES.md`, `PAGES.md`, `COMPONENTS.md`
- `docs/03-product/USER_FLOWS.md`
