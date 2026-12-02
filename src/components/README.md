# components

Reusable UI primitives, form controls, cards, navigation chrome, and verification workflows shared across Uni Deals screens.

## Contents

### Navigation, layout & app gates

| File / dir | Purpose |
| --- | --- |
| `AppDialogHost.tsx` | Modal dialog host subscribed to `@/lib/appDialog` queue, replacing native OS `Alert.alert` popups across app actions and confirmations. |
| `AppUpdateGate.tsx` | Checks `inspectAppUpdate()` on mount and `AppState` `"active"` changes; provides `useSplashReleased()`, blocks unsupported builds on `StoreUpdateScreen` (guarded `Linking.openURL`), and auto-releases the splash context after `SPLASH_HOLD_MS` (8000 ms). |
| `ConfigMissingScreen.tsx` | Fallback screen rendered when `EXPO_PUBLIC_SUPABASE_URL` or `EXPO_PUBLIC_SUPABASE_ANON_KEY` is missing, pointing developers to `unideals-app/.env.example`. |
| `CoverImage.tsx` | Memoized 16:9 media frame (`recyclingKey`, `MAX_COVER_ZOOM = 1.25`) that renders a sharp cropped `<Image>` and only mounts a blurred backdrop + scrim when aspect-ratio mismatch requires letterboxing. |
| `DetailLayout.tsx` | Shared detail-page layout primitives (`DetailScreen`, `HeroFrame`, `DetailBody`, `DetailCard`, `DetailHeading`, `MetaPill`, `IconWell`) with floating back bar clearance. |
| `EmptyState.tsx` | Centered empty/error state container (`icon`, `title`, `body`, CTA `children`). |
| `FilterBar.tsx` | Exports `FilterBar` and `FilterChipRow` horizontal/wrapping filter controls built over theme & glass styles. |
| `FilterDropdown.tsx` | Dropdown filter trigger with modal selection list and item counts (`scheduleTab` filtering on Deals/Events). |
| `FloatingTabBar.tsx` | Custom Expo Router `Tabs` `tabBar` rendering `BASE_TAB_ORDER` (`index`, `deals`, `events`, `profile`) pills around a center `SearchChip`; emits `tabPress`, switches tabs via `navigateToTab`, animates off-screen whenever `keyboardOpen` is true using UI-thread `useAnimatedProps` for `pointerEvents`, and exits search via `leaveSearch`. |
| `FloatingTabBarBackground.tsx` | Pill backdrop delegating glass/blur/solid fallback rendering to `GlassSurface` (`variant="bar"`). |
| `GlassBackdrop.tsx` | Top ambient translucent glow backdrop (`GLOW_TOP_SOLID`) rendered behind tab and settings headers. |
| `GlassChip.tsx` | Frosted overlay chip (`GlassSurface` + icon + label) used inside detail hero media and cards. |
| `GlassIconButton.tsx` | Circular frosted overlay icon button (`MIN_TAP_TARGET`) used for saved-deals shortcut and floating header actions. |
| `GlassSurface.tsx` | Shared glass primitive (`variant`: `"bar" \| "light" \| "dark"`): caches iOS Liquid Glass (`expo-glass-effect`) capability, falls back to `BlurView` or solid fill, and shares a single `useSyncExternalStore` `AccessibilityInfo` listener for iOS Reduce Transparency. |
| `SearchChip.tsx` | Center Reanimated pressable pill in `FloatingTabBar` that triggers `openSearch()` via `useTabBarMotion()`. |
| `SearchEntryRow.tsx` | Tappable search bar trigger (`minHeight: MIN_TAP_TARGET`) invoking `onPress` to open `/search`. |
| `SearchMorph.tsx` | Disabled morphing overlay stub returning `null` in favor of direct search navigation. |
| `LegalDocument.tsx` | Scrollable legal/policy page layout rendering `kicker`, `title`, `updated` date, and `LegalSection[]` blocks with bottom safe-area inset padding. |
| `ListSkeleton.tsx` | Placeholder skeleton cards (`variant`: `"list" \| "carousel"`, default `count = 4`) matching `mediaAspectRatio`. |

### Cards, rows & domain displays

