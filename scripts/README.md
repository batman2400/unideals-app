# scripts

Standalone maintenance scripts: a Node regression check for the request-resume logic and Python tooling that regenerates brand/store image assets.

## Contents

| File / dir | Purpose |
| --- | --- |
| `check-request-resume.mjs` | Node assert-based regression check for the password-reset resume race (stale pre-background requests aborting deep-link exchanges on foreground return). Imports `RequestResume` from `../src/lib/requestResume.ts` and runs six scenarios, printing `request resume checks passed`. |
| `make_app_brand.py` | Builds brand images from `assets/new finalized logo with 2 colours.jpeg` (black `U`, teal `D`): extracts the glyph by ink threshold, then writes `assets/icon.png` (1024, mark at 68%), `assets/adaptive-icon.png` (1024, mark at 48%), `assets/splash-icon.png`, `assets/logo.png`, `play-store/icon-512.png`, and `play-store/feature-graphic.png` (1024x500). Icons are flattened to RGB on white (no transparency). |
| `fix-logo-bg.py` | Superseded stub. Exits immediately with a message pointing to `make_app_brand.py`; running the old logic would restore the all-black logo. |
| `__pycache__/` | Python bytecode cache (generated). |

## Key behaviors / dependencies

- `check-request-resume.mjs`: run with `node --experimental-strip-types scripts/check-request-resume.mjs` (requires Node.js 22.6+). Depends on `src/lib/requestResume.ts`. No network, Supabase, or env vars.
- `make_app_brand.py`: requires Pillow (`PIL`). Writes into `assets/` and `play-store/`. Reads fonts from `C:\Windows\Fonts\segoeuib.ttf` and `segoeui.ttf` for the feature graphic (Windows-only paths, no fallback). Exits if the source logo is missing or contains no logo pixels.
- Theme colors hard-coded: `(41, 105, 91)` to `(114, 178, 162)` gradient background for the feature graphic.
- No Supabase tables/RPCs/buckets or auth/role gating involved.

## Conventions / gotchas

- Use `make_app_brand.py`, not `fix-logo-bg.py`.
- `make_app_brand.py` overwrites the `play-store/` images (`icon-512.png` and `feature-graphic.png`) that [`../play-store/make_assets.py`](../play-store/make_assets.py) also produces with different artwork; use `make_app_brand.py` for the updated two-color logo assets.
- Adaptive icon uses a smaller mark because Android masks and crops around the center of the foreground layer (comment in script).

## Related

- Parent: [../README.md](../README.md)
- [../assets/README.md](../assets/README.md)
- [../play-store/README.md](../play-store/README.md)
- [../app-store/README.md](../app-store/README.md)
- [../md/README.md](../md/README.md)
