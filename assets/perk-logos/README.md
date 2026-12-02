# perk-logos

Local raster logo assets for curated Global Student Perks bundled offline into the app binary.

## Contents

| File / dir | Purpose |
| --- | --- |
| `algoexpert.png` – `xojo.png` (36 `.png` files + `doppler.jpg`) | Provider logos (`algoexpert.png`, `appfigures.png`, `astra.png`, `blackfire.png`, `blockchair.png`, `boot-dev.png`, `browserstack.png`, `camber.png`, `codedex.png`, `codescene.png`, `configcat.png`, `deepscan.png`, `devcycle.png`, `doppler.jpg`, `frontend-masters.png`, `gitlens.png`, `gorails.png`, `hazeover.png`, `iconscout.png`, `imgbot.png`, `interview-cake.png`, `lambdatest.png`, `localstack.png`, `name-com.png`, `pageclip.png`, `poeditor.png`, `polypane.png`, `pomodone.png`, `popsql.png`, `requestly.png`, `sqlgate.png`, `tech.png`, `testmail.png`, `todiagram.png`, `visme.png`, `working-copy.png`, `xojo.png`) loaded by [../../src/components/perkLogoImages.ts](../../src/components/perkLogoImages.ts). |

## Key behaviors / dependencies

- [../../src/components/perkLogoImages.ts](../../src/components/perkLogoImages.ts) maps normalized provider names to static `require("../../assets/perk-logos/...")` assets so Metro bundles every perk icon natively without relying on SVG network fetches.
- [../../src/components/PerkLogo.tsx](../../src/components/PerkLogo.tsx) resolves local `PERK_LOGO_IMAGES` entries before falling back to safe HTTPS `logoUrl` images or vector/initial badges.

## Conventions / gotchas

- Keep filenames lowercase hyphenated slugs matching the `require(...)` map in `perkLogoImages.ts`; adding or renaming an asset here requires updating `perkLogoImages.ts` (and running `npm run typecheck` + Expo export) so Metro includes it.
- Prefer PNG or JPEG rasters (`doppler.jpg` is the single JPEG exception) rather than raw SVGs so `expo-image` renders uniformly on iOS, Android, and Web.

## Related

- Parent: [../README.md](../README.md)
- Consumer map: [../../src/components/README.md](../../src/components/README.md)
- Seed SQL: [../../supabase/README.md](../../supabase/README.md)
