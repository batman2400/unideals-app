import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { GlassSurface } from "@/components/GlassSurface";
import { colors, radius, spacing } from "@/theme";

export interface FilterBarOption<T extends string> {
  value: T;
  label: string;
}

interface FilterBarProps<T extends string> {
  options: readonly FilterBarOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** One capsule for a short set of choices, instead of a stack of buttons. */
export function FilterBar<T extends string>({
  options,
  value,
  onChange,
}: FilterBarProps<T>) {
  return (
    <View style={styles.track}>
      <GlassSurface
        variant="light"
        radius={radius.pill}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentOn]}
          >
            <Text
              style={[styles.segmentLabel, selected && styles.segmentLabelOn]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface FilterChip {
  id: string;
  label: string;
}

interface FilterChipRowProps {
  leading?: ReactNode;
  options: readonly FilterChip[];
  value: string;
  onChange: (id: string) => void;
}

/** One short scrolling line. An optional menu sits at the start and stays put. */
export function FilterChipRow({
  leading,
  options,
  value,
  onChange,
}: FilterChipRowProps) {
  return (
    <View style={[styles.chipLine, !leading && styles.chipLineOpen]}>
      {leading}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={[
          styles.chips,
          !leading && styles.chipsInset,
        ]}
      >
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={6}
              onPress={() => onChange(option.id)}
              style={[styles.chip, selected && styles.chipOn]}
            >
              <Text style={[styles.chipLabel, selected && styles.chipLabelOn]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    minHeight: 36,
    padding: 3,
    borderRadius: radius.pill,
  },
  segment: {
    flex: 1,
    minHeight: 30,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentOn: {
    backgroundColor: colors.surfaceContainerLowest,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  segmentLabelOn: {
    fontWeight: "700",
    color: colors.onBackground,
  },
  chipLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingLeft: spacing.lg,
  },
  chipLineOpen: {
    paddingLeft: 0,
  },
  scroller: {
    flex: 1,
    height: 32,
  },
  chips: {
    gap: 6,
    alignItems: "center",
    paddingRight: spacing.lg,
  },
  chipsInset: {
    paddingLeft: spacing.lg,
  },
  chip: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    // Frosted look without one native glass view per chip: a translucent
    // white fill and a light edge over the mint backdrop.
    backgroundColor: "rgba(255, 255, 255, 0.6)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(178, 178, 177, 0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  chipLabelOn: {
    color: colors.onPrimary,
  },
});
