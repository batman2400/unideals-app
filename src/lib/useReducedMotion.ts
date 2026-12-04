import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

let cachedReducedMotion = false;
let loadedReducedMotion = false;

/** True when the system asks for reduced motion. Later screens reuse the cached value. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(cachedReducedMotion);

  useEffect(() => {
    let mounted = true;
    const apply = (value: boolean) => {
      cachedReducedMotion = value;
      loadedReducedMotion = true;
      if (mounted) setReduced(value);
    };

    if (!loadedReducedMotion) {
      void AccessibilityInfo.isReduceMotionEnabled().then(apply).catch(() => {});
    }

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      apply,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
