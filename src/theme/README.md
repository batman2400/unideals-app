# theme

Centralized design tokens (colors, gradients, spacing, radii, typography, and layout constants) shared across UI components and screens.

## Contents

| File / dir | Purpose |
| --- | --- |
| `index.ts` | Exports `colors`, `ColorToken`, `gradient`, `spacing`, `radius`, `typography`, `MIN_TAP_TARGET`, and `mediaAspectRatio` |

## Key behaviors / dependencies

- **`colors` & `ColorToken`**: Material-derived light palette (`primary: "#29695b"`, `primaryContainer: "#afefdd"`, `background: "#fcf9f8"`, `surfaceContainer*` neutrals, `error: "#9f403d"`, `warning: "#d4a017"`, `info: "#0284c7"`, etc.), with `ColorToken = keyof typeof colors`.
- **`gradient`**: Exports `gradient.emerald` (`[colors.primary, colors.primaryContainer]`) matching the web app's `.emerald-gradient` utility.
- **`spacing`, `radius`, `typography`**: Static scales (`spacing.xs: 4` to `spacing.xxl: 32`; `radius.sm: 6` to `radius.pill: 999`; `typography` presets `headline`, `title`, `body`, `label`, `caption` wired to `colors.onBackground` and `colors.onSurfaceVariant`).
- **Layout constants**: `MIN_TAP_TARGET = 44` and `mediaAspectRatio = 16 / 9` for deal and event cover images.

## Conventions / gotchas

- `colors` mirrors the web app's `tailwind.config.js` Material palette, with `radius` values increased for mobile touch targets.
- Tokens are static light-theme values with no dynamic dark-mode theme switching in `theme/index.ts`.

## Related

- Parent: [../README.md](../README.md)
- Siblings: [../components/README.md](../components/README.md), [../lib/README.md](../lib/README.md), [../screens/README.md](../screens/README.md), [../context/README.md](../context/README.md), [../types/README.md](../types/README.md)
