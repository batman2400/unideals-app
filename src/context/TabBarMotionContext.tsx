import { useIsFocused, useRouter, type Href } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { Dimensions, Keyboard } from "react-native";
import {
  Easing,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SEARCH_MORPH_MS,
  fallbackSearchChipLayout,
  floatingTabBarViewportInset,
  tabBarHideSlack,
  type MeasuredLayout,
} from "@/lib/tabBar";

export type SearchScope = "all" | "deals" | "events" | "brands" | "perks";

type OpenSearchOptions = {
  scope?: SearchScope;
  query?: string;
};

type TabBarMotionContextValue = {
  collapsed: SharedValue<number>;
  collapseTarget: SharedValue<number>;
  lastScrollY: SharedValue<number>;
  /** 1 while the list inset is animating, so that resize is not treated as a scroll. */
  layoutLock: SharedValue<number>;
  /** How much the list grows when the pill hides. */
  hideSlack: SharedValue<number>;
  morphProgress: SharedValue<number>;
  chipX: SharedValue<number>;
  chipY: SharedValue<number>;
  chipW: SharedValue<number>;
  chipH: SharedValue<number>;
  searchFieldVisible: boolean;
  lastTabRef: MutableRefObject<string>;
  cacheChipLayout: (layout: MeasuredLayout) => void;
  openSearch: (layout?: MeasuredLayout | null, options?: OpenSearchOptions) => void;
  closeSearchMorph: () => void;
  leaveSearch: (tabName?: string) => void;
};

const TabBarMotionContext = createContext<TabBarMotionContextValue | null>(
  null,
);

const morphEasing = Easing.bezier(0.22, 1, 0.36, 1);

/** How long the pill takes to leave or return. */
const TAB_BAR_TOGGLE_MS = 180;
/** Always show the pill once the list is this close to the top. */
const TAB_BAR_TOP_REVEAL = 12;
/** Downward travel, in px, before the pill hides. */
const TAB_BAR_HIDE_AFTER = 28;
/** Upward travel, in px, before a hidden pill returns. */
const TAB_BAR_SHOW_AFTER = 12;
/** Ignore offset jumps from tab switches, refreshes, and filter changes. */
const TAB_BAR_JUMP = 64;

function snapTabBarOpen(
  collapsed: SharedValue<number>,
  collapseTarget: SharedValue<number>,
  lastScrollY: SharedValue<number>,
) {
  collapseTarget.value = 0;
  collapsed.value = 0;
  lastScrollY.value = -1;
}

function revealTabBar(
  collapsed: SharedValue<number>,
  collapseTarget: SharedValue<number>,
  layoutLock: SharedValue<number>,
) {
  "worklet";
  if (collapseTarget.value === 0 && collapsed.value === 0) return;
  collapseTarget.value = 0;
  layoutLock.value = layoutLock.value + 1;
  const ticket = layoutLock.value;
  collapsed.value = withTiming(0, { duration: TAB_BAR_TOGGLE_MS }, () => {
    if (layoutLock.value === ticket) layoutLock.value = 0;
  });
}

/** Show the pill even if a hide animation is in progress. Used at the top and on refresh. */
function forceShowTabBar(
  collapsed: SharedValue<number>,
  collapseTarget: SharedValue<number>,
  layoutLock: SharedValue<number>,
) {
  "worklet";
  collapseTarget.value = 0;
  layoutLock.value = 0;
  if (collapsed.value > 0) {
    collapsed.value = withTiming(0, { duration: TAB_BAR_TOGGLE_MS });
  }
}

function concealTabBar(
  collapsed: SharedValue<number>,
  collapseTarget: SharedValue<number>,
  layoutLock: SharedValue<number>,
) {
  "worklet";
  if (collapseTarget.value === 1) return;
  collapseTarget.value = 1;
  layoutLock.value = layoutLock.value + 1;
  const ticket = layoutLock.value;
  collapsed.value = withTiming(1, { duration: TAB_BAR_TOGGLE_MS }, () => {
    if (layoutLock.value === ticket) layoutLock.value = 0;
  });
}

function tabHref(name: string): Href {
  if (name === "index") return "/" as Href;
  return `/${name}` as Href;
}

function isUsableLayout(layout?: MeasuredLayout | null): layout is MeasuredLayout {
  return !!layout && layout.width > 10 && layout.height > 10;
}

