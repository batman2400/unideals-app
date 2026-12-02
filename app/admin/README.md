# admin

Expo Router screens for the admin portal covering platform overview, analytics, moderation queues, and content, user, and brand management.

## Contents

| File / dir | Purpose |
| --- | --- |
| `analytics.tsx` | `AdminAnalyticsScreen` showing global or brand-filtered funnel bars (Online Code Reveals, In-Store Tickets Generated, Partner Scans, Confirmed Redemptions), brand scan summaries, per-deal stats, and recent scan activity. |
| `blog.tsx` | `AdminBlogScreen` listing blog posts with publish/draft toggling, deletion, and a modal form to create Markdown articles. |
| `brand-applications.tsx` | `AdminBrandApplicationsScreen` reviewing pending brand applications with approve and modal rejection-reason workflows. |
| `brands.tsx` | `AdminBrandsScreen` providing CRUD management (create/edit modal with logo picker and social handles, plus delete) for partner brands. |
| `dashboard.tsx` | `AdminDashboardScreen` displaying platform metrics (`StatCard` grid) and grouped navigation links (`SettingsGroup`) to all admin tools. |
| `deals.tsx` | `AdminDealsScreen` and exported `AdminDealsView` providing debounced search, status filtering, approve/pause/activate actions, and deletion. |
| `events.tsx` | `AdminEventsScreen` and exported `AdminEventsView` providing debounced search and deletion for non-finished campus events. |
| `finished-deals.tsx` | `AdminFinishedDealsScreen` rendering `AdminDealsView` with `finishedOnly` to list and delete ended deals. |
| `finished-events.tsx` | `AdminFinishedEventsScreen` rendering `AdminEventsView` with `finishedOnly` to list and delete past events. |
| `inquiries.tsx` | `AdminInquiriesScreen` filtering `new` vs `all` inquiries with `mailto:` reply, mark-read, and archive actions. |
| `pending-events.tsx` | `AdminPendingEventsScreen` moderating user-submitted events with approval confirmation and platform-specific rejection prompts. |
| `perks.tsx` | `AdminPerksScreen` managing curated global student perks (visibility toggle, up/down reordering, delete, and create/edit modal). |
| `users.tsx` | `AdminUsersScreen` listing users with email copy, role filtering, debounced search, student-to-partner promotion, and partner demotion. |
| `verifications.tsx` | `AdminVerificationsScreen` reviewing student verification requests across `email_otp` and `manual` queues with proof previews and rejection reasons. |

## Key behaviors / dependencies

- Data loading and mutations are handled via hooks in `@/lib/`: `useAdminOverview`, `useAdminDeals`, `useAdminEvents`, `useAdminPendingEvents`, `useAdminUsers` (`@/lib/useAdmin`), `useAdminAnalytics` (`@/lib/useAdminAnalytics`), `useAdminBlog` (`@/lib/useAdminBlog`), `useAdminBrandApplications` (`@/lib/useAdminBrandApplications`), `useAdminBrands` (`@/lib/useAdminBrands`), `useAdminInquiries` (`@/lib/useAdminInquiries`), and `useAdminStudentPerks` (`@/lib/useAdminStudentPerks`).
- Domain helpers and types come from `@/types/database` (`getAdminDealLifecycle`, `slugifyTitle`, `AdminDeal`, `AdminRecentScan`, `AdminUser`, `BlogPost`, `Brand`, `CampusEvent`, `Inquiry`, `ManualVerification`), `@/lib/eventTiming` (`isComingSoonEvent`, `isFinishedEvent`), `@/lib/maps` (`formatPlace`), `@/lib/studentPerks` (`PERK_CATEGORIES`), and `@/lib/verificationRejectReasons` (`VERIFICATION_REJECT_REASONS`, `formatVerificationRejectReason`).
- Shared UI and keyboard helpers are imported from `@/components/`: `Button`, `FormField`, `ImagePickerField`, `KeyboardFormScroll`, `SegmentedControl`, `Select`, `SettingsGroup`, `StatCard`, `useKeyboardInset`, `useKeyboardScroll`, `requestKeyboardScroll`, and `withKeyboardPadding`.
- Uses `expo-router` (`useRouter`, `useLocalSearchParams`), `expo-image`, `expo-clipboard` (email copy in `users.tsx`), `expo-linking` (`mailto:` in `inquiries.tsx`, opening proof URLs in `verifications.tsx`), and `react-native-safe-area-context`.
- `dashboard.tsx` exits back to `/profile` via `router.replace("/profile")` and pushes `/admin/*` sub-routes (passing `{ role: "partner" }` to `/admin/users` from the Total Partners card).

## Conventions / gotchas

- None of the `app/admin/*.tsx` screens call `useAuth()` or check user roles directly; route access control and Supabase authorization are enforced outside these files.
- `deals.tsx` and `events.tsx` export reusable views (`AdminDealsView`, `AdminEventsView`) shared with `finished-deals.tsx` and `finished-events.tsx`; passing `finishedOnly` in `AdminDealsView` forces the filter to `"expired"`.
- `deals.tsx`, `events.tsx`, and `users.tsx` debounce search text inputs by `400ms` before updating `searchQuery`.
- `users.tsx` reads an optional `role` query parameter (`partner`, `student`, or `admin`) to initialize and sync `roleFilter`; `admin` accounts are labeled `"Protected"` with no promote/demote actions.
- `pending-events.tsx` uses `Alert.prompt` (`plain-text`) on iOS for optional rejection reasons and falls back to a custom `Modal` with `TextInput` on non-iOS platforms.
- `brand-applications.tsx` and `perks.tsx` show a setup banner and suppress the empty-state message when `unavailable` is true (indicating the corresponding `student_perks` / brand-application SQL migrations in `../../supabase/README.md` or the companion web repo have not been applied).
- `verifications.tsx` partitions requests into `email_otp` (`method === "email_otp" && status === "awaiting_confirmation"`) and `manual` (`method !== "email_otp" && status === "pending"`) so admins can inspect or reject stalled OTP requests alongside manual student ID submissions.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../partner/README.md](../partner/README.md)
- Sibling: [../(tabs)/README.md](<../(tabs)/README.md>)
