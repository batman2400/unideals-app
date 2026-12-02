# (tabs)

Authenticated main tab navigator hosting the Home feed, Deals & Global Perks catalogue, Campus Events directory, Profile & role portals, and hidden full-screen Search route.

## Contents

| File / dir | Purpose |
| --- | --- |
| `_layout.tsx` | Expo Router `Tabs` layout (`TabsLayout`) configured with `FloatingTabBar`, `backBehavior="history"`, 4 visible tabs, and hidden `search` (`href: null`). |
| `index.tsx` | Home discovery screen (`HomeScreen`) with `/saved` shortcut, `SearchEntryRow`, and horizontal snap carousels (`useWindowDimensions()`) for Trending Deals, Trending Events, Global Student Perks (`perks.slice(0, 12)`), and Coming Soon Deals. |
| `deals.tsx` | Deals & Perks browser (`DealsScreen`) switching between `"local"` deals (`FilterDropdown` live/coming-soon totals + `OFFICIAL_DEAL_CATEGORIES` pills) and `"perks"` global student perks (`PERK_CATEGORIES` pills). |
| `events.tsx` | Campus events browser (`EventsScreen`) with `/create-event` `"Submit"` action, `SearchEntryRow`, schedule tabs (`"all"`, `"live"`, `"coming_soon"`), and `EVENT_CATEGORY_OPTIONS` pills. |
| `search.tsx` | Unified search screen (`SearchScreen`) filtering brands, deals, global perks, and events across `"all"`, `"deals"`, `"events"`, `"brands"`, and `"perks"` scopes. |
| `profile.tsx` | Tab entry (`ProfileTabScreen`) wrapping `@/screens/ProfileScreen` with a role-gated `PortalCard` linking partners to `/partner/dashboard` and admins to `/admin/dashboard`. |

## Key behaviors / dependencies

- **Auth guard**: Mounted inside `<Stack.Protected guard={isAuthenticated && !isPasswordRecovery}>` in `../_layout.tsx`.
- **Data hooks & filters**: `useDeals`, `filterDeals`, `uniqueDealBrands`, `filterDealBrands` (`@/lib/useDeals`); `useEvents`, `filterEvents` (`@/lib/useEvents`); `useStudentPerks` (`@/lib/useStudentPerks`); `filterPerks`, `PERK_CATEGORIES` (`@/lib/studentPerks`); `useSavedDeals` (`@/lib/useSavedDeals`); `useAuth` (`@/context/AuthContext`).
- **Tab bar & search transitions**: Uses `FloatingTabBar` (`@/components/FloatingTabBar`), `useTabBarCollapseScrollHandler` and `useTabBarMotion` (`openSearch`, `leaveSearch`) from `@/context/TabBarMotionContext`, and `tabBarListBottomPadding` (`@/lib/tabBar`).
- **Scheduling & routing helpers**: `partitionDeals`, `partitionEvents`, `splitLiveEvents`, `formatEventWhen`, `formatLaunchRelative` (`@/lib/eventTiming`); `dealPath`, `eventPath`, `perkPath`, `asScheduleParam` (`@/lib/routeParams`); `brandHubPath`, `resolveBrandExplore` (`@/lib/brandPath`).
- **Shared UI**: `DealCard`, `SaveDealButton`, `EventCard`, `PerkCard`, `BrandResultRow`, `FilterBar`, `FilterChipRow`, `FilterDropdown`, `GlassBackdrop`, `GlassIconButton`, `SearchEntryRow`, `ListSkeleton`, `Button`, `useKeyboardInset`, and `ProfileScreen` (`@/screens/ProfileScreen`).

## Conventions / gotchas

- **Hidden Search tab**: `search` sets `href: null` in `_layout.tsx` to exclude it from `FloatingTabBar`; `deals.tsx` and `events.tsx` open it via `openSearch(layout, { scope })`, and `search.tsx` exits via `leaveSearch()`.
- **Schedule filtering differences**: `events.tsx` drops past events across all tabs (`splitLiveEvents(live)` separates active from past events so `"all"` keeps `active` + `comingSoon`), while `deals.tsx` orders `"All"` as `[...live, ...comingSoon]` and sizes its `"All"` dropdown count from `live.length + comingSoon.length`.
- **Deep-linked Deals filters**: `deals.tsx` syncs local state from `params.schedule` (`asScheduleParam`) and `params.catalogue` (`"perks"` | `"local"`), which `index.tsx` passes from its Global Student Perks and Coming Soon Deals `"View all"` actions.
- **Search focus & keyboard inset (`search.tsx`)**: Focuses `TextInput` on tab focus (`useFocusEffect`, `60`ms delay), surfaces `perksError` alongside `dealsError`/`eventsError`, gates `useKeyboardInset(isFocused)`, and resolves keyboard submit via `resolveBrandExplore` to push `/brand/${target.slug}` when `target.kind === "hub"`.
- **Bottom scroll clearance**: Lists and scroll views pad bottom content using `tabBarListBottomPadding(insets.bottom)`, switching to keyboard inset padding on `search.tsx` when the keyboard is open.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../(auth)/README.md](<../(auth)/README.md>)
- Sibling: [../deal/README.md](../deal/README.md)
- Sibling: [../event/README.md](../event/README.md)
- Sibling: [../brand/README.md](../brand/README.md)
- Sibling: [../perk/README.md](../perk/README.md)
- Sibling: [../partner/README.md](../partner/README.md)
- Sibling: [../admin/README.md](../admin/README.md)
