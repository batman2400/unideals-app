import { useIsFocused } from "expo-router";
import { useEffect, useRef } from "react";
import { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";

let didPaintInitialTab = false;

/**
 * Soft fade when a tab becomes visible. The first focused tab (home, under
 * the splash) stays put. The floating tab bar is outside these screens, so
 * it does not fade with the page.
 */
export function useTabEnterStyle() {
  const isFocused = useIsFocused();
  const reduced = useReducedMotion();
  const skipEnter = useRef(false);
  if (!didPaintInitialTab && isFocused) {
    didPaintInitialTab = true;
    skipEnter.current = true;
  }

  const progress = useSharedValue(skipEnter.current ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.value = 1;
      return;
    }
    if (!isFocused) {
      if (!skipEnter.current) progress.value = 0;
      return;
    }
    if (skipEnter.current) {
      skipEnter.current = false;
      progress.value = 1;
      return;
    }
    progress.value = withTiming(1, {
      duration: motion.tabEnterMs,
      easing: motion.easeOut,
    });
  }, [isFocused, progress, reduced]);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
  }));
}
