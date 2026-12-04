import { useRouter, type Href } from "expo-router";
import { Bookmark } from "lucide-react-native";
import { useMemo, type ReactNode } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { FadeSwap } from "@/components/FadeSwap";
import { PressableScale } from "@/components/PressableScale";
import { DealStatusChip, SaveDealButton } from "@/components/DealCard";
import { CoverImage } from "@/components/CoverImage";
import { GlassBackdrop, GLOW_TOP_SOLID } from "@/components/GlassBackdrop";
import { GlassIconButton } from "@/components/GlassIconButton";
import { PERK_CARD_WIDTH, PerkCard } from "@/components/PerkCard";
import { ListSkeleton } from "@/components/ListSkeleton";
import {
  useShowTabBar,
  useTabBarCollapseScrollHandler,
  useTabBarScreenInset,
} from "@/context/TabBarMotionContext";
import {
  formatEventWhen,
  formatLaunchRelative,
  partitionDeals,
  partitionEvents,
  splitLiveEvents,
} from "@/lib/eventTiming";
import { useDeals } from "@/lib/useDeals";
import { useEvents } from "@/lib/useEvents";
import { useStudentPerks } from "@/lib/useStudentPerks";
import { useSavedDeals } from "@/lib/useSavedDeals";
import { dealPath, eventPath, perkPath } from "@/lib/routeParams";
import { useTabEnterStyle } from "@/lib/useTabEnterStyle";
import { tabBarListBottomPadding } from "@/lib/tabBar";
import { motion } from "@/theme/motion";
import { dealTagline, formatDiscountLabel } from "@/lib/dealForm";
import { colors, spacing } from "@/theme";
import type { CampusEvent, Deal } from "@/types/database";

