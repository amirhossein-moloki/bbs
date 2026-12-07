# User Personas

## P1 — Sara, the Student Borrower (primary demand)

- 22, university student in Tehran; moves between dorm and family home.
- Reads 2–4 books/month; budget is tight; buys used books when possible.
- Uses phone for everything; expects OTP login, no forms.
- Needs: find the exact book and a nearby owner; avoid scams; know the due date.
- Fears: paying a fee and never receiving the book; being blamed for existing damage.
- Success: book in hand within 3 days, clear due date, honest condition photos.
- Design implications: fast search, condition photos, clear fee explanation *before*
  payment, due-date reminders, refund guarantee before handover.

## P2 — Reza, the Collector Owner (primary supply)

- 41, engineer, has 300+ books; values them but many are unread for years.
- Motivated by helping readers and decluttering, not money.
- Hesitates: "What if it comes back damaged or never comes back?"
- Needs: proof of who has the book, due dates, reminders, a compensation path,
  minimal effort to list (photos from phone).
- Fears: losing a valuable book; disputes draining time.
- Success: lists in 3 minutes; sees custody status at a glance; gets book back on time.
- Design implications: 3-photo upload, condition enum, visible custody state, stats of
  borrowers, simple accept/reject, code-based handover.

## P3 — Nika, the Community Organizer (growth partner)

- 29, runs a book club / cultural page; organizes meetups.
- Wants a tool members can use; may seed 30–50 books.
- Needs: credibility, shareable public book pages, clear rules to explain to members.
- Success: members onboard without her hand-holding; she can point to "how it works".
- Design implications: shareable SEO pages, clear rules pages, simple onboarding.

## P4 — Milad, the Support Agent (internal)

- Part-time support; handles complaints, no-show coordination, damage reports.
- Needs: quick lookup by phone/book/loan; full custody timeline; dispute evidence;
  ability to mask/hide inappropriate content; no access to finances.
- Success: resolves a case in <10 minutes with an audit trail.
- Design implications: admin panel search, loan timeline view, role-based access,
  canned responses, no ledger access.

## P5 — Admin / Operator (internal)

- Product owner/ops lead; configures fee split, cap, deadlines; monitors fund balance.
- Needs: dashboards (loans, payments, refunds, disputes), settings, audit log,
  ledger reconciliation, ability to suspend abusive accounts.
- Design implications: settings UI, ledger views, audit trail, CSV export for finance.

## Anti-Personas

- Bulk resellers / commercial rental shops (not the target; no paid lending).
- Users expecting delivery (no logistics).
- Users wanting social networking features (chat is loan-scoped only).
