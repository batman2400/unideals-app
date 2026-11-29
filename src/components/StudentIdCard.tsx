import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BadgeCheck, ChevronRight, ShieldQuestion } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing } from "@/theme";

export type StudentIdStatus = "verified" | "pending" | "unverified" | "expired";

export interface StudentIdCardProps {
  fullName: string;
  avatarUrl?: string | null;
  institution?: string;
  isSchoolStudent: boolean;
  grade?: string;
  batch?: string;
  department?: string;
  status: StudentIdStatus;
  /** Formatted yearly expiry, e.g. "18 Aug 2027". */
  expiresAtLabel?: string | null;
  onUnverifiedPress?: () => void;
}

const STATUS_LABEL: Record<StudentIdStatus, string> = {
  verified: "Verified",
  pending: "Pending",
  unverified: "Unverified",
  expired: "Expired",
};

export function StudentIdCard({
  fullName,
  avatarUrl,
  institution,
  isSchoolStudent,
  grade,
  batch,
  department,
  status,
  expiresAtLabel,
  onUnverifiedPress,
}: StudentIdCardProps) {
  const needsVerification =
    (status === "unverified" || status === "expired") && Boolean(onUnverifiedPress);
  const schoolName = displayValue(institution);
  const hint =
    status === "expired"
      ? "Tap to re-verify for this year"
      : needsVerification
        ? "Tap to get verified"
        : status === "pending"
          ? "Verification is in review"
          : expiresAtLabel
            ? `Valid until ${expiresAtLabel}`
            : null;

  const card = (
    <View
      accessible={!needsVerification}
      accessibilityRole={needsVerification ? undefined : "summary"}
      accessibilityLabel={[fullName, schoolName, STATUS_LABEL[status], hint]
        .filter(Boolean)
        .join(", ")}
      style={styles.card}
    >
      <CardShell>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.kicker}>Student ID</Text>
            <Text style={styles.brand}>
              Uni<Text style={styles.brandAccent}>Deals</Text>
            </Text>
          </View>
          <StatusChip status={status} />
        </View>

        <View style={styles.identity}>
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={styles.photo}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.photo, styles.photoFallback]}>
              <Text style={styles.photoInitial}>
                {fullName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.identityText}>
            <Text style={styles.name} numberOfLines={2}>
              {fullName}
            </Text>
            <Text style={styles.institution} numberOfLines={2}>
              {schoolName}
            </Text>
          </View>
        </View>

        <View style={styles.facts}>
          {isSchoolStudent ? (
            <Fact label="Grade" value={displayValue(grade)} />
          ) : (
            <>
              <Fact label="Batch" value={displayValue(batch)} />
              <Fact label="Department" value={displayValue(department)} />
            </>
          )}
        </View>

        {hint ? (
          <View style={styles.footer}>
            <Text style={styles.hint} numberOfLines={1}>
              {hint}
            </Text>
            {needsVerification ? (
              <ChevronRight color={colors.onPrimary} size={16} />
            ) : null}
          </View>
        ) : null}
      </CardShell>
    </View>
  );

  if (!needsVerification) return card;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        status === "expired" ? "Re-verify student status" : "Get verified"
      }
      onPress={onUnverifiedPress}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      {card}
    </Pressable>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function CardShell({ children }: { children: ReactNode }) {
  return (
    <LinearGradient
      colors={[colors.primary, colors.onPrimaryFixed]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.shell}
    >
      <View style={styles.orb} pointerEvents="none" />
      <LinearGradient
        colors={["rgba(255,255,255,0.16)", "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 0.7 }}
        style={styles.sheen}
        pointerEvents="none"
      />
      {children}
    </LinearGradient>
  );
}

function StatusChip({ status }: { status: StudentIdStatus }) {
  const verified = status === "verified";
  return (
    <View
      style={[styles.chip, verified ? styles.chipVerified : styles.chipMuted]}
    >
      {verified ? (
        <BadgeCheck color={colors.onPrimaryContainer} size={13} />
      ) : (
        <ShieldQuestion color={colors.onPrimary} size={13} />
      )}
      <Text
        style={[
          styles.chipText,
          verified ? styles.chipTextVerified : styles.chipTextMuted,
        ]}
      >
        {STATUS_LABEL[status]}
      </Text>
    </View>
  );
}

function displayValue(value?: string): string {
  const trimmed = value?.trim();
  return trimmed || "Not set";
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.94,
  },
  card: {
    width: "100%",
    borderRadius: radius.xl,
    backgroundColor: colors.onPrimaryFixed,
    shadowColor: colors.onPrimaryFixed,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 5,
  },
  shell: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    overflow: "hidden",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  sheen: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  orb: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -56,
    bottom: -72,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  kicker: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "rgba(222,255,244,0.72)",
  },
  brand: {
    marginTop: 1,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: colors.onPrimary,
  },
  brandAccent: {
    color: colors.primaryContainer,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  chipVerified: {
    backgroundColor: colors.primaryContainer,
  },
  chipMuted: {
    backgroundColor: "rgba(222, 255, 244, 0.16)",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  chipTextVerified: {
    color: colors.onPrimaryContainer,
  },
  chipTextMuted: {
    color: colors.onPrimary,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  photo: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
  },
  photoFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryContainer,
  },
  photoInitial: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.onPrimary,
  },
  institution: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
    color: "rgba(222,255,244,0.88)",
  },
  facts: {
    flexDirection: "row",
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.22)",
  },
  fact: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  factLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: "rgba(222,255,244,0.62)",
  },
  factValue: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginHorizontal: -spacing.lg,
    marginBottom: -spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    backgroundColor: "rgba(0,0,0,0.16)",
  },
  hint: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.onPrimary,
  },
});