| File / dir | Purpose |
| --- | --- |
| `ActionTile.tsx` | Square (`aspectRatio: 1`) pressable tile with icon badge and 2-line label for dashboard/portal quick actions. |
| `BrandResultRow.tsx` | Pressable brand directory row showing logo (`expo-image`) or `Store` fallback, brand name, and deal count. |
| `DealCard.tsx` | Memoized `DealCard` alongside `DealStatusChip` and `SaveDealButton` (`variant`: `"card" \| "overlay"`); displays `CoverImage`, status/type badge (`Ended`, `Coming soon`, `In-Store`, `Online`), save heart, compact offer tagline (`compactOfferTagline` / `dealTagline`), and brand/discount hierarchy. |
| `EventCard.tsx` | Memoized `EventCard` displaying `CampusEvent` `CoverImage` or `Calendar` fallback, category pill, relative launch badge, `formatEventWhen(event)`, online/venue metadata, and `universityName · clubName`. |
| `LocationRow.tsx` | Detail-page location card that opens the device maps app via `openInMaps` (showing `showDialog` feedback on failure) or renders non-tappable `emptyText` (`"Location TBA"`). |
| `PerkCard.tsx` | Memoized `PerkCard` and `PERK_CARD_WIDTH` (`260`) (`variant`: `"row" \| "carousel"`) with `PerkLogo`, summary, availability, verification date/disclaimer (row mode), and guarded external `Linking.openURL` CTA when `officialHttpsUrl` succeeds. |
| `PerkLogo.tsx` | Renders provider logos from bundled `PERK_LOGO_IMAGES` first, then safe HTTPS raster `logoUrl` (skipping `.svg` and relative `/perk-logos/` URLs), falling back to `react-native-svg` paths (`MARKS` / `PACK_MARKS`) and finally an uppercase initial badge. |
| `perkBrandMarks.ts` | Static `PACK_MARKS` map of GitHub Student Developer Pack brand names to monochrome (`#181717`) 24x24 SVG path data. |
| `perkLogoImages.ts` | Static `PERK_LOGO_IMAGES` map binding 37 normalized perk provider names to bundled `require("../../assets/perk-logos/...")` PNG/JPEG assets. |
| `SettingsGroup.tsx` | Titled card container rendering `SettingsRowItem[]` rows with leading icon, label, optional subtitle, hairline dividers, and trailing chevron. |
| `StatCard.tsx` | Metric card displaying uppercase label, optional icon, large `value` (customizable `valueColor`), and optional `onPress` handler. |
| `StudentIdCard.tsx` | Exports `StudentIdCard`, `StudentIdCardProps`, and `StudentIdStatus` (`"verified" \| "pending" \| "unverified" \| "expired"`); double-sided `LinearGradient` pass with 3D Y-axis flip, `showDialog`/toggle hints, avatar/academic metadata, and `QRCode` (`ecl="H"`) on the back when verified. |

### Forms, pickers, auth buttons & verification

| File / dir | Purpose |
| --- | --- |
| `AppleSignInButton.tsx` | Wraps `expo-apple-authentication`'s `AppleAuthenticationButton` (`CONTINUE`, `BLACK`, `MIN_TAP_TARGET` height). |
| `Button.tsx` | Pressable button supporting `variant` (`"primary" \| "secondary" \| "ghost"`), `disabled`, `loading` (`ActivityIndicator`), and `style` override. |
| `DateTimeField.tsx` | Native date/time picker (`@react-native-community/datetimepicker`) using separate Android `"date"`/`"time"` dialogs and an iOS bottom-sheet `Modal` spinner (`mode="datetime"`), with optional clear action. |
| `FormField.tsx` | Labeled `TextInput` with `hint`, `error`, `multiline`, `autofillKeyboard` tracking, and automatic `requestKeyboardScroll()` on focus. |
| `GoogleSignInButton.tsx` | Exports `GoogleSignInButton` (with inline `GoogleMark` SVG and loading state) and `AuthDivider` (`"or"` separator). |
| `ImagePickerField.tsx` | Photo picker (`expo-image-picker`) supporting `"rect"` (16:9 `mediaAspectRatio` or `frameHeight`) and `"circle"` frames, `compressImage` resizing (`maxEdge: 1024` for circle), 5 MB size cap, and optional remove action. |
| `KeyboardForm.tsx` | Exports `KeyboardFormScroll`, `ScrollViewRef`, `useKeyboardScroll`, `useKeyboardInset`, `withKeyboardPadding`, and `requestKeyboardScroll` built on focus-gated RN `Keyboard` events (`enabled = true`) and `scrollResponderScrollNativeHandleToKeyboard`. |
| `LocationField.tsx` | Paired `FormField` inputs for place name (`LOCATION_NAME_MAX`) and street address (`LOCATION_ADDRESS_MAX`) with independent `required` and `addressRequired` flags. |
| `OfferStructureFields.tsx` | Partner structured-offer controls (`freebieKind`, `offerValue`, `saleExtraPercent`, `minSpend`, Colombo off-peak days/times) plus `offerTypeChange`; clears `offerValue` when switching `freebieKind` to `"upgrade"`. |
| `SegmentedControl.tsx` | Generic (`<T extends string>`) wrapping chip selector with optional numeric `count` suffix per option. |
| `Select.tsx` | Generic (`<T extends string>`) labeled dropdown opening a bottom-sheet `Modal` (`FlatList`) padded with `tabBarListBottomPadding(insets.bottom)`. |
| `UniversityPicker.tsx` | Searchable university selector `Modal` (`searchUniversities`) with match highlighting (`HighlightedName`), `@domain` hints, and an `onNotListed` handoff to manual ID verification. |
| `VerificationPanel.tsx` | Student verification card handling unverified, rejected, in-flight pending, and 12-month `renewal` states across university email OTP (`send-verification-otp` + `confirm_university_verification`) and manual front/back student ID review (`submit_manual_verification`), wrapping `allowed_domains` fetch in `withTimeout`. |

