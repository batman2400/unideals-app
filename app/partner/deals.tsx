import { useFocusEffect, useRouter, type Href } from "expo-router";
import { Package, Plus } from "lucide-react-native";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { showDialog } from "@/lib/appDialog";

import { Button } from "@/components/Button";
import { CoverImage } from "@/components/CoverImage";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useAuth } from "@/context/AuthContext";
import {
  getPartnerDealLifecycle,
  usePartnerDeals,
  type PartnerDealLifecycle,
} from "@/lib/usePartnerDeals";
import { usePartnerBrand } from "@/lib/usePartnerBrand";
import { MIN_TAP_TARGET, colors, mediaAspectRatio, radius, spacing } from "@/theme";
import type { PartnerDeal } from "@/types/database";

type FilterValue = "all" | "active" | "scheduled" | "pending";

const FILTERS: readonly { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "scheduled", label: "Scheduled" },
];

function statusBadgeColors(lifecycle: PartnerDealLifecycle): {
  backgroundColor: string;
  color: string;
} {
  switch (lifecycle) {
    case "active":
      return { backgroundColor: colors.primaryContainer, color: colors.onPrimaryContainer };
    case "scheduled":
      return {
        backgroundColor: colors.infoContainer,
        color: colors.onInfoContainer,
      };
    case "expired":
      return { backgroundColor: colors.surfaceContainerHigh, color: colors.onSurface };
    case "paused":
      return { backgroundColor: "#fee2e2", color: "#b91c1c" };
    case "pending":
      return { backgroundColor: "#fef3c7", color: "#b45309" };
    case "rejected":
      return { backgroundColor: "#fee2e2", color: "#b91c1c" };
    default:
      return { backgroundColor: "#fef3c7", color: "#b45309" };
  }
}

