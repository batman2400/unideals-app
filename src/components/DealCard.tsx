import { Clock, Heart, Store, Tag } from "lucide-react-native";
import { memo, useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { CoverImage } from "@/components/CoverImage";
import { GlassChip } from "@/components/GlassChip";
import { GlassSurface } from "@/components/GlassSurface";
import { PressableScale } from "@/components/PressableScale";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { motion } from "@/theme/motion";
import {
  formatLaunchRelative,
  isComingSoonDeal,
  isExpiredDeal,
} from "@/lib/eventTiming";
import { compactOfferTagline, dealTagline, formatDiscountLabel } from "@/lib/dealForm";
import { MIN_TAP_TARGET, colors, radius, spacing } from "@/theme";
import type { Deal } from "@/types/database";

interface DealCardProps {
  deal: Deal;
  onPress?: (deal: Deal) => void;
  saved?: boolean;
  saveDisabled?: boolean;
  onToggleSave?: (dealId: number) => void | Promise<void>;
}

export function SaveDealButton({
  saved,
  disabled,
  onPress,
  variant = "card",
}: {
  saved: boolean;
  disabled?: boolean;
  onPress: () => void;
  variant?: "card" | "overlay";
}) {
  const isOverlay = variant === "overlay";
  const iconColor = saved || isOverlay ? colors.white : colors.primary;
  const reduced = useReducedMotion();
  const savedProgress = useSharedValue(saved ? 1 : 0);
  const pop = useSharedValue(1);
  const wasSaved = useRef(saved);

  useEffect(() => {
    savedProgress.value = withTiming(saved ? 1 : 0, {
      duration: reduced ? 0 : 180,
      easing: motion.easeOut,
    });
    if (saved && !wasSaved.current && !reduced) {
      pop.value = withSequence(
        withTiming(0.72, { duration: 70 }),
        withSpring(1, motion.popSpring),
      );
    }
    wasSaved.current = saved;
  }, [pop, reduced, saved, savedProgress]);

  const fillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      savedProgress.value,
      [0, 1],
      [colors.surfaceContainer, colors.primary],
    ),
  }));
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }],
  }));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save deal"}
      hitSlop={isOverlay ? 8 : 6}
      disabled={disabled}
      onPress={(event) => {
        event.stopPropagation?.();
        onPress();
      }}
      scaleTo={motion.pressScale.icon}
      style={[
        styles.saveBtn,
        isOverlay ? styles.saveBtnOverlaySize : styles.saveBtnCardSize,
        disabled && styles.saveBtnDisabled,
      ]}
    >
      {isOverlay ? (
        <GlassSurface
          variant="dark"
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Animated.View
          pointerEvents="none"
          style={[styles.saveBtnFill, fillStyle]}
        />
      )}
      <Animated.View style={popStyle}>
        <Heart
          size={16}
          color={iconColor}
          fill={saved ? iconColor : "transparent"}
          strokeWidth={2.2}
        />
      </Animated.View>
    </PressableScale>
  );
}

export function DealStatusChip({
  deal,
  comingSoon = false,
  expired: expiredProp,
  overlay = false,
}: {
  deal: Deal;
  comingSoon?: boolean;
  expired?: boolean;
  /** Glass chip for sitting on top of a cover photo. */
  overlay?: boolean;
}) {
  const expired = expiredProp ?? isExpiredDeal(deal);
  const soon = !expired && (comingSoon || isComingSoonDeal(deal));
  const isInStore = deal.type === "In-Store";

  if (overlay) {
    const Icon = expired || soon ? Clock : isInStore ? Store : Tag;
    const label = expired ? "Ended" : soon ? "Coming soon" : deal.type;
    return (
      <GlassChip label={label} icon={<Icon color={colors.white} size={12} />} />
    );
  }

  if (expired) {
    return (
      <View style={[styles.badge, styles.badgeEnded]}>
        <Clock color={colors.onSurface} size={12} />
        <Text style={[styles.badgeText, styles.badgeTextEnded]}>Ended</Text>
      </View>
    );
  }

  if (soon) {
    return (
      <View style={[styles.badge, styles.badgeComingSoon]}>
        <Clock color={colors.white} size={12} />
        <Text style={[styles.badgeText, styles.badgeTextComingSoon]}>
          Coming soon
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[styles.badge, isInStore ? styles.badgeInStore : styles.badgeOnline]}
    >
      {isInStore ? (
        <Store color={colors.onSurface} size={12} />
      ) : (
        <Tag color={colors.onPrimaryContainer} size={12} />
      )}
      <Text
        style={[
          styles.badgeText,
          isInStore ? styles.badgeTextInStore : styles.badgeTextOnline,
        ]}
      >
        {deal.type}
      </Text>
    </View>
  );
}

export const DealCard = memo(function DealCard({
  deal,
  onPress,
  saved = false,
  saveDisabled = false,
  onToggleSave,
}: DealCardProps) {
  const expired = isExpiredDeal(deal);
  const comingSoon = !expired && isComingSoonDeal(deal);
  const launchLabel = comingSoon
    ? formatLaunchRelative(deal.startTime) || "Coming soon"
    : null;
  const offer = formatDiscountLabel(deal.discount);
  const terms = compactOfferTagline(deal);
  // Always three single-line slots: brand, offer, tagline.
  const tagline = launchLabel ?? (terms || dealTagline(deal));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${offer} at ${deal.brand}`}
      onPress={() => onPress?.(deal)}
      scaleTo={motion.pressScale.card}
      style={styles.card}
    >
      <CoverImage uri={deal.imageUrl}>
        {!deal.imageUrl ? (
          <View style={styles.imageFallback}>
            <Tag color={colors.primary} size={28} />
          </View>
        ) : null}
      </CoverImage>

      <View style={styles.body}>
        <View style={styles.footerTop}>
          <DealStatusChip deal={deal} expired={expired} comingSoon={comingSoon} />
          {onToggleSave ? (
            <SaveDealButton
              saved={saved}
              disabled={saveDisabled}
              onPress={() => void onToggleSave(deal.id)}
            />
          ) : null}
        </View>
        <Text style={styles.brand} numberOfLines={1}>
          {deal.brand}
        </Text>
        <Text style={styles.discount} numberOfLines={1}>
          {offer}
        </Text>
        <Text
          style={[styles.tagline, launchLabel ? styles.launchLabel : null]}
          numberOfLines={1}
        >
          {tagline}
        </Text>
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
  footerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  saveBtn: {
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  saveBtnFill: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.pill,
  },
  saveBtnCardSize: {
    width: 32,
    height: 32,
  },
  saveBtnOverlaySize: {
    width: MIN_TAP_TARGET,
    height: MIN_TAP_TARGET,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  imageFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  badgeInStore: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  badgeOnline: {
    backgroundColor: colors.primaryContainer,
  },
  badgeComingSoon: {
    backgroundColor: colors.info,
  },
  badgeEnded: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  badgeTextInStore: {
    color: colors.onSurface,
  },
  badgeTextOnline: {
    color: colors.onPrimaryContainer,
  },
  badgeTextComingSoon: {
    color: colors.white,
  },
  badgeTextEnded: {
    color: colors.onSurface,
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  brand: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  discount: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
    color: colors.primary,
  },
  tagline: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: colors.onSurfaceVariant,
  },
  launchLabel: {
    fontWeight: "700",
    color: colors.info,
  },
});
