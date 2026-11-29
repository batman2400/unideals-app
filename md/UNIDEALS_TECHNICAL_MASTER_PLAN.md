# UniDeals (unideals.co) — Finalized Technical Master Plan

> Source: `UniDeals_Technical_Master_Plan.pdf` (project root). This is the reference document for the next phase of UniDeals.

Complete, finalized architecture incorporating the 3-vertical platform overview, unified 4-stage conversion funnel, channel monetization mechanics, Uber Eats delivery blueprint, 3-Layer AI verification engine, and gamified anti-fraud system.

---

## 1. The Core Architecture: One Unified Funnel & Three Spending Verticals

### 1.1 The 4-Stage Database Lifecycle (One Unified Funnel)

Every deal on UniDeals — whether at a physical cafe, a food delivery restaurant via Uber Eats, a retail clothing store, a custom website, or a WhatsApp/Instagram shop — runs through the exact same 4-stage database lifecycle:

1. **Claim (`claimed`)**: Student initiates the deal on unideals.co (generates an in-store QR, reveals an Uber Eats or e-commerce promo code, opens a direct link, or launches a pre-filled WhatsApp message).
2. **Use (`used` / scanned)**: Student completes the purchase with the merchant.
3. **Submit Proof (`proof_submitted`)**: Student optionally uploads a photo of their physical POS receipt, Uber Eats digital receipt, e-commerce order screen, or bank transfer/Koko slip to earn Top 50 Raffle Leaderboard Points (1 Point per LKR 100 spent).
4. **Verify (`verified` — Billable)**: Confirmed via Cashier QR Scan and/or the 3-Layer AI Receipt Verifier. **Only verified conversions are billed on the merchant's monthly invoice.**

### 1.2 The Complete Picture: Three Core Student Spending Verticals

The platform operates across three verticals covering every way a student spends money in Sri Lanka:

| # | Vertical | Mechanism |
|---|----------|-----------|
| 1 | **In-Store Dine-In & Hangouts** (Cafes/Food) | Cashier scans the 3-minute QR pass at the counter (fixed fee per scan). |
| 2 | **Food Delivery** | Exclusive Uber Eats Manager Promo Codes + AI Receipt Upload for Leaderboard points. |
| 3 | **E-Commerce & Retail** (Clothing, Tech, Salons) | Promo codes, direct links, or WhatsApp tickets + AI Receipt Upload. |

Every single stream funnels into the **1 Point per LKR 100 Leaderboard**, giving students a continuous reason to use the platform while keeping all commission data verified.

---

## 2. Channel Breakdown & Monetization Mechanics

