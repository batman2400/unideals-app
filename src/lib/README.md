# lib

Data-fetching hooks, Supabase client and native platform adapters, media compression/uploads, form validators, and routing/layout utilities.

## Contents

### Auth, Session, Storage, Crypto & Request Resilience

| File / dir | Purpose |
| --- | --- |
| `supabase.ts` | Configures singleton `supabase` (`@supabase/supabase-js`, PKCE, `detectSessionInUrl: false`), `trackedFetch` socket-resume cancellation, `AppState` auto-refresh hooks, `clearPersistedSession`, `subscribeToAppResume`, `subscribeToRealtimeReady`, and `toErrorMessage` |
| `polyfillWebCrypto.ts` | Side-effect polyfill (imported first by `supabase.ts`) providing `btoa`, `atob`, `expo-crypto` CSPRNG `getRandomValues` fallback, and SHA-256 `crypto.subtle.digest` via `@noble/hashes/sha2.js` without clobbering existing `globalThis.crypto` members |
| `secureAuthStorage.ts` | `getAuthStorage()`: chunked (`1800`-char) `expo-secure-store` storage (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`), fail-closed chunk reads, in-memory hot cache, legacy `AsyncStorage` migration, no plaintext `AsyncStorage` fallback on Keychain write failure, `4000` ms step timeouts, and `withKeychainLock` serialization on native (uses `AsyncStorage` on web) |
| `keychainLock.ts` | `withKeychainLock`: serializes native Keychain calls with a `6000` ms safety timeout so `expo-secure-store` and `expo-notifications` do not crash iOS 26 with overlapping `SecItemCopyMatching` calls |
| `requestResume.ts` | `RequestResume`: state machine distinguishing pre-background stale requests from post-resume requests (such as deep-link PKCE exchanges) across `AppState` changes |
| `withTimeout.ts` | `withTimeout`, `IMAGE_UPLOAD_TIMEOUT_MS` (`45_000`), `SAVE_TIMEOUT_MS` (`30_000`), `REQUEST_TIMEOUT_MS` (`20_000`), `IMAGE_UPLOAD_TIMEOUT_MESSAGE`, and `tookTooLongMessage` |
| `roleCache.ts` | `AsyncStorage` helpers caching `CachedUserRole` (`unideals.role-cache`) and active password-recovery user ID (`unideals.password-recovery-user`) |
| `appleAuth.ts` | `isAppleSignInAvailable` and `signInWithApple`: hashes a random nonce with `expo-crypto` SHA-256 for `expo-apple-authentication`, calls `supabase.auth.signInWithIdToken`, and persists `full_name` on first authorization |
| `googleAuth.ts` | `signInWithGoogle`: starts `supabase.auth.signInWithOAuth` (`skipBrowserRedirect: true`), using `WebBrowser.openAuthSessionAsync` on iOS and `Linking.openURL` on Android |
| `authDeepLink.ts` | `handleAuthDeepLink`, `isAllowedAuthDeepLinkUrl`, `retryLastAuthDeepLink`, `clearLastAuthDeepLink`, `getPasswordResetRedirectUrl`, `getOAuthRedirectUrl`: restricts links to `auth/callback` and `reset-password`, performs PKCE-only `code` exchanges (rejecting implicit hash tokens and stale session fallbacks), maps errors to safe messages, and waits on `waitForForegroundConnection` |
| `passwordPolicy.ts` | `PASSWORD_HINT` and `validatePasswordStrength` (8–72 characters, uppercase + lowercase, at least one digit) |
| `deleteAccount.ts` | `deleteOwnAccount`: invokes the `delete-account` Supabase Edge Function with the signed-in user's Bearer access token |

### App & OTA Updates / Push Notifications

| File / dir | Purpose |
| --- | --- |
| `appUpdate.ts` | `inspectAppUpdate`: in release builds (`!__DEV__`), reads `public.app_update_policy.min_store_version` (`id = 1`, `3000` ms timeout) and directs outdated binaries to the Apple App Store or Google Play Store |
| `applyExpoUpdate.ts` | `applyExpoUpdateIfAvailable`: checks, downloads, and reloads EAS OTA updates via `expo-updates` when `!__DEV__ && Updates.isEnabled` |
| `pushNotifications.ts` | Lazy-loads `expo-notifications` behind `requireOptionalNativeModule("ExpoPushTokenManager")` from `"expo"` (for Expo Go compatibility) and `withKeychainLock`; manages `PUSH_CHANNEL_ID` (`"deals-events"`), `registerStudentPushToken` (`upsert_own_push_token` RPC), `unregisterDevicePushToken` (`unregister_push_token` RPC), `consumeInitialPushTarget`, `subscribeToPushResponses`, `subscribeToPushTokenRefresh`, and `targetFromPushData` |

### Media Compression & Uploads

| File / dir | Purpose |
| --- | --- |
| `compressImage.ts` | `compressImage`, `prepareImageForUpload`, `resizeToMaxEdge`, `extensionForMime`: resizes via `expo-image-manipulator` (`COMPRESSED_IMAGE_MAX_EDGE = 1600`, `COMPRESSED_IMAGE_QUALITY = 0.88`), converts/measures gallery URIs, and enforces byte/image checks |
| `uploadLocalFile.ts` | `assertValidUploadUserId` (strict UUID guard) and `uploadLocalFile` (reads local URIs as `ArrayBuffer` via `fetch` with a `20_000` ms timeout for Hermes compatibility and uploads to `supabase.storage` under `IMAGE_UPLOAD_TIMEOUT_MS`) |
| `avatarUpload.ts` | `uploadAvatar`: prepares JPEG/PNG/WEBP (`maxEdge: 1024`), upserts `{userId}/avatar` in `avatars` bucket, and updates `auth.users` `avatar_url` with cache-buster |
| `brandLogoUpload.ts` | `uploadBrandLogo` (`logos/{brand}-{ts}-{rand}.{ext}`) and `uploadApplicationLogo` (`applications/{userId}/{ts}-{rand}.{ext}`) to the `brand-logos` bucket |
| `dealImageUpload.ts` | `uploadDealImage`: uploads deal cover images to `deal-images` bucket at `partners/{userId}/{brandSegment}/{ts}-{rand}.{ext}` |
| `eventImageUpload.ts` | `uploadEventImage`: uploads event cover images to `event-images` bucket at `{userId}/{ts}-{rand}.{ext}` matching storage RLS |
| `verificationDocuments.ts` | `uploadVerificationImage` and `assertIdImageType`: restricts to JPEG/PNG/WEBP (rejecting HEIC), resizes up to `2000` px / `0.8` quality, and uploads to private `verification-documents` bucket at `{userId}/{front|back}-{ts}.{ext}` |

### Deals, Saved Deals, Events, Locations & Maps

| File / dir | Purpose |
| --- | --- |
| `useDeals.ts` | `useDeals`, `useSavedDealCatalog` (skips N+1 RPCs on offline errors, batches missing ID lookups), `useDeal`, `rememberDeals`, `rememberedDeal`, `filterDeals`, `uniqueDealBrands`, `filterDealBrands`: fetches `get_public_deals` and `get_public_deal_by_id` RPCs with an in-memory cache and client-side expiry filter |
| `useSavedDeals.ts` | `useSavedDeals`: shared module-level user-keyed store via `useSyncExternalStore` syncing optimistic `public.saved_deals` toggles across all mounted screens |
| `useEvents.ts` | `useEvents`, `useEvent`, `rememberEvents`, `rememberedEvent`, `filterEvents`: queries approved `public.events` ordered by `start_time`, drops finished events, and caches events in memory |
| `eventTiming.ts` | `isComingSoonDeal`, `isExpiredDeal`, `isFinishedEvent`, `isComingSoonEvent`, `partitionDeals`, `partitionEvents`, `splitLiveEvents`, `formatLaunchDate`, `formatLaunchRelative`, `formatDealVisibleSchedule`, and `formatEventWhen` |
| `maps.ts` | `formatPlace`, `buildMapsUrl` (Apple Maps on iOS, Google Maps elsewhere), `openInMaps`, and `validateLocation` (`LOCATION_NAME_MAX = 120`, `LOCATION_ADDRESS_MAX = 240`) |
| `brandPath.ts` | `slugify`, `brandHubPath`, and `resolveBrandExplore` for resolving brand search queries to `/brand/{slug}` or directory views |

### Student Verification, Universities & Perks

| File / dir | Purpose |
| --- | --- |
| `studentVerification.ts` | 12-month student verification window (`STUDENT_VERIFICATION_YEARS = 1`, `STUDENT_VERIFICATION_RENEWAL_LEAD_DAYS = 30`): `studentVerificationExpiresAt`, `isStudentVerificationCurrent`, `isStudentVerificationExpired`, `isStudentVerificationExpiringSoon`, `formatVerificationExpiry` |
| `studentEmailDomain.ts` | `UNIVERSAL_STUDENT_EMAIL_SUFFIXES` (`.ac.lk`, `.edu.lk`, `.sliit.lk`, `.edu`, `.edu.au`, `.ac.uk`), `emailDomain`, `hostMatchesSuffix`, and `isAllowedStudentEmail` |
| `universities.ts` | Canonical `SRI_LANKA_UNIVERSITIES` list, `mergeUniversityOptions`, `findUniversityByEmail`, `emailMatchesUniversity`, and ranked `searchUniversities` with alias/acronym matching |
| `useVerificationRequest.ts` | `useStudentVerificationRequest` and `isVerificationInFlight`: fetches the caller's latest in-flight (`pending` manual ID or `awaiting_confirmation` email OTP) or `rejected` row from `public.manual_verifications` |
| `verificationRejectReasons.ts` | `VERIFICATION_REJECT_REASONS` preset reasons and `formatVerificationRejectReason` |
| `studentPerks.ts` | `StudentPerkRow` / `StudentPerk` types, `PERK_SELECT`, `PERK_CATEGORIES`, `mapStudentPerk`, `perkDisclaimer`, `formatVerifiedOn`, `filterPerks`, `perksSchemaMissing`, and `officialHttpsUrl` |
| `useStudentPerks.ts` | `useStudentPerks`, `useStudentPerk`, `rememberStudentPerks`, `rememberedStudentPerk`: queries active `public.student_perks` rows with memory caching and `unavailable` fallback when the table is missing |

### Partner Hooks & Forms

| File / dir | Purpose |
| --- | --- |
| `usePartnerBrand.ts` | `getPartnerBrand` and `usePartnerBrand`: resolves the partner's assigned brand via `partner_profiles` joined to `brands` (falling back to the legacy `partner_profiles.brand_name` column) |
| `usePartnerBrandProfile.ts` | `usePartnerBrandProfile`: loads partner brand rows and updates `public.brands` with optional `uploadBrandLogo`, checking for RLS empty no-ops and duplicate names (`23505`) |
| `usePartnerDeals.ts` | `usePartnerDeals`, `getPartnerDealLifecycle`, `computePartnerDealMetrics`: lists and deletes `public.deals` matched by `brand_id` or `partner_id` and computes lifecycle counts |
| `usePartnerDealStats.ts` | `usePartnerDealStats`: calls `get_partner_deal_stats` RPC, falling back to `redemption_events` and `confirmed_redemptions` head counts if the RPC errors |
| `useBrandApplication.ts` | `useBrandApplication`, `submitBrandApplication` (`submit_brand_application` RPC), `validateBrandApplication`, `applicationSubtitle`, `applicationsSchemaMissing`: reads/submits brand applications on `public.brands` (`applicant_user_id`) |
| `dealForm.ts` | Structured offer validators/formatters (`OfferDraft`, `offerColumnPayload`, `offerDraftFromRow`, `parsePositiveAmount`, `withoutTrailingDiscount` with bounded RegExp cache), Colombo UTC+05:30 off-peak helpers (`isOfferWindowOpen`, `nextOfferWindowLabel`, `compactOfferTagline`, `fullOfferTerms`), CSPRNG `generateRedemptionCode` (`UD-...`), schedule validation, and redundant copy checks |
| `brandForm.ts` | `BRAND_CATEGORIES`, `BRAND_CATEGORY_OPTIONS`, `categoryOptionsFor`, `validateBrandProfile`, and `isDuplicateBrandName` |

### Admin Hooks

| File / dir | Purpose |
| --- | --- |
| `useAdmin.ts` | `sanitizePostgrestSearch`, `useAdminOverview`, `useAdminVerifications` (`approve_manual_verification` / `reject_manual_verification` RPCs + 300 s signed proof URLs), `useAdminDeals` (`admin_list_all_deals` RPC + `deals` timing merge), `useAdminUsers` (`list_users_with_roles`, `promote_user_to_partner`, `demote_user_to_student`), `useAdminEvents`, and `useAdminPendingEvents` |
| `useAdminOverview.ts` | Compatibility re-export of `useAdminOverview`, `AdminOverviewMetrics`, and `UseAdminOverviewResult` from `useAdmin.ts` |
| `useAdminAnalytics.ts` | `useAdminAnalytics`: calls `get_redemption_analytics_by_shop` and `admin_list_all_deals` RPCs plus `redemption_events` (`scan_result = "valid"`), computing per-brand and global totals |
| `useAdminBrands.ts` | `useAdminBrands`: CRUD operations on `public.brands` with `uploadBrandLogo` |
| `useAdminBrandApplications.ts` | `useAdminBrandApplications`: lists pending `brands` applications and calls `approve_brand_application` / `reject_brand_application` RPCs |
| `useAdminInquiries.ts` | `useAdminInquiries`: queries and updates `status` on `public.inquiries` (`"new"` or `"all"` filter) |
| `useAdminBlog.ts` | `useAdminBlog`: queries, creates, toggles `is_published`, and deletes rows in `public.posts` |
| `useAdminStudentPerks.ts` | `useAdminStudentPerks`: CRUD, `is_active` toggle, and `sort_order` swap operations on `public.student_perks` |

### General Utilities, Forms, Legal & Navigation

| File / dir | Purpose |
| --- | --- |
| `appDialog.ts` | Queued app-level confirmation/alert store (`subscribeDialog`, `showDialog`, `closeDialog`) with native `Alert.alert` fallback and unsubscribe reset |
| `autofillKeyboard.ts` | Keyboard dismissal (`dismissKeyboard`) and heuristic OS-autofill completion detector (`inferAutofillKind`, `noteAutofillChange`) |
| `httpUrl.ts` | `asHttpUrl`: prepends `https://` when scheme is omitted and validates `http:` / `https:` URLs |
| `inquiryForm.ts` | `SUPPORT_EMAIL` (`unideals.lk@gmail.com`), `INQUIRY_TYPE_OPTIONS`, `parseInquiryType`, `needsBrandName`, `validateInquiry`, and `buildMailtoUrl` |
| `legalContent.ts` | `TERMS_UPDATED`, `PRIVACY_UPDATED`, `DELETE_ACCOUNT_URL`, `TERMS_SECTIONS`, and `PRIVACY_SECTIONS` |
| `routeParams.ts` | Typed Expo Router href builders (`dealPath`, `eventPath`, `perkPath`), `asRouteId`, `asScheduleParam`, and `qrPayloadKind` (`unideals://ticket/...`, `unideals://student/...`) |
| `tabBar.ts` | Floating tab-bar & search morph dimensions (`TAB_BAR_OUTER_HEIGHT`, `TAB_BAR_PILL_PADDING`, `SEARCH_FIELD_HEIGHT`) and layout/bottom-inset calculators (`resolveFloatingTabBarLayout`, `floatingTabBarBottomOffset`, `tabBarHideSlack`, `tabBarListBottomPadding`, `searchFieldTargetLayout`, `fallbackSearchChipLayout`) |
| `useUnsavedChangesGuard.ts` | `useUnsavedChangesGuard`: uses Expo Router's `usePreventRemove` and `showDialog` when `isDirty` is true to prompt before leaving, returning an `allowLeave()` callback for post-save navigation |

## Key behaviors / dependencies

- **Environment variables**: `supabase.ts` reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (falling back to `Constants.expoConfig?.extra.supabaseUrl` / `supabaseAnonKey`); `pushNotifications.ts` reads `Constants.easConfig?.projectId` or `Constants.expoConfig?.extra?.eas?.projectId`.
- **Supabase tables & views (queried in `src/lib/`)**: `app_update_policy`, `brands`, `confirmed_redemptions`, `deals`, `events`, `inquiries`, `manual_verifications`, `partner_profiles`, `posts`, `push_tokens`, `redemption_events`, `saved_deals`, `student_perks`, and `user_roles` (note: `allowed_domains` and `student_redemption_tickets` are queried from `src/components/VerificationPanel.tsx` and `app/deal/[id].tsx`, respectively).
- **Supabase RPCs & Edge Functions (`src/lib/`)**:
  - RPCs: `get_public_deals`, `get_public_deal_by_id`, `get_partner_deal_stats`, `submit_brand_application`, `list_users_with_roles`, `admin_list_all_deals`, `approve_manual_verification`, `reject_manual_verification`, `promote_user_to_partner`, `demote_user_to_student`, `get_redemption_analytics_by_shop`, `approve_brand_application`, `reject_brand_application`, `upsert_own_push_token`, `unregister_push_token`.
  - Edge Function: `delete-account` (`deleteAccount.ts`, deployed from companion web repo `../unideals`).
- **Supabase Storage buckets**: `avatars`, `brand-logos`, `deal-images`, `event-images` (all public URLs via `getPublicUrl`), and `verification-documents` (private bucket accessed via 300 s `createSignedUrl`).

## Conventions / gotchas

- `supabase.ts` imports `./polyfillWebCrypto` first so `crypto.subtle.digest` and `btoa` exist before Supabase initializes PKCE on Hermes, and guards native storage/AppState listeners with `typeof window !== "undefined"` for SSR/static web compatibility.
- On background-to-foreground resume, `supabase.ts` aborts stale in-flight requests (`"Your connection dropped. Try again."`), drains the OS-killed idle socket against `/auth/v1/health`, restarts auth auto-refresh, notifies `subscribeToAppResume` listeners, and reconnects Realtime while letting `waitForForegroundConnection()` hold new deep-link code exchanges until the socket drain finishes.
- All Keychain touches (`secureAuthStorage.ts` and `pushNotifications.ts`) must go through `withKeychainLock` (`keychainLock.ts`) to prevent iOS 26 `EXC_BAD_ACCESS` crashes on concurrent `SecItemCopyMatching` calls.
- `uploadLocalFile.ts` reads local file URIs via `fetch(uri).arrayBuffer()` rather than `Blob` because `fetch().blob()` is unreliable under Hermes/Expo.
- Several hooks implement graceful schema/RPC degradation: `useStudentPerks`, `useAdminStudentPerks`, `useBrandApplication`, and `useAdminBrandApplications` detect missing-table/column/function codes (`42P01`, `PGRST205`, `42703`, `PGRST202`, `42883`) to show an `unavailable` state, and `usePartnerDealStats` falls back to count queries when `get_partner_deal_stats` errors.
- All image upload helpers (`avatarUpload.ts`, `brandLogoUpload.ts`, `dealImageUpload.ts`, `eventImageUpload.ts`, `verificationDocuments.ts`) enforce a 5 MB size cap and route through `compressImage.ts` + `uploadLocalFile.ts`.
- `useAdminBrands.ts` re-exports `BRAND_CATEGORIES` from `brandForm.ts`.

## Related

- Parent: [../README.md](../README.md)
- Siblings: [../context/README.md](../context/README.md), [../types/README.md](../types/README.md), [../theme/README.md](../theme/README.md), [../components/README.md](../components/README.md), [../screens/README.md](../screens/README.md)
