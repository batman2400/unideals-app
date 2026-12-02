# components

Reusable UI primitives, form controls, cards, navigation chrome, and verification workflows shared across Uni Deals screens.

## Contents

### Navigation, layout & app gates

| File / dir | Purpose |
| --- | --- |
| `AppUpdateGate.tsx` | Checks `inspectAppUpdate()` on mount and `AppState` `"active"` changes; provides `useSplashReleased()`, blocks unsupported builds on `StoreUpdateScreen` (`Linking.openURL`), and auto-releases the splash context after `SPLASH_HOLD_MS` (8000 ms). |
| `ConfigMissingScreen.tsx` | Fallback screen rendered when `EXPO_PUBLIC_SUPABASE_URL` or `EXPO_PUBLIC_SUPABASE_ANON_KEY` is missing, pointing developers to `unideals-app/.env.example`. |
| `FloatingTabBar.tsx` | Custom Expo Router `Tabs` `tabBar` rendering `BASE_TAB_ORDER` (`index`, `deals`, `events`, `profile`) pills around a center `SearchChip`; emits `tabPress` via `emitter`, switches tabs via `navigateToTab`, animates off-screen when the keyboard opens on `search`, and exits search via `leaveSearch`. |
| `FloatingTabBarBackground.tsx` | Pill backdrop using `GlassView` (`expo-glass-effect`) on supported iOS devices, `BlurView` (`expo-blur`) on older iOS, and solid `colors.surfaceContainerLowest` elsewhere. |
| `SearchChip.tsx` | Center Reanimated pressable pill in `FloatingTabBar` that triggers `openSearch()` via `useTabBarMotion()`. |
| `SearchEntryRow.tsx` | Pill-shaped pressable search trigger row (`minHeight: MIN_TAP_TARGET`) that invokes `onPress` with a zeroed `{ x: 0, y: 0, width: 0, height: 0 }` placeholder layout (matching the disabled `SearchMorph` stub). |
| `SearchMorph.tsx` | Disabled morphing overlay stub returning `null` in favor of direct search navigation. |
| `LegalDocument.tsx` | Scrollable legal/policy page layout rendering `kicker`, `title`, `updated` date, and `LegalSection[]` blocks with bottom safe-area inset padding. |
| `ListSkeleton.tsx` | Placeholder skeleton cards (`variant`: `"list" \| "carousel"`, default `count = 4`) matching `mediaAspectRatio`. |

### Cards, rows & domain displays

| File / dir | Purpose |
| --- | --- |
| `ActionTile.tsx` | Square (`aspectRatio: 1`) pressable tile with icon badge and 2-line label for dashboard/portal quick actions. |
| `BrandExploreField.tsx` | Inline brand quick-search input with "Browse all" shortcut; routes via `resolveBrandExplore(query, brandNames)` to `/brand/${target.slug}` or `openSearch(undefined, { scope: "brands", query })`. |
| `BrandResultRow.tsx` | Pressable brand directory row showing logo (`expo-image`) or `Store` fallback, brand name, and deal count. |
| `DealCard.tsx` | Exports `DealCard` and `SaveDealButton` (`variant`: `"card" \| "overlay"`); displays media, status/type badge (`Ended`, `Coming Soon`, `In-Store`, `Online`), save heart, discount, location, schedule (`@/lib/eventTiming`), and non-redundant copy (`isRedundantDealCopy`). |
| `EventCard.tsx` | Displays `CampusEvent` cover image or `Calendar` fallback, category pill, relative launch badge, `formatEventWhen(event)`, online/venue metadata, and `universityName · clubName`. |
| `LocationRow.tsx` | Detail-page location card that opens the device maps app via `openInMaps` (with `Alert` fallback) or renders non-tappable `emptyText` (`"Location TBA"`). |
| `PerkCard.tsx` | Exports `PERK_CARD_WIDTH` (`260`) and `PerkCard` (`variant`: `"row" \| "carousel"`) with `PerkLogo`, summary, availability, verification date/disclaimer (row mode), and external `Linking.openURL` CTA when `officialHttpsUrl` succeeds. |
| `PerkLogo.tsx` | Renders provider logos from HTTPS raster `logoUrl` (skipping `.svg` and `/perk-logos/` URLs), falling back to `react-native-svg` paths in local `MARKS` / `PACK_MARKS` and finally an uppercase initial badge. |
| `perkBrandMarks.ts` | Static `PACK_MARKS` map of GitHub Student Developer Pack brand names to monochrome (`#181717`) 24x24 SVG path data. |
| `SettingsGroup.tsx` | Titled card container rendering `SettingsRowItem[]` rows with leading icon, label, optional subtitle, hairline dividers, and trailing chevron. |
| `StatCard.tsx` | Metric card displaying uppercase label, optional icon, large `value` (customizable `valueColor`), and optional `onPress` handler. |
| `StudentIdCard.tsx` | Exports `StudentIdCard`, `StudentIdCardProps`, and `StudentIdStatus` (`"verified" \| "pending" \| "unverified" \| "expired"`); double-sided `LinearGradient` pass with 3D Y-axis flip, avatar/academic metadata, and `QRCode` (`ecl="H"`) on the back when verified. |

