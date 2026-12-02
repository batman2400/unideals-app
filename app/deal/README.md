# deal

Dynamic route directory rendering individual deal details, verification walls, and online or in-store redemption flows.

## Contents

| File / dir | Purpose |
| --- | --- |
| `[id].tsx` | `DealDetailScreen` plus local `ScheduleWall` (expired/coming-soon gate), `VerificationWall` (student verification gate), `OnlineRedemption`, and `InStoreRedemption` components. |

## Key behaviors / dependencies

- Auth & access gating: reads `isAuthenticated`, `isVerified`, `role`, `user`, and `isVerificationExpired` from `useAuth()` (`@/context/AuthContext`), `usePartnerBrand(role === "partner" ? user?.id : null)`, and `useStudentVerificationRequest(user?.id, ...)`.
- Data hooks: `useDeal(id || undefined, accessKey)` (`@/lib/useDeals`) keyed on auth/role/verification state, and `useSavedDeals()` (`@/lib/useSavedDeals`).
- Supabase RPCs & Realtime:
  - `OnlineRedemption` calls `supabase.rpc("reveal_online_deal_code", { target_deal_id })` (via `withTimeout` with `REQUEST_TIMEOUT_MS`) and `supabase.rpc("log_online_code_event", { target_deal_id, target_event_type })` for `"copy"` and `"click_through"`.
  - `InStoreRedemption` calls `supabase.rpc("generate_instore_ticket", { target_deal_id, ticket_duration_minutes: TICKET_DURATION_MINUTES })` and monitors the issued ticket's `redeemed_at` column on `student_redemption_tickets` via Supabase Realtime (`postgres_changes` channel `ticket-${ticketCode}`) plus a fallback poll.
- UI & helpers: `react-native-qrcode-svg` (`QRCode` encoding `${TICKET_URI_PREFIX}${ticketCode}`, i.e. `unideals://ticket/<code>`), `expo-clipboard`, `expo-image`, `Button`, `SaveDealButton`, `LocationRow`, `brandHubPath`, `isRedundantDealCopy` (`@/lib/dealForm`), `eventTiming` helpers, `asHttpUrl`, and `asRouteId`.
- Navigation: pushes `brandHubPath(deal.brand)`, `/profile` from `VerificationWall`, and `/contact` (`type: "support"`) from `"Report this deal"`.

## Conventions / gotchas

- `canRevealRedemption` allows redemption only for `admin`, the owning partner (`deal.brand` matching `brandName` case-insensitively), or an authenticated verified `student`; `isExpiredDeal` and `isComingSoonDeal` schedule walls take precedence over verification and redemption panels.
- `OnlineRedemption` validates `storeUrl` with `asHttpUrl` before showing the `"Go to store"` button, and surfaces `log_online_code_event` errors as a non-blocking `logNotice` so the revealed code remains usable.
- `InStoreRedemption` sets `TICKET_DURATION_MINUTES = 10` and pairs Realtime with a `3000` ms fallback query on `student_redemption_tickets` to reflect partner scans promptly.
- `description` is hidden when `isRedundantDealCopy(deal.description, deal.title, deal.discount)` returns true (i.e., when the description duplicates the title or discount).

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../brand/README.md](../brand/README.md)
- Sibling: [../edit-deal/README.md](../edit-deal/README.md)
- Sibling: [../partner/README.md](../partner/README.md)
