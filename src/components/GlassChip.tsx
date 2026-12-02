import type { ReactNode } from "react";
import { StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";

import { GlassSurface } from "@/components/GlassSurface";
import { colors, spacing } from "@/theme";

interface GlassChipProps {
  label: string;
  icon?: ReactNode;
  uppercase?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Small dark-glass label for sitting on top of a cover photo. */
export function GlassChip({
  label,
  icon,
  uppercase = false,
  style,
}: GlassChipProps) {
  return (
    <GlassSurface variant="dark" style={[styles.chip, style]}>
      {icon}
      <Text
        style={[styles.label, uppercase && styles.uppercase]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.white,
  },
  uppercase: {
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
});
