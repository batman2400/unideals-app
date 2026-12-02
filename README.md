# Uni Deals — Mobile App

Expo (Expo Router) client for [Uni Deals](https://unideals.co), sharing the same
Supabase project, roles, and branding as the web app.

This directory has no code imports outside itself (note: documentation and migration notes reference companion SQL scripts in `../unideals/`).

## Launch

Google Play is blocked until the security gate is signed off.

0. [REMAINING_WORK.md](REMAINING_WORK.md) — execution order (website first, then app)
1. [LAUNCH.md](LAUNCH.md) — remaining work before security and Play
2. [DEPLOYMENT.md](DEPLOYMENT.md) — backend, EAS build, and store release deployment steps
3. [SECURITY.md](SECURITY.md) — must-pass checklist (Supabase, Firebase, this app, QA)
4. [PLAY_STORE.md](PLAY_STORE.md) — developer account, listing, production AAB (Android App Bundle), review
5. [APP_STORE.md](APP_STORE.md) — Apple App Store Connect plan, iOS build, TestFlight QA, review

Do not upload a preview APK to Play. The store binary is the EAS `production` AAB.

## Requirements

- Node.js 20 or newer (Node.js 22.6+ required only to run `scripts/check-request-resume.mjs` with `--experimental-strip-types`)
- An Expo account ([expo.dev](https://expo.dev)) for EAS (Expo Application Services) cloud builds
- A **custom development build** on your phone (recommended), or Expo Go for quick UI-only checks

Native modules such as `expo-camera` and `expo-notifications` require an EAS custom development client; push notifications are unsupported in Expo Go.

## Getting started

```bash
cd unideals-app
npm install
cp .env.example .env   # populate EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
cp google-services.json.example google-services.json
```

Download the real `google-services.json` from Firebase (Project settings → Your
apps → Android `co.unideals.app`) and replace the example file. It is gitignored;
do not commit it.

### Recommended: custom development build (EAS)

One-time setup (login is interactive in your terminal):

```bash
npm install -g eas-cli   # if needed
eas login
eas build:configure      # links the project; eas.json is already present
npm run build:dev:android
```

Install the EAS APK from the build link/QR on an Android device, then start Metro:

```bash
npm run start:dev-client
```

Open the Uni Deals development app on your device; it connects to Metro with compiled native modules.

### Quick local start (Expo Go)

```bash
npm start
```

### Typecheck & unit tests

```bash
npm run typecheck
npm test
```

### Environment

`.env.example` requires two `EXPO_PUBLIC_` variables (exposed by Expo to the client bundle), matching the web app's credentials:

| Web (`.env.local`)       | Mobile (`.env`)                |
| ------------------------ | ------------------------------ |
| `VITE_SUPABASE_URL`      | `EXPO_PUBLIC_SUPABASE_URL`      |
| `VITE_SUPABASE_ANON_KEY` | `EXPO_PUBLIC_SUPABASE_ANON_KEY` |

The values are identical — same Supabase project, same anon key.

### Domain concepts & terminology

- **Deals vs. Global Student Perks**: Deals are local online or in-store partner offers stored in `public.deals` (surfaced via `get_public_deals()`, partitioned into **Live**, **Coming Soon**, and **Finished/Expired**). Global Student Perks are curated third-party programs (such as GitHub Student Developer Pack offers in `public.student_perks`) that link to external provider URLs without in-app redemption.
- **Brand Hub**: Client-side brand page (`/brand/[slug]`) assembled by filtering live `useDeals()` rows by brand slug.
- **Student Pass vs. In-Store Ticket QR**: Verified students get a flippable **Student Pass** card on Profile (`unideals://student/<userId>` QR when verified). In-store deals generate a 10-minute redemption QR encoding `unideals://ticket/<code>` (or manual `UD-XXXXXX` code) on `/deal/[id]`. The partner scanner (`/partner/scanner`) validates ticket QRs and rejects Student Pass QRs.
- **Verification methods**: Students verify either instantaneously via university email **OTP** (One-Time Password via `send-verification-otp`) or by uploading front/back student ID photos for admin **manual** review. Both expire after 12 months.
- **Platform acronyms**: **EAS** (Expo Application Services cloud build/credentials), **OTA** (Over-The-Air JS updates via `expo-updates`), **PKCE** (OAuth Proof Key for Code Exchange), **Hermes** (React Native JS engine), **RPC** (Supabase Postgres function), **FCM V1** (Firebase Cloud Messaging), and **APNs** (Apple Push Notification service).

## Architecture

```
app/                         Expo Router file-based routes (see app/README.md)
  _layout.tsx                Root providers, AppUpdateGate, deep links, Stack.Protected guards
  (auth)/login.tsx           Sign in / create account (email, Google, Apple)
  (tabs)/_layout.tsx         FloatingTabBar shell: Home, Deals, Events, Profile (+ hidden search)
  (tabs)/index.tsx           Home — curated deals, student perks, events
  (tabs)/deals.tsx           Full searchable deals grid
  (tabs)/events.tsx          Campus events (All / Current / Coming Soon)
  (tabs)/search.tsx          Dedicated deals & brands search route
  (tabs)/profile.tsx         Profile + Student Pass or Open Portal card
  auth/callback.tsx          OAuth PKCE deep-link callback
  reset-password.tsx         Password recovery & session update
  brand/[slug].tsx           Deal-backed brand hub
  deal/[id].tsx              Deal detail, online code reveal & in-store ticket QR
  event/[id].tsx             Event detail
  perk/[id].tsx              Global student perk detail
  saved.tsx                  Bookmarked deals
  edit-profile.tsx           Name, avatar, academic details
  become-partner.tsx         Brand partner application form
  contact.tsx                Inquiry form (writes to `inquiries`)
  help.tsx                   FAQ + email / contact shortcuts
  terms.tsx / privacy.tsx    In-app legal copy (same as the website)
  create-event.tsx           Submit event (any authenticated role)
  create-deal.tsx            Partner create deal (modal)
  edit-deal/[id].tsx         Partner edit deal (modal)
  partner/*                  Partner portal (dashboard, deals, finished-deals, scanner, analytics, brand)
  admin/*                    Admin portal (dashboard, verifications, pending-events, deals, finished-deals,
                             events, finished-events, inquiries, blog, users, brands, brand-applications,
                             perks, analytics)
src/                         Application layers (see src/README.md)
  lib/supabase.ts            Supabase client (chunked SecureStore persistence + AppState socket resume)
  lib/secureAuthStorage.ts   Chunked expo-secure-store adapter serialized via keychainLock.ts
  lib/appleAuth.ts           Native Apple Sign-In (expo-apple-authentication + nonce SHA-256)
  lib/googleAuth.ts          Google OAuth PKCE flow
  lib/appUpdate.ts           Store minimum-version gate against `app_update_policy`
  lib/applyExpoUpdate.ts     EAS OTA update check/reload (`expo-updates`)
  lib/pushNotifications.ts   Expo token register + notification tap routing
  lib/useDeals.ts            `get_public_deals()` / `get_public_deal_by_id()` reader
  lib/useEvents.ts           Approved events reader
  lib/useStudentPerks.ts     Global student perks reader
  lib/useAdmin*.ts           Admin overview / moderation / content / analytics hooks
  context/AuthContext.tsx    session, role, 12-month verification state
  context/TabBarMotionContext.tsx  Floating tab-bar & search motion state
  screens/ProfileScreen.tsx  Shared profile body + portal card slot
  components/                Shared UI primitives, cards, pickers, `AppUpdateGate`
  theme/                     Design tokens ported from tailwind.config.js
  types/database.ts          Schema + RPC types
supabase/                    Edge Functions (`notify-students`, `notify-review-emails`), CLI config & `migrations/`
supabase_*.sql               Manual SQL scripts at repo root (see supabase/README.md)
```

### Auth and roles

`AuthContext` merges the two pieces the web app keeps apart — session bootstrap
(`src/App.jsx`) and role resolution (`src/lib/useRole.js`):

1. `get_user_role()` RPC is the authoritative role source; `AuthContext` calls
   `expire_stale_student_verifications()` (best-effort) and checks the 12-month
   student verification window client-side via `isStudentVerificationCurrent()`
   in `src/lib/studentVerification.ts` (matching the SQL helper
   `student_verification_is_current()`).
2. `public.user_roles` supplies `is_verified`, `verified_at`, and acts as the
   fallback role source when the RPC fails.
3. A realtime subscription on the caller's `user_roles` row picks up role or
   verification changes mid-session.

Roles are `student`, `partner`, and `admin`, defaulting to `student`. Sign-in
supports email/password, Google OAuth (`googleAuth.ts`), and native Apple
Sign-In (`appleAuth.ts`). On Profile, students get university OTP / manual
verification (with `/become-partner` application), while partners and admins
receive an Open Portal card instead of the Student Pass.

### Navigation

Root layout (`app/_layout.tsx`) uses nested `Stack.Protected` inside
`AppUpdateGate`: unauthenticated users stay in `(auth)`; authenticated users
get shared tabs plus deal, brand, event, perk, and profile routes; partner and
admin portal stacks are role-guarded; `reset-password`, `auth/callback`, and
`+not-found` sit at the tail. Opening a portal from Profile pushes a full-screen
stack (no bottom tabs). Event submission is open to every signed-in role via the
Events tab; admins moderate events in-portal and do not get a separate Create
Event menu item.

### Deals

The feed reads the `get_public_deals()` RPC, which returns only `approved`
deals and omits `redemption_code`. On `/deal/[id]`, online codes are revealed on
demand through `reveal_online_deal_code()` (with `copy` and `click_through`
logged via `log_online_code_event()`), and in-store tickets are issued through
`generate_instore_ticket()` (10-minute expiry, checked via realtime + 3-second
polling). Partners manage their catalogue under `/partner/deals` and
`/partner/finished-deals` (create/edit/delete) and track funnel metrics via
`get_partner_deal_stats`.

### Scanner

Partners open the scanner from the Partner Portal hero action
(`/partner/scanner`). It reads `unideals://ticket/<code>` QR codes with
`expo-camera`, or accepts a typed `UD-XXXXXX` code, and validates both through
`validate_instore_ticket()`.

### Push notifications (new deals and events)

Students with a physical device and notification permission get an Expo push
when a deal is published (`status = approved`, including Coming Soon) or an
event is approved by an admin. Partners and admins are not notified. Tapping
the alert opens `/deal/[id]` or `/event/[id]`.

Publishing from the mobile app or the website both fire alerts — sending is
a Database Webhook, not the client.

#### 1. Database

Run [`supabase_push_notifications.sql`](supabase_push_notifications.sql) in the
Supabase SQL editor (same shared project as the web app).

#### 2. Edge Function

From this repo (after `supabase login` and `supabase link`):

```bash
supabase functions deploy notify-students
```

The function refuses anything except the **service role** JWT so the public
anon key cannot send blasts.

#### 3. Database Webhooks

In Supabase: **Database → Webhooks → Create a new hook**. Create **two** hooks
pointing at the same URL:

`https://<YOUR-PROJECT-REF>.supabase.co/functions/v1/notify-students`

| Hook | Table | Events | HTTP |
| ---- | ----- | ------ | ---- |
| Notify students (deals) | `public.deals` | Insert, Update | POST |
| Notify students (events) | `public.events` | Insert, Update | POST |

HTTP headers:

- `Content-Type`: `application/json`
- `Authorization`: `Bearer <SUPABASE_SERVICE_ROLE_KEY>`

The function ignores rows that are not **newly** `approved` (pending event
submits, pause/edit of an already-live deal, etc.).

#### 4. Native rebuild and EAS credentials

`expo-notifications` is a native module. Rebuild the development client after
this change:

```bash
npm run build:dev:android
```

In [Expo credentials](https://expo.dev/accounts/uvaram2004/projects/unideals-app/credentials):

- **Android:** two Firebase files, both required:
  1. Download `google-services.json` from Firebase (Project settings → Your apps → Android `co.unideals.app`) and save it as `google-services.json` in this folder. `app.json` already points at it via `android.googleServicesFile`. The file is gitignored, but EAS uploads the local copy because `.easignore` overrides `.gitignore` during archive packaging and omits `google-services.json`.
  2. Upload the FCM V1 **service account** key in Expo credentials for push delivery. Never commit a `*firebase-adminsdk*.json` file.
- **iOS:** let EAS manage the APNs key, or upload your own.

Push tokens are only issued on a **physical device** in a custom build — not
simulators, and not Expo Go for this project.

### Review emails and applicant pushes

Admins get an email at `unideals.lk@gmail.com` when a manual student ID or a
new brand application is waiting. The student or applicant gets an email and,
when that device has a push token, an Expo push when the request is approved
or rejected. Tapping the push opens Profile, or Become a partner if the
account is still a student. Partners and admins are not pushed. University
email OTP stays in the form and does not send a separate decision message.
Approved partners save name and logo changes immediately once the companion web
repo migration `../unideals/supabase_brand_name_logo_immediate.sql` is applied.

Deploy this Edge Function and configure the webhooks below to enable rejection
and review emails (the app no longer calls `send-verification-rejected`).

#### 1. Edge Function

`RESEND_API_KEY` must already be set on the Supabase project's Edge Functions
(same key as the website mail functions). Optional: `ADMIN_NOTIFY_EMAIL` if
the admin inbox should not be `unideals.lk@gmail.com`.

```bash
supabase functions deploy notify-review-emails
```

Run `../unideals/supabase_brand_name_logo_immediate.sql` (from the companion
website repo) once in the SQL editor so partner name and logo edits are not
held for review.

#### 2. Database Webhooks

Create **two** hooks. Same URL and headers as the student push hooks, with
this function instead:

`https://<YOUR-PROJECT-REF>.supabase.co/functions/v1/notify-review-emails`

| Hook | Table | Events | HTTP |
| ---- | ----- | ------ | ---- |
| Review emails (verifications) | `public.manual_verifications` | Insert, Update | POST |
| Review emails (brands) | `public.brands` | Insert, Update | POST |

HTTP headers:

- `Content-Type`: `application/json`
- `Authorization`: `Bearer <SUPABASE_SERVICE_ROLE_KEY>`

The function ignores rows that are not a new manual ID, a new brand
application, or a decision on one of those. Name and logo edits do not send
mail.

## Branding

Tokens live in `src/theme/index.ts` and mirror the web app's Material palette.

| Token             | Hex       |
| ----------------- | --------- |
| Primary           | `#29695b` |
| Primary container | `#afefdd` |
| On primary        | `#defff4` |
| Background        | `#fcf9f8` |
| On background     | `#323233` |
| Error             | `#9f403d` |

## Deep links / password reset / Google sign-in

Password-reset emails redirect to `unideals://reset-password`. Google sign-in
returns to `unideals://auth/callback`. Add **all** of these under
**Authentication → URL Configuration → Redirect URLs** in the Supabase dashboard:

- `https://www.unideals.co/auth/callback`
- `https://unideals.co/auth/callback`
- `http://localhost:5173/auth/callback` (web local)
- `unideals://auth/callback`
- `unideals://reset-password`
- `exp://**` (Expo Go during development)

### Enable Google in Supabase

1. In [Google Cloud Console](https://console.cloud.google.com/auth/clients) create
   an OAuth client of type **Web application**.
2. Authorized JavaScript origins: `https://www.unideals.co`,
   `https://unideals.co`, `http://localhost:5173`.
3. Authorized redirect URI:
   `https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback`
   (copy this from **Authentication → Providers → Google** in Supabase).
4. Paste the Client ID and Client Secret into that Google provider page and
   enable it.

## Still web-first / not ported

- Student-facing blog reader (website only — admin Blog Manager still publishes to the site)
- Standalone public brand directory (the app provides deal-backed brand hubs at `/brand/[slug]`, filtered client-side from live `useDeals()` data)
- Admin brand impersonation (website only — ops tool for scanning/editing as a specific brand)

## Directory Documentation

- **Routes (`app/`):** [app/README.md](app/README.md) — [(auth)](<app/(auth)/README.md>) · [(tabs)](<app/(tabs)/README.md>) · [admin](app/admin/README.md) · [auth](app/auth/README.md) · [brand](app/brand/README.md) · [deal](app/deal/README.md) · [edit-deal](app/edit-deal/README.md) · [event](app/event/README.md) · [partner](app/partner/README.md) · [perk](app/perk/README.md)
- **Source (`src/`):** [src/README.md](src/README.md) — [components](src/components/README.md) · [context](src/context/README.md) · [lib](src/lib/README.md) · [screens](src/screens/README.md) · [theme](src/theme/README.md) · [types](src/types/README.md)
- **Backend (`supabase/`):** [supabase/README.md](supabase/README.md) — [migrations](supabase/migrations/README.md) · [functions](supabase/functions/README.md) · [notify-review-emails](supabase/functions/notify-review-emails/README.md) · [notify-students](supabase/functions/notify-students/README.md)
- **Assets, Scripts, Tests & Store Material:** [assets/README.md](assets/README.md) ([perk-logos](assets/perk-logos/README.md)) · [scripts/README.md](scripts/README.md) · [tests/README.md](tests/README.md) · [app-store/README.md](app-store/README.md) · [play-store/README.md](play-store/README.md) · [md/README.md](md/README.md)
