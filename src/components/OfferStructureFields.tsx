import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { FormField } from "@/components/FormField";
import { Select } from "@/components/Select";
import {
  FREEBIE_KIND_OPTIONS,
  OFFPEAK_DAY_OPTIONS,
  getOfferValueLabel,
  getOfferValuePlaceholder,
  isOfferValueRequired,
  type OfferDraft,
} from "@/lib/dealForm";
import { colors, radius, spacing } from "@/theme";
import type { DealOfferType, FreebieKind } from "@/types/database";

interface OfferStructureFieldsProps {
  draft: OfferDraft;
  onChange: (next: OfferDraft) => void;
}

export function OfferStructureFields({ draft, onChange }: OfferStructureFieldsProps) {
  const patch = (partial: Partial<OfferDraft>) => onChange({ ...draft, ...partial });

  return (
    <View style={styles.stack}>
      {draft.offerType === "free_item" ? (
        <Select
          label="Freebie kind"
          value={draft.freebieKind}
          options={FREEBIE_KIND_OPTIONS}
          onChange={(freebieKind: FreebieKind) =>
            patch(
              freebieKind === "upgrade"
                ? { freebieKind, offerValue: "" }
                : { freebieKind },
            )
          }
        />
      ) : null}

      {isOfferValueRequired(draft.offerType, draft.freebieKind) ? (
        <FormField
          label={getOfferValueLabel(draft.offerType, draft.freebieKind)}
          value={draft.offerValue}
          onChangeText={(offerValue) => patch({ offerValue })}
          placeholder={getOfferValuePlaceholder(draft.offerType, draft.freebieKind)}
        />
      ) : (
        <View style={styles.noteBox}>
          <Text style={styles.noteLabel}>Offer value</Text>
          <Text style={styles.noteValue}>
            {draft.offerType === "bogo" ? "Buy 1 Get 1" : "Free size upgrade"}
          </Text>
        </View>
      )}

      {draft.offerType === "stackable" ? (
        <FormField
          label="Extra percent off sale items"
          value={draft.saleExtraPercent}
          onChangeText={(saleExtraPercent) => patch({ saleExtraPercent })}
          placeholder="e.g. 5"
          keyboardType="decimal-pad"
          hint="Applies only to items already on sale. Full-price items use the percent above."
        />
      ) : null}

      <FormField
        label="Minimum bill (Rs.)"
        value={draft.minSpend}
        onChangeText={(minSpend) => patch({ minSpend })}
        placeholder="Optional, e.g. 1500"
        keyboardType="decimal-pad"
        hint="Leave empty if the offer has no minimum spend."
      />

      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: draft.offpeakEnabled }}
        onPress={() => patch({ offpeakEnabled: !draft.offpeakEnabled })}
        style={styles.toggleRow}
      >
        <Text style={styles.toggleLabel}>Only during off-peak hours</Text>
        <Switch
          value={draft.offpeakEnabled}
          onValueChange={(offpeakEnabled) => patch({ offpeakEnabled })}
          trackColor={{ false: colors.outlineVariant, true: colors.primaryContainer }}
          thumbColor={draft.offpeakEnabled ? colors.primary : colors.surfaceContainerHighest}
        />
      </Pressable>

      {draft.offpeakEnabled ? (
        <View style={styles.stack}>
          <Text style={styles.noteLabel}>Days</Text>
          <View style={styles.days}>
            {OFFPEAK_DAY_OPTIONS.map((day) => {
              const selected = draft.offpeakDays.includes(day.value);
              return (
                <Pressable
                  key={day.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    const offpeakDays = selected
                      ? draft.offpeakDays.filter((value) => value !== day.value)
                      : [...draft.offpeakDays, day.value].sort((a, b) => a - b);
                    patch({ offpeakDays });
                  }}
                  style={[styles.day, selected && styles.daySelected]}
                >
                  <Text style={[styles.dayText, selected && styles.dayTextSelected]}>
                    {day.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <FormField
            label="Starts"
            value={draft.offpeakStart}
            onChangeText={(offpeakStart) => patch({ offpeakStart })}
            placeholder="14:00"
            autoCapitalize="none"
            hint="24-hour Colombo time. 17:00 means the offer ends at 5:00 PM sharp."
          />
          <FormField
            label="Ends"
            value={draft.offpeakEnd}
            onChangeText={(offpeakEnd) => patch({ offpeakEnd })}
            placeholder="17:00"
            autoCapitalize="none"
          />
        </View>
      ) : null}
    </View>
  );
}

export function offerTypeChange(
  draft: OfferDraft,
  offerType: DealOfferType,
): OfferDraft {
  const clearValue =
    offerType === "bogo" ||
    (offerType === "free_item" && draft.freebieKind === "upgrade");
  return {
    ...draft,
    offerType,
    offerValue: clearValue ? "" : draft.offerValue,
  };
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.lg,
  },
  noteBox: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLow,
  },
  noteLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  noteValue: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.onSurface,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  toggleLabel: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onSurface,
  },
  days: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  day: {
    minWidth: 44,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceContainerLow,
  },
  daySelected: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primary,
  },
  dayText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onSurfaceVariant,
  },
  dayTextSelected: {
    color: colors.onPrimaryContainer,
  },
});