const PERK_SNAP_INTERVAL = PERK_CARD_WIDTH + spacing.md;
const PERK_PREVIEW_LIMIT = 12;
const CARD_RADIUS = 16;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const heroCardWidth = Math.round(windowWidth * 0.88);
  const heroSnapInterval = heroCardWidth + spacing.md;
  const tabInset = useTabBarScreenInset(insets.bottom);
  const enterStyle = useTabEnterStyle();
  const onScroll = useTabBarCollapseScrollHandler();
  const showTabBar = useShowTabBar();
  const {
    deals,
    isLoading: dealsLoading,
    isRefreshing: dealsRefreshing,
    error: dealsError,
    refresh: refreshDeals,
  } = useDeals();
  const {
    events,
    isLoading: eventsLoading,
    isRefreshing: eventsRefreshing,
    error: eventsError,
    refresh: refreshEvents,
  } = useEvents();
  const { savedIds, isLoading: savedLoading, toggleSave } = useSavedDeals();
  const {
    perks,
    isLoading: perksLoading,
    isRefreshing: perksRefreshing,
    error: perksError,
    refresh: refreshPerks,
  } = useStudentPerks();

  const { live: liveDeals, comingSoon: comingSoonDeals } = useMemo(
    () => partitionDeals(deals),
    [deals],
  );
  const trendingDeals = liveDeals.slice(0, 8);
  const comingSoonDealsPreview = comingSoonDeals.slice(0, 6);

  const { live: liveEvents } = useMemo(
    () => partitionEvents(events),
    [events],
  );
  const { active: activeEvents } = useMemo(
    () => splitLiveEvents(liveEvents),
    [liveEvents],
  );
  const trendingEvents = activeEvents.slice(0, 6);

  const isRefreshing = dealsRefreshing || eventsRefreshing || perksRefreshing;

  const refresh = async () => {
    await Promise.all([refreshDeals(), refreshEvents(), refreshPerks()]);
  };

  return (
    <Animated.View
      style={[styles.screen, { overflow: "hidden" }, tabInset, enterStyle]}
    >
    <GlassBackdrop topOffset={insets.top} />
    {/* Solid cover outside the scroll view: content never passes behind the clock / notch. */}
    <View style={[styles.statusCover, { height: insets.top }]} />
    <Animated.ScrollView
      style={styles.root}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: spacing.sm,
        paddingBottom: tabBarListBottomPadding(insets.bottom),
      }}
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            showTabBar();
            void refresh();
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.brand}>
            Uni<Text style={styles.brandAccent}>Deals</Text>
          </Text>
          <GlassIconButton
            label="Saved deals"
            onPress={() => router.push("/saved" as Href)}
          >
            <Bookmark color={colors.primary} size={20} />
          </GlassIconButton>
        </View>
        <Text style={styles.subtitle}>
          Student perks and campus events, in one place.
        </Text>
      </View>

      {dealsError ? (
        <View style={styles.errorBlock}>
          <Text style={styles.errorText}>{dealsError}</Text>
          <Button label="Retry" onPress={() => void refreshDeals()} />
        </View>
      ) : null}

      <SectionHeader
        title="Trending Deals"
        actionLabel="View all"
        onAction={() => router.push("/deals" as Href)}
      />

      {dealsLoading ? (
        <ListSkeleton variant="carousel" count={3} />
      ) : trendingDeals.length > 0 ? (
        <FadeSwap>
          <HeroCarousel snapInterval={heroSnapInterval}>
            {trendingDeals.map((item) => (
              <HeroDealCard
                key={`hero-deal-${item.id}`}
                deal={item}
                cardWidth={heroCardWidth}
                saved={savedIds.has(item.id)}
                saveDisabled={savedLoading}
                onToggleSave={() => void toggleSave(item.id)}
                onPress={() => router.push(dealPath(item.id))}
              />
            ))}
          </HeroCarousel>
        </FadeSwap>
      ) : !dealsLoading ? (
        <Text style={styles.emptyInline}>No live deals available yet.</Text>
      ) : null}

      {eventsError ? (
        <View style={styles.errorBlock}>
          <Text style={styles.errorText}>{eventsError}</Text>
          <Button label="Retry" onPress={() => void refreshEvents()} />
        </View>
      ) : null}

      {eventsLoading || trendingEvents.length > 0 ? (
        <>
          <SectionHeader
            title="Trending Events"
            actionLabel="View all"
            onAction={() => router.push("/events" as Href)}
          />
          {eventsLoading ? (
            <ListSkeleton variant="carousel" count={3} />
          ) : (
            <FadeSwap>
              <HeroCarousel snapInterval={heroSnapInterval}>
                {trendingEvents.map((event) => (
                  <HeroEventCard
                    key={`hero-event-${event.id}`}
                    event={event}
                    cardWidth={heroCardWidth}
                    onPress={() => router.push(eventPath(event.id))}
                  />
                ))}
              </HeroCarousel>
            </FadeSwap>
          )}
        </>
      ) : null}

      {perksLoading || perks.length > 0 || perksError ? (
        <>
          <SectionHeader
            title="Global student perks"
            actionLabel="View all"
            onAction={() =>
              router.push({
                pathname: "/deals",
                params: { catalogue: "perks" },
              } as Href)
            }
          />
          {perksError ? (
            <View style={styles.errorBlock}>
              <Text style={styles.errorText}>{perksError}</Text>
              <Button label="Retry" onPress={() => void refreshPerks()} />
            </View>
          ) : perksLoading ? (
            <ListSkeleton variant="carousel" count={3} />
          ) : (
            <FadeSwap>
            <PerkCarousel>
              {perks.slice(0, PERK_PREVIEW_LIMIT).map((perk) => (
                <PerkCard
                  key={perk.id}
                  perk={perk}
                  variant="carousel"
                  onPress={() => router.push(perkPath(perk.id))}
                />
              ))}
            </PerkCarousel>
            </FadeSwap>
          )}
        </>
      ) : null}

      {dealsLoading || comingSoonDealsPreview.length > 0 ? (
        <>
          <SectionHeader
            title="Coming Soon Deals"
            actionLabel="View all"
            onAction={() =>
              router.push({
                pathname: "/deals",
                params: { schedule: "coming_soon" },
              } as Href)
            }
          />
          {dealsLoading ? (
            <ListSkeleton variant="carousel" count={3} />
          ) : (
            <FadeSwap>
            <HeroCarousel snapInterval={heroSnapInterval}>
              {comingSoonDealsPreview.map((item) => (
                <HeroDealCard
                  key={`soon-deal-${item.id}`}
                  deal={item}
                  cardWidth={heroCardWidth}
                  comingSoon
                  saved={savedIds.has(item.id)}
                  saveDisabled={savedLoading}
                  onToggleSave={() => void toggleSave(item.id)}
                  onPress={() => router.push(dealPath(item.id))}
                />
              ))}
            </HeroCarousel>
            </FadeSwap>
          )}
        </>
      ) : null}
    </Animated.ScrollView>
    </Animated.View>
  );
}

function PerkCarousel({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.perkList}
      nestedScrollEnabled
      decelerationRate="fast"
      snapToInterval={PERK_SNAP_INTERVAL}
      snapToAlignment="start"
    >
      {children}
    </ScrollView>
  );
}

