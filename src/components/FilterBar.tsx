import type { ReactNode } from "react";
import { useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { GlassSurface } from "@/components/GlassSurface";
import { PressableScale } from "@/components/PressableScale";
import { useEqualSegment, useSegmentLabelStyle } from "@/lib/useEqualSegment";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { colors, radius, spacing } from "@/theme";
import { motion } from "@/theme/motion";

export interface FilterBarOption<T extends string> {
  value: T;
  label: string;
}

interface FilterBarProps<T extends string> {
  options: readonly FilterBarOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const TRACK_INSET = 3;
const SEGMENT_GAP = 2;

/** One capsule for a short set of choices, instead of a stack of buttons. */
export function FilterBar<T extends string>({
  options,
  value,
  onChange,
}: FilterBarProps<T>) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const { onLayout, progress, thumbStyle } = useEqualSegment(
    index,
    options.length,
    TRACK_INSET,
    SEGMENT_GAP,
  );

  return (
    <View style={styles.track} onLayout={onLayout}>
      <GlassSurface
        variant="light"
        radius={radius.pill}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        pointerEvents="none"
        style={[styles.thumb, thumbStyle]}
      />
      {options.map((option, optionIndex) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            scaleTo={motion.pressScale.chip}
            style={styles.segment}
          >
            <SegmentLabel
              index={optionIndex}
              progress={progress}
              label={option.label}
            />
          </PressableScale>
        );
      })}
    </View>
  );
}

function SegmentLabel({
  index,
  progress,
  label,
}: {
  index: number;
  progress: ReturnType<typeof useEqualSegment>["progress"];
  label: string;
}) {
  const colorStyle = useSegmentLabelStyle(
    progress,
    index,
    colors.onBackground,
    colors.onSurfaceVariant,
  );
  return (
    <Animated.Text
      style={[styles.segmentLabel, colorStyle]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.8}
    >
      {label}
    </Animated.Text>
  );
}

interface FilterChip {
  id: string;
  label: string;
}

interface FilterChipRowProps {
  leading?: ReactNode;
  options: readonly FilterChip[];
  value: string;
  onChange: (id: string) => void;
}

/** One short scrolling line. An optional menu sits at the start and stays put. */
export function FilterChipRow({
  leading,
  options,
  value,
  onChange,
}: FilterChipRowProps) {
  return (
    <View style={[styles.chipLine, !leading && styles.chipLineOpen]}>
      {leading}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={[styles.chips, !leading && styles.chipsInset]}
      >
        {options.map((option) => (
          <FilterChipButton
            key={option.id}
            label={option.label}
            selected={option.id === value}
            onPress={() => onChange(option.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function FilterChipButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const on = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    on.value = withTiming(selected ? 1 : 0, {
      duration: reduced ? 0 : 180,
      easing: motion.easeOut,
    });
  }, [on, reduced, selected]);

  const fillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      on.value,
      [0, 1],
      ["rgba(255, 255, 255, 0.6)", colors.primary],
    ),
    borderColor: interpolateColor(
      on.value,
      [0, 1],
      ["rgba(178, 178, 177, 0.55)", colors.primary],
    ),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      on.value,
      [0, 1],
      [colors.onSurfaceVariant, colors.onPrimary],
    ),
  }));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={6}
      onPress={onPress}
      scaleTo={motion.pressScale.chip}
      style={styles.chip}
    >
      <Animated.View pointerEvents="none" style={[styles.chipFill, fillStyle]} />
      <Animated.Text style={[styles.chipLabel, labelStyle]}>{label}</Animated.Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignItems: "center",
    gap: SEGMENT_GAP,
    minHeight: 36,
    padding: TRACK_INSET,
    borderRadius: radius.pill,
  },
  thumb: {
    position: "absolute",
    top: TRACK_INSET,
    left: TRACK_INSET,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceContainerLowest,
  },
  segment: {
    flex: 1,
    zIndex: 1,
    minHeight: 30,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  chipLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingLeft: spacing.lg,
  },
  chipLineOpen: {
    paddingLeft: 0,
  },
  scroller: {
    flex: 1,
    height: 32,
  },
  chips: {
    gap: 6,
    alignItems: "center",
    paddingRight: spacing.lg,
  },
  chipsInset: {
    paddingLeft: spacing.lg,
  },
  chip: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  chipFill: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
});
