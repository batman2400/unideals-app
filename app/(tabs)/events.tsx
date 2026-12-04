import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { CalendarDays, Plus } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { PressableScale } from "@/components/PressableScale";
import { EmptyState } from "@/components/EmptyState";
import { EventCard } from "@/components/EventCard";
import { FilterChipRow } from "@/components/FilterBar";
import { FilterDropdown } from "@/components/FilterDropdown";
import { GlassBackdrop } from "@/components/GlassBackdrop";
import { ListSkeleton } from "@/components/ListSkeleton";
import { SearchEntryRow } from "@/components/SearchEntryRow";
import {
  useRevealTabBar,
  useShowTabBar,
  useTabBarCollapseScrollHandler,
  useTabBarMotion,
  useTabBarScreenInset,
} from "@/context/TabBarMotionContext";
import { partitionEvents, splitLiveEvents } from "@/lib/eventTiming";
import { asScheduleParam, eventPath } from "@/lib/routeParams";
import { useSwapFade } from "@/lib/useSwapFade";
import { useTabEnterStyle } from "@/lib/useTabEnterStyle";
import { tabBarListBottomPadding } from "@/lib/tabBar";
import { motion } from "@/theme/motion";
import { useEvents } from "@/lib/useEvents";
import { MIN_TAP_TARGET, colors, radius, spacing } from "@/theme";
import { EVENT_CATEGORY_OPTIONS, type CampusEvent } from "@/types/database";

const CATEGORY_CHIPS = [
  { id: "All", label: "All" },
  ...EVENT_CATEGORY_OPTIONS.map((category) => ({
    id: category.value,
    label: category.label,
  })),
] as const;

type ScheduleTab = "all" | "live" | "coming_soon";

export default function EventsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ schedule?: string | string[] }>();
  const { events, isLoading, isRefreshing, error, refresh } = useEvents();
  const { openSearch } = useTabBarMotion();
  const onScroll = useTabBarCollapseScrollHandler();
  const showTabBar = useShowTabBar();
  const [activeCategory, setActiveCategory] = useState("All");
  const [scheduleTab, setScheduleTab] = useState<ScheduleTab>("all");
  useRevealTabBar(`${scheduleTab}:${activeCategory}`);
  const tabInset = useTabBarScreenInset(insets.bottom);
  const enterStyle = useTabEnterStyle();
  const fadeStyle = useSwapFade(
    isLoading ? "loading" : `${scheduleTab}:${activeCategory}`,
  );

  useEffect(() => {
    const schedule = asScheduleParam(params.schedule);
    if (schedule) setScheduleTab(schedule);
  }, [params.schedule]);

  const { live, comingSoon } = useMemo(
    () => partitionEvents(events),
    [events],
  );
  const { active: current } = useMemo(
    () => splitLiveEvents(live),
    [live],
  );

  const filteredEvents = useMemo(() => {
    // All: current first, then coming soon (nearest go-live first).
    // Past events are excluded from every tab.
    const pool =
      scheduleTab === "coming_soon"
        ? comingSoon
        : scheduleTab === "live"
          ? current
          : [...current, ...comingSoon];
    if (activeCategory === "All") return pool;
    return pool.filter((event) => event.category === activeCategory);
  }, [current, comingSoon, scheduleTab, activeCategory]);

  const visibleTotal = current.length + comingSoon.length;

  const scheduleOptions = useMemo(
    () => [
      { value: "all" as const, label: "All", count: visibleTotal },
      { value: "live" as const, label: "Live", count: current.length },
      {
        value: "coming_soon" as const,
        label: "Soon",
        menuLabel: "Coming soon",
        count: comingSoon.length,
      },
    ],
    [comingSoon.length, current.length, visibleTotal],
  );

  const handleOpenEvent = useCallback(
    (event: CampusEvent) => router.push(eventPath(event.id)),
    [router],
  );

  const renderEventItem = useCallback(
    ({ item }: { item: CampusEvent }) => (
      <EventCard event={item} onPress={handleOpenEvent} />
    ),
    [handleOpenEvent],
  );

  return (
    <Animated.View
      style={[
        styles.root,
        { paddingTop: insets.top, overflow: "hidden" },
        tabInset,
        enterStyle,
      ]}
    >
      <GlassBackdrop />
      <View style={styles.stickyHeader}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Events</Text>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Submit an Event"
            onPress={() => router.push("/create-event" as Href)}
            scaleTo={motion.pressScale.chip}
            style={styles.submitChip}
          >
            <Plus color={colors.onPrimary} size={16} />
            <Text style={styles.submitChipLabel}>Submit</Text>
          </PressableScale>
        </View>

        <SearchEntryRow
          placeholder="Search events, universities, categories"
          onPress={(layout) => openSearch(layout, { scope: "events" })}
        />

        {isLoading || visibleTotal > 0 ? (
          <FilterChipRow
            leading={
              <FilterDropdown
                accessibilityLabel="Filter by schedule"
                active={scheduleTab !== "all"}
                value={scheduleTab}
                onChange={setScheduleTab}
                options={scheduleOptions}
              />
            }
            options={CATEGORY_CHIPS}
            value={activeCategory}
            onChange={setActiveCategory}
          />
        ) : null}
      </View>

      {isLoading ? (
        <Animated.View style={[styles.list, fadeStyle]}>
          <ListSkeleton count={4} />
        </Animated.View>
      ) : (
        <Animated.FlatList
          style={[styles.list, fadeStyle]}
          data={filteredEvents}
          keyExtractor={(event) => event.id}
          onScroll={onScroll}
          scrollEventThrottle={16}
            contentContainerStyle={[
            styles.listContent,
            { paddingBottom: tabBarListBottomPadding(insets.bottom) },
          ]}
          showsVerticalScrollIndicator={false}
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
          renderItem={renderEventItem}
          ListHeaderComponent={
            error ? (
              <View style={styles.errorBlock}>
                <Text style={styles.errorText}>{error}</Text>
                <Button label="Retry" onPress={() => void refresh()} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon={<CalendarDays color={colors.primary} size={28} />}
              title={
                error
                  ? "Could not load events"
                  : visibleTotal === 0
                    ? "No events scheduled right now"
                    : scheduleTab === "coming_soon"
                      ? "No coming soon events"
                      : "No events match that"
              }
              body={
                error
                  ? error
                  : visibleTotal === 0
                    ? "Check back soon for campus events and society meetups, or submit one yourself."
                    : scheduleTab === "coming_soon"
                      ? "Scheduled listings will appear here until their go-live date."
                      : "Try switching back to All or selecting a different category."
              }
            >
              {error ? (
                <Button label="Retry" onPress={() => void refresh()} />
              ) : visibleTotal === 0 ? (
                <>
                  <Button
                    label="Submit an Event"
                    onPress={() => router.push("/create-event" as Href)}
                  />
                  <Button
                    label="Explore Deals"
                    variant="secondary"
                    onPress={() => router.push("/deals" as Href)}
                  />
                </>
              ) : activeCategory !== "All" || scheduleTab !== "all" ? (
                <Button
                  label="Show All Events"
                  variant="secondary"
                  onPress={() => {
                    setActiveCategory("All");
                    setScheduleTab("all");
                  }}
                />
              ) : null}
            </EmptyState>
          }
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  stickyHeader: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  titleRow: {
    marginHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  title: {
    flex: 1,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: colors.onBackground,
  },
  submitChip: {
    minHeight: MIN_TAP_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  submitChipLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  errorBlock: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.error,
    marginBottom: spacing.sm,
  },
});
