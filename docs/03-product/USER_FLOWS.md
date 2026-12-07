# User Flows

All flows are written for implementation. Screens referenced exist in `07-design/PAGES.md`.

---

## 1. Onboarding and Login

```mermaid
flowchart TD
  A[Open app] --> B{Session valid?}
  B -- Yes --> C{Profile complete?}
  B -- No --> D[Enter phone]
  D --> E[Receive OTP SMS]
  E --> F[Enter 6-digit code]
  F -->|wrong/expired| D
  F -->|valid <5 attempts| G{New user?}
  G -- Yes --> H[Enter display name + city]
  H --> I[Home / Dashboard]
  G -- No --> C
  C -- No --> H
  C -- Yes --> I
```

Rules: 5 wrong attempts invalidate; resend after 60 s; suspended → error page with support
contact; new users see an empty dashboard with "list a book" primary CTA.

---

## 2. Listing a Book

```mermaid
flowchart TD
  A[My books → Add] --> B[Fill title, author, category]
  B --> C[Condition + duration 15/30]
  C --> D[Upload 1–3 photos]
  D --> E[Optional description + value]
  E --> F{City set?}
  F -- No --> G[Set city]
  F -- Yes --> H[Publish]
  G --> H
  H --> I[Listing active; visible in search]
```

Owner can pause/resume. Edit is blocked while a loan is non-terminal on that book.

---

## 3. Discover, Request, Accept

```mermaid
flowchart TD
  A[Search / Browse] --> B[Book detail]
  B --> C{Available?}
  C -- No --> D[Show borrowed/unavailable]
  C -- Yes --> E[Request book]
  E --> F{Can request?}
  F -- No: limit/duplicate/own --> G[Show reason]
  F -- Yes --> H[Request pending + chat opened]
  H --> I[Owner reviews borrower stats]
  I --> J{Decision}
  J -- Reject --> K[Request rejected; chat read-only]
  J -- Accept --> L[Loan awaiting_payment; others expired]
```

Request expires in 48 h. Pending requests do not reserve the book.

---

## 4. Payment

```mermaid
flowchart TD
  A[Loan: awaiting_payment] --> B[Show fee breakdown: 20,000 T, fund/platform, refund policy]
  B --> C[Pay with Zibal]
  C --> D{Provider result}
  D -- Success + verify OK --> E[Loan awaiting_handover; ledger entries written]
  D -- Failed/Cancelled --> F[Retry until 24h deadline]
  F --> C
  F -->|deadline| G[Loan expired; book released]
```

Never trust the browser return alone; the server verifies. Duplicate callbacks are no-ops.

---

## 5. Handover (custody transfer)

```mermaid
sequenceDiagram
  participant O as Owner (app)
  participant S as BSS API
  participant M as Melipayamak
  participant B as Borrower (phone)

  O->>S: POST handover/start
  S->>S: create 6-digit code (HMAC)
  S->>M: send code SMS
  M->>B: "your handover code: ••••••"
  B-->>O: shows/reads code at meeting
  O->>S: POST handover/confirm {code}
  S-->>O: loan active; due date set
  S-->>B: in-app notification
```

Failure: wrong code → attempt count; 5 → invalidated; owner restarts after cooldown.
Only owner confirms; only borrower receives the code.

---

## 6. Active Loan and Return

```mermaid
sequenceDiagram
  participant B as Borrower
  participant S as BSS API
  participant M as Melipayamak
  participant O as Owner

  Note over S: Reminders D-2, D0; overdue D+3, D+7
  B->>S: POST return/start
  S->>M: send return code SMS
  M->>O: "your return code: ••••••"
  O-->>B: gives code at return meeting
  B->>S: POST return/confirm {code}
  S-->>B: loan completed
  S-->>O: loan completed
  Note over B,O: Ratings unlocked for 30 days
```

---

## 7. Renewal

```mermaid
flowchart TD
  A[Active loan before due date / ≤3 days overdue] --> B[Borrower requests renewal]
  B --> C[Owner notified]
  C -->|Approve| D[due_date += 15 days; count=1]
  C -->|Reject| E[No change; borrower notified]
  D --> F{Already renewed?}
  F -- Yes --> G[No further renewal]
```

---

## 8. Cancellation and Refund

```mermaid
flowchart TD
  A[Loan awaiting_payment or awaiting_handover] --> B{Participant cancels?}
  B -- No payment yet --> C[Loan cancelled; book released]
  B -- Paid, pre-handover --> D[Create refund pending]
  D --> E{Provider refund OK?}
  E -- Yes --> F[Payment refunded; reverse ledgers; loan cancelled]
  E -- No --> G[Retry x3 → manual_required → admin notified]
  H[Handover confirmed] --> I[No cancellation/refund]
```

---

## 9. Dispute

```mermaid
flowchart TD
  A[Participant on active/overdue or ≤7d after completion] --> B[Open dispute: type + description + ≤5 photos]
  B --> C[Counterparty + reviewers notified]
  C --> D[Reviewer opens case: under_review]
  D --> E{Decision}
  E -- No action --> F[resolved_no_action; parties notified]
  E -- Compensation ≤ cap --> G[resolved_compensated]
  G --> H[Admin records manual payout → fund ledger outflow]
  F --> I[Case closed]
  H --> I
```

---

## 10. Admin: Settings Change

```mermaid
flowchart TD
  A[Admin opens settings] --> B[Edit fee / split / cap / deadlines]
  B --> C[Validation ranges]
  C -->|invalid| D[Inline error; no save]
  C -->|valid| E[Save + audit entry with before/after]
  E --> F[New values apply to new payments only]
```

Existing payments keep their snapshotted split; settings never rewrite history.

---

## 11. Admin: Suspend User

```mermaid
flowchart TD
  A[Admin opens user] --> B[Suspend with reason]
  B --> C{Active obligations?}
  C -- Yes --> D[Block new actions; keep existing loans visible]
  C -- No --> E[Account suspended]
  D --> E
  E --> F[Audit entry; user sees suspension notice on next request]
```

---

## 12. Error and Recovery Patterns

| Situation | User sees | System does |
|---|---|---|
| OTP expired | "کد منقضی شده؛ ارسال مجدد" | New challenge allowed after cooldown |
| Book taken meanwhile | "این کتاب دیگر در دسترس نیست" | Request auto-cancelled with reason |
| Payment failed | "پرداخت ناموفق؛ دوباره تلاش کنید" | Keep loan until deadline; log attempt |
| Handover code wrong | "کد صحیح نیست (۲ تلاش باقی)" | Attempt count; invalidate at 5 |
| No-show at meeting | Cancel flow / dispute guidance | Refund if pre-handover |
| Return disputed | "پرونده در حال بررسی" | Dispute queue; SLA per ops |
| Admin blocked action | "دسترسی ندارید" | 403 + audit of denied attempt (admin only) |
