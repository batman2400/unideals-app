import { useEffect, useRef, type ReactNode } from "react";
import { type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";

/**
 * Settles a dialog, menu, or sheet into place.
 * `distance` is the starting translateY (negative rises into a menu below its button).
 * Pass `play` when the view stays mounted while hidden, so each open replays.
 */
export function SheetEnter({
  children,
  style,
  distance = 12,
  scaleFrom = 0.97,
  play = true,
  ...rest
}: ViewProps & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  distance?: number;
  scaleFrom?: number;
  play?: boolean;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const wasPlaying = useRef(false);

  if (play && !wasPlaying.current) {
    progress.value = reduced ? 1 : 0;
  }
  wasPlaying.current = play;

  useEffect(() => {
    if (!play) return;
    progress.value = reduced ? 1 : withSpring(1, motion.enterSpring);
  }, [play, progress, reduced]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: (1 - progress.value) * distance },
      { scale: scaleFrom + (1 - scaleFrom) * progress.value },
    ],
  }));

  return (
    <Animated.View {...rest} style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
