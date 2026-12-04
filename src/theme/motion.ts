import { Easing } from "react-native-reanimated";

/** Shared timings so presses, tabs, and sheets settle the same way. */
export const motion = {
  pressInMs: 90,
  pressScale: {
    button: 0.97,
    card: 0.985,
    chip: 0.96,
    icon: 0.92,
    tab: 0.94,
  },
  tabEnterMs: 220,
  fadeMs: 220,
  tabBarMs: 220,
  easeOut: Easing.bezier(0.22, 1, 0.36, 1),
  pressSpring: { damping: 16, stiffness: 280, mass: 0.6 },
  segmentSpring: { damping: 22, stiffness: 320, mass: 0.8 },
  enterSpring: { damping: 20, stiffness: 260, mass: 0.75 },
  popSpring: { damping: 9, stiffness: 280, mass: 0.55 },
} as const;
