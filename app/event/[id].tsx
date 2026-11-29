import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { Calendar, Globe, Users } from "lucide-react-native";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { CoverImage } from "@/components/CoverImage";
import { GlassChip } from "@/components/GlassChip";
import { GlassSurface } from "@/components/GlassSurface";
import { LocationRow } from "@/components/LocationRow";
import {
  formatEventWhen,
  formatLaunchDate,
  isComingSoonEvent,
} from "@/lib/eventTiming";
import { asHttpUrl } from "@/lib/httpUrl";
import { asRouteId } from "@/lib/routeParams";
import { useEvent } from "@/lib/useEvents";
import { colors, mediaAspectRatio, radius, spacing } from "@/theme";

/** Button height plus the glass bar's inner padding. */
const REGISTER_BAR_HEIGHT = 52 + spacing.sm * 2;

function audienceLabel(value: string | null): string {
  switch (value) {
    case "university_only":
      return "University students only";
    case "high_school_only":
      return "High school students only";
    case "all_students":
      return "All students";
    default:
      return value?.replace(/_/g, " ") || "All students";
  }
}

export default function EventDetailScreen() {
  const { id: rawId } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = asRouteId(rawId);
  const insets = useSafeAreaInsets();
  const { event, isLoading, error, refresh } = useEvent(id);

  if (isLoading && !event) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (error || !event) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Event unavailable</Text>
        <Text style={styles.errorBody}>
          {error ?? "This event could not be found."}
        </Text>
        <Button label="Retry" onPress={() => void refresh()} />
      </View>
    );
  }

  const comingSoon = isComingSoonEvent(event);
  const registrationUrl = asHttpUrl(event.externalRegistrationUrl);
  const showRegisterBar = !comingSoon && registrationUrl !== null;
  const barBottom = Math.max(insets.bottom, spacing.md);

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingBottom: showRegisterBar
            ? barBottom + REGISTER_BAR_HEIGHT + spacing.xl
            : insets.bottom + spacing.xxl,
          gap: spacing.lg,
        }}
      >
        <View>
          {event.coverImageUrl ? (
            <CoverImage uri={event.coverImageUrl} />
          ) : (
            <View style={[styles.cover, styles.coverFallback]}>
              <Calendar color={colors.primary} size={36} />
            </View>
          )}
          {event.category || comingSoon ? (
            <View style={styles.heroOverlay} pointerEvents="none">
              {event.category ? (
                <GlassChip
                  uppercase
                  label={event.category.replace(/_/g, " ")}
                />
              ) : null}
              {comingSoon ? <GlassChip uppercase label="Coming soon" /> : null}
            </View>
          ) : null}
        </View>

        <View style={styles.content}>
          <Text style={styles.title}>{event.title}</Text>

          {(event.universityName || event.clubName) && (
            <Text style={styles.orgLine}>
              {[event.universityName, event.clubName].filter(Boolean).join(" · ")}
            </Text>
          )}

          <InfoRow
            icon={<Calendar color={colors.primary} size={18} />}
            label="When"
            value={formatEventWhen(event)}
          />
          {event.isOnline ? (
            <InfoRow
              icon={<Globe color={colors.primary} size={18} />}
              label="Where"
              value="Online event"
            />
          ) : (
            <LocationRow
              label="Where"
              name={event.locationName}
              address={event.locationAddress}
            />
          )}
          <InfoRow
            icon={<Users color={colors.primary} size={18} />}
            label="Who can attend"
            value={audienceLabel(event.targetAudience)}
          />

          {event.description ? (
            <View style={styles.about}>
              <Text style={styles.aboutTitle}>About</Text>
              <Text style={styles.aboutBody}>{event.description}</Text>
            </View>
          ) : null}

          {comingSoon ? (
            <View style={styles.lockedCard}>
              <Text style={styles.lockedTitle}>Registration unlocks at go-live</Text>
              <Text style={styles.lockedBody}>
                This listing opens {formatLaunchDate(event.publishAt)}.
              </Text>
            </View>
          ) : registrationUrl ? null : (
            <View style={styles.lockedCard}>
              <Text style={styles.lockedTitle}>No registration link</Text>
              <Text style={styles.lockedBody}>
                Check back later or follow the organizer for details.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {showRegisterBar && registrationUrl ? (
        <GlassSurface
          variant="bar"
          radius={radius.xl}
          style={[styles.registerBar, { bottom: barBottom }]}
        >
          <Button
            label="Register Now"
            onPress={() => void Linking.openURL(registrationUrl)}
          />
        </GlassSurface>
      ) : null}
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      {icon}
      <View style={styles.infoCopy}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  heroOverlay: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  registerBar: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.sm,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.background,
  },
  cover: {
    width: "100%",
    aspectRatio: mediaAspectRatio,
    backgroundColor: colors.surfaceContainer,
  },
  coverFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: colors.onBackground,
  },
  orgLine: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
  },
  infoCopy: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.onBackground,
  },
  about: {
    gap: spacing.sm,
  },
  aboutTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onBackground,
  },
  aboutBody: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.onSurfaceVariant,
  },
  lockedCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceContainer,
    gap: spacing.xs,
  },
  lockedTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onBackground,
  },
  lockedBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.onBackground,
  },
  errorBody: {
    fontSize: 14,
    textAlign: "center",
    color: colors.onSurfaceVariant,
  },
});
