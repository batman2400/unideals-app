import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useMemo } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { DealCard } from "@/components/DealCard";
import { ListSkeleton } from "@/components/ListSkeleton";
import { slugify } from "@/lib/brandPath";
import { partitionDeals } from "@/lib/eventTiming";
import { asRouteId, dealPath } from "@/lib/routeParams";
import { useDeals, usePublicBrands } from "@/lib/useDeals";
import { useSavedDeals } from "@/lib/useSavedDeals";
import { colors, spacing } from "@/theme";

export default function BrandHubScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { slug: rawSlug } = useLocalSearchParams<{ slug?: string | string[] }>();
  const slug = asRouteId(rawSlug);
  const { deals, isLoading, isRefreshing, error, refresh } = useDeals();
  const {
    brands: partners,
    hiddenBrandNames,
    isLoading: brandsLoading,
    refresh: refreshBrands,
  } = usePublicBrands();
  const { savedIds, isLoading: savedLoading, toggleSave } = useSavedDeals();

  const hidden = useMemo(
    () =>
      !brandsLoading &&
      hiddenBrandNames.some((name) => slugify(name) === slug),
    [brandsLoading, hiddenBrandNames, slug],
  );
  const partner = useMemo(
    () =>
      brandsLoading || hidden
        ? null
        : (partners.find((item) => slugify(item.name) === slug) ?? null),
    [brandsLoading, hidden, partners, slug],
  );
  const brandDeals = useMemo(
    () =>
      brandsLoading || hidden
        ? []
        : deals.filter((deal) => slugify(deal.brand) === slug),
    [brandsLoading, deals, hidden, slug],
  );
  const brandName = partner?.name ?? brandDeals[0]?.brand ?? null;
  const { live, comingSoon } = useMemo(
    () => partitionDeals(brandDeals),
    [brandDeals],
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingBottom: insets.bottom + spacing.xxl,
      }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            void refresh();
            void refreshBrands();
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.kicker}>Partner brand</Text>
        <Text style={styles.title}>{brandName || "Brand"}</Text>
        <Text style={styles.subtitle}>
          {brandName
            ? live.length + comingSoon.length > 0
              ? `Exclusive student discounts from ${brandName} on Uni Deals.`
              : `${brandName} is still a Uni Deals partner. There are no live offers right now.`
            : "This brand hub could not be found."}
        </Text>
      </View>

      {isLoading || (brandsLoading && !brandName) ? (
        <View style={styles.pad}>
          <ListSkeleton count={3} />
        </View>
      ) : error ? (
        <View style={styles.pad}>
          <Text style={styles.errorText}>{error}</Text>
          <Button label="Retry" onPress={() => void refresh()} />
        </View>
      ) : !brandName ? (
        <View style={styles.pad}>
          <Text style={styles.emptyTitle}>Brand not found</Text>
          <Text style={styles.emptyBody}>
            That partner is not in the directory.
          </Text>
          <Button label="Browse deals" onPress={() => router.replace("/deals" as Href)} />
        </View>
      ) : (
        <View style={styles.list}>
          {live.length === 0 && comingSoon.length === 0 ? (
            <View style={styles.pad}>
              <Text style={styles.emptyTitle}>No live offers</Text>
              <Text style={styles.emptyBody}>
                {brandName} stays in the partner directory. New offers will show up here.
              </Text>
              <Button label="Browse deals" onPress={() => router.replace("/deals" as Href)} />
            </View>
          ) : null}
          {live.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              saved={savedIds.has(deal.id)}
              saveDisabled={savedLoading}
              onToggleSave={toggleSave}
              onPress={(item) => router.push(dealPath(item.id))}
            />
          ))}
          {comingSoon.length > 0 ? (
            <>
              <Text style={styles.section}>Coming soon</Text>
              {comingSoon.map((deal) => (
                <DealCard
                  key={deal.id}
                  deal={deal}
                  saved={savedIds.has(deal.id)}
                  saveDisabled={savedLoading}
                  onToggleSave={toggleSave}
                  onPress={(item) => router.push(dealPath(item.id))}
                />
              ))}
            </>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: colors.primary,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: colors.onBackground,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.onSurfaceVariant,
  },
  pad: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  section: {
    marginTop: spacing.sm,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.error,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.onBackground,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
    marginBottom: spacing.sm,
  },
});
