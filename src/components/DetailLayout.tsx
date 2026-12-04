import type { ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { FadeSwap } from "@/components/FadeSwap";
import { GlassBackdrop } from "@/components/GlassBackdrop";
import { colors, radius, spacing } from "@/theme";

/**
 * Page shell with the same mint glow as the home screen.
 * `enter` fades the body in. Use it when this screen replaces a spinner,
 * not on the first push — the stack already slides that one in.
 */
export function DetailScreen({
  children,
  enter = false,
}: {
  children: ReactNode;
  enter?: boolean;
}) {
  return (
    <View style={styles.screen}>
      <GlassBackdrop />
      {enter ? (
        <FadeSwap style={styles.fill}>{children}</FadeSwap>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
    </View>
  );
}

/** Inset cover, matching the rounded cards on Home. */
export function HeroFrame({ children }: { children: ReactNode }) {
  return <View style={styles.hero}>{children}</View>;
}

export function DetailBody({ children }: { children: ReactNode }) {
  return <View style={styles.body}>{children}</View>;
}

export function DetailCard({
  children,
  flush = false,
  tint = "plain",
  style,
}: {
  children: ReactNode;
  /** Drop padding so fact rows can draw their own dividers. */
  flush?: boolean;
  tint?: "plain" | "mint" | "muted";
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.card,
        flush && styles.flush,
        tint === "mint" && styles.mint,
        tint === "muted" && styles.muted,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function DetailHeading({ children }: { children: string }) {
  return <Text style={styles.heading}>{children}</Text>;
}

export function IconWell({
  children,
  tone = "mint",
}: {
  children: ReactNode;
  /** `plain` sits on a mint card. `mint` sits on a white card. */
  tone?: "mint" | "plain";
}) {
  return (
    <View style={[styles.well, tone === "plain" && styles.wellPlain]}>
      {children}
    </View>
  );
}

export function MetaPill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillLabel}>{label}</Text>
    </View>
  );
}

export function FactLine({
  icon,
  label,
  value,
  divided = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  divided?: boolean;
}) {
  return (
    <View style={[styles.fact, divided && styles.divided]}>
      <IconWell>{icon}</IconWell>
      <View style={styles.factCopy}>
        <Text style={styles.factLabel}>{label}</Text>
        <Text style={styles.factValue}>{value}</Text>
      </View>
    </View>
  );
}

export function StepLine({ index, text }: { index: number; text: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepIndex}>{index}</Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fill: {
    flex: 1,
  },
  hero: {
    marginHorizontal: spacing.lg,
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
    backgroundColor: colors.surfaceContainerLowest,
  },
  body: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
    backgroundColor: colors.surfaceContainerLowest,
  },
  flush: {
    padding: 0,
    gap: 0,
  },
  mint: {
    backgroundColor: colors.primaryContainer,
    borderColor: "transparent",
  },
  muted: {
    backgroundColor: colors.surfaceContainerLow,
  },
  heading: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: colors.onBackground,
  },
  well: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryContainer,
  },
  wellPlain: {
    backgroundColor: colors.white,
  },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryContainer,
  },
  pillLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.onPrimaryContainer,
  },
  fact: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divided: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surfaceVariant,
  },
  factCopy: {
    flex: 1,
    gap: 2,
  },
  factLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  factValue: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
    color: colors.onBackground,
  },
  step: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryContainer,
  },
  stepIndex: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
  },
  stepText: {
    flex: 1,
    paddingTop: 3,
    fontSize: 15,
    lineHeight: 21,
    color: colors.onSurface,
  },
});
