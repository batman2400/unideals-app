import { BlurView, type BlurTint } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { useSyncExternalStore, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";

import { radius as radiusScale } from "@/theme";

/**
 * - `bar`: light frosted pill for navigation chrome (the floating tab bar).
 * - `light`: light glass for controls sitting on a photo or a tinted area.
 * - `dark`: dark glass for white icons and labels sitting on a photo.
 */
export type GlassVariant = "bar" | "light" | "dark";

type Preset = {
  glassTint: string;
  glassScheme: "light" | "dark";
  blurTint: BlurTint;
  blurIntensity: number;
  border: string;
  /** Fill when blur is unavailable (Android) or Reduce Transparency is on. */
  solid: string;
};

const PRESETS: Record<GlassVariant, Preset> = {
  bar: {
    // A faint tint only: a heavy cream tint on a cream app hides the glass.
    glassTint: "rgba(255, 255, 255, 0.10)",
    glassScheme: "light",
    blurTint: "systemThinMaterialLight",
    blurIntensity: 60,
    border: "rgba(178, 178, 177, 0.55)",
    solid: "rgba(255, 255, 255, 0.94)",
  },
  light: {
    glassTint: "rgba(255, 255, 255, 0.32)",
    glassScheme: "light",
    blurTint: "systemThinMaterialLight",
    blurIntensity: 60,
    border: "rgba(255, 255, 255, 0.55)",
    solid: "rgba(255, 255, 255, 0.92)",
  },
  dark: {
    glassTint: "rgba(0, 0, 0, 0.22)",
    glassScheme: "dark",
    blurTint: "systemUltraThinMaterialDark",
    blurIntensity: 55,
    border: "rgba(255, 255, 255, 0.22)",
    solid: "rgba(0, 0, 0, 0.55)",
  },
};

const LIQUID_GLASS_SUPPORTED: boolean = (() => {
  if (Platform.OS !== "ios") return false;
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

let reduceTransparencyValue = false;
let reduceTransparencySub: ReturnType<typeof AccessibilityInfo.addEventListener> | null =
  null;
const reduceTransparencyListeners = new Set<() => void>();

function startReduceTransparencyListener(): void {
  if (Platform.OS !== "ios" || reduceTransparencySub) return;
  void AccessibilityInfo.isReduceTransparencyEnabled()
    .then((value) => {
      if (value !== reduceTransparencyValue) {
        reduceTransparencyValue = value;
        for (const listener of reduceTransparencyListeners) listener();
      }
    })
    .catch(() => {});
  reduceTransparencySub = AccessibilityInfo.addEventListener(
    "reduceTransparencyChanged",
    (value) => {
      if (value !== reduceTransparencyValue) {
        reduceTransparencyValue = value;
        for (const listener of reduceTransparencyListeners) listener();
      }
    },
  );
}

function subscribeReduceTransparency(listener: () => void): () => void {
  reduceTransparencyListeners.add(listener);
  if (reduceTransparencyListeners.size === 1) {
    startReduceTransparencyListener();
  }
  return () => {
    reduceTransparencyListeners.delete(listener);
    if (reduceTransparencyListeners.size === 0 && reduceTransparencySub) {
      reduceTransparencySub.remove();
      reduceTransparencySub = null;
    }
  };
}

function getReduceTransparencySnapshot(): boolean {
  return reduceTransparencyValue;
}

/** iOS "Reduce Transparency": glass must fall back to a solid fill. */
function useReduceTransparency(): boolean {
  return useSyncExternalStore(
    subscribeReduceTransparency,
    getReduceTransparencySnapshot,
    getReduceTransparencySnapshot,
  );
}

interface GlassSurfaceProps extends Pick<ViewProps, "pointerEvents"> {
  variant?: GlassVariant;
  /** Corner radius. Defaults to a full pill. */
  radius?: number;
  /**
   * Skip the Android fill. Use when the parent already paints the surface
   * (the floating tab bar does). iOS Reduce Transparency still gets a solid fill.
   */
  transparentFallback?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * One glass surface for the whole app.
 *
 * iOS 26+ draws real Liquid Glass. Older iOS draws a blur. Android and users
 * with Reduce Transparency get a near-solid fill, so text stays readable.
 *
 * Use it on the navigation and controls layer (bars, chips, overlay buttons).
 * Keep main content cards and dense text on solid surfaces.
 */
export function GlassSurface({
  variant = "light",
  radius = radiusScale.pill,
  transparentFallback = false,
  style,
  children,
  pointerEvents,
}: GlassSurfaceProps) {
  const preset = PRESETS[variant];
  const reduceTransparency = useReduceTransparency();

  const frame: StyleProp<ViewStyle> = [
    styles.frame,
    { borderRadius: radius, borderColor: preset.border },
    style,
  ];

  const solid = (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          // On iOS the fill must be solid under Reduce Transparency.
          backgroundColor:
            transparentFallback && Platform.OS !== "ios"
              ? "transparent"
              : preset.solid,
        },
      ]}
    />
  );

  let layer: ReactNode;
  if (Platform.OS !== "ios" || reduceTransparency) {
    layer = solid;
  } else if (LIQUID_GLASS_SUPPORTED) {
    layer = (
      <GlassView
        pointerEvents="none"
        // The glass draws its own rounded shape; do not rely on the parent clip.
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        glassEffectStyle="regular"
        colorScheme={preset.glassScheme}
        tintColor={preset.glassTint}
      />
    );
  } else {
    layer = (
      <BlurView
        pointerEvents="none"
        intensity={preset.blurIntensity}
        tint={preset.blurTint}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
    );
  }

  return (
    <View pointerEvents={pointerEvents} style={frame}>
      {layer}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
});
