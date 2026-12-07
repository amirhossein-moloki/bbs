# Glossary

| Term (EN) | Persian | Definition |
|---|---|---|
| BSS | — | Project/brand name. Domain TBD. |
| Borrower | امانت‌گیرنده | User who requests and receives a book. |
| Owner / Lender | صاحب کتاب | User who lists a book and lends it. |
| Loan | امانت | One custody cycle of a book from handover to return. |
| Loan request | درخواست امانت | Borrower's application to a specific listed book. |
| Listing / Book | کتاب ثبت‌شده | A physical copy listed for lending; one listing = one copy. |
| Participation fee | مشارکت | Fixed 20,000 Toman (200,000 IRR) paid by borrower per loan. |
| Compensation fund | صندوق جبران خسارت | Separate fund for verified damage/loss, ledgered independently. |
| Fund share | سهم صندوق | Percent of the participation fee credited to the fund (default 75%). |
| Platform share | کارمزد پلتفرم | Remainder credited to platform operating revenue (default 25%). |
| Handover code | کد تحویل | 6-digit code sent to borrower, entered by owner to confirm delivery. |
| Return code | کد بازگشت | 6-digit code sent to owner, entered by borrower to confirm return. |
| Custody chain | زنجیره امانت | Evidence trail: request → payment → handover code → return code. |
| Condition | وضعیت ظاهری | Book condition enum: new, good, fair, damaged. |
| On-time return | بازگشت به‌موقع | Return confirmed on or before due date (Jalali day). |
| Overdue | تأخیر | Active loan whose due date has passed. |
| Renewal | تمدید | One-time 15-day extension approved by the owner. |
| Dispute | اختلاف | Filed case (damage/loss/other) with evidence, decided by an admin role. |
| Compensation cap | سقف جبران | Maximum fund payout per incident (default 1,000,000 T). |
| Trust stats | سوابق اعتبار | Public aggregates: completed loans, on-time, late, damages, lost, rating. |
| Suspension | مسدودی | Admin action blocking a user from lending/borrowing. |
| Support role | پشتیبان | Admin panel role: read-only operational access, no finance. |
| Dispute reviewer | بازبین اختلاف | Admin panel role: dispute queue and decisions, no finance edits. |
| Admin | مدیر | Full access including settings and ledgers. |
| IRR | ریال | Storage currency unit; 1 Toman = 10 IRR. |
| Zibal | زیبال | Iranian payment gateway provider. |
| Melipayamak | ملی‌پیامک | Iranian SMS provider. |
| OTP | کد یک‌بارمصرف | One-time password for login and custody confirmation. |
| Jalali date | تاریخ شمسی | Persian calendar used in all UI dates. |
| RTL | راست‌به‌چپ | Right-to-left layout direction. |
| Conversation | گفتگو | Chat thread bound one-to-one to a loan request. |
| Ledger entry | سند دفتر کل | Append-only financial record in fund or platform ledger. |
| Manual payout | پرداخت دستی | Compensation paid outside the system, recorded by admin after decision. |
| P0/P1/P2 | — | Task priorities: blocking MVP / MVP important / post-MVP. |
