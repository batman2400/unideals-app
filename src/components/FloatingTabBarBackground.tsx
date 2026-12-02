import { StyleSheet } from "react-native";

import { GlassSurface } from "@/components/GlassSurface";
import { TAB_BAR_RADIUS } from "@/lib/tabBar";

/** Frosted / liquid-glass fill clipped to the floating pill. */
export function FloatingTabBarBackground() {
  return (
    <GlassSurface
      variant="bar"
      radius={TAB_BAR_RADIUS}
      // The wrapper paints the Android surface and the shadow shape.
      transparentFallback
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    />
  );
}