### Forms, pickers, auth buttons & verification

| File / dir | Purpose |
| --- | --- |
| `AppleSignInButton.tsx` | Wraps `expo-apple-authentication`'s `AppleAuthenticationButton` (`CONTINUE`, `BLACK`, `MIN_TAP_TARGET` height). |
| `Button.tsx` | Pressable button supporting `variant` (`"primary" \| "secondary" \| "ghost"`), `disabled`, `loading` (`ActivityIndicator`), and `style` override. |
| `DateTimeField.tsx` | Native date/time picker (`@react-native-community/datetimepicker`) using separate Android `"date"`/`"time"` dialogs and an iOS bottom-sheet `Modal` spinner (`mode="datetime"`), with optional clear action. |
| `FormField.tsx` | Labeled `TextInput` with `hint`, `error`, `multiline` support, and automatic `requestKeyboardScroll()` on focus. |
| `GoogleSignInButton.tsx` | Exports `GoogleSignInButton` (with inline `GoogleMark` SVG and loading state) and `AuthDivider` (`"or"` separator). |
| `ImagePickerField.tsx` | Photo picker (`expo-image-picker`) supporting `"rect"` (16:9 `mediaAspectRatio` or `frameHeight`) and `"circle"` frames, `compressImage` resizing (`maxEdge: 1024` for circle), 5 MB size cap, and optional remove action. |
| `KeyboardForm.tsx` | Exports `KeyboardFormScroll`, `useKeyboardScroll`, `useKeyboardInset`, `withKeyboardPadding`, and `requestKeyboardScroll` built on RN `Keyboard` events and `scrollResponderScrollNativeHandleToKeyboard`. |
| `LocationField.tsx` | Paired `FormField` inputs for place name (`LOCATION_NAME_MAX`) and street address (`LOCATION_ADDRESS_MAX`) with independent `required` and `addressRequired` flags. |
| `SegmentedControl.tsx` | Generic (`<T extends string>`) wrapping chip selector with optional numeric `count` suffix per option. |
| `Select.tsx` | Generic (`<T extends string>`) labeled dropdown opening a bottom-sheet `Modal` (`FlatList`) padded with `floatingTabBarScrollPadding(insets.bottom)`. |
| `UniversityPicker.tsx` | Searchable university selector `Modal` (`searchUniversities`) with match highlighting (`HighlightedName`), `@domain` hints, and an `onNotListed` handoff to manual ID verification. |
| `VerificationPanel.tsx` | Student verification card handling unverified, rejected, in-flight pending, and 12-month `renewal` states across university email OTP (`send-verification-otp` + `confirm_university_verification`) and manual front/back student ID review (`submit_manual_verification`). |