export function TabBarMotionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const lastTabRef = useRef("index");
  const chipLayoutRef = useRef<MeasuredLayout | null>(null);

  const collapsed = useSharedValue(0);
  const collapseTarget = useSharedValue(0);
  const lastScrollY = useSharedValue(0);
  const layoutLock = useSharedValue(0);
  const hideSlack = useSharedValue(tabBarHideSlack(insets.bottom));
  const morphProgress = useSharedValue(0);
  const chipX = useSharedValue(0);
  const chipY = useSharedValue(0);
  const chipW = useSharedValue(128);
  const chipH = useSharedValue(48);

  const [searchFieldVisible, setSearchFieldVisible] = useState(true);
  const searchOpenRef = useRef(false);

  useEffect(() => {
    hideSlack.value = tabBarHideSlack(insets.bottom);
  }, [hideSlack, insets.bottom]);

  const writeChipFrame = useCallback(
    (layout: MeasuredLayout) => {
      chipX.value = layout.x;
      chipY.value = layout.y;
      chipW.value = layout.width;
      chipH.value = layout.height;
    },
    [chipH, chipW, chipX, chipY],
  );

  const resolveChipFrame = useCallback(
    (layout?: MeasuredLayout | null): MeasuredLayout => {
      if (isUsableLayout(layout)) return layout;
      if (isUsableLayout(chipLayoutRef.current)) return chipLayoutRef.current;
      const window = Dimensions.get("window");
      return fallbackSearchChipLayout(
        window.width,
        window.height,
        insets.bottom,
      );
    },
    [insets.bottom],
  );

  const cacheChipLayout = useCallback(
    (layout: MeasuredLayout) => {
      if (!isUsableLayout(layout)) return;
      chipLayoutRef.current = layout;
      writeChipFrame(layout);
    },
    [writeChipFrame],
  );

  const closeSearchMorph = useCallback(() => {
    searchOpenRef.current = false;
    morphProgress.value = 0;
    Keyboard.dismiss();
  }, [morphProgress]);

  const openSearch = useCallback(
    (_layout?: MeasuredLayout | null, options?: OpenSearchOptions) => {
      searchOpenRef.current = true;
      morphProgress.value = 1;
      setSearchFieldVisible(true);

      const scope = options?.scope && options.scope !== "all" ? options.scope : "all";
      router.navigate({
        pathname: "/search",
        params: {
          scope,
          q: options?.query?.trim() ?? "",
        },
      } as Href);
    },
    [morphProgress, router],
  );

  const leaveSearch = useCallback(
    (tabName?: string) => {
      const target = tabName || lastTabRef.current || "index";
      closeSearchMorph();
      router.navigate(tabHref(target));
    },
    [closeSearchMorph, router],
  );

  const value = useMemo(
    () => ({
      collapsed,
      collapseTarget,
      lastScrollY,
      layoutLock,
      hideSlack,
      morphProgress,
      chipX,
      chipY,
      chipW,
      chipH,
      searchFieldVisible,
      lastTabRef,
      cacheChipLayout,
      openSearch,
      closeSearchMorph,
      leaveSearch,
    }),
    [
      cacheChipLayout,
      chipH,
      chipW,
      chipX,
      chipY,
      closeSearchMorph,
      collapseTarget,
      collapsed,
      lastScrollY,
      layoutLock,
      hideSlack,
      leaveSearch,
      morphProgress,
      openSearch,
      searchFieldVisible,
    ],
  );

  return (
    <TabBarMotionContext.Provider value={value}>
      {children}
    </TabBarMotionContext.Provider>
  );
}

export function useTabBarMotion() {
  const value = useContext(TabBarMotionContext);
  if (!value) {
    throw new Error("useTabBarMotion must be used within TabBarMotionProvider");
  }
  return value;
}

/** Show the pill again when a screen replaces its list, such as Deals switching catalogue. */
export function useRevealTabBar(token: string | number | boolean) {
  const { collapsed, collapseTarget, lastScrollY } = useTabBarMotion();
  const seen = useRef(false);

  useEffect(() => {
    if (!seen.current) {
      seen.current = true;
      return;
    }
    snapTabBarOpen(collapsed, collapseTarget, lastScrollY);
  }, [collapsed, collapseTarget, lastScrollY, token]);
}

/**
 * Bottom space for the pill. It shrinks away with the pill so the list
 * uses the full screen, and returns when the pill does.
 * Pass `suspended` while the keyboard is open.
 * Pass `pinned` on short pages (Settings) so the pill never covers the last row.
 */
export function useTabBarScreenInset(
  safeBottom: number,
  suspended = false,
  pinned = false,
) {
  const { collapsed } = useTabBarMotion();
  const suspendedValue = useSharedValue(suspended ? 1 : 0);
  const pinnedValue = useSharedValue(pinned ? 1 : 0);
  const reservedValue = useSharedValue(floatingTabBarViewportInset(safeBottom));
  const safeValue = useSharedValue(safeBottom);

  useEffect(() => {
    suspendedValue.value = suspended ? 1 : 0;
    pinnedValue.value = pinned ? 1 : 0;
    reservedValue.value = floatingTabBarViewportInset(safeBottom);
    safeValue.value = safeBottom;
  }, [pinned, pinnedValue, reservedValue, safeBottom, safeValue, suspended, suspendedValue]);

  return useAnimatedStyle(() => {
    if (suspendedValue.value === 1) return { marginBottom: 0 };
    if (pinnedValue.value === 1) return { marginBottom: reservedValue.value };
    const shown = 1 - collapsed.value;
    return {
      marginBottom:
        safeValue.value + (reservedValue.value - safeValue.value) * shown,
    };
  });
}

