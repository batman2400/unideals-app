# context

React Context providers supplying global authentication/role/verification state and floating tab-bar/search animation state to the app tree.

## Contents

| File / dir | Purpose |
| --- | --- |
| `AuthContext.tsx` | Session bootstrap, role/verification resolution, realtime sync, push registration, and auth actions (`AuthProvider`, `useAuth`, `AuthContextValue`, `AuthResult`, `SignUpDetails`). |
| `TabBarMotionContext.tsx` | Reanimated scroll-driven tab-bar collapse and search navigation state (`TabBarMotionProvider`, `useTabBarMotion`, `useTabBarCollapseScrollHandler`, `useRevealTabBar`, `useShowTabBar`, `useTabBarScreenInset`, `SearchScope`). |

## Key behaviors / dependencies

- **`AuthProvider` / `useAuth()`**:
  - Restores the session via `supabase.auth.getSession()` and listens to `supabase.auth.onAuthStateChange` (`PASSWORD_RECOVERY`, `SIGNED_OUT`, `TOKEN_REFRESHED`, `USER_UPDATED`).
  - Rehydrates cached role state via `readCachedUserRole` / `writeCachedUserRole` / `clearCachedUserRole` and password-recovery state via `readPasswordRecoveryUser` / `writePasswordRecoveryUser` / `clearPasswordRecoveryUser` (`@/lib/roleCache`).
  - Resolves authoritative role and student verification state by calling `expire_stale_student_verifications` RPC (non-blocking), `get_user_role` RPC, and `public.user_roles` (`role, is_verified, verified_at`), computing 12-month expiry flags via `@/lib/studentVerification`.
  - Attaches a Supabase Realtime `postgres_changes` channel on `public.user_roles` (`user_id=eq.${userId}`), reattaches on `subscribeToRealtimeReady`, and refreshes role on `subscribeToAppResume` (`@/lib/supabase`).
  - Registers Expo push tokens (`registerStudentPushToken`, `subscribeToPushTokenRefresh`) when `role === "student"` and `!isLoading && !isPasswordRecovery`, and calls `unregisterDevicePushToken` for `partner`/`admin` roles and during `signOut` (`@/lib/pushNotifications`).
  - Exposes `signIn`, `signUp` (redirecting via `getOAuthRedirectUrl`), `signInWithApple` (`@/lib/appleAuth`), `signInWithGoogle` (`@/lib/googleAuth`), `signOut`, `resetPassword` (redirecting via `getPasswordResetRedirectUrl`), `beginPasswordRecovery`, `clearPasswordRecovery`, and `refreshRole`.
- **`TabBarMotionProvider` / `useTabBarMotion()`**:
  - Uses `react-native-reanimated` (`useSharedValue`, `useAnimatedScrollHandler`, `withTiming`) and `expo-router` (`useRouter`).
  - `openSearch` navigates directly to `/search` with `scope` (`"all" | "deals" | "events" | "brands" | "perks"`) and `q` params while setting `morphProgress.value = 1` (the imported `Easing.bezier` / `SEARCH_MORPH_MS` / `fallbackSearchChipLayout` morph helpers are currently vestigial from the disabled overlay animation); `leaveSearch` resets `morphProgress`, dismisses `Keyboard`, and navigates back to `lastTabRef.current` (default `"index"` -> `"/"`).
  - `useTabBarCollapseScrollHandler` collapses (`collapsed = 1`, 180 ms via `TAB_BAR_TOGGLE_MS`) on sustained downward scroll (`TAB_BAR_HIDE_AFTER = 28` px) and expands (`collapsed = 0`) on upward scroll (`TAB_BAR_SHOW_AFTER = 12` px) or near the top (`TAB_BAR_TOP_REVEAL = 12` px); `useTabBarScreenInset` returns a zero-margin style constant.
  - `AuthContext` clears cached deep-link state (`clearLastAuthDeepLink`) inside `signOut` and `dropLocalSession`.

## Conventions / gotchas

- Both `useAuth()` and `useTabBarMotion()` throw immediately if invoked outside `<AuthProvider>` or `<TabBarMotionProvider>`.
- Cold start only blocks `isLoading` on local session restore (`getSession()`); `readCachedUserRole` hydrates partner/admin role immediately so role-gated routes do not flicker while `get_user_role()` runs in the background.
- `readRoleRow` retries without `verified_at` if PostgREST returns a `verified_at` error, keeping compatibility if the yearly verification migration is not yet applied; if both `get_user_role` and `user_roles` succeed with no row, role defaults to `"student"`, whereas fetch errors preserve the last known role.
- `TOKEN_REFRESHED` and `USER_UPDATED` auth events skip redundant role refetches unless the active user ID has not been resolved yet.
- `signOut` caps `unregisterDevicePushToken` at `4_000` ms, `supabase.auth.signOut()` at `8_000` ms, and post-abort cleanup at `6_000` ms (`withTimeout`), falling back to `abortInFlightRequests()`, `clearPersistedSession()`, and `ignoreSessionRestoreRef.current = true` so a stuck backgrounded socket or late token refresh cannot sign the user back in.

## Related

- Parent: [../README.md](../README.md)
- Siblings: [../lib/README.md](../lib/README.md), [../types/README.md](../types/README.md), [../components/README.md](../components/README.md), [../screens/README.md](../screens/README.md), [../theme/README.md](../theme/README.md)
