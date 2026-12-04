import type { ReactNode } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";

/** Fades content in when it mounts. Used when a block replaces a spinner or skeleton. */
export function FadeSwap({
  children,
  style,
  delay = 0,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      entering={
        reduced
          ? undefined
          : FadeIn.duration(motion.fadeMs).delay(delay).easing(motion.easeOut)
      }
      style={style}
    >
      {children}
    </Animated.View>
  );
}
