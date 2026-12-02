import { useRouter, type Href } from "expo-router";
import { Bookmark } from "lucide-react-native";
import { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Button } from "@/components/Button";
import { DealCard } from "@/components/DealCard";
import { EmptyState } from "@/components/EmptyState";
import { dealPath } from "@/lib/routeParams";
import { useSavedDealCatalog } from "@/lib/useDeals";
import { useSavedDeals } from "@/lib/useSavedDeals";
import { colors, spacing } from "@/theme";
import type { Deal } from "@/types/database";

export default function SavedDealsScreen() {
  const router = useRouter();
  const { savedIds, isLoading: savedLoading, error: savedError, refresh: refreshSaved, toggleSave } =
    useSavedDeals();
  const { deals, isLoading: dealsLoading, isRefreshing, error, refresh } =
    useSavedDealCatalog(savedIds);

  const hiddenCount = Math.max(0, savedIds.size - deals.length);
  const isLoading = dealsLoading || savedLoading;
  const combinedError = [error, savedError].filter(Boolean).join(" ") || null;

  const emptyUnavailable = useMemo(
    () => !combinedError && savedIds.size > 0 && deals.length === 0,
    [combinedError, savedIds.size, deals.length],
  );

  const handleOpenDeal = useCallback(
    (deal: Deal) => {
      router.push(dealPath(deal.id));
    },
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
    [savedIds, savedLoading, toggleSave, handleOpenDeal],
  );

  return (
    <View style={styles.root}>
      {isLoading ? (
        <View style={styles.stateBlock}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={deals}
          keyExtractor={(deal) => String(deal.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                void refresh();
                void refreshSaved();
              }}
              tintColor={colors.primary}
            />
          }
          renderItem={renderDealItem}
          ListHeaderComponent={
            combinedError ? (
              <Text style={styles.errorText}>{combinedError}</Text>
            ) : undefined
          }
          ListFooterComponent={
            hiddenCount > 0 && deals.length > 0 ? (
              <Text style={styles.endedNote}>
                {hiddenCount === 1
                  ? "1 saved offer is no longer available."
                  : `${hiddenCount} saved offers are no longer available.`}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={
            combinedError ? (
              <EmptyState
                icon={<Bookmark color={colors.primary} size={28} />}
                title="Could not load saved deals"
                body={combinedError}
              >
                <Button
                  label="Retry"
                  onPress={() => {
                    void refreshSaved();
                    void refresh();
                  }}
                />
              </EmptyState>
            ) : emptyUnavailable ? (
              <EmptyState
                icon={<Bookmark color={colors.primary} size={28} />}
                title="Saved offers unavailable"
                body="Those deals may have ended or been removed. Browse live offers to save something new."
              >
                <Button
                  label="Browse deals"
                  onPress={() => router.push("/deals" as Href)}
                />
              </EmptyState>
            ) : (
              <EmptyState
                icon={<Bookmark color={colors.primary} size={28} />}
                title="No saved deals yet"
                body="Save a deal from the list to keep it here."
              >
                <Button
                  label="Browse deals"
                  onPress={() => router.push("/deals" as Href)}
                />
              </EmptyState>
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
    flexGrow: 1,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.error,
    marginBottom: spacing.sm,
  },
  endedNote: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    color: colors.onSurfaceVariant,
    paddingVertical: spacing.md,
  },
  stateBlock: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
