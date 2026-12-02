# perk

Dynamic route directory rendering detail pages for curated global student perks and external provider links.

## Contents

| File / dir | Purpose |
| --- | --- |
| `[id].tsx` | `PerkDetailScreen` showing the provider logo, summary, availability, verification date, eligibility, claim steps, disclaimer, and external provider CTA. |

## Key behaviors / dependencies

- Route params & data hook: extracts `id` via `useLocalSearchParams` (taking `id[0]` if array) and fetches data via `useStudentPerk(perkId)` (`@/lib/useStudentPerks`).
- Helpers & components: `formatVerifiedOn`, `officialHttpsUrl`, `perkDisclaimer` (`@/lib/studentPerks`), `DetailLayout`, `Button`, `PerkLogo` (`@/components/`), `Linking` from `react-native`, and `react-native-safe-area-context`.

## Conventions / gotchas

- Provider URLs are validated with `officialHttpsUrl(perk.officialUrl)`; if null, `"Get this perk"` is disabled and the clickable URL text is omitted.
- Errors from `Linking.openURL(offerUrl)` are caught and displayed inline via `linkError`.
- Displays `perkDisclaimer(perk.providerName)` and a notice that Uni Deals does not check eligibility or issue the offer.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../(tabs)/README.md](<../(tabs)/README.md>)
- Sibling: [../admin/README.md](../admin/README.md)
