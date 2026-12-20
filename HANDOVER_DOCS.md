# MAGPIE — Technical Handover, MongoDB Schema & API Documentation

**Stack:** Node.js, Next.js (App Router), TypeScript, Tailwind CSS, MongoDB (Mongoose), Cloudflare R2  
**Owner:** MAGPIE (Full Source Code, Schema, GitHub Repo & API Docs)

---

## 1. Core MongoDB Collections (Schema Reference)

### A. Double-Entry Accounting
- **`ChartOfAccount`** (`src/models/ChartOfAccount.ts`)
  - Fields: `code` (unique), `name`, `type` (`asset | liability | equity | revenue | expense`), `subType`, `normalBalance` (`debit | credit`), `openingBalance`, `currentBalance`, `isSystem`, `isActive`
  - System Default Codes: `1010` Cash, `1020` Bank, `1030` MFS, `1100` Accounts Receivable, `1150` Supplier Advance, `1200` Inventory, `1500` Fixed Assets, `2010` Accounts Payable, `2050` Customer Advance, `2100` VAT/Tax Payable, `2200` Business Loans, `2250` Partner Personal Loans, `3010` Partner Capital, `3050` Partner Drawings, `3100` Retained Earnings, `3900` Opening Balance Equity, `4010` Sales Revenue, `4020` Other Income, `5010` COGS, `5020` Order Direct Expenses, `5100` Operating Expenses, `5200` VAT/Tax Expense.
- **`JournalEntry`** (`src/models/JournalEntry.ts`)
  - Enforces `Total Debit === Total Credit` inside MongoDB ACID Multi-Document Transactions.
  - Immutable once `posted` (`DELETE` blocked with HTTP 405). Corrections use exact counter-journal **Reversal Entries** (`status: 'reversed'`, `reversedByEntryId`, `reversesEntryId`, `reversalReason`).
- **`BankReconciliation`** (`src/models/BankReconciliation.ts`)
  - Matches bank statement closing balance against General Ledger book balance as of `statementDate`.
- **`FiscalYearClose`** (`src/models/FiscalYearClose.ts`)
  - Closes FY Revenue & Expense accounts into Retained Earnings (`3100`) and locks the fiscal year against backdated entries.

### B. Dynamic Partner Management
- **`Partner`** (`src/models/Partner.ts`): `partnerCode`, `joinedDate`, `inactiveDate` (exit/retirement), separate `profitSharePercent` & `lossSharePercent`, `capitalBalance`, `totalInvested`, `totalCapitalWithdrawn`, `totalProfitEarned`, `totalProfitPaid`, `totalLossAllocated`, `loanBalance`.
- **`PartnerShareHistory`** (`src/models/PartnerShareHistory.ts`): Locked `effectiveDate` snapshots ensuring future ratio changes never alter historical periods.
- **`PartnerTransaction`** (`src/models/PartnerTransaction.ts`): Separate `capital | profit | loan | withdrawal` ledgers with approval workflow (`pending | approved | rejected`), liquidity/liability safety validation on capital return, and auto-posted double-entry journals.
- **`ProfitDistribution`** (`src/models/ProfitDistribution.ts`): Pro-rata profit/loss distribution respecting `joinedDate`, `inactiveDate`, and `GlobalSettings.partnerPolicy.effectiveDateMode` (`joining_date` vs `next_accounting_period`), locked upon approval.

### C. Corporate Orders & Quotations (RFQ)
- **`CorporateOrder`** (`src/models/CorporateOrder.ts`): `orderCode`, `items` (with `deliveredQuantity`), `costEntries` (1st & 2nd Level Approval + Estimated vs Actual Cost & `costVariance`), `payments` (Partial/Advance/Final/Refund + Money Receipt codes), `deliveries` (Partial/Final Delivery + Challan codes), `attachments` (designs/images/POs), `cancellationReason`, `refundAmount`, `history` timeline.
- **`Quotation`** (`src/models/Quotation.ts`): `quotationCode`, `revisionNumber`, `revisions[]` snapshot history, `attachments[]`, `followUpDate`/`followUpNote`/`followUpStatus`, `convertedOrderId`, public Cloudflare Turnstile CAPTCHA + Admin Email Notification.

### D. Security & Immutable Audit
- **`ActivityLog`** (`src/models/ActivityLog.ts`): Permanent append-only audit log (no TTL auto-delete; Mongoose pre-hooks block updates and deletes).

---

## 2. REST API Endpoints Reference

| Module | Method & Endpoint | Purpose |
| :--- | :--- | :--- |
| **Chart of Accounts** | `GET / POST / PATCH /api/admin/accounting/coa` | List/seed COA, create & update accounts |
| **Journal & GL** | `GET / POST /api/admin/accounting/journals` | Post double-entry journals (`Opening Balance`, `VAT`, `Manual`) & query General Ledger (`?accountId=`) |
| **Journal Reversal** | `POST /api/admin/accounting/journals/[id]/reverse` | Post mirror reversal entry with mandatory reason |
| **Statements** | `GET /api/admin/accounting/statements` | Trial Balance, Profit & Loss, Balance Sheet, Cash Flow Statement |
| **Bank Reconciliation** | `GET / POST /api/admin/accounting/bank-reconciliation` | Reconcile bank statement vs book balance |
| **Year Closing** | `GET / POST /api/admin/accounting/year-closing` | Close & lock fiscal year into Retained Earnings |
| **Partner Statement** | `GET /api/admin/partners/[id]/statement` | Separate Capital, Profit & Personal Loan statements + Liquidity Check |
| **Corporate Order Ops** | `POST /api/admin/corporate-orders/[id]/actions` | `add_cost_entry`, `approve_cost_entry` (L1/L2), `add_payment`, `add_delivery`, `add_attachment`, `cancel_and_refund` |
| **Quotation (Public)** | `GET / POST /api/quotations` | Track RFQ, submit RFQ with Turnstile CAPTCHA + Admin Email Notification |
| **Quotation (Admin)** | `GET / PATCH / POST /api/admin/quotations` | List/Filter Follow-ups, Revise (`v1/v2/...`), One-Click `convert_to_order` |

---

## 3. Database & Storage Separation
- **MongoDB Atlas:** Stores all business & accounting data. Admins can export reports/ledgers as **CSV / Excel** directly from the Dashboard & Accounting pages whenever needed.
- **Cloudflare R2:** Dedicated strictly for **Images & Media assets**.