function HeroCarousel({
  children,
  snapInterval,
}: {
  children: ReactNode;
  snapInterval: number;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.heroList}
      nestedScrollEnabled
      decelerationRate="fast"
      snapToInterval={snapInterval}
      snapToAlignment="start"
    >
      {children}
    </ScrollView>
  );
}

function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <PressableScale
          onPress={onAction}
          hitSlop={8}
          scaleTo={1}
          opacityTo={0.55}
        >
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

function HeroDealCard({
  deal,
  cardWidth,
  onPress,
  comingSoon = false,
  saved = false,
  saveDisabled = false,
  onToggleSave,
}: {
  deal: Deal;
  cardWidth: number;
  onPress: () => void;
  comingSoon?: boolean;
  saved?: boolean;
  saveDisabled?: boolean;
  onToggleSave?: () => void;
}) {
  const launchLabel = deal.startTime
    ? formatLaunchRelative(deal.startTime)
    : "Coming soon";
  const offer = formatDiscountLabel(deal.discount);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${offer} at ${deal.brand}`}
      onPress={onPress}
      scaleTo={motion.pressScale.card}
      style={[styles.heroCard, { width: cardWidth }]}
    >
      <CoverImage uri={deal.imageUrl}>
        {!deal.imageUrl ? (
          <View style={styles.heroFallback}>
            <Text style={styles.heroFallbackText}>{deal.brand}</Text>
          </View>
        ) : null}
      </CoverImage>
      <View style={styles.heroFooter}>
        <View style={styles.heroFooterTop}>
          <DealStatusChip deal={deal} comingSoon={comingSoon} />
          {onToggleSave ? (
            <SaveDealButton
              saved={saved}
              disabled={saveDisabled}
              onPress={onToggleSave}
            />
          ) : null}
        </View>
        <Text style={styles.heroBrand} numberOfLines={1}>
          {deal.brand}
        </Text>
        <Text style={styles.heroTitle} numberOfLines={1}>
          {offer}
        </Text>
        <Text style={styles.heroSubtitle} numberOfLines={1}>
          {comingSoon ? launchLabel : dealTagline(deal)}
        </Text>
      </View>
    </PressableScale>
  );
}

function HeroEventCard({
  event,
  cardWidth,
  onPress,
}: {
  event: CampusEvent;
  cardWidth: number;
  onPress: () => void;
}) {
  const eyebrow = event.category?.replace(/_/g, " ") || "Campus event";

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={event.title}
      onPress={onPress}
      scaleTo={motion.pressScale.card}
      style={[styles.heroCard, { width: cardWidth }]}
    >
      <CoverImage uri={event.coverImageUrl}>
        {!event.coverImageUrl ? (
          <View style={styles.heroFallback}>
            <Text style={styles.heroFallbackText} numberOfLines={2}>
              {event.title}
            </Text>
          </View>
        ) : null}
      </CoverImage>
      <View style={styles.heroFooter}>
        <Text style={styles.heroBrand} numberOfLines={1}>
          {eyebrow}
        </Text>
        <Text style={styles.heroTitle} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={styles.heroSubtitle} numberOfLines={1}>
          {formatEventWhen(event)}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  statusCover: {
    // Same colour as the top of the glow, so the cover has no visible edge.
    backgroundColor: GLOW_TOP_SOLID,
    zIndex: 1,
  },
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  brand: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: colors.onBackground,
  },
  brandAccent: {
    color: colors.primary,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.onSurfaceVariant,
  },
  errorBlock: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.error,
  },
  sectionHeader: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.4,
    color: colors.onBackground,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  heroList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  perkList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    alignItems: "stretch",
  },
  heroCard: {
    borderRadius: CARD_RADIUS,
    overflow: "hidden",
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
  },
  heroFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryContainer,
    paddingHorizontal: spacing.lg,
  },
  heroFallbackText: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
    textAlign: "center",
  },
  heroFooterTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  heroFooter: {
    // Three single-line slots: 14 + 20 + 18 + gaps + padding.
    minHeight: 14 + 20 + 18 + 4 + spacing.md * 2,
    padding: spacing.md,
    gap: 2,
    backgroundColor: colors.surfaceContainerLowest,
  },
  heroBrand: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  heroTitle: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: colors.onBackground,
  },
  heroSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  emptyInline: {
    paddingHorizontal: spacing.lg,
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
});
