# app

Expo Router route tree configuring root providers, authentication and role-based `Stack.Protected` guards, deep-link and push-notification entry points, and top-level modal and utility screens.

## Contents

| File / dir | Purpose |
| --- | --- |
| `(auth)/` | Unauthenticated auth stack (`_layout.tsx`, `login.tsx`) guarded by `!isAuthenticated`. |
| `(tabs)/` | Authenticated 4-tab student shell (`index`, `deals`, `events`, `profile`) plus hidden `search` route. |
| `admin/` | Admin portal screens guarded by `role === "admin"`. |
| `auth/` | OAuth PKCE deep-link callback route (`callback.tsx`). |
| `brand/` | Brand hub route (`[slug].tsx`). |
| `deal/` | Deal detail and redemption route (`[id].tsx`). |
| `edit-deal/` | Partner deal-editing modal route (`[id].tsx`). |
| `event/` | Campus event detail route (`[id].tsx`). |
| `partner/` | Partner portal screens guarded by `role === "partner"`. |
| `perk/` | Global student perk detail route (`[id].tsx`). |
| `_layout.tsx` | Root providers (`RootLayout`), splash/OTA update handling, deep-link & push listeners, and `Stack.Protected` navigation guards (`NavigationGuard`). |
| `+not-found.tsx` | Modal fallback screen (`NotFoundScreen`) that distinguishes QR payload URLs (`ticket`, `student`) via `qrPayloadKind` from generic missing routes. |
| `become-partner.tsx` | Brand partner application form (`BecomePartnerScreen`) using `useBrandApplication`, `uploadApplicationLogo`, and `submitBrandApplication`. |
| `contact.tsx` | Support and partnership inquiry form (`ContactScreen`) inserting into Supabase `inquiries`. |
| `create-deal.tsx` | Partner-only modal (`CreateDealScreen`) uploading a cover image and inserting an approved deal into Supabase `deals`. |
| `create-event.tsx` | Authenticated modal (`CreateEventScreen`) uploading an optional cover image and submitting a pending campus event. |
| `edit-profile.tsx` | Profile editor (`EditProfileScreen`) updating avatar via `uploadAvatar` and user metadata via `supabase.auth.updateUser`. |
| `help.tsx` | Help & FAQ screen (`HelpScreen`) with `mailto:` support link and navigation to `/contact?type=support`. |
| `privacy.tsx` | Renders `LegalDocument` with `PRIVACY_UPDATED` and `PRIVACY_SECTIONS`. |
| `reset-password.tsx` | Password recovery screen (`ResetPasswordScreen`) handling link verification, retry, and password update. |
| `saved.tsx` | Bookmarked deals list (`SavedDealsScreen`) backed by `useSavedDeals` and `useSavedDealCatalog`. |
| `terms.tsx` | Renders `LegalDocument` with `TERMS_UPDATED` and `TERMS_SECTIONS`. |

## Key behaviors / dependencies

- **Root bootstrap (`_layout.tsx`)**: Calls `SplashScreen.preventAutoHideAsync()` and `applyExpoUpdateIfAvailable()` at module load; renders `ConfigMissingScreen` when `!isSupabaseConfigured`. Otherwise wraps the tree in `GestureHandlerRootView`, `SafeAreaProvider`, `AppUpdateGate`, `AuthProvider`, and `TabBarMotionProvider`, mounting `NavigationGuard`, `AppDialogHost`, and the `SearchMorph` stub (currently returns `null`).
- **`Stack.Protected` guards (`NavigationGuard` in `_layout.tsx`)**:
  - `!isAuthenticated`: `(auth)`.
  - `isAuthenticated && !isPasswordRecovery`: `(tabs)`, `perk/[id]`, `deal/[id]`, `brand/[slug]`, `event/[id]`, `create-event` (modal), `saved`, `edit-profile`, `help`, `contact`, `become-partner`, `terms`, `privacy`.
  - `isAuthenticated && !isPasswordRecovery && role === "partner"`: `partner/*` routes, `create-deal` (modal), and `edit-deal/[id]` (modal).
  - `isAuthenticated && !isPasswordRecovery && role === "admin"`: `admin/*` routes.
  - Unguarded tail routes: `reset-password`, `auth/callback`, `+not-found` (`presentation: "modal"`).
- **Deep-link & push entry points (`_layout.tsx`)**:
  - `Linking.getInitialURL()` (deduped with `didConsumeInitialAuthUrl`) and `Linking.addEventListener("url", ...)` ignore QR URLs matched by `qrPayloadKind(url)`, pass other URLs to `handleAuthDeepLink(url)`, route errors to `/reset-password` or `/login` (`params: { error }`), and trigger `beginPasswordRecovery()` + `router.replace("/reset-password")` on recovery links.
  - Watching `isPasswordRecovery` from `useAuth()` also replaces to `/reset-password` when a `PASSWORD_RECOVERY` auth event fires without `type=` in the URL.
  - When authenticated and not in password recovery, `consumeInitialPushTarget()` and `subscribeToPushResponses()` route `deal` to `dealPath(id)`, `event` to `eventPath(id)`, `verification` to `/(tabs)/profile`, and partner-related targets to `/(tabs)/profile` (for `role === "partner"`) or `/become-partner`.
