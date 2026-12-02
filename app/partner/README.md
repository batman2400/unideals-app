# partner

Expo Router screens for the partner portal covering dashboard metrics, deal management, brand profile editing, analytics, and in-store ticket scanning.

## Contents

| File / dir | Purpose |
| --- | --- |
| `analytics.tsx` | `PartnerAnalyticsScreen` displaying aggregate totals, online/in-store conversion funnel bars, and per-deal performance cards. |
| `brand.tsx` | `PartnerBrandScreen` allowing partners to switch between linked brands (if multiple) and update brand info, social handles, location, and logo. |
| `dashboard.tsx` | `PartnerDashboardScreen` presenting the primary scanner CTA, deal/redemption `StatCard` metrics, and `ActionTile` navigation shortcuts. |
| `deals.tsx` | `PartnerDealsScreen` and exported `PartnerDealsView` listing partner deals with status filtering, edit navigation, and delete confirmation. |
| `finished-deals.tsx` | `PartnerFinishedDealsScreen` rendering `PartnerDealsView` with `finishedOnly` to display expired deals. |
| `scanner.tsx` | `PartnerScannerScreen` providing QR camera scanning (`expo-camera`) and manual `UD-` code entry to validate in-store tickets. |

## Key behaviors / dependencies

- Auth & partner hooks: `analytics.tsx`, `brand.tsx`, `dashboard.tsx`, and `deals.tsx` read `user` from `useAuth()` (`@/context/AuthContext`), paired with `usePartnerBrand` (`@/lib/usePartnerBrand`), `usePartnerDeals` / `getPartnerDealLifecycle` (`@/lib/usePartnerDeals`), `usePartnerDealStats` (`@/lib/usePartnerDealStats`), and `usePartnerBrandProfile` (`@/lib/usePartnerBrandProfile`).
- Supabase access:
  - `dashboard.tsx` queries `confirmed_redemptions` (`select("id", { count: "exact", head: true }).eq("partner_id", user.id)`).
  - `scanner.tsx` calls RPC `validate_instore_ticket` (`{ scanned_payload, scan_method }`) wrapped with `withTimeout(..., REQUEST_TIMEOUT_MS, ...)`.
- Navigation: `dashboard.tsx` replaces to `/profile` and pushes `/partner/scanner`, `/partner/deals`, `/partner/finished-deals`, `/partner/analytics`, `/partner/brand`, `/create-deal`, and `/create-event`; `deals.tsx` pushes `/create-deal` and `/edit-deal/${item.id}`; `brand.tsx` pushes `/contact` (`{ type: "partner" }`) when no brand is linked.
- Camera & lifecycle in `scanner.tsx`: uses `CameraView` and `useCameraPermissions` from `expo-camera` (QR barcode scanning only), `useFocusEffect` from `expo-router`, and `AppState`.

## Conventions / gotchas

- `scanner.tsx` applies a `2500ms` (`SCAN_COOLDOWN_MS`) cooldown between camera scans plus a `verifyingRef` lock to prevent duplicate RPC submissions, and rejects Student Pass QR URIs (`STUDENT_PASS_URI_PREFIX`, `unideals://student/...`, which identify the student rather than a deal redemption ticket) with an error message.
- `scanner.tsx` closes the camera on screen blur (`useFocusEffect`) and when `AppState` leaves `"active"`, reopening on return to `"active"` only if it was open before backgrounding and the screen remains focused.
- `scanner.tsx` keeps an in-memory `history` list capped at the 5 most recent `"valid"` redemptions.
- `deals.tsx` exports `PartnerDealsView` for reuse in `finished-deals.tsx`: when `finishedOnly` is false, `"expired"` deals are excluded even under `filter === "all"`; when `finishedOnly` is true, only `"expired"` deals are shown (badged as `"finished"`).
- `brand.tsx` only renders the brand picker `Select` when `brands.length > 1`.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../edit-deal/README.md](../edit-deal/README.md)
- Sibling: [../deal/README.md](../deal/README.md)
- Sibling: [../admin/README.md](../admin/README.md)
