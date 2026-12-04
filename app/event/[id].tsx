import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { Calendar, Clock, Globe, Users } from "lucide-react-native";
import { useRef } from "react";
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
import {
  DetailBody,
  DetailCard,
  DetailHeading,
  DetailScreen,
  FactLine,
  HeroFrame,
  IconWell,
  MetaPill,
} from "@/components/DetailLayout";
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
import { colors, radius, spacing } from "@/theme";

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

function paragraphs(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function sameLine(left: string, right: string): boolean {
  const clean = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[\s.,;:!?…\-–—]+$/g, "")
      .replace(/\s+/g, " ");
  const a = clean(left);
  const b = clean(right);
  return a.length > 0 && a === b;
}

function categoryLabel(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function EventDetailScreen() {
  const { id: rawId } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = asRouteId(rawId);
  const insets = useSafeAreaInsets();
  const { event, isLoading, error, refresh } = useEvent(id);

  const revealedAfterLoad = useRef(false);
  if (isLoading && !event) revealedAfterLoad.current = true;

  if (isLoading && !event) {
    return (
      <DetailScreen>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </DetailScreen>
    );
  }

  if (error || !event) {
    return (
      <DetailScreen enter={revealedAfterLoad.current}>
        <View style={styles.centered}>
          <Text style={styles.errorTitle}>Event unavailable</Text>
          <Text style={styles.errorBody}>
            {error ?? "This event could not be found."}
          </Text>
          <Button label="Retry" onPress={() => void refresh()} />
        </View>
      </DetailScreen>
    );
  }

  const comingSoon = isComingSoonEvent(event);
  const registrationUrl = asHttpUrl(event.externalRegistrationUrl);
  const showRegisterBar = !comingSoon && registrationUrl !== null;
  const barBottom = Math.max(insets.bottom, spacing.md);
  const about = paragraphs(event.description).filter(
    (paragraph) => !sameLine(paragraph, event.title),
  );
  const orgLine = [event.universityName, event.clubName]
    .filter(Boolean)
    .join(" · ");

  return (
    <DetailScreen enter={revealedAfterLoad.current}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: spacing.sm,
          paddingBottom: showRegisterBar
            ? barBottom + REGISTER_BAR_HEIGHT + spacing.xl
            : insets.bottom + spacing.xxl,
          gap: spacing.md,
        }}
        showsVerticalScrollIndicator={false}
      >
        <HeroFrame>
          <CoverImage uri={event.coverImageUrl}>
            {!event.coverImageUrl ? (
              <View style={styles.coverFallback}>
                <Calendar color={colors.primary} size={36} />
              </View>
            ) : null}
            {comingSoon ? (
              <View style={styles.heroOverlay} pointerEvents="none">
                <GlassChip uppercase label="Coming soon" />
              </View>
            ) : null}
          </CoverImage>
          <View style={styles.heroFooter}>
            <Text style={styles.when}>{formatEventWhen(event)}</Text>
            <Text style={styles.title}>{event.title}</Text>
            {orgLine ? <Text style={styles.orgLine}>{orgLine}</Text> : null}
            {event.category ? (
              <View style={styles.pillWrap}>
                <MetaPill label={categoryLabel(event.category)} />
              </View>
            ) : null}
          </View>
        </HeroFrame>

        <DetailBody>
          <DetailCard flush>
            {event.isOnline ? (
              <FactLine
                divided
                icon={<Globe color={colors.primary} size={18} />}
                label="Where"
                value="Online event"
              />
            ) : (
              <LocationRow
                embedded
                divided
                label="Where"
                name={event.locationName}
                address={event.locationAddress}
              />
            )}
            <FactLine
              icon={<Users color={colors.primary} size={18} />}
              label="Who can attend"
              value={audienceLabel(event.targetAudience)}
            />
          </DetailCard>

          {about.length > 0 ? (
            <DetailCard>
              <DetailHeading>About</DetailHeading>
              {about.map((paragraph, index) => (
                <Text key={`${index}-${paragraph}`} style={styles.aboutBody}>
                  {paragraph}
                </Text>
              ))}
            </DetailCard>
          ) : null}

          {comingSoon ? (
            <DetailCard tint="mint">
              <View style={styles.notice}>
                <IconWell tone="plain">
                  <Clock color={colors.onPrimaryContainer} size={18} />
                </IconWell>
                <View style={styles.noticeCopy}>
                  <Text style={styles.noticeTitleMint}>
                    Registration unlocks at go-live
                  </Text>
                  <Text style={styles.noticeBody}>
                    This listing opens {formatLaunchDate(event.publishAt)}.
                  </Text>
                </View>
              </View>
            </DetailCard>
          ) : registrationUrl ? null : (
            <DetailCard tint="muted">
              <Text style={styles.noticeTitle}>No registration link</Text>
              <Text style={styles.noticeBodyMuted}>
                Check back later or follow the organizer for details.
              </Text>
            </DetailCard>
          )}
        </DetailBody>
      </ScrollView>

      {showRegisterBar && registrationUrl ? (
        <GlassSurface
          variant="bar"
          radius={radius.xl}
          style={[styles.registerBar, { bottom: barBottom }]}
        >
          <Button
            label="Register Now"
            onPress={() => void Linking.openURL(registrationUrl).catch(() => {})}
          />
        </GlassSurface>
      ) : null}
    </DetailScreen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  coverFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryContainer,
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
  heroFooter: {
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surfaceContainerLowest,
  },
  when: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: colors.onBackground,
  },
  orgLine: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  pillWrap: {
    marginTop: spacing.xs,
  },
  aboutBody: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  noticeCopy: {
    flex: 1,
    gap: 2,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
    color: colors.onBackground,
  },
  noticeTitleMint: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
    color: colors.onPrimaryContainer,
  },
  noticeBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onPrimaryContainer,
  },
  noticeBodyMuted: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  registerBar: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.sm,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.onBackground,
  },
  errorBody: {
    fontSize: 14,
    textAlign: "center",
    color: colors.onSurfaceVariant,
  },
});