## Key behaviors / dependencies

- **Props & generics patterns**: `SegmentedControl<T extends string>` and `Select<T extends string>` preserve literal union types across `options`, `value`, and `onChange`. Card and button components enforce `MIN_TAP_TARGET` (`@/theme`) and expose `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` (`selected`, `disabled`, `busy`).
- **Theme tokens**: Components consume `@/theme` tokens (`colors`, `spacing`, `radius`, `MIN_TAP_TARGET`, `mediaAspectRatio`), with localized exceptions for `FloatingTabBar` inactive icon tint (`#6B7280`), brand mark fills (`PerkLogo`, `perkBrandMarks.ts`, `GoogleSignInButton` `GoogleMark`), and translucent backdrop overlays.
- **Animation & motion**:
  - `FloatingTabBar` and `SearchChip` use `react-native-reanimated` (`withTiming` 90 ms press-in scale `0.94`/`0.96`, `withSpring` `{ damping: 16, stiffness: 240 }` release; `FloatingTabBar` slides out when `keyboardOpen` or collapsed while driving `pointerEvents` on the UI thread via `useAnimatedProps`).
  - `StudentIdCard` uses core React Native `Animated.timing` (420 ms, `useNativeDriver: true`) with `perspective: 1200`, `rotateY`, `backfaceVisibility: "hidden"`, and stepped opacity interpolation to flip front/back faces.
- **Contexts & Supabase integration**:
  - `VerificationPanel` reads `useAuth()` (`@/context/AuthContext`), queries `allowed_domains` (`domain, institution_name`) under `REQUEST_TIMEOUT_MS`, invokes Edge Function `send-verification-otp` (deployed from the companion web repo `../unideals`, 60 s resend cooldown), calls RPCs `confirm_university_verification` and `submit_manual_verification`, and uploads compressed ID photos via `uploadVerificationImage` (`@/lib/verificationDocuments`) wrapped in `withTimeout` (`REQUEST_TIMEOUT_MS`, `IMAGE_UPLOAD_TIMEOUT_MS`).
  - `FloatingTabBar` and `SearchChip` read `useTabBarMotion()` (`@/context/TabBarMotionContext`).

## Conventions / gotchas

- **Keyboard avoidance without extra native modules**: `KeyboardForm.tsx` uses React Native `Keyboard` listeners gated by an optional `enabled` flag (`useIsFocused()` on tab screens) and `ScrollView` responder APIs so changes ship via OTA updates; focused inputs trigger `requestKeyboardScroll()` (`FormField`) because Android edge-to-edge does not resize the window.
- **Bottom-sheet clearance above the floating tab bar**: `Select` and `UniversityPicker` compute bottom padding/margin using `tabBarListBottomPadding` / `floatingTabBarBottomOffset` + `TAB_BAR_OUTER_HEIGHT` so modal lists clear the floating tab bar.
- **SVG perk logo filtering**: `PerkLogo` ignores remote `.svg` URLs and relative web-app `/perk-logos/` asset paths (which do not resolve in mobile), falling back to local `MARKS` / `PACK_MARKS` vector paths so `expo-image` renders only raster URLs.
- **Student ID flip interception**: In `StudentIdCard`, tapping when `status` is `"unverified"` or `"expired"` and `onUnverifiedPress` is provided invokes `onUnverifiedPress()` instead of flipping to the QR back face.
- **Android vs. iOS date picking**: `DateTimeField` picks date and time in two separate native dialogs on Android (initializing a newly picked date to `09:00`), whereas iOS presents a single combined `datetime` spinner inside a `Modal`.

## Related

- Parent: [../README.md](../README.md)
- Siblings: [../screens/README.md](../screens/README.md), [../context/README.md](../context/README.md), [../lib/README.md](../lib/README.md), [../theme/README.md](../theme/README.md), [../types/README.md](../types/README.md)
