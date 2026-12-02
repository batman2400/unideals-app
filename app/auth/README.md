# auth

OAuth PKCE deep-link landing route (`unideals://auth/callback`) that displays a transition state while the root layout finishes session exchange.

## Contents

| File / dir | Purpose |
| --- | --- |
| `callback.tsx` | Loading screen (`AuthCallbackScreen`) that waits on `AuthContext` resolution and routes to `/reset-password`, `/`, or `/login` on timeout. |

## Key behaviors / dependencies

- **`useAuth` (`@/context/AuthContext`)**: Watches `isAuthenticated`, `isLoading`, and `isPasswordRecovery`.
- **Navigation (`useRouter`)**: Replaces to `/reset-password` when `isPasswordRecovery` is true, `/` when `isAuthenticated` is true, or `/login` with an error param if session resolution times out.
- **Root layout coordination**: Registered outside `Stack.Protected` in `../_layout.tsx`; `NavigationGuard` performs the `handleAuthDeepLink(url)` PKCE code exchange while `callback.tsx` observes the resulting auth state.

## Conventions / gotchas

- **Timeout fallback**: If `!isLoading && !isAuthenticated` persists for `FALLBACK_MS` (`15000` ms), `callback.tsx` replaces to `/login` with `"Sign-in didn't finish. Please try again from the login screen."`.
- **Recovery precedence**: `isPasswordRecovery` is checked before `isAuthenticated` so password-recovery redirects do not route directly to `/`.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../(auth)/README.md](<../(auth)/README.md>)
- Sibling: [../(tabs)/README.md](<../(tabs)/README.md>)
