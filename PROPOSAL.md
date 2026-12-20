# 🚀 Project Proposal: MAGPIE — Corporate Gift Items Website & Enterprise Business Management System

**Prepared For:** MAGPIE  
**Prepared By:** Jia Pixel ([www.jiapixel.com](https://www.jiapixel.com))  
**Technology Stack:** Node.js, Next.js (App Router), TypeScript & MongoDB (ACID Multi-Document Transactions + Double-Entry Ledger Engine)

---

## ১. প্রজেক্ট ওভারভিউ (Executive Summary)

**MAGPIE**-এর জন্য একটি আধুনিক, সুপার-ফাস্ট, SEO-অপ্টিমাইজড ও সম্পূর্ণ Responsive **Corporate Gift Items Website**-এর পাশাপাশি একটি কেন্দ্রীয় **Double-Entry Accounting, Dynamic Partner Management, Corporate Order & Quotation (RFQ) Management System** তৈরি করা হবে।

এই সিস্টেমের মূল লক্ষ্য হলো — MAGPIE-এর পাবলিক প্রোডাক্ট ক্যাটালগ, কাস্টমার কোটেশন (RFQ), কর্পোরেট অর্ডার লাইফসাইকেল, ডায়নামিক পার্টনার শেয়ারিং এবং পূর্ণাঙ্গ **Double-Entry Financial Accounting** একটি মাত্র কেন্দ্রীয় অ্যাডমিন প্যানেল থেকে ১০০% নির্ভুল ও স্বচ্ছভাবে পরিচালনা করা।

**বিশেষ স্থাপত্য (Future-Proof & Audit-Safe Architecture):**
- **MongoDB + ACID Transactions:** ক্লায়েন্টের সম্মতি অনুযায়ী সিস্টেমটি **MongoDB** ডেটাবেজে তৈরি করা হবে, যেখানে প্রতিটি ডাবল-এন্ট্রি জার্নাল এবং পার্টনার/অর্ডার ফাইন্যান্সিয়াল ট্রানজেকশন **MongoDB Multi-Document ACID Transactions** ব্যবহার করে অ্যাটমিকভাবে (`Total Debit === Total Credit`) সংরক্ষিত হবে।
- **Dynamic Partner Scalability:** শুরুতে ২ জন এবং ভবিষ্যতে ৩, ৪ বা যেকোনো সংখ্যক নতুন পার্টনার যুক্ত হলেও কোনো হার্ডকোড পরিবর্তন ছাড়াই সিস্টেম চলবে এবং পূর্বের সময়ের সব হিসাব ও প্রফিট বণ্টন ১০০% অপরিবর্তিত থাকবে।

---

## ২. প্রজেক্টের মূল ফিচারসমূহ (Updated Scope of Work)

### ক) Full Double-Entry Accounting System
শুধু সাধারণ আয়-ব্যয় নয়, প্রকৃত কর্পোরেট হিসাবরক্ষণের জন্য পূর্ণাঙ্গ **Double-Entry Accounting System** অন্তর্ভুক্ত থাকবে:
- **Chart of Accounts (COA):** Asset, Liability, Equity/Capital, Revenue/Income এবং Expense—এই ৫টি মূল ক্যাটাগরিতে স্ট্যান্ডার্ড কোডসহ কাস্টমাইজেবল চার্ট অব অ্যাকাউন্টস।
- **Journal Entry ও General Ledger (GL):** প্রতিটি আর্থিক লেনদেনের স্বয়ংক্রিয় ও ম্যানুয়াল ডাবল-এন্ট্রি জার্নাল (`Debit = Credit` ভ্যালিডেশনসহ) এবং অ্যাকাউন্ট-ভিত্তিক পূর্ণাঙ্গ জেনারেল লেজার।
- **Financial Statements & Reports:**
  - **Trial Balance** (রেওয়ামিল)
  - **Profit & Loss Statement** (আয়-ব্যয় বিবরণী)
  - **Balance Sheet** (আর্থিক অবস্থার বিবরণী: `Assets = Liabilities + Equity`)
  - **Cash Flow Statement** (Operating, Investing ও Financing অ্যাক্টিভিটি অনুযায়ী নগদ প্রবাহ বিবরণী)
- **Opening Balance Entry:** সিস্টেম শুরু করার সময় সব অ্যাকাউন্টের (Cash, Bank, Receivable, Payable, Capital, Loan ইত্যাদি) Opening Balance ডাবল-এন্ট্রি জার্নালের মাধ্যমে এন্ট্রি করার সুবিধা।
- **Bank Reconciliation:** সিস্টেমের ব্যাংক লেজারের সাথে প্রকৃত ব্যাংক স্টেটমেন্ট মিলিয়ে নেওয়ার (Reconcile) ডেডিকেটেড মডিউল।
- **Customer Advance ও Supplier Advance:** কাস্টমারের অগ্রিম (Liability) এবং সাপ্লায়ারকে দেওয়া অগ্রিম (Asset) আলাদা অ্যাকাউন্টে নির্ভুলভাবে ট্র্যাকিং।
- **Partial Payment ও Multiple Payment:** একটি অর্ডার বা বিলের বিপরীতে একাধিক কিস্তিতে পেমেন্ট গ্রহণ ও পরিশোধের পূর্ণাঙ্গ হিসাব।
- **VAT / Tax ও অন্যান্য Adjustment:** অর্ডার ও বিলে VAT/Tax হিসাব এবং প্রয়োজনীয় অ্যাডজাস্টমেন্ট জার্নাল এন্ট্রি।
- **Financial Year Closing:** অর্থবছর শেষে আয়-ব্যয়ের হিসাব ক্লোজ করে Retained Earnings / Partner Equity-তে ট্রান্সফার এবং ক্লোজড পিরিয়ড লক করার ব্যবস্থা।
- **Reversal / Adjustment Entry (No Hard Delete):** কোনো অনুমোদিত ফাইন্যান্সিয়াল এন্ট্রি কখনো সরাসরি Delete করা যাবে না; ভুল সংশোধনের জন্য স্বয়ংক্রিয় **Reversal / Adjustment Entry** করতে হবে যাতে সম্পূর্ণ অডিট ট্রেইল অক্ষত থাকে।

---

### খ) Dynamic Partner Management (Unlimited Scalability)
- **আনলিমিটেড পার্টনার সাপোর্ট:** শুরুতে ২ জন এবং ভবিষ্যতে যেকোনো সংখ্যক পার্টনার যুক্ত, এডিট, Active বা Retired/Exit করার সুবিধা।
- **Joining Date ও Retirement/Exit Date অনুযায়ী Profit হিসাব:** প্রত্যেক পার্টনারের যোগদানের তারিখ ও অবসর/প্রস্থানের তারিখ অনুযায়ী নির্ভুলভাবে তার প্রাপ্য অংশ হিসাব হবে।
- **Effective Date নীতিমালা (Configurable Rule):** লাভের অনুপাত পরিবর্তন বা নতুন পার্টনার যুক্ত হলে তার **Effective Date** কীভাবে কার্যকর হবে—**যোগদানের তারিখ থেকেই (Pro-rata / Exact Date)** নাকি **পরবর্তী Accounting Period থেকে**—তা MAGPIE-এর অনুমোদিত সিদ্ধান্ত অনুযায়ী সফটওয়্যারের Settings থেকে নির্ধারণ ও লক করা যাবে।
- **পৃথক Ledger ও Statement:** প্রত্যেক পার্টনারের জন্য আলাদা:
  - **Capital Balance Statement** (Initial/Additional Investment, Capital Withdrawal, Capital Return)
  - **Profit Balance Statement** (Total Profit Earned, Paid Profit, Due Profit)
  - **Partner Personal Loan বনাম Business Loan:** পার্টনারের ব্যক্তিগত লোন এবং ব্যবসার প্রাতিষ্ঠানিক লোনের সম্পূর্ণ আলাদা লেজার ও হিসাব।
- **Profit ও Loss-এর আলাদা হার:** প্রত্যেক পার্টনারের **Profit Sharing Ratio** এবং **Loss Sharing Ratio** আলাদাভাবে নির্ধারণের সুবিধা (সিস্টেম সর্বদা Active পার্টনারদের মোট শেয়ার ঠিক **১০০%** ভ্যালিডেট করবে)।
- **Ratio Change History ও ঐতিহাসিক সুরক্ষা:** প্রফিট রেশিও পরিবর্তনের আগে ও পরের সম্পূর্ণ History সংরক্ষিত থাকবে। নতুন পার্টনার যুক্ত হলে বা রেশিও পরিবর্তন হলে পূর্ববর্তী সময়ের কোনো লাভ, মূলধন বা হিসাব পরিবর্তিত হবে না।
- **Investment ও Capital Return Approval Workflow:** পার্টনারের ইনভেস্টমেন্ট, উইথড্রয়াল এবং ক্যাপিটাল রিটার্নের জন্য বহু-স্তরের অনুমোদন ব্যবস্থা।
- **Capital Return-এর সময় Liability ও Cash Flow যাচাই:** কোনো পার্টনারের Capital ফেরত দেওয়ার আগে সিস্টেম স্বয়ংক্রিয়ভাবে ব্যবসার **Outstanding Liabilities (Payables, Loans, Customer Advances)** এবং বর্তমান **Available Cash/Bank Balance** যাচাই করে সতর্কবার্তা ও ভ্যালিডেশন দেখাবে।
- **Profit Distribution Approval ও Lock:** কোনো পিরিয়ডের Profit Distribution অনুমোদিত (Approved) হয়ে গেলে তা স্থায়ীভাবে **Lock** হয়ে যাবে—পরে আর কেউ তা পরিবর্তন করতে পারবে না।

---

### গ) Corporate Order Management
- **Unique Order ID ও পূর্ণাঙ্গ লাইফসাইকেল:** Draft, Confirmed, In Production, Partially Delivered, Delivered, Completed ও Cancelled স্ট্যাটাস ট্র্যাকিং।
- **অর্ডার-ভিত্তিক আলাদা খরচের Entry ও 2nd Approval:** প্রতিটি অর্ডারের Design, Printing, Packaging, Transport, Raw Material ও অন্যান্য খরচ আলাদা আলাদা লাইন-আইটেম হিসেবে এন্ট্রি করা যাবে এবং অনুমোদনের জন্য **2nd Level Approval Workflow** থাকবে।
- **Estimated Cost বনাম Actual Cost তুলনা:** প্রতিটি অর্ডারের সম্ভাব্য খরচ (Estimated/Budgeted Cost) এবং প্রকৃত খরচের (Actual Cost) তুলনামূলক রিপোর্ট ও Variance বিশ্লেষণ।
- **Partial Delivery ও Delivery Status:** একটি বড় কর্পোরেট অর্ডার একাধিক ধাপে (Partial Delivery) ডেলিভারি করার সুবিধা এবং প্রতি ধাপের ডেলিভারি স্ট্যাটাস ট্র্যাকিং।
- **Partial Payment ও Due Payment:** কাস্টমারের অগ্রিম, আংশিক পেমেন্ট ও বকেয়া (Receivable) পেমেন্টের তারিখভিত্তিক পূর্ণাঙ্গ রেকর্ড।
- **Order Cancellation ও Refund Management:** কাস্টমার অর্ডার ক্যান্সেল করলে রিফান্ড প্রসেসিং এবং অ্যাকাউন্টিং লেজারে স্বয়ংক্রিয় রিভার্সাল এন্ট্রি।
- **Supplier Purchase ও Supplier Payment:** প্রতিটি অর্ডারের বিপরীতে সাপ্লায়ার পারচেজ, সাপ্লায়ার বিল, অ্যাডভান্স ও বকেয়া পেমেন্ট ম্যানেজমেন্ট।
- **Automated PDF Documents:** প্রতিটি অর্ডারের জন্য ব্র্যান্ডেড ও প্রিন্ট-রেডি PDF জেনারেটর:
  - **Order Invoice PDF**
  - **Money Receipt PDF**
  - **Delivery Challan PDF** (Partial ও Full উভয় ডেলিভারির জন্য)
- **Document & Design Attachment:** প্রতিটি অর্ডারের সাথে প্রোডাক্টের ছবি, ডিজাইন/আর্টওয়ার্ক, PO কপি ও অন্যান্য ডকুমেন্ট অ্যাটাচ করার সুবিধা।
- **Order Complete History ও Transaction Timeline:** প্রতিটি অর্ডারের শুরু থেকে শেষ পর্যন্ত সব স্ট্যাটাস পরিবর্তন, খরচ, পেমেন্ট ও ডেলিভারির সম্পূর্ণ হিস্ট্রি।

---

### ঘ) Corporate Gift Items Website & Quotation (RFQ) System
- **আধুনিক কর্পোরেট ওয়েবসাইট:** Home, About Us, Products (Catalogue), Services, Portfolio, Blog এবং Contact Us পেজ (১০০% Responsive)।
- **Dynamic CMS (Admin Controlled):** ওয়েবসাইটের ব্যানার, স্লাইডার, হোমপেজ কনটেন্ট, সার্ভিস, পোর্টফোলিও, FAQ এবং প্রোডাক্ট ক্যাটালগ অ্যাডমিন প্যানেল থেকেই সহজে পরিবর্তন করার সুবিধা।
- **Quotation (RFQ) PDF Generator:** প্রতিটি কোটেশনের জন্য MAGPIE ব্র্যান্ডিংসহ প্রফেশনাল **Quotation PDF** তৈরি ও ডাউনলোড সুবিধা।
- **Quotation Revision History:** কাস্টমারের সাথে নেগোসিয়েশনের সময় কোটেশন আপডেট করলে প্রতিটি ভার্সনের (`v1`, `v2`, `v3`...) সম্পূর্ণ Revision History সংরক্ষিত থাকবে।
- **One-Click Order Creation:** অনুমোদিত কোটেশন থেকে এক ক্লিকেই সব আইটেম, প্রাইস ও কাস্টমার তথ্যসহ নতুন Corporate Order তৈরি।
- **Quotation Image & File Attachment:** কোটেশন রিকোয়েস্ট ও রিপ্লাইয়ের সাথে প্রোডাক্টের ছবি, লোগো ও স্পেসিফিকেশন ফাইল অ্যাটাচ করার সুবিধা।
- **Customer Inquiry Follow-up Reminder:** প্রতিটি ইনকোয়ারি ও কোটেশনের জন্য ফলো-আপ তারিখ সেট করা এবং ড্যাশবোর্ডে আসন্ন ফলো-আপ রিমাইন্ডার।
- **Admin Email ও WhatsApp Notification:** নতুন কোটেশন, ইনকোয়ারি বা অ্যাপ্রুভাল রিকোয়েস্ট এলে অ্যাডমিনের কাছে স্বয়ংক্রিয় Email Notification এবং কাস্টমারের সাথে সরাসরি WhatsApp যোগাযোগ সুবিধা।
- **SEO, Google Analytics ও Search Console:** প্রতিটি পেজ ও প্রোডাক্টের জন্য কাস্টম SEO Settings (Meta Title, Description, OG Image, Sitemap), **Google Analytics (GA4)** এবং **Google Search Console** ইন্টিগ্রেশন।
- **Spam Protection ও CAPTCHA:** পাবলিক Quotation ও Contact ফর্মে বট ও স্প্যাম প্রতিরোধে **Cloudflare Turnstile / CAPTCHA** প্রোটেকশন।

---

### ঙ) Unified Omnichannel Chat Inbox *(Included Bonus Feature)*
কাস্টমার সাপোর্ট ও কর্পোরেট ইনকোয়ারি আরও দ্রুত হ্যান্ডেল করার জন্য অ্যাডমিন প্যানেলেই সম্পূর্ণ **Unified Chat Inbox** যুক্ত থাকবে:
- **সব চ্যানেল এক ইনবক্সে:** **Website Live Chat, Facebook Messenger, Facebook Page Comments, Instagram DM এবং WhatsApp**—সব মেসেজ এক জায়গা থেকে দেখা ও রিপ্লাই করার সুবিধা।
- **AI Auto-Reply ও Manual Control:** স্বয়ংক্রিয় AI রিপ্লাই সুবিধা, যা যেকোনো কনভারসেশনে এক ক্লিকে Pause/Resume করে ম্যানুয়ালি চ্যাট করা যাবে।
- **CRM ও Direct Order Creation:** চ্যাটের পাশেই কাস্টমার প্রোফাইল, ট্যাগ, ইন্টারনাল নোট, ইমেজ/ফাইল/ভয়েস অ্যাটাচমেন্ট এবং চ্যাট থেকেই সরাসরি অর্ডার তৈরি করার সুবিধা।

---

### চ) Executive Dashboard, Reports & Export
- **রিয়েল-টাইম ড্যাশবোর্ড:** Total Sales, Total Purchase, Total Expense, Net Profit, Cash & Bank Balance, Customer Receivable ও Supplier Payable এক নজরে।
- **পার্টনার ও অর্ডার সামারি:** Partner-wise Capital/Profit/Loan ওভারভিউ এবং Order-wise Estimated vs Actual Profit/Loss রিপোর্ট।
- **সময়ভিত্তিক রিপোর্ট ও Export:** Daily, Monthly ও Yearly সব ফাইন্যান্সিয়াল রিপোর্ট **PDF এবং Excel (CSV/XLSX)** ফরম্যাটে এক্সপোর্ট সুবিধা।

---

### ছ) Security, RBAC & Immutable Audit Log
- **Role-Based Access Control (RBAC):** **Super Admin, Partner, Accountant এবং Staff**—প্রতিটি রোলের জন্য আলাদা লগইন ও গ্র্যানুলার পারমিশন কন্ট্রোল।
- **Immutable Audit Log:** প্রতিটি গুরুত্বপূর্ণ এন্ট্রি, অ্যাপ্রুভাল ও পরিবর্তনের (কে, কখন, কোন আইপি থেকে, আগে কী ছিল ও পরে কী হয়েছে) স্থায়ী ও অপরিবর্তনীয় Audit Log সংরক্ষণ (অডিট লগ কখনো অটো-ডিলিট বা ম্যানুয়ালি ডিলিট করা যাবে না)।
- **No Hard Delete on Financials:** অনুমোদিত অ্যাকাউন্টিং এন্ট্রি ডিলিট নিষিদ্ধ—সংশোধনের একমাত্র পথ Reversal/Adjustment Entry।
- **CSV / Excel Export:** অ্যাডমিন ড্যাশবোর্ড ও রিপোর্ট পেজ থেকে যেকোনো সময় ডেটা **CSV / Excel** ফরম্যাটে এক্সপোর্ট করার সুবিধা।

---

## ৩. টেকনোলজি, মালিকানা ও হ্যান্ডওভার (Technology & Ownership)

- **Technology Stack:** Node.js, Next.js, TypeScript, Tailwind CSS ও **MongoDB** (ACID Multi-Document Transactions সহ)।
- **সম্পূর্ণ মালিকানা (100% Ownership to MAGPIE):**
  - প্রজেক্টের সম্পূর্ণ **Source Code** ও **GitHub Repository** অ্যাক্সেস।
  - **MongoDB Database Schema Documentation** এবং **API Documentation**।
  - **Domain, Cloud Hosting ও Database Account** MAGPIE-এর নিজস্ব মালিকানায়/অ্যাক্সেসে হস্তান্তর ও কনফিগার করা হবে।

---

## ৪. প্রাইসিং, ক্লাউড হোস্টিং ও কমার্শিয়াল ডিটেইলস

### ১) ওয়েবসাইট ও সফটওয়্যার ডেভেলপমেন্ট চার্জ (এককালীন)
- **Full-Stack Development Cost:** **৳১৫,০০০ টাকা (BDT 15,000)** *(এককালীন)*
  - উপরের সকল Website, Double-Entry Accounting, Dynamic Partner Management, Corporate Order, Quotation PDF/Revisions, Unified Chat Inbox, RBAC, Immutable Audit Log এবং Source Code/Documentation হ্যান্ডওভার অন্তর্ভুক্ত।

### ২) ডোমেইন, ক্লাউড হোস্টিং ও স্টোরেজ ডিটেইলস *(ক্লায়েন্টকে আলাদাভাবে বহন করতে হবে)*

#### ক) ডোমেইন (Domain)
- ক্লায়েন্ট নিজের মালিকানায় পছন্দের ডোমেইন (`.com` / `.com.bd`) কিনে DNS Access দেবেন *(অথবা আমাদের মাধ্যমে মার্কেট রেটে রেজিস্ট্রেশন করে নিজের অ্যাকাউন্টে নিতে পারবেন)*।

#### খ) Cloud Hosting, Database & Storage Billing Details — **৳৬,৫০০ টাকা / বছর**
- **Cloud Hosting Provider:** **Vercel Pro Serverless Cloud** (Frontend & Backend API) + **MongoDB Atlas** (Managed Cloud Database) + **Cloudflare R2 & CDN** (Images & Media Storage)। *(ক্লায়েন্ট চাইলে সরাসরি নিজের Vercel/MongoDB/Cloudflare অ্যাকাউন্টেও পেমেন্ট করতে পারবেন অথবা আমাদের Managed প্যাকেজ নিতে পারবেন।)*
- **বাৎসরিক Managed হোস্টিং ফি:** **৳৬,৫০০ টাকা / বছর** *(Jia Pixel Managed Cloud Hosting)*
- **মাসিক ইউজেজ লিমিট:** প্রতি মাসে **$4.00 USD** ক্লাউড কম্পিউট ও ব্যান্ডউইথ ইউজেজ ইনক্লুডেড *(বছরে মোট $48.00 USD ক্রেডিট)*।
- **স্টোরেজ লিমিট:**
  - **Media & Image Storage (Cloudflare R2):** ১০ GB পর্যন্ত ফ্রি স্টোরেজ (Zero Egress Fee — শুধু ইমেজ ও মিডিয়া ফাইলের জন্য)।
  - **Database Storage (MongoDB Atlas):** ৫১২ MB পর্যন্ত ফ্রি (ব্যবসা বড় হলে ডেডিকেটেড M10/Flex টিয়ারে আপগ্রেডযোগ্য)।
  - **রিপোর্ট এক্সপোর্ট:** ড্যাশবোর্ড ও সব রিপোর্ট থেকে যেকোনো সময় CSV/Excel এক্সপোর্ট সুবিধা।
- **পারফরম্যান্স ও সিকিউরিটি:** Global Edge CDN, অটোমেটিক ফ্রি SSL, DDoS ও WAF প্রোটেকশন এবং ৯৯.৯৯% আপটাইম।
- **অতিরিক্ত ইউজেজ চার্জ (Transparent Pass-Through Billing):** কোনো মাসে ব্যবহার **$4.00 USD** বা ফ্রি স্টোরেজ লিমিট অতিক্রম করলে সাইট বন্ধ হবে না; শুধুমাত্র অতিরিক্ত অংশের জন্য কোনো বাড়তি সার্ভিস চার্জ ছাড়াই সরাসরি আসল ক্লাউড অন-ডিমান্ড রেট প্রযোজ্য হবে *(যেমন: Vercel Data Transfer $0.15/GB, Origin Transfer $0.06/GB, CDN Requests $2.00/1M, Build CPU $0.0035/min, R2 Extra Storage $0.015/GB/মাস)*।

### মোট প্রাথমিক ইনভেস্টমেন্ট সামারি
- **সফটওয়্যার ডেভেলপমেন্ট (এককালীন):** ৳১৫,০০০ টাকা
- **বাৎসরিক ক্লাউড হোস্টিং (১ বছর):** ৳৬,৫০০ টাকা
- **ডোমেইন:** ক্লায়েন্টের নিজস্ব মালিকানায়
- **মোট (ডোমেইন ব্যতীত):** **৳২১,৫০০ টাকা** *(১ম বছর)* এবং পরবর্তী বছর থেকে শুধুমাত্র হোস্টিং রিনিউয়াল **৳৬,৫০০ টাকা/বছর**।

---

## ৫. ডেলিভারি টাইমলাইন, পেমেন্ট ও সাপোর্ট

### ডেলিভারি সময়সীমা
- **আনুমানিক সময়:** **৩০ – ৪৫ দিন** *(ডোমেইন অ্যাক্সেস, লোগো, প্রোডাক্ট তথ্য ও প্রয়োজনীয় কনটেন্ট পাওয়ার পর থেকে; ডাবল-এন্ট্রি অ্যাকাউন্টিং ও অতিরিক্ত মডিউলসহ ধাপে ধাপে ডেমো প্রদান করা হবে)*।

### পেমেন্ট শর্তাবলি
- **কোনো অ্যাডভান্স প্রয়োজন নেই:** আমাদের নিয়মিত ও বিশ্বস্ত ক্লায়েন্ট হওয়ায় প্রজেক্ট শুরুর জন্য কোনো অগ্রিম পেমেন্ট লাগবে না।
- **চূড়ান্ত পেমেন্ট:** সম্পূর্ণ ওয়েবসাইট, ডাবল-এন্ট্রি অ্যাকাউন্টিং ও পার্টনার সিস্টেম ডেমো চেক, লাইভ ডেলিভারি এবং সোর্স কোড/অ্যাডমিন হ্যান্ডওভারের সময় সম্পূর্ণ পেমেন্ট পরিশোধ করবেন।

### সাপোর্ট ও ওয়ারেন্টি
- **লাইফটাইম ফ্রি টেকনিক্যাল সাপোর্ট ও বাগ-ফিক্সিং** *(সিস্টেমের যেকোনো টেকনিক্যাল সমস্যা বা বাগ ফিক্সিংয়ে আজীবন ফ্রি সাপোর্ট)*।
- অ্যাডমিন, অ্যাকাউন্ট্যান্ট ও পার্টনারদের জন্য সম্পূর্ণ ব্যবহারবিধি ও ট্রেনিং সেশন।

---

### যোগাযোগ ও কনফার্মেশন
**Jia Pixel**  
ওয়েবসাইট: [www.jiapixel.com](https://www.jiapixel.com)
