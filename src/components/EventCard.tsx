import { Calendar, Globe, MapPin } from "lucide-react-native";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { CoverImage } from "@/components/CoverImage";
import { PressableScale } from "@/components/PressableScale";
import { motion } from "@/theme/motion";
import {
  formatEventWhen,
  formatLaunchRelative,
  isComingSoonEvent,
} from "@/lib/eventTiming";
import { colors, radius, spacing } from "@/theme";
import type { CampusEvent } from "@/types/database";

interface EventCardProps {
  event: CampusEvent;
  onPress?: (event: CampusEvent) => void;
}

export const EventCard = memo(function EventCard({ event, onPress }: EventCardProps) {
  const comingSoon = isComingSoonEvent(event);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={event.title}
      onPress={() => onPress?.(event)}
      scaleTo={motion.pressScale.card}
      style={styles.card}
    >
      <CoverImage uri={event.coverImageUrl}>
        {!event.coverImageUrl ? (
          <View style={styles.imageFallback}>
            <Calendar color={colors.primary} size={28} />
          </View>
        ) : null}
        {comingSoon ? (
          <View style={styles.comingSoonBadge}>
            <Text style={styles.comingSoonText}>
              {formatLaunchRelative(event.publishAt)}
            </Text>
          </View>
        ) : null}
      </CoverImage>

      <View style={styles.body}>
        {event.category ? (
          <Text style={styles.category} numberOfLines={1}>
            {event.category.replace(/_/g, " ")}
          </Text>
        ) : null}
        <Text style={styles.when} numberOfLines={1}>
          {formatEventWhen(event)}
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        {event.isOnline ? (
          <View style={styles.metaRow}>
            <Globe color={colors.onSurfaceVariant} size={14} />
            <Text style={styles.metaText} numberOfLines={1}>
              Online event
            </Text>
          </View>
        ) : event.locationName || event.locationAddress ? (
          <View style={styles.metaRow}>
            <MapPin color={colors.onSurfaceVariant} size={14} />
            <Text style={styles.metaText} numberOfLines={1}>
              {event.locationName ?? event.locationAddress}
            </Text>
          </View>
        ) : null}
        {event.universityName || event.clubName ? (
          <Text style={styles.university} numberOfLines={1}>
            {[event.universityName, event.clubName].filter(Boolean).join(" · ")}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
    overflow: "hidden",
  },
  imageFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  comingSoonBadge: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.info,
  },
  comingSoonText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.white,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.xs,
  },
  category: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  when: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.primary,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.onBackground,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  metaText: {
    flex: 1,
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
  university: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
});
