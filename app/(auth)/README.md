# (auth)

Unauthenticated route group hosting the sign-in, account creation, social OAuth, and password-reset request flow.

## Contents

| File / dir | Purpose |
| --- | --- |
| `_layout.tsx` | Headerless `Stack` navigator (`AuthLayout`) with `colors.background` scene styling registering the `login` screen. |
| `login.tsx` | Tabbed `"signin"` / `"signup"` screen (`LoginScreen`) supporting email/password auth, password visibility toggle, forgot-password reset emails, Google Sign-In, and iOS Sign in with Apple. |

## Key behaviors / dependencies

- **Guard**: Mounted inside `<Stack.Protected guard={!isAuthenticated}>` in `../_layout.tsx`.
- **AuthContext (`useAuth`)**: Calls `signIn`, `signUp(email, password, { fullName, username })`, `signInWithGoogle`, `signInWithApple`, and `resetPassword`.
- **Platform & validation helpers**: Checks `isAppleSignInAvailable()` (`@/lib/appleAuth`) only when `Platform.OS === "ios"`, validates signup passwords with `validatePasswordStrength` / `PASSWORD_HINT` (`@/lib/passwordPolicy`), and renders `AppleSignInButton` (`@/components/AppleSignInButton`), `GoogleSignInButton` & `AuthDivider` (`@/components/GoogleSignInButton`), `KeyboardFormScroll` / `requestKeyboardScroll` (`@/components/KeyboardForm`), and `Button` (`@/components/Button`).
- **Route parameters**: Reads `useLocalSearchParams<{ error?: string }>()` so auth deep-link or OAuth callback failures redirected to `/login` appear inline.
- **Assets**: Loads `../../assets/logo.png` in the header brand block.

## Conventions / gotchas

- **Submission gating**: `canSubmit` requires `EMAIL_PATTERN` (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) on both tabs, `password.length >= 8` on sign-in, and `validatePasswordStrength(password)` plus `fullName.trim().length > 1` and `username.trim().length > 1` on sign-up.
- **Forgot password prerequisite**: `handleForgotPassword` requires a valid email address (`EMAIL_PATTERN`) in the email field before calling `resetPassword(email)`.
- **Post-signup behavior**: Successful email sign-up does not navigate immediately; it displays an email-confirmation notice, switches back to the `"signin"` tab, and clears the password field.
- **Concurrency lock**: Shared `isBusy` (`isSubmitting || isGoogleSubmitting || isAppleSubmitting`) prevents overlapping email, Google, and Apple sign-in requests.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../auth/README.md](../auth/README.md)
- Sibling: [../(tabs)/README.md](<../(tabs)/README.md>)
