# edit-deal

Dynamic route directory hosting the partner deal editing form.

## Contents

| File / dir | Purpose |
| --- | --- |
| `[id].tsx` | `EditDealScreen` (with local `ToggleRow` helper) for loading, validating, and updating an existing partner deal. |

## Key behaviors / dependencies

- Auth & partner ownership: reads `user` from `useAuth()` (`@/context/AuthContext`) and brand state from `usePartnerBrand(user?.id)` (`@/lib/usePartnerBrand`).
- Supabase table & storage: queries and updates `deals` via `supabase.from("deals")` scoped by `id = dealId` and `.or(\`brand_id.eq.${brandId},partner_id.eq.${user.id}\`)` (falling back to `.eq("partner_id", user.id)` when `brandId` is null for legacy `partner_profiles` without a `brands` row). Uploads new images via `uploadDealImage` (`@/lib/dealImageUpload`) using `IMAGE_UPLOAD_TIMEOUT_MS` and saves with `SAVE_TIMEOUT_MS`.
- Form & validation helpers: `@/lib/dealForm` (`offerColumnPayload`, `offerDraftFromRow`, `validateOfferDraft`, `validateSchedule`, `isoToDate`, `DEAL_CATEGORY_OPTIONS`, `DEAL_TYPE_OPTIONS`, `OFFER_TYPE_OPTIONS`), `validateLocation` (`@/lib/maps`), `asHttpUrl`, `asRouteId`, `showDialog` (`@/lib/appDialog`), `useUnsavedChangesGuard`, and `OFFICIAL_DEAL_CATEGORIES` (`@/types/database`).
- Components: `Button`, `DateTimeField`, `FormField`, `ImagePickerField`, `KeyboardFormScroll`, `LocationField`, `OfferStructureFields`, and `Select`.

## Conventions / gotchas

- Dirty tracking compares a serialized `formKey` against `baselineRef.current` once `hydrated` is true; `allowLeave()` (from `useUnsavedChangesGuard`) is invoked on successful save before showing the `showDialog` confirmation that calls `router.back()`. If initial `loadDeal()` fails (`!hydrated && error`), a retry/back view replaces the blank form so partial empty state cannot be submitted.
- `redemptionCode` is uppercased on input and trimmed/uppercased on save; Postgres unique-violation error code `23505` is mapped to a brand-unique promo code error message.
- Changing `offerType` to an option where `isOfferValueRequired` is false clears `offerValue`; if `startAt` is unset on save, `start_time` defaults to `new Date().toISOString()`.
- If `updateQuery.select("id").maybeSingle()` returns no row, the screen reports `"Update blocked. You can only edit your own brand offers."`.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../partner/README.md](../partner/README.md)
- Sibling: [../deal/README.md](../deal/README.md)
