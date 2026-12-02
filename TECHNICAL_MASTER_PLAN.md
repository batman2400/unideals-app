# UniDeals (unideals.co) — Technical Master Plan

Complete, finalized architecture for the 3-vertical platform: one unified 4-stage conversion funnel, channel monetization, the Uber Eats delivery blueprint, a 3-layer AI verification engine, and a gamified anti-fraud system.

## 1. Core architecture: one funnel, three spending verticals

### 1.1 The 4-stage database lifecycle

Every deal on UniDeals — a physical cafe, a food-delivery restaurant via Uber Eats, a retail clothing store, a custom website, or a WhatsApp/Instagram shop — runs through the same 4-stage lifecycle:

| Stage | Status | What happens |
| --- | --- | --- |
| 1. Claim | `claimed` | Student initiates the deal on unideals.co: generates an in-store QR, reveals an Uber Eats or e-commerce promo code, opens a direct link, or launches a pre-filled WhatsApp message. |
| 2. Use | `used` / `scanned` | Student completes the purchase with the merchant. |
| 3. Submit proof | `proof_submitted` | Student optionally uploads a photo of a physical POS receipt, Uber Eats digital receipt, e-commerce order screen, or bank transfer / Koko slip to earn Top 50 Raffle leaderboard points (1 point per LKR 100 spent). |
| 4. Verify | `verified` (billable) | Confirmed via cashier QR scan and/or the 3-layer AI receipt verifier. Only verified conversions are billed on the merchant's monthly invoice. |

### 1.2 Three student spending verticals

The platform covers every way a student spends money in Sri Lanka:

| Vertical | Claim and capture | Monetization |
| --- | --- | --- |
| In-store dine-in and hangouts (cafes / food) | Cashier scans a 3-minute QR pass at the counter. | Fixed fee per scan. |
| Food delivery | Exclusive Uber Eats Manager promo codes, plus an AI receipt upload for leaderboard points. | Percent of net sales or a fixed fee per code used. |
| E-commerce and retail (clothing, tech, salons) | Promo codes, direct links, or WhatsApp tickets, plus an AI receipt upload. | Percent of the bill or a fixed fee on AI-verified proof. |

Every stream feeds the same leaderboard: **1 point per LKR 100**. Students have a continuous reason to use the platform, and commission data stays verified.

## 2. Channel breakdown and monetization

| Channel and merchant type | How the student claims and uses it | How the sale and bill amount are captured | Commission model |
| --- | --- | --- | --- |
| **In-store: cafes and fast casual** (e.g. Tea Avenue) | Student opens a 3-minute rotating QR code at the register. | Cashier scans the QR (1 tap). Instantly marks the deal verified and gives the student flat base points, or 1 pt / LKR 100 if they upload the bill. | Fixed fee per verified scan (e.g. LKR 120–200 per scan). |
| **In-store: high-ticket retail and salons** | Student opens a 3-minute rotating QR code at the register. | Cashier scans the QR and types the total bill amount. To enter the leaderboard, the student snaps and uploads the printed POS bill. | Percent of the final bill. Baseline is logged by the cashier and auto-corrected upwards if the uploaded receipt is higher. |
| **Food delivery: exclusive Uber Eats promo codes** (e.g. `UNITEA15` / `UNITEA-OCT`) | A verified student (`is_verified_student = true`) taps "Claim Uber Eats Deal" and uses a 1-tap "Copy & Open Uber Eats" deep link. | Restaurant tracks exact code usage and net sales in Uber Eats Manager (Marketing Analytics). Student uploads the Uber Eats digital receipt for 1 pt / LKR 100. Supabase is the audit floor. | 5%–7% of net sales, or a fixed fee (e.g. LKR 100 per code used). |
| **Online tier 1: shared code** (e.g. `UNIDEALS10`) | Student reveals a static code and clicks an outbound shopping link. | Student uploads a checkout confirmation or invoice screenshot for 1 pt / LKR 100. | Percent of net sale. Merchant code report is cross-checked against AI-verified receipt uploads. |
| **Online tier 2: unique CSV codes** (e.g. `UD-892A`) | System assigns one single-use code from the merchant's uploaded CSV batch to that student. | Logged on code assignment. Verified when the student uploads a checkout screenshot for leaderboard points. | Percent of net sale. Zero code leakage outside UniDeals. |
| **Online tier 3: direct offer link** | Student opens a pre-discounted URL on the merchant's website. | Student uploads a checkout confirmation screenshot for 1 pt / LKR 100. | Percent of net sale, or a fixed fee per AI-verified order upload. |
| **Online tier 4: WhatsApp / Instagram sellers** | Button opens `wa.me` with a pre-filled message containing a unique claim ID (`#UD-XXXX`). | Student uploads a BOC / ComBank / FriMi transfer slip or Koko payment screenshot for leaderboard points. | Percent of bill, or a fixed fee based on the AI-verified payment slip. |

