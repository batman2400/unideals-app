import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Bookmark, Sparkles, Tag } from "lucide-react-native";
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
import { DealCard } from "@/components/DealCard";
import { EmptyState } from "@/components/EmptyState";
import { PerkCard } from "@/components/PerkCard";
import { FilterBar, FilterChipRow } from "@/components/FilterBar";
import { FilterDropdown } from "@/components/FilterDropdown";
import { GlassBackdrop } from "@/components/GlassBackdrop";
import { GlassIconButton } from "@/components/GlassIconButton";
import { ListSkeleton } from "@/components/ListSkeleton";
import { SearchEntryRow } from "@/components/SearchEntryRow";
import {
  useRevealTabBar,
  useShowTabBar,
  useTabBarCollapseScrollHandler,
  useTabBarMotion,
  useTabBarScreenInset,
} from "@/context/TabBarMotionContext";
import { partitionDeals } from "@/lib/eventTiming";
import { asScheduleParam, dealPath, perkPath } from "@/lib/routeParams";
import { useSwapFade } from "@/lib/useSwapFade";
import { useTabEnterStyle } from "@/lib/useTabEnterStyle";
import { tabBarListBottomPadding } from "@/lib/tabBar";
import { useDeals } from "@/lib/useDeals";
import { useSavedDeals } from "@/lib/useSavedDeals";
import { PERK_CATEGORIES, type StudentPerk } from "@/lib/studentPerks";
import { useStudentPerks } from "@/lib/useStudentPerks";
import { colors, spacing } from "@/theme";
import { OFFICIAL_DEAL_CATEGORIES, type Deal } from "@/types/database";

const CATEGORY_CHIPS = [
  { id: "All", label: "All" },
  ...OFFICIAL_DEAL_CATEGORIES.map((category) => ({
    id: category,
    label: category,
  })),
] as const;

const CATALOGUE_OPTIONS = [
  { value: "local", label: "Local deals" },
  { value: "perks", label: "Global perks" },
] as const;

type ScheduleTab = "all" | "live" | "coming_soon";
type CatalogueTab = "local" | "perks";

