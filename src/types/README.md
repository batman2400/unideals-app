# types

TypeScript definitions, row-to-UI mappers, lifecycle helpers, and canonical constants mirroring the Uni Deals Supabase schema and RPC payloads.

## Contents

| File / dir | Purpose |
| --- | --- |
| `database.ts` | Exports Supabase table/RPC row interfaces (`*Row`), camel-cased UI models, `map*` mappers, role/lifecycle helpers, QR URI prefixes, and category/option constants |

## Key behaviors / dependencies

- **Auth, roles & profiles**: `UserRole` (`"student" | "partner" | "admin"`), `USER_ROLES`, `isUserRole()`, `UserRoleRow` (`public.user_roles`), `UserMetadata` (stored on `auth.users.user_metadata`; no `public.profiles` table), and `PartnerProfileRow` (`public.partner_profiles`).
- **Deals, tickets & redemptions**: `DealType`, `DealStatus`, `DealOfferType`, `FreebieKind`, `PublicDealRow` / `Deal` / `mapDeal()` (including `minSpend`, `saleExtraPercent`, `freebieKind`, `offpeakDays`, `offpeakStart`, `offpeakEnd`), `OnlineCodeEventType`, `RevealDealCodeRow`, `InstoreTicketRow`, `ScanResult`, `ValidateTicketRow`, `SavedDealRow` (`public.saved_deals`), `PartnerDealRow` / `PartnerDeal` / `mapPartnerDeal()`, and `PartnerDealStatsRow` / `PartnerDealStats` / `mapPartnerDealStats()`.
- **Events & brands**: `EventStatus`, `EventCategory`, `EventAudience`, `EventRow` / `CampusEvent` / `mapEvent()`, `BrandRow` / `Brand` / `mapBrand()`, `OFFICIAL_DEAL_CATEGORIES`, `EVENT_CATEGORY_OPTIONS`, and `EVENT_AUDIENCE_OPTIONS`.
- **Admin moderation & content**: `AdminRecentScan`, `ManualVerification` (`ManualVerificationMethod`, `ManualVerificationStatus`, `InstitutionType`), `AdminDeal` (`AdminDealLifecycle`, `getAdminDealLifecycle()`), `AdminUser`, `Inquiry` (`InquiryStatus`), `BlogPost` (`slugifyTitle()`), and their corresponding `*Row` interfaces and `map*()` helpers.
- **Platform config & QR prefixes**: `AppUpdatePolicyRow` (`public.app_update_policy`), `PushTokenRow` (`public.push_tokens`), `VerificationRpcResult`, `TICKET_URI_PREFIX` (`"unideals://ticket/"` for in-store deal tickets), and `STUDENT_PASS_URI_PREFIX` (`"unideals://student/"` for the Student Pass ID card, rejected by the partner deal scanner).

## Conventions / gotchas

- `mapDeal` computes `isComingSoon` and `isExpired` from both the RPC boolean flags (`is_coming_soon`, `is_expired`) and client-side `start_time` / `end_time` checks because `get_public_deals()` / `get_public_deal_by_id()` null out `end_time` when a partner hides the end date, making `is_expired` the authoritative expiry signal.
- `PartnerDealRow.status` and `AdminDealRow.status` remain `string` rather than `DealStatus` because legacy `"active"` and `"expired"` values coexist with `"pending" | "approved" | "rejected" | "paused"`; `getAdminDealLifecycle` treats both `"active"` and `"approved"` as live candidates.
- `AdminDealRow` expects `start_time`, `end_time`, and `db_status` merged client-side from `deals` alongside `admin_list_all_deals` output; `mapAdminDeal` falls back `dbStatus` to `row.status`.
- Domain models for student perks (`StudentPerk`, `StudentPerkRow`) and brand applications (`BrandApplication`) are defined in `../lib/studentPerks.ts` and `../lib/useBrandApplication.ts` rather than `database.ts`.

## Related

- Parent: [../README.md](../README.md)
- Siblings: [../context/README.md](../context/README.md), [../lib/README.md](../lib/README.md), [../components/README.md](../components/README.md), [../screens/README.md](../screens/README.md), [../theme/README.md](../theme/README.md)
