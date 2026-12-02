import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";

/** Mint at the top of a screen, as drawn over the cream page. */
export const GLOW_TOP = "rgba(175, 239, 221, 0.62)";
/** The same colour pre-blended on cream, for a cover that must hide content. */
export const GLOW_TOP_SOLID = "#ccf3e7";
const GLOW_CLEAR = "rgba(175, 239, 221, 0)";

const TOP_HEIGHT = 340;
const BOTTOM_HEIGHT = 300;

/**
 * Soft brand colour behind a screen.
 *
 * Glass only reads as glass when there is colour behind it to blur and bend.
 * On a flat cream page it looks like a plain white pill. This puts a mint glow
 * at the top (behind the header controls) and another at the bottom (behind
 * the tab bar), so both have something to refract. Content sits above it.
 */
export function GlassBackdrop({ topOffset = 0 }: { topOffset?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[GLOW_TOP, GLOW_CLEAR]}
        style={[styles.top, { top: topOffset }]}
      />
      <LinearGradient
        colors={[GLOW_CLEAR, "rgba(175, 239, 221, 0.55)"]}
        style={styles.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    position: "absolute",
    left: 0,
    right: 0,
    height: TOP_HEIGHT,
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: BOTTOM_HEIGHT,
  },
});
