# screens

Screen-level composite views shared across role-specific Expo Router route wrappers.

## Contents

| File / dir | Purpose |
| --- | --- |
| `ProfileScreen.tsx` | Shared profile view switching between student verification (`StudentIdCard` + `VerificationPanel`) and partner/admin headers (`extraSections`), plus account/support settings, sign-out, and account deletion. |

## Key behaviors / dependencies

- **Auth & role state**: Consumes `useAuth()` (`@/context/AuthContext`) for `user`, `role`, `isVerified`, `verifiedAt`, `isVerificationExpired`, `isVerificationExpiringSoon`, `metadata`, `signOut`, and `refreshRole`.
- **Student pass & verification**:
  - Builds the QR payload as `${STUDENT_PASS_URI_PREFIX}${user.id}` (`@/types/database`) and formats yearly expiry with `formatVerificationExpiry(verifiedAt)` (`@/lib/studentVerification`).
  - Derives `passStatus` as `"verified"`, `"pending"`, `"expired"`, or `"unverified"` and shows `VerificationPanel` only when `extraSections === undefined`, `role === "student"`, and `(!isVerified || isVerificationExpiringSoon)`.
  - Loads verification request status via `useStudentVerificationRequest(user?.id, showVerification)` (`@/lib/useVerificationRequest`) and brand application status via `useBrandApplication(role === "student" ? user?.id : null)` (`@/lib/useBrandApplication`).
- **Navigation & settings**: Uses `useRouter()` (`expo-router`) to push `/edit-profile`, `/become-partner` (students), `/partner/brand` (partners), `/saved`, `/help`, `/contact`, `/terms`, and `/privacy`.
- **Account deletion & sign-out**: Confirms sign-out and account deletion via `showDialog` (`@/lib/appDialog` / `AppDialogHost`); account deletion calls `deleteOwnAccount()` (`@/lib/deleteAccount`) and then `signOut()`.
- **Scroll & keyboard chrome**: Uses `ScrollView` with `useTabBarScreenInset` (`@/context/TabBarMotionContext`), `GlassBackdrop`, `useKeyboardScroll(scrollRef, isFocused)` (`@/components/KeyboardForm` gated via `useIsFocused()`), and `tabBarListBottomPadding(insets.bottom)` (`@/lib/tabBar`).

## Conventions / gotchas

- **`extraSections` switches student vs. staff layout**: Omitting `extraSections` (`extraSections === undefined`) renders the flippable `StudentIdCard` and `VerificationPanel`; passing `extraSections` (even an empty fragment) swaps the top block for the compact identity row + `ROLE_LABEL` pill (`Verified Student`, `Verified Brand`, `Verified Admin`) and injects `extraSections` in place of verification.
- **Verification refresh updates both request and auth state**: `handleVerificationChange` calls `refreshVerification()` and `refreshRole()` so instant email-OTP verification or manual submission immediately updates the `StudentIdCard` status.
- **Delete account errors during post-delete sign-out are logged only**: If `deleteOwnAccount()` succeeds but the subsequent `signOut()` returns an error, it is logged via `console.error` rather than surfaced as a deletion failure alert.

## Related

- Parent: [../README.md](../README.md)
- Siblings: [../components/README.md](../components/README.md), [../context/README.md](../context/README.md), [../lib/README.md](../lib/README.md), [../theme/README.md](../theme/README.md), [../types/README.md](../types/README.md)
