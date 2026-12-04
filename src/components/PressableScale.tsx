import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  /** Scale while the finger is down. Use 1 for text links. */
  scaleTo?: number;
  /** Opacity while pressed. Defaults to no fade. */
  opacityTo?: number;
};

export function PressableScale({
  style,
  scaleTo = motion.pressScale.card,
  opacityTo = 1,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(event) => {
        if (!disabled && !reduced) {
          scale.value = withTiming(scaleTo, { duration: motion.pressInMs });
          opacity.value = withTiming(opacityTo, { duration: motion.pressInMs });
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.value = reduced ? 1 : withSpring(1, motion.pressSpring);
        opacity.value = reduced ? 1 : withSpring(1, motion.pressSpring);
        onPressOut?.(event);
      }}
      style={[style, animatedStyle]}
      {...rest}
    />
  );
}