/** Bring the pill back from a JS event, such as pull-to-refresh. */
export function useShowTabBar() {
  const { collapsed, collapseTarget, lastScrollY, layoutLock } = useTabBarMotion();
  return useCallback(() => {
    snapTabBarOpen(collapsed, collapseTarget, lastScrollY);
    layoutLock.value = 0;
  }, [collapsed, collapseTarget, lastScrollY, layoutLock]);
}

export function useTabBarCollapseScrollHandler() {
  const isFocused = useIsFocused();
  const { collapsed, collapseTarget, lastScrollY, layoutLock, hideSlack } =
    useTabBarMotion();
  const focused = useSharedValue(isFocused ? 1 : 0);
  const accum = useSharedValue(0);

  useEffect(() => {
    focused.value = isFocused ? 1 : 0;
    if (!isFocused) return;
    accum.value = 0;
    snapTabBarOpen(collapsed, collapseTarget, lastScrollY);
  }, [accum, collapsed, collapseTarget, focused, isFocused, lastScrollY]);

  return useAnimatedScrollHandler({
    onScroll: (event) => {
      if (focused.value === 0) return;

      const rawY = event.contentOffset.y;
      const maxScroll = event.contentSize.height - event.layoutMeasurement.height;

      // The top of the list, and a pull past it, always bring the pill back.
      // This runs before the layout lock and the "offset did not move" check.
      // A fling home finishes during the hide animation, and the next
      // pull-to-refresh often reports the same offset, so those used to skip
      // the reveal and leave only the refresh spinner.
      if (rawY <= TAB_BAR_TOP_REVEAL) {
        forceShowTabBar(collapsed, collapseTarget, layoutLock);
        lastScrollY.value = Math.max(0, rawY);
        accum.value = 0;
        return;
      }

      const floor = hideSlack.value + 16;
      const y = Math.min(Math.max(0, rawY), Math.max(0, maxScroll));
      if (lastScrollY.value < 0) {
        lastScrollY.value = y;
        if (layoutLock.value === 0 && maxScroll < floor) {
          forceShowTabBar(collapsed, collapseTarget, layoutLock);
        }
        return;
      }

      const dy = y - lastScrollY.value;
      lastScrollY.value = y;

      // A pull toward the top brings the pill back on every tab feed, even
      // while a hide animation is running. A one-frame jump the size of the
      // pill itself is the list resizing, so that one is ignored.
      if (dy < 0) {
        const next = (accum.value > 0 ? 0 : accum.value) + dy;
        accum.value = next;
        const layoutJump = dy <= -48;
        if (!layoutJump && next <= -TAB_BAR_SHOW_AFTER) {
          forceShowTabBar(collapsed, collapseTarget, layoutLock);
          accum.value = 0;
        }
        return;
      }

      if (layoutLock.value !== 0 || dy === 0) return;

      // A list that only overflows by about the pill's own height must keep
      // the pill. Hiding it grows the viewport and snaps the pill back.
      if (maxScroll < floor) {
        forceShowTabBar(collapsed, collapseTarget, layoutLock);
        accum.value = 0;
        return;
      }

      if (dy > TAB_BAR_JUMP) {
        accum.value = 0;
        return;
      }

      const next = (accum.value < 0 ? 0 : accum.value) + dy;
      accum.value = next;

      if (next >= TAB_BAR_HIDE_AFTER) {
        // After the pill hides, overflow shrinks by hideSlack. Keep enough
        // scroll that this check does not immediately show the pill again.
        if (maxScroll < floor + hideSlack.value) {
          accum.value = 0;
          return;
        }
        concealTabBar(collapsed, collapseTarget, layoutLock);
        accum.value = 0;
      }
    },
    onEndDrag: (event) => {
      if (focused.value === 0) return;
      if (event.contentOffset.y <= TAB_BAR_TOP_REVEAL) {
        forceShowTabBar(collapsed, collapseTarget, layoutLock);
        accum.value = 0;
      }
    },
    onMomentumEnd: (event) => {
      if (focused.value === 0) return;
      if (event.contentOffset.y <= TAB_BAR_TOP_REVEAL) {
        forceShowTabBar(collapsed, collapseTarget, layoutLock);
        accum.value = 0;
      }
    },
  });
}
