import { ChevronDown } from "lucide-react-native";
import { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";

export function RotatingChevron({
  open,
  color,
  size,
}: {
  open: boolean;
  color: string;
  size: number;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, {
      duration: reduced ? 0 : 180,
      easing: motion.easeOut,
    });
  }, [open, progress, reduced]);

  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));

  return (
    <Animated.View style={style}>
      <ChevronDown color={color} size={size} />
    </Animated.View>
  );
}
