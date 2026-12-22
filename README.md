# MAGPIE — Corporate Gift Items Website & Enterprise Business Management System

**Built For:** MAGPIE  
**Developed By:** [Jia Pixel](https://www.jiapixel.com)  
**Tech Stack:** Next.js 16 (App Router) • TypeScript • Tailwind CSS • shadcn/ui • MongoDB (ACID Multi-Document Transactions) • Cloudflare R2 & CDN • Vercel Serverless Cloud

---

## Overview

**MAGPIE** is a modern, SEO-optimized, fully responsive **Corporate Gift Items Storefront** combined with a centralized **Enterprise Business Management & Double-Entry ERP System**.

Designed specifically for corporate gifting, custom merchandising, and B2B procurement workflows, MAGPIE unifies public product discovery, Request for Quotation (RFQ), corporate order lifecycle tracking, unlimited dynamic partner accounting, and full **Double-Entry Financial Accounting** into one audit-safe platform.

### Core Architectural Guarantees
- **MongoDB Multi-Document ACID Transactions:** Every double-entry journal, partner capital/profit entry, and corporate order financial transaction is committed atomically (`Total Debit === Total Credit`).
- **No Hard Delete on Financials:** Approved accounting and partner records cannot be deleted; corrections are recorded via immutable **Reversal / Adjustment Entries** to preserve a complete audit trail.
- **Unlimited Dynamic Partner Scalability:** Add, edit, activate, or retire any number of partners without code changes while keeping historical ratios, capital balances, and past profit distributions 100% untouched.
- **Dynamic Visual System & CMS:** Theme palette, typography, hero sliders, editorial showcase sections, portfolio projects, FAQs, and catalog content are managed directly from the Admin Panel.

---

## Core Modules & Features

### 1. Full Double-Entry Accounting System (`/admin/accounting`)
- **Chart of Accounts (COA):** Standardized & customizable accounts across Assets, Liabilities, Equity/Capital, Revenue/Income, and Expenses.
- **Journal Entries & General Ledger (GL):** Automated and manual double-entry journals with strict `Debit = Credit` enforcement and account-level ledger drilldowns.
- **Financial Statements:**
  - **Trial Balance**
  - **Profit & Loss Statement (Income Statement)**
  - **Balance Sheet** (`Assets = Liabilities + Equity`)
  - **Cash Flow Statement** (Operating, Investing & Financing activities)
- **Opening Balance Entry:** Record initial balances for Cash, Bank, Receivables, Payables, Partner Capital, and Loans at system onboarding.
- **Bank Reconciliation:** Match internal bank ledger entries against real bank statements.
- **Customer & Supplier Advances:** Track Customer Advances (Liability) and Supplier Advances (Asset) in dedicated accounts.
- **Partial & Multiple Payments:** Record multi-installment receipts and disbursements against any corporate order or supplier bill.
- **VAT / Tax & Adjustments:** Built-in VAT/Tax handling and adjustment journal entries.
- **Financial Year Closing:** Close fiscal periods into Retained Earnings / Partner Equity and lock closed periods.
- **Audit-Safe Reversals:** Immutable financial entries with one-click reversal/adjustment workflows.

---

### 2. Dynamic Partner Management (`/admin/partners`, `/admin/partner-ledger`, `/admin/profit-distribution`)
- **Unlimited Partner Support:** Register unlimited partners with optional profile photos, NID, designation, joining date, and retirement/exit date.
- **Effective-Date Profit & Loss Sharing Ratios:** Define separate **Profit %** and **Loss %** for every active partner (strictly validated to total **100%**). Configurable effective-date rule (Exact Joining Date / Pro-rata or Next Accounting Period).
- **Immutable Ratio History:** Every ratio update is locked with its Effective Date and reason so historical distributions never shift.
- **Strictly Separated Partner Ledgers & Printable Statements (`/admin/partners/[id]/statement`):**
  - **Capital Balance Statement** (Initial/Additional Investments, Capital Withdrawals, Capital Returns)
  - **Profit Balance Statement** (Profit Earned, Loss Allocated, Profit Paid, Due Profit Payable)
  - **Partner Personal Loan vs. Business Loan** tracked separately
- **Multi-Level Approval & Liquidity Safety Check:** Partner investments, withdrawals, and capital returns require approval. Before returning capital, the system automatically checks **Available Cash/Bank Balance** against **Outstanding Liabilities** (Payables, Loans, Customer Advances).
- **Locked Profit Distributions:** Once a period's profit distribution is approved, it is permanently locked.

---

### 3. Corporate Order Management (`/admin/corporate-orders`, `/admin/orders`, `/admin/chalans`, `/admin/bills`)
- **Full Order Lifecycle:** Track orders across `Draft`, `Confirmed`, `In Production`, `Partially Delivered`, `Delivered`, `Completed`, and `Cancelled`.
- **Per-Order Costing & 2nd-Level Approval:** Log line-item expenses per order (Design, Printing, Packaging, Transport, Raw Materials) with a 2nd-level approval workflow.
- **Estimated vs. Actual Cost Variance:** Compare budgeted/estimated cost against actual incurred expenses for accurate per-order profitability.
- **Partial Delivery & Partial Payment Tracking:** Deliver large corporate orders in multiple batches with date-wise receivable and advance tracking.
- **Cancellation & Refund Reversals:** Automatically reverse accounting entries on order cancellations/refunds.
- **Supplier Purchases & Bills:** Manage supplier bills, advances, and due payments linked to corporate orders.
- **Branded Print-Ready PDF Generators:**
  - **Order Invoice PDF**
  - **Money Receipt PDF**
  - **Delivery Challan PDF** (Partial & Full deliveries)
- **Attachments & Timeline:** Attach artwork, logo files, PO copies, and review a complete chronological transaction & status history.

---

### 4. Corporate Gift Items Website & Quotation (RFQ) System
- **Responsive Corporate Storefront:** Home, About Us (`/about`), Product Catalog (`/shop`, `/catalog`), Services (`/service`), Portfolio (`/portfolio`), Blog (`/blog`), FAQ (`/faq`), and Contact Us (`/contact`).
- **Dynamic Storefront CMS:** Manage Hero Sliders, Editorial Scroll & Portfolio Showcases, Banners, Categories, Products (Featured, New Arrivals, Flash Sales), Portfolio Projects (`/admin/portfolio`), Testimonials, and FAQs directly from the dashboard or inline storefront controls.
- **Quotation (RFQ) Management (`/request-quotation`, `/admin/quotations`):**
  - Branded **Quotation PDF Generator**
  - **Revision History (`v1`, `v2`, `v3`...)** during client negotiations
  - **One-Click Order Creation** from an approved quotation
  - Logo, product image, and specification file attachments
  - Customer inquiry follow-up reminders
- **Notifications, SEO & Security:** Automated Admin Email notifications, direct WhatsApp communication, per-page SEO metadata + Sitemap + JSON-LD, Google Analytics (GA4) & Search Console support, and **Cloudflare Turnstile** CAPTCHA spam protection.

---

### 5. Unified Omnichannel Chat Inbox (`/admin/inbox`)
- **All Channels in One Inbox:** Website Live Chat, Facebook Messenger, Facebook Page Comments, Instagram DM, and WhatsApp.
- **AI Auto-Reply with Manual Override:** Automated AI responses with one-click Pause/Resume per conversation.
- **CRM & Direct Order Creation:** Customer profiles, tags, internal notes, media/voice attachments, and direct order creation from chat.

---

### 6. Executive Dashboard, Reports & Export (`/admin/dashboard`, `/admin/magpie-reports`)
- **Real-Time KPIs:** Total Sales, Purchases, Expenses, Net Profit, Cash & Bank Balances, Customer Receivables, and Supplier Payables.
- **Partner & Order Analytics:** Partner-wise Capital/Profit/Loan summaries and Order-wise Estimated vs. Actual Profit/Loss reports.
- **Exportable Reports:** Daily, Monthly, and Yearly financial reports exportable to **PDF** and **CSV/Excel**.

---

### 7. Security, RBAC & Immutable Audit Log (`/admin/activity-logs`, `/admin/users`)
- **Role-Based Access Control (RBAC):** Dedicated permissions for `super_admin`, `admin`, `partner`, `accountant`, `staff`, and `user`.
- **Immutable Audit Logs:** Permanent, tamper-proof tracking of critical actions, approvals, user identity, IP address, and before/after diffs.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Framework** | Next.js 16 (App Router, React 19, TypeScript) |
| **Styling & UI** | Tailwind CSS, shadcn/ui (Radix / Base UI), Lucide Icons, Sonner, SweetAlert2 |
| **Database** | MongoDB Atlas & Mongoose (ACID Multi-Document Transactions) |
| **Authentication** | NextAuth.js (Auth.js v5) — Credentials & Google OAuth |
| **Media & CDN** | Cloudflare R2 Object Storage + Cloudflare CDN & Turnstile |
| **Hosting** | Vercel Serverless Cloud |
| **Charts & PDF** | Recharts, jsPDF / Print-ready Financial & Order Statements |

---

## Local Setup & Installation

### 1. Clone the Repository
```bash
git clone https://github.com/MdImranHossen01/Magpie.git
cd Magpie
```

### 2. Install Dependencies
Requires **Node.js 18.17+** (Node 20 LTS recommended):
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env.local` file in the root directory:

```env
# Database
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/magpie?retryWrites=true&w=majority

# NextAuth / Auth.js
AUTH_SECRET=your_random_secret_min_32_chars
NEXTAUTH_SECRET=your_random_secret_min_32_chars
NEXTAUTH_URL=http://localhost:3000
AUTH_TRUST_HOST=true

# Google OAuth (Optional)
AUTH_GOOGLE_ID=your_google_client_id
AUTH_GOOGLE_SECRET=your_google_client_secret

# Storefront Configuration
NEXT_PUBLIC_STORE_NAME=MAGPIE
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Cloudflare R2 Media Storage
R2_ACCOUNT_ID=your_r2_account_id
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_BUCKET_NAME=your_r2_bucket
NEXT_PUBLIC_R2_PUBLIC_URL=https://pub-xxx.r2.dev

# Cloudflare Turnstile (CAPTCHA)
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your_turnstile_site_key
TURNSTILE_SECRET_KEY=your_turnstile_secret_key

# Email SMTP Notifications
EMAIL_USER=your_email@domain.com
EMAIL_PASS=your_smtp_app_password

# Security
ENCRYPTION_KEY=your_exact_32_character_encryption_key
```

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Production Build
```bash
npm run build
npm start
```

---

## Documentation & Handover

- Detailed commercial & functional specification: [PROPOSAL.md](./PROPOSAL.md)
- **Full Ownership:** Complete Source Code, GitHub Repository, Database Schema, and Deployment Configuration handed over to **MAGPIE**.

---

**Developed & Maintained by [Jia Pixel](https://www.jiapixel.com)**
