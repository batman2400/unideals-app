import { ActivityIndicator, StyleSheet, Text, type ViewStyle } from "react-native";

import { PressableScale } from "@/components/PressableScale";
import { dismissKeyboard } from "@/lib/autofillKeyboard";
import { MIN_TAP_TARGET, colors, radius, spacing } from "@/theme";
import { motion } from "@/theme/motion";

type ButtonVariant = "primary" | "secondary" | "ghost";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  style,
}: ButtonProps) {
  const isInactive = disabled || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isInactive, busy: loading }}
      disabled={isInactive}
      onPress={() => {
        dismissKeyboard();
        onPress();
      }}
      scaleTo={motion.pressScale.button}
      style={[
        styles.base,
        variantContainer[variant],
        isInactive && styles.inactive,
        loading && styles.busy,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === "primary" ? colors.onPrimary : colors.primary}
          size="small"
        />
      ) : null}
      <Text style={[styles.label, variantLabel[variant]]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TAP_TARGET,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  inactive: {
    opacity: 0.5,
  },
  busy: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  label: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
    textAlign: "center",
  },
});

const variantContainer = StyleSheet.create({
  primary: {
    backgroundColor: colors.primary,
  },
  secondary: {
    backgroundColor: colors.primaryContainer,
  },
  ghost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
});

const variantLabel = StyleSheet.create({
  primary: {
    color: colors.onPrimary,
  },
  secondary: {
    color: colors.onPrimaryContainer,
  },
  ghost: {
    color: colors.onSurface,
  },
});