| Channel & Merchant Type | How the Student Claims & Uses | How the Sale & Bill Amount Are Captured | Commission Model |
|---|---|---|---|
| **In-Store: Cafes & Fast Casual** (e.g., Tea Avenue) | Student opens a 3-minute rotating QR code at the register. | Cashier scans the QR code (1-tap). Instantly marks the deal as verified and gives the student flat base points (or 1 pt / LKR 100 if they upload the bill). | **Fixed Fee per Verified Scan** (e.g., LKR 120–200 per scan). |
| **In-Store: High-Ticket Retail & Salons** | Student opens a 3-minute rotating QR code at the register. | Cashier scans QR + types the Total Bill Amount on their scanner screen. (To enter the Leaderboard, the student snaps and uploads their printed POS bill.) | **% of Final Bill** (baseline logged by cashier; auto-corrected upwards if student's uploaded receipt is higher). |
| **Food Delivery: Exclusive Uber Eats Promo Codes** (e.g., `UNITEA15` / `UNITEA-OCT`) | Verified student (`is_verified_student = true`) taps "Claim Uber Eats Deal" + uses 1-tap "Copy & Open Uber Eats" deep link. | Restaurant tracks exact code usage & net sales in Uber Eats Manager (Marketing Analytics); student uploads Uber Eats digital receipt for 1 pt / LKR 100 Leaderboard points (Supabase audit floor). | **5%–7% of Net Sales** or **Fixed Fee** (e.g., LKR 100 per code used). |
| **Online Tier 1: Shared Code** (e.g., `UNIDEALS10`) | Student reveals static code + clicks outbound shopping link. | Student uploads checkout confirmation / invoice screenshot to earn 1 pt / LKR 100 Leaderboard points. | **% of Net Sale** (merchant code report cross-checked against AI-verified receipt uploads). |
| **Online Tier 2: Unique CSV Codes** (e.g., `UD-892A`) | System assigns 1 single-use code from the merchant's uploaded CSV batch to that student. | Logged on code assignment + verified when student uploads checkout screenshot for Leaderboard points. | **% of Net Sale** (zero code leakage outside UniDeals). |
| **Online Tier 3: Direct Offer Link** | Student opens a pre-discounted URL on the merchant's website. | Student uploads checkout confirmation screenshot to earn 1 pt / LKR 100 Leaderboard points. | **% of Net Sale** or **Fixed Fee per AI-verified order upload**. |
| **Online Tier 4: WhatsApp / IG Sellers** | Button opens `wa.me` with a pre-filled message containing a unique Claim ID (`#UD-XXXX`). | Student uploads their BOC/ComBank/FriMi transfer slip or Koko payment screenshot for Leaderboard points. | **% of Bill** or **Fixed Fee** based on AI-verified payment slip. |

---

## 3. Food Delivery Blueprint: Exclusive Uber Eats Manager Promo Codes (Option 2)

Option 2 is by far the cleanest delivery model because it gives the best of both worlds: 100% student exclusivity without UniDeals or the restaurant ever having to manage a single delivery rider. Uber Eats handles the drivers, maps, live tracking, and food safety, while UniDeals handles the student verification and drives high-intent orders.

### 3.1 The Student Flow on unideals.co

1. **Gate Check**: Only students with `is_verified_student = true` can see or tap the deal.
2. **The Reveal**: The student taps "Claim Uber Eats Deal".
3. **The Action Modal**:
   - Displays the exclusive code (e.g., `UNITEA15` or single-use batch code).
   - A 1-tap "Copy & Open Uber Eats" button deep-links directly to the restaurant's page in the Uber Eats app.
4. **Checkout**: Student adds food to cart, pastes `UNITEA15` in the Uber Eats promo box, and gets 15% off.
5. **The Leaderboard Hook**: The student opens UniDeals and uploads a screenshot of their completed Uber Eats digital receipt to claim 1 Point per LKR 100 toward the Top 50 Monthly Raffle.

### 3.2 The Restaurant Setup (How They Create It in 60 Seconds)

Local restaurant managers often find third-party settings intimidating. When onboarding a restaurant for Uber Eats delivery deals, hand them this simple 3-step cheat sheet:

**How to activate your UniDeals Student Promo on Uber Eats:**

1. Log into your Uber Eats Manager dashboard (merchants.ubereats.com).
2. Go to **Marketing → Create a Promotion → Select Custom Promo Code**.
3. Set the parameters:
   - **Promo Code Name**: e.g., `UNITEA15` (or a monthly rotating code like `UNITEA-OCT`).
   - **Discount**: 15% off (or set a minimum spend, e.g., Min. order LKR 1,500 so they protect their margins).
   - **Visibility**: Do **NOT** feature publicly on the Uber Eats banner — keep it code-only.

### 3.3 Why This Makes Commission Settlement 100% Transparent

This model completely eliminates arguments at the end of the month:

- **The Merchant's Proof**: The restaurant doesn't have to take your word for it. They just log into Uber Eats Manager, look at the Marketing Analytics tab, and see exact figures. *Example: Code `UNITEA15` was used 64 times this month, generating LKR 142,000 in net sales.*
- **Your Audit Floor**: Meanwhile, your Supabase database has the uploaded receipt screenshots from students claiming Leaderboard points.
- **The Invoice**: You issue your invoice for your agreed cut (e.g., 5% to 7% of net sales or a fixed LKR 100 per code used). Both sides see the exact same data, leaving zero room for dispute.

### 3.4 How to Prevent Code Leakage (Sharing on WhatsApp Groups)

The only risk with a shared code like `UNITEA15` is a student sharing it in a campus batch WhatsApp group so non-students start using it on Uber Eats. Prevent this with two simple guardrails:

- **Monthly Rotating Codes**: Change the code each month (e.g., `UNITEA-OCT`, `UNITEA-NOV`). If a code gets leaked, it naturally expires at the end of the month.
- **Basket Floor (Minimum Order Value)**: Advise the restaurant to set a minimum order requirement (e.g., LKR 1,800 or LKR 2,000) inside Uber Eats Manager. Non-students won't bother trying to hunt down leaked codes for small orders, while students pooling together for lunch or dinner easily clear the threshold.

---

## 4. Problem-by-Problem Technical Solutions (Anti-Fraud Matrix)

### Problem 1: Cashier Gives Discount Visually Without Scanning QR (Cashier Leakage)

- **Defense A — The "Blind" Pre-Scan QR Screen**: When a student opens their QR pass, it does not display a green "Verified" badge or confirmation number. It only shows the raw rotating QR code. The cashier must scan it to verify the student is valid and unlock the confirmation screen.
- **Defense B — The 5-Warn / 8-Cooldown Unscanned Streak**:

  | Unscanned QR # | Behavior |
  |---|---|
  | 1–4 consecutive | Silent (allows normal browsing/testing). |
  | 5th (Soft Warning) | Yellow warning banner reminding the student to ensure cashiers scan their QR, with a 1-tap button: **[ A cashier gave me the discount without scanning ]**. |
  | 6th–7th | Countdown warning ("2 unscanned passes left before 48h pause"). |
  | 8th (48h Cooldown) | Pauses the student's in-store QR generator for 48 hours unless they report which merchant skipped the scan or upload their paper receipt. |

  **Reset Rule**: Any successful cashier scan or verified receipt upload immediately resets the student's unscanned streak back to 0.
- **Defense C — Paper Receipt Fallback**: If a store's scanner device is dead or a cashier skips the scan, the student can still upload a photo of their paper POS bill to get their Leaderboard points — capturing the billable sale for UniDeals.

### Problem 2: Cashier & Student Collude to Enter a Tiny Bill Amount on % Retail Deals

- **Defense A — Spend-Weighted Leaderboard Points (1 Point per LKR 100)**: In-store % retail scans do not award full Leaderboard points from the cashier scan alone. To get on the Leaderboard, the student must upload a photo of their printed POS receipt, earning 1 Point for every LKR 100 spent (e.g., an LKR 8,500 purchase = +85 Points).
- **Defense B — Automatic AI Bill Overwrite**:
  - At the counter, the cashier scans the QR and types the Total Bill Amount (giving you an instant baseline commission even if the student never uploads the bill).
  - When the student uploads the paper receipt to claim their Leaderboard points, your AI Vision engine reads the true printed total. If the cashier typed LKR 500 to cheat your commission, and the student's uploaded receipt shows LKR 8,500, the system automatically overwrites `bill_amount` to LKR 8,500, recalculates your full commission, and flags the discrepancy.

### Problem 3: Students Sharing QR Screenshots on WhatsApp

- **Rolling 30-Second Signed Token + Live Animation**: The QR code encodes a timestamp signature that refreshes every 30 seconds over an animated background. Static screenshots forwarded on WhatsApp automatically fail the scanner's timestamp check.
- **Zero Daily Scan Caps**: Legitimate students can scan and shop as many times a day as they want — because every scan is a real, billable conversion for UniDeals.

### Problem 4: Students Uploading Fake, Edited, or Duplicate Receipts Online

Every uploaded POS bill, Uber Eats digital receipt, e-commerce screenshot, or bank transfer slip runs through a **3-Layer AI Verification Pipeline**:

1. **Layer 1 — Image Hash Deduplication (SHA-256 + Perceptual Hash)**: Instantly rejects duplicate image files, even if cropped or re-screenshotted.
2. **Layer 2 — Multimodal Vision Audit (Gemini Flash)**: Extracts structured JSON from thermal bills, Uber Eats receipts, Koko screens, and bank slips:
   - Verifies `detected_merchant_name` against the shop's brand name and registered bank beneficiary names (`accepted_beneficiary_names`).
   - Extracts `order_or_reference_id` (POS Receipt #, Online Order #, or Bank/FriMi Reference ID).
   - Extracts `receipt_datetime` and `total_bill_lkr`.
   - **Anti-Cart Check**: Rejects screenshots of unpaid shopping carts (screens still showing "Pay Now" or "Place Order").
   - **Tamper Check**: Flags mismatched fonts or digitally edited totals.
3. **Layer 3 — Database Uniqueness & Traffic-Light Triage**:
   - Enforces a hard unique database constraint on `(merchant_id, order_or_reference_id)` so two students can never submit the same Order ID or bank transfer reference.
   - Verifies the receipt date falls after the offer was claimed and within 48 hours.
   - 🟢 **Auto-Approves** high-confidence valid receipts.
   - 🔴 **Auto-Rejects** fakes/duplicates.
   - 🟡 Sends blurry/edge-case slips to a **1-Click Admin Review Queue**.

### Problem 5: Online Merchants Under-Reporting Promo Code Usage

**The Receipt Floor**: Because students upload their order confirmations and bank slips to earn 1 pt / LKR 100 toward the Top 50 Raffle, your database independently records verified Order IDs and LKR totals. If an online merchant under-reports usage of a shared promo code, your verified receipt log acts as undeniable proof for invoicing.

---

## 5. The Behavioral Engine: "Top 50 Raffle → Draw 3" Fuzzy Leaderboard

The Leaderboard turns students into your voluntary auditors — making them insist on QR scans in cafes and upload receipts for food delivery, retail, and online orders.

### Top 50 Raffle Structure

Every month, the Top 50 students by verified points qualify for a monthly raffle where **3 winners** are drawn for sponsor vouchers (funded by partner brands in exchange for featured placement).

### Deterministic Fuzzy Rank Obfuscation

To keep students competing all month without giving up or coasting, the UI hides exact ranks between #11 and #120 and displays a seeded daily rank band:

| Actual Rank | Displayed Message |
|---|---|
| 1–15 | "🔥 Top 10–20 Contender (Raffle Locked — stay active to hold your spot!)" |
| 16–45 | "⚡ Estimated Rank: #36 – #48 (Inside the Top 50 Raffle Zone!)" |
| 46–110 | "🎯 Estimated Rank: #47 – #56 (Bubble Zone — 1 verified purchase puts you inside the Top 50!)" |

### Persistent 48-Hour "Pending Claim" Banner

Whenever a student claims a deal (or completes a retail scan), a 1-tap banner stays pinned on their home screen for 48 hours: *"Upload your bill/screenshot from [Merchant] to claim +1 Point per LKR 100!"*

---

## 6. Merchant Dashboard & Monthly Settlement Loop

- **Separated Funnel Metrics**: Every merchant's dashboard cleanly separates **Claims** (clicks/intent), **Self-Reported Uses**, and **Verified Conversions** (cashier scans + AI-verified receipt uploads) so transparency is 100% clear.
- **Weekly Monday Pulse**: Automated WhatsApp/email digest sent every Monday showing weekly traffic, claims, and verified conversions so merchants see ongoing value and never face surprise bills.
- **1st-of-the-Month Automated Invoice**: Generated strictly from Verified Conversions (with full audit logs of scan timestamps, verified order references, and bill totals), payable within 7 days.
