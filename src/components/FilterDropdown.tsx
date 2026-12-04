import type { ViewInstance } from "react-native";
import { Check } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassSurface } from "@/components/GlassSurface";
import { PressableScale } from "@/components/PressableScale";
import { RotatingChevron } from "@/components/RotatingChevron";
import { SheetEnter } from "@/components/SheetEnter";
import { MIN_TAP_TARGET, colors, radius, spacing } from "@/theme";
import { motion } from "@/theme/motion";

export interface FilterDropdownOption<T extends string> {
  value: T;
  label: string;
  /** Longer name shown in the menu. The button keeps `label`. */
  menuLabel?: string;
  count?: number;
}

interface FilterDropdownProps<T extends string> {
  options: readonly FilterDropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** Filled when a filter other than the default is selected. */
  active?: boolean;
}

const MENU_WIDTH = 190;
const ROW_HEIGHT = MIN_TAP_TARGET;

type Anchor = { x: number; y: number; width: number; height: number };

/** Compact button that opens a small popover list anchored below it. */
export function FilterDropdown<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  active = false,
}: FilterDropdownProps<T>) {
  const triggerRef = useRef<ViewInstance>(null);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const selected = options.find((option) => option.value === value);

  const open = useCallback(() => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
    });
  }, []);
  const close = useCallback(() => setAnchor(null), []);

  const menuLeft = anchor
    ? Math.min(
        Math.max(spacing.lg, anchor.x + anchor.width - MENU_WIDTH),
        windowWidth - MENU_WIDTH - spacing.lg,
      )
    : 0;
  const menuTop = anchor ? anchor.y + anchor.height + spacing.xs : 0;

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${accessibilityLabel}, ${selected?.menuLabel ?? selected?.label ?? ""}`}
          accessibilityState={{ expanded: anchor !== null }}
          hitSlop={6}
          onPress={open}
          scaleTo={motion.pressScale.chip}
          style={[styles.trigger, active && styles.triggerActive]}
        >
          <Text
            style={[styles.triggerLabel, active && styles.triggerLabelActive]}
            numberOfLines={1}
          >
            {selected?.label ?? ""}
          </Text>
          <RotatingChevron
            open={anchor !== null}
            color={active ? colors.onPrimary : colors.onSurfaceVariant}
            size={14}
          />
        </PressableScale>
      </View>

      <Modal
        visible={anchor !== null}
        transparent
        animationType="fade"
        onRequestClose={close}
        statusBarTranslucent
      >
        <Pressable
          accessibilityLabel="Close menu"
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        {anchor ? (
          <SheetEnter
            distance={-8}
            scaleFrom={0.96}
            style={[
              styles.menu,
              {
                left: menuLeft,
                top: Math.max(menuTop, insets.top),
                width: MENU_WIDTH,
              },
            ]}
          >
            <GlassSurface variant="bar" radius={radius.lg} style={styles.menuGlass}>
            {options.map((option) => {
              const isActive = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: isActive }}
                  onPress={() => {
                    onChange(option.value);
                    close();
                  }}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <Text
                    style={[styles.rowLabel, isActive && styles.rowLabelActive]}
                    numberOfLines={1}
                  >
                    {option.menuLabel ?? option.label}
                    {typeof option.count === "number"
                      ? ` (${option.count})`
                      : ""}
                  </Text>
                  {isActive ? (
                    <Check color={colors.primary} size={16} />
                  ) : null}
                </Pressable>
              );
            })}
            </GlassSurface>
          </SheetEnter>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 32,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.6)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(178, 178, 177, 0.55)",
  },
  triggerActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  triggerLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  triggerLabelActive: {
    fontWeight: "700",
    color: colors.onPrimary,
  },
  // Carries the shadow; the glass inside clips its own corners.
  menu: {
    position: "absolute",
    borderRadius: radius.lg,
    // A shadow needs a fill to cast from; the glass sits on top of it.
    backgroundColor: "rgba(252, 249, 248, 0.4)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    ...Platform.select({
      android: { elevation: 12, backgroundColor: colors.surfaceContainerLowest },
      default: {},
    }),
  },
  menuGlass: {
    paddingVertical: spacing.xs,
  },
  row: {
    minHeight: ROW_HEIGHT,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowPressed: {
    backgroundColor: "rgba(0, 0, 0, 0.06)",
  },
  rowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurface,
  },
  rowLabelActive: {
    fontWeight: "800",
    color: colors.primary,
  },
});