function PartnerDealCard({
  deal,
  deleting,
  onEdit,
  onDelete,
}: {
  deal: PartnerDeal;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const lifecycle = getPartnerDealLifecycle(deal);
  const badge = statusBadgeColors(lifecycle);

  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        {deal.imageUrl ? (
          <CoverImage uri={deal.imageUrl} />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Package color={colors.onSurfaceVariant} size={28} />
          </View>
        )}
        <View style={[styles.badge, { backgroundColor: badge.backgroundColor }]}>
          <Text style={[styles.badgeText, { color: badge.color }]}>
            {lifecycle === "expired" ? "finished" : lifecycle}
          </Text>
        </View>
        <View style={styles.typePill}>
          <Text style={styles.typePillText}>{deal.type}</Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.category}>{deal.category}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {deal.title}
        </Text>
        <View style={styles.discountPill}>
          <Text style={styles.discount}>{deal.discount}</Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={onEdit}
            style={({ pressed }) => [
              styles.actionBtn,
              styles.editBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.editLabel}>Edit</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={deleting}
            onPress={onDelete}
            style={({ pressed }) => [
              styles.actionBtn,
              styles.deleteBtn,
              (pressed || deleting) && styles.pressed,
            ]}
          >
            {deleting ? (
              <ActivityIndicator color={colors.error} size="small" />
            ) : (
              <Text style={styles.deleteLabel}>Delete</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function PartnerDealsView({
  finishedOnly = false,
}: {
  finishedOnly?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [filter, setFilter] = useState<FilterValue>("all");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const {
    brandId,
    brandName,
    isLoading: brandLoading,
    error: brandError,
  } = usePartnerBrand(user?.id);

  const {
    deals,
    metrics,
    isLoading,
    isRefreshing,
    error,
    refresh,
    deleteDeal,
  } = usePartnerDeals(brandId, user?.id);

  // Refresh when returning from Create Deal or Edit Deal. Skip the first focus
  // because usePartnerDeals already loads on mount. The callback stays stable
  // so a new refresh identity cannot refetch while this screen is open.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const hasFocusedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedRef.current) {
        hasFocusedRef.current = true;
        return;
      }
      void refreshRef.current();
    }, []),
  );

  const filtered = useMemo(() => {
    if (finishedOnly) {
      return deals.filter(
        (deal) => getPartnerDealLifecycle(deal) === "expired",
      );
    }
    if (filter === "all") {
      return deals.filter(
        (deal) => getPartnerDealLifecycle(deal) !== "expired",
      );
    }
    return deals.filter(
      (deal) => getPartnerDealLifecycle(deal) === filter,
    );
  }, [deals, filter, finishedOnly]);

  const filterOptions = useMemo(
    () =>
      FILTERS.map((item) => ({
        ...item,
        count:
          item.value === "all"
            ? metrics.total - metrics.expired
            : item.value === "pending"
              ? metrics.pending
              : item.value === "active"
                ? metrics.active
                : metrics.scheduled,
      })),
    [metrics],
  );

  const confirmDelete = useCallback(
    (deal: PartnerDeal) => {
      showDialog(
        "Delete deal?",
        `“${deal.title}” will be permanently removed.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => {
              void (async () => {
                setDeletingId(deal.id);
                const deleteError = await deleteDeal(deal.id);
                setDeletingId(null);
                if (deleteError) {
                  showDialog("Could not delete", deleteError);
                }
              })();
            },
          },
        ],
      );
    },
    [deleteDeal],
  );

  const loading = brandLoading || isLoading;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.subhead}>
            {finishedOnly
              ? `${metrics.expired} finished deal${metrics.expired === 1 ? "" : "s"}`
              : `${metrics.total - metrics.expired} deal${metrics.total - metrics.expired === 1 ? "" : "s"}`}
            {brandName ? ` for ${brandName}` : ""}
          </Text>
        </View>
        {finishedOnly ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create deal"
          onPress={() => router.push("/create-deal" as Href)}
          style={({ pressed }) => [
            styles.createBtn,
            pressed && styles.pressed,
          ]}
        >
          <Plus color={colors.onPrimary} size={20} />
        </Pressable>
        )}
      </View>

      {(error || brandError) && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error ?? brandError}</Text>
        </View>
      )}

      {finishedOnly ? null : (
      <SegmentedControl
        options={filterOptions}
        value={filter}
        onChange={setFilter}
      />
      )}

      {loading && deals.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void refresh()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Package color={colors.onSurfaceVariant} size={40} />
              <Text style={styles.emptyTitle}>
                {finishedOnly ? "No finished deals" : "No deals found"}
              </Text>
              <Text style={styles.emptyBody}>
                {finishedOnly
                  ? "Ended offers appear here once their end date passes."
                  : filter === "all"
                    ? "Create your first deal to get started."
                    : filter === "pending"
                      ? "New deals are published automatically, so this list is usually empty."
                      : "No deals with this status."}
              </Text>
              {!finishedOnly && filter === "all" ? (
                <Button
                  label="Create Deal"
                  onPress={() => router.push("/create-deal" as Href)}
                />
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <PartnerDealCard
              deal={item}
              deleting={deletingId === item.id}
              onEdit={() =>
                router.push(`/edit-deal/${item.id}` as Href)
              }
              onDelete={() => confirmDelete(item)}
            />
          )}
        />
      )}
    </View>
  );
}

export default function PartnerDealsScreen() {
  return <PartnerDealsView />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  heading: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.onBackground,
  },
  subhead: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
  createBtn: {
    width: MIN_TAP_TARGET,
    height: MIN_TAP_TARGET,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBox: {
    backgroundColor: colors.errorContainer,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onErrorContainer,
  },
  list: {
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.onBackground,
  },
  emptyBody: {
    fontSize: 14,
    textAlign: "center",
    color: colors.onSurfaceVariant,
    marginBottom: spacing.sm,
  },
  card: {
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    overflow: "hidden",
  },
  imageWrap: {
    width: "100%",
    aspectRatio: mediaAspectRatio,
    backgroundColor: colors.surfaceContainerLow,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  typePill: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: "rgba(255,255,255,0.88)",
  },
  typePillText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    color: colors.onSurface,
  },
  cardBody: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  category: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onBackground,
  },
  discountPill: {
    alignSelf: "flex-start",
    borderRadius: radius.md,
    backgroundColor: colors.primaryContainer,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  discount: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
    minHeight: MIN_TAP_TARGET - 4,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  editBtn: {
    backgroundColor: "rgba(41,105,91,0.08)",
    borderColor: "rgba(41,105,91,0.2)",
  },
  editLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.primary,
  },
  deleteBtn: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
  },
  deleteLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.error,
  },
  pressed: {
    opacity: 0.85,
  },
});
