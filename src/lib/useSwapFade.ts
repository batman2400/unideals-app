import { useEffect, useRef } from "react";
import { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";

/**
 * Fades a list when its result set changes (filters, catalogue, finished load).
 * The first value is left alone so the screen's own enter animation is the
 * only motion on arrival.
 */
export function useSwapFade(token: string | number) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  const ready = useRef(false);

  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      return;
    }
    if (reduced) {
      opacity.value = 1;
      return;
    }
    opacity.value = 0.01;
    opacity.value = withTiming(1, {
      duration: motion.fadeMs,
      easing: motion.easeOut,
    });
  }, [opacity, reduced, token]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));
}
