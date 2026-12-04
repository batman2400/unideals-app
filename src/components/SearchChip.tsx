import { Search } from "lucide-react-native";
import { Platform, Pressable, StyleSheet, Text } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useTabBarMotion } from "@/context/TabBarMotionContext";
import {
  SEARCH_CHIP_EXPANDED_WIDTH,
  SEARCH_CHIP_HEIGHT,
} from "@/lib/tabBar";
import { colors, spacing } from "@/theme";
import { motion } from "@/theme/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function SearchChip({
  onSearch,
  width = SEARCH_CHIP_EXPANDED_WIDTH,
}: {
  onSearch: boolean;
  width?: number;
}) {
  const { openSearch } = useTabBarMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: onSearch }}
      accessibilityLabel="Search"
      onPressIn={() => {
        if (onSearch) return;
        scale.value = withTiming(motion.pressScale.chip, {
          duration: motion.pressInMs,
        });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, motion.pressSpring);
      }}
      onPress={() => {
        if (onSearch) return;
        openSearch();
      }}
      style={[
        styles.chip,
        {
          width,
          minWidth: 0,
          flexShrink: 1,
          paddingHorizontal:
            width < SEARCH_CHIP_EXPANDED_WIDTH ? spacing.sm : spacing.md,
        },
        animatedStyle,
      ]}
    >
      <Search
        color={colors.onPrimary}
        size={20}
        strokeWidth={onSearch ? 2.5 : 2}
      />
      <Text numberOfLines={1} style={styles.label}>
        Search
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    zIndex: 2,
    height: SEARCH_CHIP_HEIGHT,
    width: SEARCH_CHIP_EXPANDED_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    borderRadius: SEARCH_CHIP_HEIGHT / 2,
    backgroundColor: colors.primary,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    ...Platform.select({
      android: { elevation: 8 },
      default: {},
    }),
  },
  label: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "800",
    color: colors.onPrimary,
  },
});
