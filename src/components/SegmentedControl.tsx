import { useEffect, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { PressableScale } from "@/components/PressableScale";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { MIN_TAP_TARGET, colors, radius, spacing } from "@/theme";
import { motion } from "@/theme/motion";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Single shorter row; chips share the width equally. */
  compact?: boolean;
}

type Frame = { x: number; y: number; width: number; height: number };

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: SegmentedControlProps<T>) {
  const reduced = useReducedMotion();
  const [frames, setFrames] = useState<Record<string, Frame>>({});
  const thumbX = useSharedValue(0);
  const thumbY = useSharedValue(0);
  const thumbW = useSharedValue(0);
  const thumbH = useSharedValue(0);
  const placed = useSharedValue(0);
  const active = frames[value];

  useEffect(() => {
    if (!active) return;
    const snap = placed.value === 0 || reduced;
    thumbX.value = snap ? active.x : withSpring(active.x, motion.segmentSpring);
    thumbY.value = snap ? active.y : withSpring(active.y, motion.segmentSpring);
    thumbW.value = snap
      ? active.width
      : withSpring(active.width, motion.segmentSpring);
    thumbH.value = snap
      ? active.height
      : withSpring(active.height, motion.segmentSpring);
    placed.value = 1;
  }, [active, placed, reduced, thumbH, thumbW, thumbX, thumbY]);

  const thumbStyle = useAnimatedStyle(() => ({
    opacity: thumbW.value > 0 ? 1 : 0,
    left: thumbX.value,
    top: thumbY.value,
    width: thumbW.value,
    height: thumbH.value,
  }));

  const remember = (id: string) => (event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setFrames((current) => {
      const prev = current[id];
      if (
        prev &&
        Math.abs(prev.x - x) < 0.5 &&
        Math.abs(prev.y - y) < 0.5 &&
        Math.abs(prev.width - width) < 0.5 &&
        Math.abs(prev.height - height) < 0.5
      ) {
        return current;
      }
      return { ...current, [id]: { x, y, width, height } };
    });
  };

  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      {options.map((option) => (
        <IdleFill key={`idle-${option.value}`} frame={frames[option.value]} />
      ))}
      <Animated.View pointerEvents="none" style={[styles.thumb, thumbStyle]} />
      {options.map((option) => (
        <SegmentChip
          key={option.value}
          label={
            typeof option.count === "number"
              ? `${option.label} (${option.count})`
              : option.label
          }
          selected={option.value === value}
          compact={compact}
          measured={Boolean(active)}
          onLayout={remember(option.value)}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

function IdleFill({ frame }: { frame?: Frame }) {
  if (!frame) return null;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.idle,
        {
          left: frame.x,
          top: frame.y,
          width: frame.width,
          height: frame.height,
        },
      ]}
    />
  );
}

function SegmentChip({
  label,
  selected,
  compact,
  measured,
  onLayout,
  onPress,
}: {
  label: string;
  selected: boolean;
  compact: boolean;
  measured: boolean;
  onLayout: (event: LayoutChangeEvent) => void;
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
      onPress={onPress}
      onLayout={onLayout}
      scaleTo={motion.pressScale.chip}
      style={[
        styles.chip,
        compact && styles.chipCompact,
        measured && styles.chipOpen,
        !measured && selected && styles.chipActive,
      ]}
    >
      <Animated.Text style={[styles.label, labelStyle]}>{label}</Animated.Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  rowCompact: {
    flexWrap: "nowrap",
    flex: 1,
    gap: spacing.xs,
  },
  thumb: {
    position: "absolute",
    zIndex: 1,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  idle: {
    position: "absolute",
    zIndex: 0,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLow,
  },
  chipCompact: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignItems: "center",
  },
  chip: {
    zIndex: 2,
    minHeight: MIN_TAP_TARGET,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLow,
    justifyContent: "center",
  },
  chipOpen: {
    backgroundColor: "transparent",
    borderColor: "transparent",
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
});