## 3. Food delivery blueprint: exclusive Uber Eats Manager promo codes

This is the delivery model: 100% student exclusivity without UniDeals or the restaurant managing a rider. Uber Eats handles drivers, maps, live tracking, and food safety. UniDeals handles student verification and drives high-intent orders.

### 3.1 Student flow on unideals.co

1. **Gate check.** Only students with `is_verified_student = true` can see or tap the deal.
2. **Reveal.** The student taps "Claim Uber Eats Deal".
3. **Action modal.** Shows the exclusive code (e.g. `UNITEA15`, or a single-use batch code) and a 1-tap "Copy & Open Uber Eats" button that deep-links to the restaurant's page in the Uber Eats app.
4. **Checkout.** Student adds food to the cart, pastes `UNITEA15` in the Uber Eats promo box, and gets the discount (example: 15% off).
5. **Leaderboard hook.** Student opens UniDeals and uploads a screenshot of the completed Uber Eats digital receipt to claim 1 point per LKR 100 toward the Top 50 monthly raffle.

### 3.2 Restaurant setup

Onboarding cheat sheet for local restaurant managers. Activation takes about a minute in Uber Eats Manager:

1. Log into the Uber Eats Manager dashboard (`merchants.ubereats.com`).
2. Go to Marketing → Create a Promotion → Custom Promo Code.
3. Set the parameters:
   - **Promo code name:** e.g. `UNITEA15`, or a monthly rotating code such as `UNITEA-OCT`.
   - **Discount:** 15% off, or a minimum spend (e.g. min. order LKR 1,500) so the restaurant protects margin.
   - **Visibility:** code-only. Do not feature it on the public Uber Eats banner.

### 3.3 Commission settlement

The model removes end-of-month disputes because both sides see the same numbers.

- **Merchant proof.** The restaurant logs into Uber Eats Manager, opens Marketing Analytics, and reads exact figures. Example: code `UNITEA15` was used 64 times this month, generating LKR 142,000 in net sales.
- **Audit floor.** Supabase holds the uploaded receipt screenshots from students claiming leaderboard points.
- **Invoice.** UniDeals invoices the agreed cut (e.g. 5% to 7% of net sales, or a fixed LKR 100 per code used).

### 3.4 Preventing code leakage

A shared code such as `UNITEA15` can be forwarded in a campus WhatsApp group so non-students use it on Uber Eats. Two guardrails:

- **Monthly rotating codes.** Change the code each month (e.g. `UNITEA-OCT`, `UNITEA-NOV`). A leaked code expires at month end.
- **Basket floor.** Advise the restaurant to set a minimum order (e.g. LKR 1,800 or LKR 2,000) inside Uber Eats Manager. Non-students will not hunt leaked codes for small orders. Students pooling lunch or dinner clear the threshold.

## 4. Anti-fraud matrix

### Problem 1: cashier gives the discount without scanning the QR

**Defense A — blind pre-scan QR screen.** When a student opens their QR pass, it does not show a green "Verified" badge or a confirmation number. It shows only the raw rotating QR code. The cashier must scan it to confirm the student and unlock the confirmation screen.

**Defense B — 5-warn / 8-cooldown unscanned streak.**

| Unscanned QRs in a row | Behavior |
| --- | --- |
| 1–4 | Silent. Normal browsing and testing. |
| 5 (soft warning) | Yellow banner reminding the student to make sure cashiers scan the QR, with a 1-tap action: "A cashier gave me the discount without scanning". |
| 6–7 | Countdown warning: "2 unscanned passes left before 48h pause". |
| 8 | 48-hour cooldown. Pauses the student's in-store QR generator for 48 hours unless they report which merchant skipped the scan or upload their paper receipt. |

**Reset rule.** Any successful cashier scan or verified receipt upload resets the unscanned streak to 0.

**Defense C — paper receipt fallback.** If the store scanner is dead or a cashier skips the scan, the student can still upload a photo of the paper POS bill, earn leaderboard points, and capture the billable sale.

### Problem 2: cashier and student collude on a tiny bill amount (% retail deals)

**Defense A — spend-weighted leaderboard points.** In-store percent-of-bill retail scans do not award full leaderboard points from the cashier scan alone. To get on the leaderboard, the student uploads a photo of the printed POS receipt and earns 1 point per LKR 100 spent. An LKR 8,500 purchase is +85 points.

**Defense B — automatic AI bill overwrite.**

1. At the counter, the cashier scans the QR and types the total bill amount. That gives an instant baseline commission even if the student never uploads the bill.
2. When the student uploads the paper receipt for leaderboard points, the vision engine reads the printed total.
3. If the cashier typed LKR 500 and the receipt shows LKR 8,500, the system overwrites `bill_amount` to LKR 8,500, recalculates commission, and flags the discrepancy.

### Problem 3: students sharing QR screenshots on WhatsApp

