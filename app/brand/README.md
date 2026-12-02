# brand

Dynamic route directory rendering a partner brand's public hub and its student offers by URL slug.

## Contents

| File / dir | Purpose |
| --- | --- |
| `[slug].tsx` | `BrandHubScreen` displaying the brand header and `DealCard` lists matched to `slug`. |

## Key behaviors / dependencies

- Route params & navigation: extracts `slug` via `useLocalSearchParams` and `asRouteId` (`@/lib/routeParams`); pushes `dealPath(item.id)` when a deal is tapped and replaces to `/deals` from the not-found state.
- Data hooks: `useDeals()` (`@/lib/useDeals`) for the deals catalogue and `useSavedDeals()` (`@/lib/useSavedDeals`) for saved-deal state and `toggleSave`.
- Domain helpers & components: `slugify` (`@/lib/brandPath`), `partitionDeals` (`@/lib/eventTiming`), `DealCard`, `ListSkeleton`, and `Button` (`@/components/`).

## Conventions / gotchas

- Brand matching reuses `useDeals()` client-side (filtering by `slugify(deal.brand) === slug` and reading `brandName` from `brandDeals[0]?.brand ?? null`) rather than querying `public.brands`; brands with zero live deals render `"Brand not found"`.
- Offers are split into live and `"Coming soon"` sections via `partitionDeals(brandDeals)`.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../deal/README.md](../deal/README.md)
- Sibling: [../(tabs)/README.md](<../(tabs)/README.md>)