export default function DealsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    schedule?: string | string[];
    catalogue?: string | string[];
  }>();
  const { deals, isLoading, isRefreshing, error, refresh } = useDeals();
  const {
    perks,
    isLoading: perksLoading,
    isRefreshing: perksRefreshing,
    error: perksError,
    refresh: refreshPerks,
  } = useStudentPerks();
  const { savedIds, isLoading: savedLoading, toggleSave } = useSavedDeals();
  const { openSearch } = useTabBarMotion();
  const onScroll = useTabBarCollapseScrollHandler();
  const showTabBar = useShowTabBar();
  const [activeCategory, setActiveCategory] = useState("All");
  const [scheduleTab, setScheduleTab] = useState<ScheduleTab>("all");
  const [catalogue, setCatalogue] = useState<CatalogueTab>("local");
  const [perkCategory, setPerkCategory] = useState("All");
  useRevealTabBar(`${catalogue}:${scheduleTab}:${activeCategory}:${perkCategory}`);
  const tabInset = useTabBarScreenInset(insets.bottom);
  const enterStyle = useTabEnterStyle();
  const listLoading = catalogue === "perks" ? perksLoading : isLoading;
  const fadeStyle = useSwapFade(
    listLoading
      ? "loading"
      : `${catalogue}:${scheduleTab}:${activeCategory}:${perkCategory}`,
  );

  useEffect(() => {
    const schedule = asScheduleParam(params.schedule);
    if (schedule) setScheduleTab(schedule);
  }, [params.schedule]);

  useEffect(() => {
    const value = Array.isArray(params.catalogue)
      ? params.catalogue[0]
      : params.catalogue;
    if (value === "perks" || value === "local") setCatalogue(value);
  }, [params.catalogue]);

  const { live, comingSoon } = useMemo(() => partitionDeals(deals), [deals]);
  const visibleTotal = live.length + comingSoon.length;

  const perkCategories = useMemo(
    () => [
      "All",
      ...PERK_CATEGORIES.filter((category) =>
        perks.some((perk) => perk.category === category),
      ),
    ],
    [perks],
  );

  const filteredPerks = useMemo(() => {
    if (perkCategory === "All") return perks;
    return perks.filter((perk) => perk.category === perkCategory);
  }, [perks, perkCategory]);

  const filteredDeals = useMemo(() => {
    // All: live first, then coming soon (nearest launch first).
    const pool =
      scheduleTab === "coming_soon"
        ? comingSoon
        : scheduleTab === "live"
          ? live
          : [...live, ...comingSoon];
    if (activeCategory === "All") return pool;
    return pool.filter((deal) => deal.category === activeCategory);
  }, [live, comingSoon, scheduleTab, activeCategory]);

  const perkCategoryOptions = useMemo(
    () =>
      perkCategories.map((category) => ({
        id: category,
        label: category,
      })),
    [perkCategories],
  );

  const scheduleOptions = useMemo(
    () => [
      { value: "all" as const, label: "All", count: visibleTotal },
      { value: "live" as const, label: "Live", count: live.length },
      {
        value: "coming_soon" as const,
        label: "Soon",
        menuLabel: "Coming soon",
        count: comingSoon.length,
      },
    ],
    [comingSoon.length, live.length, visibleTotal],
  );

  const handleOpenDeal = useCallback(
    (deal: Deal) => router.push(dealPath(deal.id)),
    [router],
  );

  const renderPerkItem = useCallback(
    ({ item }: { item: StudentPerk }) => (
      <PerkCard perk={item} onPress={() => router.push(perkPath(item.id))} />
    ),
    [router],
  );

  const renderDealItem = useCallback(
    ({ item }: { item: Deal }) => (
      <DealCard
        deal={item}
        saved={savedIds.has(item.id)}
        saveDisabled={savedLoading}
        onToggleSave={toggleSave}
        onPress={handleOpenDeal}
      />
    ),
    [handleOpenDeal, savedIds, savedLoading, toggleSave],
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
          <Text style={styles.title}>Deals</Text>
          <GlassIconButton
            label="Saved deals"
            onPress={() => router.push("/saved" as Href)}
          >
            <Bookmark color={colors.primary} size={20} />
          </GlassIconButton>
        </View>
        <SearchEntryRow
          placeholder={
            catalogue === "perks"
              ? "Search global student perks"
              : "Search deals, brands, categories"
          }
          onPress={(layout) =>
            openSearch(layout, {
              scope: catalogue === "perks" ? "perks" : "deals",
            })
          }
        />

        <View style={styles.catalogueWrap}>
          <FilterBar
            value={catalogue}
            onChange={setCatalogue}
            options={CATALOGUE_OPTIONS}
          />
        </View>

        {catalogue === "local" ? (
          <FilterChipRow
            leading={
              <FilterDropdown
                accessibilityLabel="Filter by status"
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
        ) : (
          <FilterChipRow
            options={perkCategoryOptions}
            value={perkCategory}
            onChange={setPerkCategory}
          />
        )}
      </View>

      {catalogue === "perks" ? (
        perksLoading ? (
          <Animated.View style={[styles.list, fadeStyle]}>
            <ListSkeleton count={4} />
          </Animated.View>
        ) : (
          <Animated.FlatList
            style={[styles.list, fadeStyle]}
            data={filteredPerks}
            keyExtractor={(perk) => perk.id}
            onScroll={onScroll}
            scrollEventThrottle={16}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: tabBarListBottomPadding(insets.bottom) },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={perksRefreshing}
                onRefresh={() => {
                  showTabBar();
                  void refreshPerks();
                }}
                tintColor={colors.primary}
              />
            }
            renderItem={renderPerkItem}
            ListHeaderComponent={
              <View style={styles.perkIntro}>
                <Text style={styles.stateBody}>
                  These offers come from the provider. Uni Deals does not check
                  eligibility or give you a code.
                </Text>
                {perksError ? (
                  <Button label="Retry" onPress={() => void refreshPerks()} />
                ) : null}
              </View>
            }
            ListEmptyComponent={
              <EmptyState
                icon={<Sparkles color={colors.primary} size={28} />}
                title={
                  perksError
                    ? "Could not load perks"
                    : perkCategory === "All"
                      ? "No global perks yet"
                      : `No ${perkCategory} perks`
                }
                body={
                  perksError ??
                  (perkCategory === "All"
                    ? "Provider offers will show here after they are published."
                    : "Try another category.")
                }
              />
            }
          />
        )
      ) : isLoading ? (
        <Animated.View style={[styles.list, fadeStyle]}>
          <ListSkeleton count={4} />
        </Animated.View>
      ) : (
        <Animated.FlatList
          style={[styles.list, fadeStyle]}
          data={filteredDeals}
          keyExtractor={(deal) => String(deal.id)}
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
          renderItem={renderDealItem}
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
              icon={<Tag color={colors.primary} size={28} />}
              title={
                error
                  ? "Could not load deals"
                  : scheduleTab === "coming_soon"
                    ? "No coming soon deals"
                    : "No deals match that"
              }
              body={
                error
                  ? error
                  : scheduleTab === "coming_soon"
                    ? "Scheduled deals will appear here until their go-live date."
                    : "Try a different category or switch back to All."
              }
            >
              {error ? (
                <Button label="Retry" onPress={() => void refresh()} />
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
    gap: spacing.xs + 2,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs + 2,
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
  catalogueWrap: {
    paddingHorizontal: spacing.lg,
  },
  perkIntro: {
    gap: spacing.sm,
    marginBottom: spacing.md,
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
  stateBody: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    color: colors.onSurfaceVariant,
  },
});