- **Rolling 30-second signed token plus live animation.** The QR encodes a timestamp signature that refreshes every 30 seconds over an animated background. A static screenshot fails the scanner's timestamp check.
- **No daily scan caps.** Legitimate students can scan and shop as often as they want, because every scan is a real, billable conversion.

### Problem 4: fake, edited, or duplicate receipts

Every uploaded POS bill, Uber Eats digital receipt, e-commerce screenshot, or bank transfer slip runs through a 3-layer AI verification pipeline.

**Layer 1 — image hash deduplication (SHA-256 + perceptual hash).** Rejects duplicate image files immediately, including crops and re-screenshots.

**Layer 2 — multimodal vision audit (Gemini Flash).** Extracts structured JSON from thermal bills, Uber Eats receipts, Koko screens, and bank slips:

- Checks `detected_merchant_name` against the shop's brand name and registered bank beneficiary names (`accepted_beneficiary_names`).
- Extracts `order_or_reference_id` (POS receipt number, online order number, or bank / FriMi reference ID).
- Extracts `receipt_datetime` and `total_bill_lkr`.
- **Anti-cart check.** Rejects screenshots of unpaid carts (screens still showing "Pay Now" or "Place Order").
- **Tamper check.** Flags mismatched fonts or digitally edited totals.

**Layer 3 — database uniqueness and traffic-light triage.**

- Hard unique constraint on `(merchant_id, order_or_reference_id)` so two students cannot submit the same order ID or bank transfer reference.
- Receipt date must fall after the offer was claimed and within 48 hours.
- **Green:** auto-approve high-confidence valid receipts.
- **Red:** auto-reject fakes and duplicates.
- **Yellow:** blurry or edge-case slips go to a 1-click admin review queue.

### Problem 5: online merchants under-reporting promo code usage

**Receipt floor.** Students upload order confirmations and bank slips to earn 1 pt / LKR 100 toward the Top 50 raffle, so the database independently records verified order IDs and LKR totals. If an online merchant under-reports usage of a shared promo code, the verified receipt log is the proof used for invoicing.

## 5. Behavioral engine: Top 50 raffle, draw 3

The leaderboard turns students into voluntary auditors. They insist on QR scans in cafes and upload receipts for food delivery, retail, and online orders.

**Top 50 raffle.** Every month, the top 50 students by verified points qualify for a raffle. Three winners are drawn for sponsor vouchers, funded by partner brands in exchange for featured placement.

**Deterministic fuzzy rank obfuscation.** Exact ranks between #11 and #120 stay hidden. The UI shows a seeded daily rank band so students keep competing instead of giving up or coasting.

| Actual rank | Display |
| --- | --- |
| 1–15 | "Top 10–20 contender (raffle locked — stay active to hold your spot)" |
| 16–45 | "Estimated rank: #36 – #48 (inside the Top 50 raffle zone)" |
| 46–110 | "Estimated rank: #47 – #56 (bubble zone — 1 verified purchase puts you inside the Top 50)" |

**Persistent 48-hour pending-claim banner.** Whenever a student claims a deal or completes a retail scan, a 1-tap banner stays pinned on the home screen for 48 hours: "Upload your bill/screenshot from [Merchant] to claim +1 point per LKR 100."

## 6. Merchant dashboard and monthly settlement

1. **Separated funnel metrics.** Each merchant dashboard splits claims (clicks / intent), self-reported uses, and verified conversions (cashier scans plus AI-verified receipt uploads).
2. **Weekly Monday pulse.** An automated WhatsApp or email digest every Monday shows weekly traffic, claims, and verified conversions so merchants see ongoing value and do not face surprise bills.
3. **1st-of-the-month invoice.** Generated only from verified conversions, with audit logs of scan timestamps, verified order references, and bill totals. Payable within 7 days.

## Key data and rules (implementation index)

Statuses: `claimed` → `used` / `scanned` → `proof_submitted` → `verified`.

Fields and flags called out by this plan:

- `is_verified_student` — gate for Uber Eats deals.
- `bill_amount` — cashier baseline; overwritten upward by the vision engine when the uploaded receipt total is higher.
- `detected_merchant_name`, `accepted_beneficiary_names`
- `order_or_reference_id`, `receipt_datetime`, `total_bill_lkr`
- Unique constraint: `(merchant_id, order_or_reference_id)`

Timing rules:

- In-store QR pass lifetime: 3 minutes, rotating.
- QR signature refresh: every 30 seconds.
- Receipt must be dated after claim and within 48 hours.
- Pending-claim upload banner: 48 hours.
- Unscanned-streak cooldown: 48 hours at the 8th consecutive unscanned QR; streak resets on a successful scan or a verified receipt upload.
- Leaderboard points: 1 point per LKR 100 of verified spend.
- Invoice: 1st of the month, from verified conversions only, due in 7 days.
- Merchant pulse: every Monday.
