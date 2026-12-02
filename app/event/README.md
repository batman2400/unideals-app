# event

Dynamic route directory rendering campus event detail views and external registration links.

## Contents

| File / dir | Purpose |
| --- | --- |
| `[id].tsx` | `EventDetailScreen` (with local `InfoRow` helper) showing event cover media, badges, timing, venue/online location, audience, description, and registration CTA. |

## Key behaviors / dependencies

- Route params & data hook: extracts `id` via `useLocalSearchParams` + `asRouteId` (`@/lib/routeParams`) and loads the event with `useEvent(id)` (`@/lib/useEvents`).
- Helpers & components: `formatEventWhen`, `formatLaunchDate`, `isComingSoonEvent` (`@/lib/eventTiming`), `asHttpUrl` (`@/lib/httpUrl`), `DetailLayout`, `CoverImage`, `GlassSurface`, `Button`, `LocationRow` (`@/components/`), `expo-linking` (guarded with `.catch`), and `react-native-safe-area-context`.

## Conventions / gotchas

- When `isComingSoonEvent(event)` is true, the `"Register Now"` button is replaced by a `"Registration unlocks at go-live"` card displaying `formatLaunchDate(event.publishAt)`.
- `externalRegistrationUrl` is sanitized via `asHttpUrl`; when absent or invalid, a `"No registration link"` card is rendered instead of a button.
- `audienceLabel` maps event audience display tags (`"university_only"`, `"high_school_only"`, `"all_students"`), falling back to replacing underscores with spaces or `"All students"`.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../(tabs)/README.md](<../(tabs)/README.md>)
- Sibling: [../admin/README.md](../admin/README.md)
