# assets

Bundled app icons, splash graphic, login logo mark, and source branding artwork for Uni Deals.

## Contents

| File / dir | Purpose |
| --- | --- |
| `perk-logos/` | Directory of 37 bundled raster provider logos loaded statically by `src/components/perkLogoImages.ts`; see [perk-logos/README.md](perk-logos/README.md). |
| `icon.png` | 1024x1024 RGB app icon (no transparency; Uni Deals "UD" monogram at 68% on white); used by `app.json` (`expo.icon`, `expo.web.favicon`) and `play-store/make_assets.py`. |
| `adaptive-icon.png` | 1024x1024 RGB Android adaptive foreground icon (no transparency; UD monogram at 48% on white); used by `app.json` (`expo.android.adaptiveIcon.foregroundImage`, `#ffffff` background). |
| `splash-icon.png` | Transparent RGBA cropped UD monogram; used by `expo-splash-screen` in `app.json` (`imageWidth: 140`, `resizeMode: "contain"`, `backgroundColor: "#ffffff"`) and `play-store/make_assets.py`. |
| `logo.png` | Transparent RGBA cropped UD monogram; loaded at runtime in `app/(auth)/login.tsx` (`require("../../assets/logo.png")`). |
| `new finalized logo with 2 colours.jpeg` | Two-color source UD artwork (black `U`, teal `D`) read by `scripts/make_app_brand.py` to regenerate the PNG assets above; not bundled at runtime. |
| `unideals final logo .png` | Unreferenced archive logo file (contains a space before `.png`); unused by `app.json`, `app/`, `src/`, `scripts/`, and `play-store/`. |

## Key behaviors / dependencies

- **Runtime bundle usage**: Only `logo.png` is imported in TypeScript/TSX code via `require("../../assets/logo.png")` in `app/(auth)/login.tsx`; the icon and splash PNGs are referenced via `app.json`.
- **Asset generation (`scripts/make_app_brand.py`)**: Crops ink pixels (`INK_DARKNESS = 18`) from `new finalized logo with 2 colours.jpeg`, creates transparent RGBA glyphs for `splash-icon.png` and `logo.png`, and flattens RGB white-background squares for `icon.png` (68% scale) and `adaptive-icon.png` (48% scale) alongside `play-store/icon-512.png` and `play-store/feature-graphic.png`.
- **Store asset derivation (`play-store/make_assets.py`)**: Reads `assets/icon.png` and `assets/splash-icon.png` to generate Play Console assets.

## Conventions / gotchas

- **Do not run `scripts/fix-logo-bg.py`**: That script is superseded and immediately exits with an error because its old logic rebuilt an all-black UD mark; regenerate icons with `scripts/make_app_brand.py` instead.
- **Opaque RGB icons for store compliance**: `icon.png` and `adaptive-icon.png` are flattened to `RGB` on solid white (`WHITE = (255, 255, 255, 255)`) with no alpha channel, and `adaptive-icon.png` uses a `0.48` scale so Android's circular/squircle adaptive crop does not clip the monogram.
- **Filename note**: `scripts/make_app_brand.py` hard-codes the exact filename `new finalized logo with 2 colours.jpeg` (including spaces and British spelling).

## Related

- Parent: [../README.md](../README.md)
- Child: [perk-logos/README.md](perk-logos/README.md)
- Brand generation scripts: [../scripts/README.md](../scripts/README.md)
- Play Store assets: [../play-store/README.md](../play-store/README.md)
- Auth login screen (`logo.png` consumer): [../app/(auth)/README.md](<../app/(auth)/README.md>)