- **Top-level Supabase & upload dependencies**:
  - `contact.tsx` validates via `validateInquiry` and inserts into `inquiries` (`REQUEST_TIMEOUT_MS`).
  - `create-deal.tsx` resolves the partner's assigned brand via `usePartnerBrand`, uploads the required 16:9 image via `uploadDealImage` (`IMAGE_UPLOAD_TIMEOUT_MS`), supports structured offers (`OfferStructureFields`, `offerColumnPayload`), generates `redemption_code` with `generateRedemptionCode()`, and inserts into `deals` with `status: "approved"` (trusted partner deals publish live immediately, unlike pending events; wrapped in `SAVE_TIMEOUT_MS`), mapping Postgres unique violation `23505` to a per-brand duplicate `redemption_code` error.
  - `create-event.tsx` validates schedule/location/URL (`validateSchedule`, `validateLocation`, `asHttpUrl`), optionally uploads a cover via `uploadEventImage` (`IMAGE_UPLOAD_TIMEOUT_MS`, `45_000` ms), and calls RPC `submit_pending_event` (falling back to inserting into `events` with `status: "pending"` if the RPC is absent).
  - `become-partner.tsx` reads application status via `useBrandApplication`, shows a role-gate screen with a `router.replace` button to `/partner/brand` (`partner`) or `/admin/brands` (`admin`), uploads an optional logo via `uploadApplicationLogo`, submits via `submitBrandApplication`, disables submission (while keeping inputs editable) when `status === "suspended"`, and exposes `refreshRole()` when `status === "approved"`.
  - `edit-profile.tsx` uploads profile avatars immediately via `uploadAvatar` and persists `full_name` (plus `student_type`, `institution`, `department`, `batch`, `grade` when `role === "student"`) via `supabase.auth.updateUser`.
  - `reset-password.tsx` validates with `validatePasswordStrength`, updates password via `supabase.auth.updateUser({ password })`, revokes other sessions via `supabase.auth.signOut({ scope: "others" })`, clears cached recovery deep-link state (`clearLastAuthDeepLink()`), and retries dropped links via `retryLastAuthDeepLink()`.
  - `saved.tsx` pairs `useSavedDeals` and `useSavedDealCatalog`, displaying retryable error states when offline and `hiddenCount` when saved deal IDs are no longer returned by the catalog.

## Conventions / gotchas

- **Stack declaration order (`_layout.tsx`)**: `(auth)` is declared first and `reset-password`, `auth/callback`, and `+not-found` are declared last so `reset-password` is never chosen as the fallback route on initial load, reload, or sign-out.
- **Splash screen release (`_layout.tsx`)**: `SplashScreen.hideAsync()` waits for both `!isLoading` and `splashReleased` from `useSplashReleased()`, with an 8000 ms fallback timer so the splash screen does not hang indefinitely.
- **QR payload routing (`_layout.tsx`, `+not-found.tsx`)**: `NavigationGuard` short-circuits on `qrPayloadKind(url)` (`unideals://ticket/...` or `unideals://student/...`) before `handleAuthDeepLink`; if Expo Router still opens an unknown QR URL, `+not-found.tsx` detects `"ticket"` or `"student"` QR payloads and renders scanner/pass guidance instead of a generic 404.
- **`create-event.tsx` auth-lock & timeout behavior**: Uses `user.id` directly from `useAuth()` rather than calling `supabase.auth.getUser()` (which waits on Supabase JS's internal session/refresh lock and can hang on repeat submits). `uploadEventImage` uses `IMAGE_UPLOAD_TIMEOUT_MS` (`45_000` ms), while the `submit_pending_event` RPC and fallback `events` insert use a local `SUBMIT_TIMEOUT_MS` (`20_000` ms) `withTimeout` helper throwing `SubmitTimeoutError`.
- **`reset-password.tsx` state machine**: Redirects unauthenticated `checking` state to `/login` after `RECOVERY_WAIT_MS = 8000`; only calls `signOut()` from `status === "invalid"` when actually inside a password-recovery session (`isPasswordRecovery`); uses a `dismissedRouteError` ref so `params.error` does not overwrite a retry attempt.
- **Immediate vs. submit-time image upload**: `edit-profile.tsx` uploads the avatar immediately on selection in `handleAvatarChange`, whereas `become-partner.tsx`, `create-deal.tsx`, and `create-event.tsx` defer uploads until form submission.

## Related

- Parent: [../README.md](../README.md)
- Source layers: [../src/README.md](../src/README.md)
- Child: [(auth)/README.md](<(auth)/README.md>)
- Child: [(tabs)/README.md](<(tabs)/README.md>)
- Child: [admin/README.md](admin/README.md)
- Child: [auth/README.md](auth/README.md)
- Child: [brand/README.md](brand/README.md)
- Child: [deal/README.md](deal/README.md)
- Child: [edit-deal/README.md](edit-deal/README.md)
- Child: [event/README.md](event/README.md)
- Child: [partner/README.md](partner/README.md)
- Child: [perk/README.md](perk/README.md)
