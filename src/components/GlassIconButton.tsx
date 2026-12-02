import type { ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";

import { GlassSurface } from "@/components/GlassSurface";
import { MIN_TAP_TARGET } from "@/theme";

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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <GlassSurface
        variant="light"
        radius={MIN_TAP_TARGET / 2}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TAP_TARGET,
    height: MIN_TAP_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.85,
  },
});
