# Use Cases

Format: UC-ID, actors, preconditions, main flow, alternates, postconditions, related
features. “Non-terminal loan” as defined in SRS §2.

## UC-01 Register / Login
**Actors:** Visitor. **Pre:** none. **Post:** authenticated session; profile completed or prompted.
**Main:** enter phone → receive OTP → verify → create/load account → session cookie → profile gate.
**Alt:** wrong code ×5 (challenge invalid); resend cooldown; suspended account (denied).
**Features:** F-01, F-02.

## UC-02 List a Book
**Actors:** Owner. **Pre:** active profile. **Post:** active listing.
**Main:** fill required fields → upload 1–3 images → publish → appears in search.
**Alt:** invalid image; >3 images; >30 active listings.
**Features:** F-03.

## UC-03 Search and Open a Book
**Actors:** Visitor/borrower. **Pre:** none. **Post:** book detail viewed.
**Main:** search/filters → results → detail with owner stats, fee notice, availability.
**Alt:** no results (suggest filters reset); unavailable book (no request CTA).
**Features:** F-04, F-05.

## UC-04 Request a Book
**Actors:** Borrower. **Pre:** profile complete; <2 non-terminal loans. **Post:** pending request + conversation.
**Main:** request → confirmation → chat opened → owner notified.
**Alt:** own book; duplicate pending request; book not active; limit reached.
**Features:** F-06, F-18.

## UC-05 Accept a Request
**Actors:** Owner. **Pre:** request pending; book free. **Post:** loan `awaiting_payment`; other requests expired; book blocked.
**Main:** review borrower public stats → accept → system creates loan + payment deadline → notify.
**Alt:** reject (request closed); race with another acceptance (409, retry).
**Features:** F-07.

## UC-06 Pay Participation Fee
**Actors:** Borrower. **Pre:** loan `awaiting_payment`, within 24 h. **Post:** payment `paid`; loan `awaiting_handover`; ledgers appended.
**Main:** pay screen → Zibal → callback → server verify → success.
**Alt:** failed payment (retry); closed window (loan expires); duplicate callback (idempotent).
**Features:** F-08, F-20.

## UC-07 Confirm Handover
**Actors:** Owner, Borrower. **Pre:** loan `awaiting_handover`, paid. **Post:** loan `active`; due date set.
**Main:** owner starts → SMS to borrower → borrower reads code → owner enters → success.
**Alt:** wrong code; expired code; 5 attempts; borrower unreachable (owner cancels → refund).
**Features:** F-09, F-14.

## UC-08 Return a Book
**Actors:** Borrower, Owner. **Pre:** loan `active` (incl. overdue). **Post:** loan `completed`; stats updated; ratings unlocked.
**Main:** borrower starts → SMS to owner → borrower enters owner’s code → completed.
**Alt:** wrong/expired code; owner refuses code (open dispute).
**Features:** F-11, F-15.

## UC-09 Renew a Loan
**Actors:** Borrower, Owner. **Pre:** active, before/≤3 days after due, no prior renewal. **Post:** due_date extended 15 days.
**Main:** request → owner approves → due date updated → notifications.
**Alt:** owner rejects; second renewal blocked.
**Features:** F-12.

## UC-10 Cancel Before Handover
**Actors:** Borrower or Owner. **Pre:** `awaiting_payment` or `awaiting_handover`. **Post:** loan cancelled; book released; refund if paid.
**Main:** cancel → if paid create refund → reverse ledgers → notify.
**Alt:** handover already confirmed (denied); refund failure (manual queue).
**Features:** F-06, F-14.

## UC-11 Dispute Damage/Loss
**Actors:** Participant; Reviewer; Admin. **Pre:** active/overdue or ≤7 days after completion. **Post:** decision recorded; possible compensation.
**Main:** open with evidence → review → decide → (if compensation) admin records manual payout.
**Alt:** duplicate open case; evidence too many/invalid; cap exceeded (adjusted or rejected).
**Features:** F-16, F-20.

## UC-12 Rate a Counterparty
**Actors:** Participant. **Pre:** loan completed ≤30 days; not yet rated. **Post:** rating visible publicly.
**Main:** stars + optional comment → submit → stats refresh.
**Alt:** outside window; duplicate; comment hidden by admin later.
**Features:** F-15.

## UC-13 Chat About a Loan
**Actors:** Participants. **Pre:** request exists. **Post:** messages stored; delivered in real time.
**Main:** open conversation → send text → other party receives via WS (or REST fallback).
**Alt:** rejected/cancelled (read-only); message reported (support review).
**Features:** F-18.

## UC-14 Share Phone
**Actors:** Participant. **Pre:** request accepted. **Post:** number visible to counterparty for that loan.
**Main:** toggle share → counterparty sees number in loan page.
**Alt:** revoke; pre-acceptance attempt denied.
**Features:** F-21.

## UC-15 Admin Settings / Ledgers
**Actors:** Admin. **Pre:** admin role. **Post:** settings updated or ledger exported; audit written.
**Main:** open settings → change validated values → save → audit.
**Alt:** support attempts → 403; invalid range → inline error.
**Features:** F-19, F-20, F-22.

## UC-16 Suspend a User
**Actors:** Admin. **Pre:** admin role; user exists. **Post:** user blocked from new actions; obligations preserved.
**Main:** search user → suspend with reason → audit → notification on next attempt.
**Alt:** unsuspend; support attempt denied.
**Features:** F-19, F-22.

## UC-17 Force-Cancel a Loan (admin)
**Actors:** Admin. **Pre:** non-terminal loan. **Post:** loan cancelled; refund if paid pre-handover; audit.
**Main:** open loan → force-cancel with reason → system applies refund rules.
**Alt:** after handover (no refund; admin note required).
**Features:** F-19, F-14, F-22.

## UC-18 Session Refresh / Logout
**Actors:** Any authenticated user. **Pre:** valid refresh token. **Post:** new access token or revoked session.
**Main:** silent refresh on 401 → retry; logout → revoke row → clear cookies.
**Alt:** refresh reuse detected → all sessions revoked; expired refresh → re-login.
**Features:** F-01.

## UC-19 Receive Notifications
**Actors:** Any user. **Pre:** authenticated. **Post:** notifications read; SMS delivered where applicable.
**Main:** event occurs → in-app row (+SMS if critical) → unread badge → mark read.
**Alt:** SMS provider failure → logged; retry once; in-app remains source of truth.
**Features:** F-17.

## UC-20 Moderate Content
**Actors:** Support/Admin. **Pre:** role; reported content. **Post:** rating hidden or message reviewed; audit.
**Main:** open report → view context → hide/keep with reason.
**Alt:** no violation → keep; user appeal handled by support.
**Features:** F-15, F-18, F-19.

## Use Case → Feature Matrix

| UC | Features |
|---|---|
| 01 | F-01, F-02 |
| 02–03 | F-03–F-05 |
| 04–07 | F-06–F-09, F-14, F-18, F-21 |
| 08–12 | F-11–F-16 |
| 13–14 | F-18, F-21 |
| 15–17 | F-19, F-20, F-22 |
| 18–20 | F-01, F-17, F-19 |