## Key behaviors / dependencies

- **Props & generics patterns**: `SegmentedControl<T extends string>` and `Select<T extends string>` preserve literal union types across `options`, `value`, and `onChange`. Card and button components enforce `MIN_TAP_TARGET` (`@/theme`) and expose `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` (`selected`, `disabled`, `busy`).
- **Theme tokens**: Components consume `@/theme` tokens (`colors`, `spacing`, `radius`, `MIN_TAP_TARGET`, `mediaAspectRatio`), with localized exceptions for `FloatingTabBar` inactive icon tint (`#6B7280`), brand mark fills (`PerkLogo`, `perkBrandMarks.ts`, `GoogleSignInButton` `GoogleMark`), and translucent backdrop overlays.
- **Animation & motion**:
  - `FloatingTabBar` and `SearchChip` use `react-native-reanimated` (`withTiming` 90 ms press-in scale `0.94`/`0.96`, `withSpring` `{ damping: 16, stiffness: 240 }` release; `FloatingTabBar` slides out over 280 ms to `translateY: 88`, `opacity: 0` when `onSearch && keyboardOpen`).
  - `StudentIdCard` uses core React Native `Animated.timing` (420 ms, `useNativeDriver: true`) with `perspective: 1200`, `rotateY`, `backfaceVisibility: "hidden"`, and stepped opacity interpolation to flip front/back faces.
- **Contexts & Supabase integration**:
  - `VerificationPanel` reads `useAuth()` (`@/context/AuthContext`), queries `allowed_domains` (`domain, institution_name`), invokes Edge Function `send-verification-otp` (deployed from the companion web repo `../unideals`, 60 s resend cooldown), calls RPCs `confirm_university_verification` and `submit_manual_verification`, and uploads compressed ID photos via `uploadVerificationImage` (`@/lib/verificationDocuments`) wrapped in `withTimeout` (`REQUEST_TIMEOUT_MS`, `IMAGE_UPLOAD_TIMEOUT_MS`).
  - `FloatingTabBar`, `SearchChip`, and `BrandExploreField` read `useTabBarMotion()` (`@/context/TabBarMotionContext`).

## Conventions / gotchas

- **Keyboard avoidance without extra native modules**: `KeyboardForm.tsx` uses only React Native `Keyboard` listeners and `ScrollView` responder APIs so changes ship via OTA updates; focused inputs trigger `requestKeyboardScroll()` (`FormField`, `BrandExploreField`) because Android edge-to-edge does not resize the window.
- **Bottom-sheet clearance above the floating tab bar**: `Select` and `UniversityPicker` compute bottom padding/margin using `floatingTabBarScrollPadding` / `floatingTabBarBottomOffset` + `TAB_BAR_HEIGHT` so modal lists clear the floating tab bar.
- **SVG perk logo filtering**: `PerkLogo` ignores remote `.svg` URLs and relative web-app `/perk-logos/` asset paths (which do not resolve in mobile), falling back to local `MARKS` / `PACK_MARKS` vector paths so `expo-image` renders only raster URLs.
- **Student ID flip interception**: In `StudentIdCard`, tapping when `status` is `"unverified"` or `"expired"` and `onUnverifiedPress` is provided invokes `onUnverifiedPress()` instead of flipping to the QR back face.
- **Android vs. iOS date picking**: `DateTimeField` picks date and time in two separate native dialogs on Android (initializing a newly picked date to `09:00`), whereas iOS presents a single combined `datetime` spinner inside a `Modal`.

## Related

- Parent: [../README.md](../README.md)
- Siblings: [../screens/README.md](../screens/README.md), [../context/README.md](../context/README.md), [../lib/README.md](../lib/README.md), [../theme/README.md](../theme/README.md), [../types/README.md](../types/README.md)
