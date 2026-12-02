import { Tabs } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { FloatingTabBarBackground } from "@/components/FloatingTabBarBackground";
import { SearchChip } from "@/components/SearchChip";
import { useTabBarMotion } from "@/context/TabBarMotionContext";
import {
  TAB_BAR_OUTER_HEIGHT,
  TAB_BAR_PILL_PADDING,
  TAB_BAR_RADIUS,
  TAB_ICON_SIZE,
  floatingTabBarBottomOffset,
  resolveFloatingTabBarLayout,
} from "@/lib/tabBar";
import { MIN_TAP_TARGET, colors } from "@/theme";

type FloatingTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

type TabRoute = FloatingTabBarProps["state"]["routes"][number];

const BASE_TAB_ORDER = ["index", "deals", "events", "profile"] as const;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const barLayout = resolveFloatingTabBarLayout(
    windowWidth,
    insets.left,
    insets.right,
  );
  const {
    lastTabRef,
    leaveSearch,
    closeSearchMorph,
    collapsed,
    collapseTarget,
    lastScrollY,
  } = useTabBarMotion();
  const focusedName = state.routes[state.index]?.name ?? "index";
  const onSearch = focusedName === "search";
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [barHidden, setBarHidden] = useState(false);
  const keyboardWasOpen = useRef(false);
  const keyboardVisible = useSharedValue(0);

  const baseTabs = useMemo(() => {
    return BASE_TAB_ORDER.map((name) => {
      const index = state.routes.findIndex((route) => route.name === name);
      return index >= 0 ? { route: state.routes[index], index } : null;
    }).filter((item): item is { route: TabRoute; index: number } => item !== null);
  }, [state.routes]);

  useEffect(() => {
    if (focusedName !== "search") {
      lastTabRef.current = focusedName;
      closeSearchMorph();
    }
  }, [closeSearchMorph, focusedName, lastTabRef]);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, () => {
      setKeyboardOpen(true);
    });
    const hide = Keyboard.addListener(hideEvent, () => {
      setKeyboardOpen(false);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const hideForKeyboard = onSearch && keyboardOpen;
    keyboardVisible.value = withTiming(hideForKeyboard ? 1 : 0, {
      duration: 180,
    });
    // Closing the keyboard returns the pill. A list the user had scrolled
    // must not keep it hidden after the keyboard is gone. This must not take
    // the layout lock: a cancelled timer used to leave the lock on, and then
    // a pull-down could only refresh.
    if (keyboardWasOpen.current && !keyboardOpen) {
      collapseTarget.value = 0;
      collapsed.value = withTiming(0, { duration: 180 });
      lastScrollY.value = -1;
    }
    keyboardWasOpen.current = keyboardOpen;
  }, [
    collapsed,
    collapseTarget,
    keyboardOpen,
    keyboardVisible,
    lastScrollY,
    onSearch,
  ]);

  const hideDistance =
    TAB_BAR_OUTER_HEIGHT + floatingTabBarBottomOffset(insets.bottom) + 16;

  useAnimatedReaction(
    () => collapsed.value > 0.6 || keyboardVisible.value > 0.6,
    (hidden, previous) => {
      if (hidden !== previous) {
        scheduleOnRN(setBarHidden, hidden);
      }
    },
  );

  const wrapStyle = useAnimatedStyle(() => {
    const hidden = Math.max(keyboardVisible.value, collapsed.value);
    return {
      opacity: interpolate(hidden, [0, 1], [1, 0]),
      transform: [
        { translateY: interpolate(hidden, [0, 1], [0, hideDistance]) },
      ],
    };
  });

  const renderTab = (item: { route: TabRoute; index: number }) => (
    <TabItem
      key={item.route.key}
      route={item.route}
      focused={!onSearch && state.index === item.index}
      descriptor={descriptors[item.route.key]}
      emitter={emitter}
      navigateToTab={navigateToTab}
      onSearch={onSearch}
      onLeaveSearch={leaveSearch}
      pillWidth={barLayout.pillWidth}
      pillHeight={barLayout.pillHeight}
    />
  );

  return (
    <Animated.View
      pointerEvents={barHidden || (onSearch && keyboardOpen) ? "none" : "box-none"}
      style={[
        styles.wrap,
        {
          bottom: floatingTabBarBottomOffset(insets.bottom),
          left: barLayout.left,
          right: barLayout.right,
          gap: barLayout.gap,
        },
        wrapStyle,
      ]}
    >
      <FloatingTabBarBackground />
      {baseTabs[0] ? renderTab(baseTabs[0]) : null}
      {baseTabs[1] ? renderTab(baseTabs[1]) : null}
      <SearchChip onSearch={onSearch} width={barLayout.searchWidth} />
      {baseTabs[2] ? renderTab(baseTabs[2]) : null}
      {baseTabs[3] ? renderTab(baseTabs[3]) : null}
    </Animated.View>
  );
}

function TabItem({
  route,
  focused,
  descriptor,
  emitter,
  navigateToTab,
  onSearch,
  onLeaveSearch,
  pillWidth,
  pillHeight,
}: {
  route: TabRoute;
  focused: boolean;
  descriptor: FloatingTabBarProps["descriptors"][string] | undefined;
  emitter: FloatingTabBarProps["emitter"];
  navigateToTab: FloatingTabBarProps["navigateToTab"];
  onSearch: boolean;
  onLeaveSearch: (tabName: string) => void;
  pillWidth: number;
  pillHeight: number;
}) {
  const scale = useSharedValue(1);
  const options = descriptor?.options;
  const color = focused ? colors.primary : colors.onSurfaceVariant;
  const label = options?.title ?? route.name;
  const icon = options?.tabBarIcon?.({
    focused,
    color,
    size: TAB_ICON_SIZE,
  });

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const tapSlack = Math.max(
    0,
    (MIN_TAP_TARGET - Math.min(pillWidth, pillHeight)) / 2,
  );

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
      hitSlop={{
        top: tapSlack,
        bottom: tapSlack,
        left: tapSlack,
        right: tapSlack,
      }}
      onPressIn={() => {
        scale.value = withTiming(0.94, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 16, stiffness: 240 });
      }}
      onPress={() => {
        if (onSearch) {
          onLeaveSearch(route.name);
          return;
        }
        const event = emitter.emit({
          type: "tabPress",
          target: route.key,
          canPreventDefault: true,
        });
        if (!focused && !event.defaultPrevented) {
          navigateToTab(route.key);
        }
      }}
      style={[
        styles.pill,
        focused && styles.pillFocused,
        {
          width: pillWidth,
          height: pillHeight,
          borderRadius: pillHeight / 2,
        },
        pillStyle,
      ]}
    >
      {icon}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    height: TAB_BAR_OUTER_HEIGHT,
    paddingHorizontal: TAB_BAR_PILL_PADDING,
    flexDirection: "row",
    alignItems: "center",
    zIndex: 50,
    overflow: "visible",
    borderRadius: TAB_BAR_RADIUS,
    // Gives the pill a shadow shape; the blur / glass fill sits on top.
    backgroundColor: "rgba(252, 249, 248, 0.16)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    ...Platform.select({
      android: { elevation: 10, backgroundColor: "rgba(255, 255, 255, 0.94)" },
      default: {},
    }),
  },
  pill: {
    flexShrink: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  pillFocused: {
    backgroundColor: "rgba(175, 239, 221, 0.75)",
  },
});
