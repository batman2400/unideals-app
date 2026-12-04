import { useCallback, useEffect, useState } from "react";
import type { LayoutChangeEvent } from "react-native";
import {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";

/**
 * Sliding thumb for a row of equal-width segments.
 * `inset` is the track padding on each side. `gap` is the space between segments.
 */
export function useEqualSegment(
  index: number,
  count: number,
  inset: number,
  gap = 0,
) {
  const reduced = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const segmentW = useSharedValue(0);
  const progress = useSharedValue(index);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setTrackWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  }, []);

  useEffect(() => {
    const inner = Math.max(0, trackWidth - inset * 2);
    const gapTotal = gap * Math.max(0, count - 1);
    segmentW.value = count > 0 ? Math.max(0, (inner - gapTotal) / count) : 0;
  }, [count, gap, inset, segmentW, trackWidth]);

  useEffect(() => {
    progress.value = reduced
      ? index
      : withSpring(index, motion.segmentSpring);
  }, [index, progress, reduced]);

  const thumbStyle = useAnimatedStyle(() => ({
    width: segmentW.value,
    transform: [{ translateX: progress.value * (segmentW.value + gap) }],
  }));

  return { onLayout, progress, thumbStyle };
}

/** Crossfades a segment label between the idle and selected colours. */
export function useSegmentLabelStyle(
  progress: SharedValue<number>,
  index: number,
  active: string,
  idle: string,
) {
  return useAnimatedStyle(() => {
    const distance = Math.min(1, Math.abs(progress.value - index));
    return {
      color: interpolateColor(distance, [0, 1], [active, idle]),
    };
  });
}
