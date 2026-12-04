import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { GlassSurface } from "@/components/GlassSurface";
import { PressableScale } from "@/components/PressableScale";
import { MIN_TAP_TARGET } from "@/theme";
import { motion } from "@/theme/motion";

/** Round glass button for header actions (saved deals and similar). */
export function GlassIconButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={motion.pressScale.icon}
      style={styles.button}
    >
      <GlassSurface
        variant="light"
        radius={MIN_TAP_TARGET / 2}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TAP_TARGET,
    height: MIN_TAP_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
});
